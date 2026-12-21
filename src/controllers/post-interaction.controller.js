import mongoose from "mongoose";
import { Comment } from "../models/comment.module.js";
import { Like } from "../models/like.module.js";
import { Post } from "../models/post.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { getPagination, getPaginationMetadata } from "../utils/pagination.js";

async function findAccessiblePost(slug, user) {
    const filter = { slug };
    if (user) {
        filter.$or = [{ status: "active" }, { owner: user._id }];
    } else {
        filter.status = "active";
    }

    const post = await Post.findOne(filter).select("_id owner");
    if (!post) throw new ApiError(404, "Post not found");
    return post;
}

async function getLikeState(postId, userId) {
    const [likesCount, likedByViewer] = await Promise.all([
        Like.countDocuments({ post: postId }),
        Like.exists({ post: postId, likedby: userId }),
    ]);

    return { likesCount, likedByViewer: Boolean(likedByViewer) };
}

const listPostComments = asyncHandler(async (req, res) => {
    const post = await findAccessiblePost(req.params.slug, req.user);
    const { page, limit, skip } = getPagination(req.query, 20);
    const filter = { post: post._id };
    const [comments, total] = await Promise.all([
        Comment.find(filter)
            .populate("owner", "username fullName avatar")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Comment.countDocuments(filter),
    ]);

    return res.status(200).json(new ApiResponse(200, {
        items: comments,
        pagination: getPaginationMetadata(page, limit, total),
    }, "Post comments fetched successfully"));
});

const likePost = asyncHandler(async (req, res) => {
    const post = await findAccessiblePost(req.params.slug, req.user);
    try {
        await Like.updateOne(
            { post: post._id, likedby: req.user._id },
            { $setOnInsert: { post: post._id, likedby: req.user._id } },
            { upsert: true }
        );
    } catch (error) {
        if (error?.code !== 11000) throw error;
    }

    return res.status(200).json(new ApiResponse(
        200,
        await getLikeState(post._id, req.user._id),
        "Post liked"
    ));
});

const unlikePost = asyncHandler(async (req, res) => {
    const post = await findAccessiblePost(req.params.slug, req.user);
    await Like.deleteOne({ post: post._id, likedby: req.user._id });

    return res.status(200).json(new ApiResponse(
        200,
        await getLikeState(post._id, req.user._id),
        "Post unliked"
    ));
});

const createPostComment = asyncHandler(async (req, res) => {
    const post = await findAccessiblePost(req.params.slug, req.user);
    const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
    if (!content) throw new ApiError(400, "Comment content is required");

    const comment = await Comment.create({
        post: post._id,
        owner: req.user._id,
        content,
    });
    await comment.populate("owner", "username fullName avatar");
    const commentsCount = await Comment.countDocuments({ post: post._id });

    return res.status(201).json(new ApiResponse(
        201,
        { comment, commentsCount },
        "Comment added"
    ));
});

const updatePostComment = asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.commentId)) {
        throw new ApiError(400, "Invalid comment id");
    }

    const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
    if (!content) throw new ApiError(400, "Comment content is required");

    const comment = await Comment.findById(req.params.commentId);
    if (!comment) throw new ApiError(404, "Comment not found");
    if (comment.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not authorized to edit this comment");
    }

    comment.content = content;
    await comment.save();
    await comment.populate("owner", "username fullName avatar");

    return res.status(200).json(new ApiResponse(200, comment, "Comment updated"));
});

const deletePostComment = asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.commentId)) {
        throw new ApiError(400, "Invalid comment id");
    }

    const comment = await Comment.findById(req.params.commentId);
    if (!comment) throw new ApiError(404, "Comment not found");
    if (comment.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not authorized to delete this comment");
    }

    await comment.deleteOne();
    const commentsCount = await Comment.countDocuments({ post: comment.post });

    return res.status(200).json(new ApiResponse(
        200,
        { commentsCount },
        "Comment deleted"
    ));
});

export {
    createPostComment,
    deletePostComment,
    likePost,
    listPostComments,
    unlikePost,
    updatePostComment,
};
