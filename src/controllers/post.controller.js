import { Post } from "../models/post.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { uploadCloudinary } from "../utils/cloudinary.js";
import { addPostEngagement } from "../utils/post-engagement.js";
import { getPagination, getPaginationMetadata } from "../utils/pagination.js";

const createPost = asyncHandler(async (req, res) => {
    const { title, slug, content, status = "active" } = req.body ?? {};
    const image = req.files?.featuredImage?.[0];
    const video = req.files?.video?.[0];

    if (![title, slug, content].every((field) => field?.trim())) {
        throw new ApiError(400, "Title, slug, and content are required");
    }
    if (!image && !video) {
        throw new ApiError(400, "Attach at least a photo or a video");
    }
    if (image && !image.mimetype.startsWith("image/")) {
        throw new ApiError(400, "Featured image must be an image");
    }
    if (video && !video.mimetype.startsWith("video/")) {
        throw new ApiError(400, "Video attachment must be a video file");
    }
    if (!["active", "inactive"].includes(status)) {
        throw new ApiError(400, "Status must be active or inactive");
    }

    const existingPost = await Post.findOne({ slug: slug.trim().toLowerCase() });
    if (existingPost) {
        throw new ApiError(409, "A post with this slug already exists");
    }

    const uploadedImage = image
        ? await uploadCloudinary(image.path, "image")
        : null;
    if (image && !uploadedImage?.secure_url) {
        throw new ApiError(500, "Featured image upload failed");
    }
    const uploadedVideo = video
        ? await uploadCloudinary(video.path, "video")
        : null;
    if (video && !uploadedVideo?.secure_url) {
        throw new ApiError(500, "Video upload failed");
    }

    let post;
    try {
        post = await Post.create({
            title: title.trim(),
            slug: slug.trim().toLowerCase(),
            content,
            featuredImage: uploadedImage?.secure_url,
            videoUrl: uploadedVideo?.secure_url,
            status,
            owner: req.user._id,
        });
    } catch (error) {
        if (error?.code === 11000) {
            throw new ApiError(409, "A post with this slug already exists");
        }
        throw error;
    }

    post = await post.populate("owner", "fullName username avatar");
    return res.status(201).json(new ApiResponse(201, post, "Post created successfully"));
});

const getPosts = asyncHandler(async (req, res) => {
    const filter = { status: "active" };
    const { page, limit, skip } = getPagination(req.query);
    const [posts, total] = await Promise.all([
        Post.find(filter)
            .populate("owner", "fullName username avatar")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Post.countDocuments(filter),
    ]);
    const items = await addPostEngagement(posts, req.user?._id);

    return res.status(200).json(new ApiResponse(200, {
        items,
        pagination: getPaginationMetadata(page, limit, total),
    }, "Posts fetched successfully"));
});

const getMyPosts = asyncHandler(async (req, res) => {
    const filter = { owner: req.user._id };
    const { page, limit, skip } = getPagination(req.query);
    const [posts, total] = await Promise.all([
        Post.find(filter)
            .populate("owner", "fullName username avatar")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Post.countDocuments(filter),
    ]);
    const items = await addPostEngagement(posts, req.user._id);

    return res.status(200).json(new ApiResponse(200, {
        items,
        pagination: getPaginationMetadata(page, limit, total),
    }, "Your posts fetched successfully"));
});

const getPost = asyncHandler(async (req, res) => {
    const filter = { slug: req.params.slug };
    if (req.user) {
        filter.$or = [{ status: "active" }, { owner: req.user._id }];
    } else {
        filter.status = "active";
    }

    const post = await Post.findOneAndUpdate(
        filter,
        { $inc: { views: 1 } },
        { new: true, timestamps: false }
    )
        .populate("owner", "fullName username avatar");

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    const [postWithEngagement] = await addPostEngagement([post.toObject()], req.user?._id);
    return res.status(200).json(new ApiResponse(200, postWithEngagement, "Post fetched successfully"));
});

const getPostForEdit = asyncHandler(async (req, res) => {
    const post = await Post.findOne({ slug: req.params.slug, owner: req.user._id })
        .populate("owner", "fullName username avatar");

    if (!post) {
        throw new ApiError(404, "Post not found");
    }

    return res.status(200).json(new ApiResponse(200, post, "Post fetched successfully"));
});

const updatePost = asyncHandler(async (req, res) => {
    const { title, slug, content, status } = req.body ?? {};
    const image = req.files?.featuredImage?.[0];
    const video = req.files?.video?.[0];
    const post = await Post.findOne({ slug: req.params.slug });

    if (!post) {
        throw new ApiError(404, "Post not found");
    }
    if (post.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not authorized to update this post");
    }
    if (![title, slug, content].every((field) => field?.trim())) {
        throw new ApiError(400, "Title, slug, and content are required");
    }
    if (!["active", "inactive"].includes(status)) {
        throw new ApiError(400, "Status must be active or inactive");
    }
    if (image && !image.mimetype.startsWith("image/")) {
        throw new ApiError(400, "Featured image must be an image");
    }
    if (video && !video.mimetype.startsWith("video/")) {
        throw new ApiError(400, "Video attachment must be a video file");
    }
    const hasImage = Boolean(image || (post.featuredImage && req.body.removeImage !== "true"));
    const hasVideo = Boolean(video || (post.videoUrl && req.body.removeVideo !== "true"));
    if (!hasImage && !hasVideo) {
        throw new ApiError(400, "A post must retain at least a photo or a video");
    }
    if (slug.trim().toLowerCase() !== post.slug) {
        const duplicate = await Post.findOne({ slug: slug.trim().toLowerCase() });
        if (duplicate) {
            throw new ApiError(409, "A post with this slug already exists");
        }
    }

    if (image) {
        const uploadedImage = await uploadCloudinary(image.path, "image");
        if (!uploadedImage?.secure_url) {
            throw new ApiError(500, "Featured image upload failed");
        }
        post.featuredImage = uploadedImage.secure_url;
    } else if (req.body.removeImage === "true") {
        post.featuredImage = undefined;
    }
    if (video) {
        const uploadedVideo = await uploadCloudinary(video.path, "video");
        if (!uploadedVideo?.secure_url) {
            throw new ApiError(500, "Video upload failed");
        }
        post.videoUrl = uploadedVideo.secure_url;
    } else if (req.body.removeVideo === "true") {
        post.videoUrl = undefined;
    }

    post.title = title.trim();
    post.slug = slug.trim().toLowerCase();
    post.content = content;
    post.status = status;

    try {
        await post.save();
    } catch (error) {
        if (error?.code === 11000) {
            throw new ApiError(409, "A post with this slug already exists");
        }
        throw error;
    }

    await post.populate("owner", "fullName username avatar");
    return res.status(200).json(new ApiResponse(200, post, "Post updated successfully"));
});

const deletePost = asyncHandler(async (req, res) => {
    const post = await Post.findOne({ slug: req.params.slug });
    if (!post) {
        throw new ApiError(404, "Post not found");
    }
    if (post.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not authorized to delete this post");
    }

    await post.deleteOne();
    return res.status(200).json(new ApiResponse(200, post, "Post deleted successfully"));
});

export { createPost, deletePost, getMyPosts, getPost, getPostForEdit, getPosts, updatePost };
