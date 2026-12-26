import mongoose from "mongoose";
import { rm } from "node:fs/promises";
import { Comment } from "../models/comment.module.js";
import { Like } from "../models/like.module.js";
import { Playlist } from "../models/playlist.module.js";
import { User } from "../models/user.model.js";
import { Video } from "../models/video.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
    deleteCloudinaryAsset,
    getCloudinaryPublicId,
    uploadCloudinary,
} from "../utils/cloudinary.js";
import { getPagination, getPaginationMetadata } from "../utils/pagination.js";

async function findVideo(videoId) {
    if (!mongoose.Types.ObjectId.isValid(videoId)) throw new ApiError(400, "Invalid video id");
    const video = await Video.findById(videoId).select("_id");
    if (!video) throw new ApiError(404, "Video not found");
    return video;
}

async function findVideoComment(commentId) {
    if (!mongoose.Types.ObjectId.isValid(commentId)) throw new ApiError(400, "Invalid comment id");
    const comment = await Comment.findById(commentId).select("_id owner video vedio");
    if (!comment || !(comment.video || comment.vedio)) {
        throw new ApiError(404, "Video comment not found");
    }
    return comment;
}

async function listVideos(req, res, filter = {}) {
    const query = { ...filter, isPublished: { $ne: false } };
    const { page, limit, skip } = getPagination(req.query, 12);
    const [videos, total] = await Promise.all([
        Video.find(query)
            .populate("owner", "username fullName avatar")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Video.countDocuments(query),
    ]);

    return res.status(200).json(new ApiResponse(200, {
        items: videos,
        pagination: getPaginationMetadata(page, limit, total),
    }, "Videos fetched successfully"));
}

async function getVideoLikeState(videoId, userId) {
    const [likesCount, likedByViewer] = await Promise.all([
        Like.countDocuments({ video: videoId }),
        Like.exists({ video: videoId, likedby: userId }),
    ]);
    return { likesCount, likedByViewer: Boolean(likedByViewer) };
}

async function getCommentLikeState(commentId, userId) {
    const [likesCount, likedByViewer] = await Promise.all([
        Like.countDocuments({ comment: commentId }),
        Like.exists({ comment: commentId, likedby: userId }),
    ]);
    return { likesCount, likedByViewer: Boolean(likedByViewer) };
}

const getVideos = asyncHandler(async (req, res) => listVideos(req, res));

const getMyVideos = asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req.query, 12);
    const filter = { owner: req.user._id };
    const [items, total] = await Promise.all([
        Video.find(filter)
            .select("-videoPublicId -thumbnailPublicId")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Video.countDocuments(filter),
    ]);
    return res.status(200).json(new ApiResponse(200, {
        items,
        pagination: getPaginationMetadata(page, limit, total),
    }, "Your videos fetched successfully"));
});

const createVideo = asyncHandler(async (req, res) => {
    const title = typeof req.body?.title === "string" ? req.body.title.trim() : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    const videoFile = req.files?.video?.[0];
    const thumbnailFile = req.files?.thumbnail?.[0];
    const localFiles = [videoFile, thumbnailFile].filter(Boolean);

    try {
        if (!title || !description) throw new ApiError(400, "Video title and description are required");
        if (title.length > 200 || description.length > 5000) {
            throw new ApiError(400, "Video title or description is too long");
        }
        if (!videoFile) {
            throw new ApiError(400, "A video file is required");
        }
        if (videoFile.size > 100 * 1024 * 1024) {
            throw new ApiError(400, "Video file must be 100 MB or smaller (104,857,600 bytes)");
        }
        if (thumbnailFile && thumbnailFile.size > 10 * 1024 * 1024) {
            throw new ApiError(400, "Video thumbnail must be smaller than 10 MB");
        }
        if (!videoFile.mimetype?.startsWith("video/")) {
            throw new ApiError(400, "Video upload must be a video file");
        }
        if (thumbnailFile && !thumbnailFile.mimetype?.startsWith("image/")) {
            throw new ApiError(400, "Video thumbnail must be an image");
        }

        const [uploadedVideo, uploadedThumbnail] = await Promise.all([
            uploadCloudinary(videoFile.path, "video"),
            thumbnailFile ? uploadCloudinary(thumbnailFile.path, "image") : Promise.resolve(null),
        ]);
        if (!uploadedVideo?.secure_url || !Number.isFinite(uploadedVideo.duration) || uploadedVideo.duration <= 0) {
            throw new ApiError(500, "Video upload did not return a playable video and duration");
        }
        if (thumbnailFile && !uploadedThumbnail?.secure_url) {
            throw new ApiError(500, "Video thumbnail upload failed");
        }

        const video = await Video.create({
            videoFile: uploadedVideo.secure_url,
            videoPublicId: uploadedVideo.public_id,
            thumbnail: uploadedThumbnail?.secure_url,
            thumbnailPublicId: uploadedThumbnail?.public_id,
            title,
            description,
            duration: uploadedVideo.duration,
            owner: req.user._id,
        });
        await video.populate("owner", "username fullName avatar");
        const responseVideo = video.toObject();
        delete responseVideo.videoPublicId;
        delete responseVideo.thumbnailPublicId;
        return res.status(201).json(new ApiResponse(201, responseVideo, "Video uploaded successfully"));
    } finally {
        await Promise.all(localFiles.map((file) => rm(file.path, { force: true })));
    }
});

const updateVideo = asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.videoId)) {
        throw new ApiError(400, "Invalid video id");
    }
    const hasTitle = Object.hasOwn(req.body || {}, "title");
    const hasDescription = Object.hasOwn(req.body || {}, "description");
    if (!hasTitle && !hasDescription) {
        throw new ApiError(400, "Provide a video title or description to update");
    }

    const video = await Video.findOne({ _id: req.params.videoId, owner: req.user._id });
    if (!video) throw new ApiError(404, "Video not found");

    if (hasTitle) {
        if (typeof req.body.title !== "string" || !req.body.title.trim()) {
            throw new ApiError(400, "Video title is required");
        }
        if (req.body.title.trim().length > 200) {
            throw new ApiError(400, "Video title must be 200 characters or fewer");
        }
        video.title = req.body.title.trim();
    }
    if (hasDescription) {
        if (typeof req.body.description !== "string" || !req.body.description.trim()) {
            throw new ApiError(400, "Video description is required");
        }
        if (req.body.description.trim().length > 5000) {
            throw new ApiError(400, "Video description must be 5000 characters or fewer");
        }
        video.description = req.body.description.trim();
    }

    await video.save();
    await video.populate("owner", "username fullName avatar");
    const responseVideo = video.toObject();
    delete responseVideo.videoPublicId;
    delete responseVideo.thumbnailPublicId;
    return res.status(200).json(new ApiResponse(200, responseVideo, "Video updated successfully"));
});

const deleteVideo = asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.videoId)) {
        throw new ApiError(400, "Invalid video id");
    }
    const video = await Video.findOne({
        _id: req.params.videoId,
        owner: req.user._id,
    }).select("+videoPublicId +thumbnailPublicId");
    if (!video) throw new ApiError(404, "Video not found");

    const videoId = video._id;
    const videoComments = await Comment.find({
        $or: [{ video: videoId }, { vedio: videoId }],
    }).select("_id").lean();
    const commentIds = videoComments.map((comment) => comment._id);

    await Promise.all([
        Like.deleteMany({ $or: [{ video: videoId }, { comment: { $in: commentIds } }] }),
        User.updateMany({ watchHistory: videoId }, { $pull: { watchHistory: videoId } }),
        Playlist.updateMany({ videos: videoId }, { $pull: { videos: videoId } }),
    ]);
    await Comment.deleteMany({ $or: [{ video: videoId }, { vedio: videoId }] });
    await video.deleteOne();

    const assets = [
        {
            publicId: video.videoPublicId || getCloudinaryPublicId(video.videoFile, "video"),
            resourceType: "video",
        },
        ...(video.thumbnail || video.thumbnailPublicId ? [{
            publicId: video.thumbnailPublicId || getCloudinaryPublicId(video.thumbnail, "image"),
            resourceType: "image",
        }] : []),
    ];
    const cleanupResults = await Promise.allSettled(
        assets.map(({ publicId, resourceType }) => publicId
            ? deleteCloudinaryAsset(publicId, resourceType)
            : Promise.resolve({ result: "missing-public-id" }))
    );
    const cleanupFailures = cleanupResults.flatMap((result, index) => {
        const succeeded = result.status === "fulfilled" &&
            ["ok", "not found"].includes(result.value?.result);
        if (succeeded) return [];
        const reason = result.status === "rejected"
            ? result.reason?.message || "Cloudinary request failed"
            : result.value?.result || "Unknown cleanup result";
        return [{ resourceType: assets[index].resourceType, reason }];
    });
    if (cleanupFailures.length) {
        console.error(`Video ${videoId} was deleted, but Cloudinary cleanup was incomplete:`, cleanupFailures);
    }

    return res.status(200).json(new ApiResponse(200, {
        videoId,
        mediaCleanupWarning: cleanupFailures.length > 0,
    }, cleanupFailures.length
        ? "Video deleted, but some stored media could not be removed"
        : "Video deleted successfully"));
});

const exploreVideos = asyncHandler(async (req, res) => {
    const search = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (search.length > 100) throw new ApiError(400, "Search query must be 100 characters or fewer");
    if (!search) return listVideos(req, res);

    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return listVideos(req, res, {
        $or: [
            { title: { $regex: escaped, $options: "i" } },
            { description: { $regex: escaped, $options: "i" } },
        ],
    });
});

const getVideo = asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.videoId)) throw new ApiError(400, "Invalid video id");
    const video = await Video.findById(req.params.videoId)
        .populate("owner", "username fullName avatar")
        .lean();
    if (!video || video.isPublished === false) throw new ApiError(404, "Video not found");

    const [likeState, commentsCount] = await Promise.all([
        getVideoLikeState(video._id, req.user._id),
        Comment.countDocuments({ $or: [{ video: video._id }, { vedio: video._id }] }),
    ]);
    return res.status(200).json(new ApiResponse(200, {
        ...video,
        ...likeState,
        commentsCount,
    }, "Video fetched successfully"));
});

const getLikedVideos = asyncHandler(async (req, res) => {
    const { page, limit, skip } = getPagination(req.query, 12);
    const filter = { likedby: req.user._id, video: { $exists: true } };
    const [likes, total] = await Promise.all([
        Like.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate({
                path: "video",
                populate: { path: "owner", select: "username fullName avatar" },
            })
            .lean(),
        Like.countDocuments(filter),
    ]);
    const items = likes.map((like) => like.video).filter((video) => video && video.isPublished !== false);
    return res.status(200).json(new ApiResponse(200, {
        items,
        pagination: getPaginationMetadata(page, limit, total),
    }, "Liked videos fetched successfully"));
});

const getWatchHistory = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id)
        .select("watchHistory")
        .populate({
            path: "watchHistory",
            populate: { path: "owner", select: "username fullName avatar" },
        });
    if (!user) throw new ApiError(404, "User not found");

    return res.status(200).json(new ApiResponse(
        200,
        user.watchHistory.filter(Boolean),
        "Watch history fetched successfully"
    ));
});

const recordWatchHistory = asyncHandler(async (req, res) => {
    const video = await findVideo(req.params.videoId);
    const user = await User.findById(req.user._id);
    if (!user) throw new ApiError(404, "User not found");

    user.watchHistory.pull(video._id);
    user.watchHistory.unshift(video._id);
    await Promise.all([
        user.save({ validateBeforeSave: false }),
        Video.updateOne({ _id: video._id }, { $inc: { views: 1 } }),
    ]);
    return res.status(200).json(new ApiResponse(200, {}, "Watch history updated"));
});

const deleteWatchHistory = asyncHandler(async (req, res) => {
    const user = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { watchHistory: [] } },
        { new: true }
    );
    if (!user) throw new ApiError(404, "User not found");
    return res.status(200).json(new ApiResponse(200, {}, "Watch history cleared"));
});

const listVideoComments = asyncHandler(async (req, res) => {
    const video = await findVideo(req.params.videoId);
    const { page, limit, skip } = getPagination(req.query, 20);
    const filter = { $or: [{ video: video._id }, { vedio: video._id }] };
    const [comments, total] = await Promise.all([
        Comment.find(filter)
            .populate("owner", "username fullName avatar")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        Comment.countDocuments(filter),
    ]);
    const commentIds = comments.map((comment) => comment._id);
    const likes = commentIds.length
        ? await Like.aggregate([
            { $match: { comment: { $in: commentIds } } },
            {
                $group: {
                    _id: "$comment",
                    likesCount: { $sum: 1 },
                    likedBy: { $addToSet: "$likedby" },
                },
            },
        ])
        : [];
    const likesByComment = new Map(likes.map((like) => [like._id.toString(), like]));

    return res.status(200).json(new ApiResponse(200, {
        items: comments.map((comment) => {
            const like = likesByComment.get(comment._id.toString());
            return {
                ...comment,
                likesCount: like?.likesCount ?? 0,
                likedByViewer: Boolean(like?.likedBy.some(
                    (userId) => userId?.toString() === req.user._id.toString()
                )),
            };
        }),
        pagination: getPaginationMetadata(page, limit, total),
    }, "Video comments fetched successfully"));
});

const commentOnVideo = asyncHandler(async (req, res) => {
    const video = await findVideo(req.params.videoId);
    const content = typeof req.body?.content === "string" ? req.body.content.trim() : "";
    if (!content) throw new ApiError(400, "Comment content is required");
    if (content.length > 2000) throw new ApiError(400, "Comment must be 2000 characters or fewer");

    const comment = await Comment.create({ content, video: video._id, owner: req.user._id });
    await comment.populate("owner", "username fullName avatar");
    return res.status(201).json(new ApiResponse(201, {
        comment: comment.toObject(),
        commentsCount: await Comment.countDocuments({ $or: [{ video: video._id }, { vedio: video._id }] }),
    }, "Comment added"));
});

const deleteVideoComment = asyncHandler(async (req, res) => {
    const comment = await findVideoComment(req.params.commentId);
    if (comment.owner.toString() !== req.user._id.toString()) {
        throw new ApiError(403, "You are not authorized to delete this comment");
    }

    const videoId = comment.video || comment.vedio;
    await Promise.all([Like.deleteMany({ comment: comment._id }), comment.deleteOne()]);
    return res.status(200).json(new ApiResponse(200, {
        commentsCount: await Comment.countDocuments({ $or: [{ video: videoId }, { vedio: videoId }] }),
    }, "Comment deleted"));
});

const getVideoLike = asyncHandler(async (req, res) => {
    const video = await findVideo(req.params.videoId);
    return res.status(200).json(new ApiResponse(
        200,
        await getVideoLikeState(video._id, req.user._id),
        "Video like state fetched"
    ));
});

const likeVideo = asyncHandler(async (req, res) => {
    const video = await findVideo(req.params.videoId);
    try {
        await Like.updateOne(
            { video: video._id, likedby: req.user._id },
            { $setOnInsert: { video: video._id, likedby: req.user._id } },
            { upsert: true }
        );
    } catch (error) {
        if (error?.code !== 11000) throw error;
    }
    return res.status(200).json(new ApiResponse(
        200,
        await getVideoLikeState(video._id, req.user._id),
        "Video liked"
    ));
});

const unlikeVideo = asyncHandler(async (req, res) => {
    const video = await findVideo(req.params.videoId);
    await Like.deleteOne({ video: video._id, likedby: req.user._id });
    return res.status(200).json(new ApiResponse(
        200,
        await getVideoLikeState(video._id, req.user._id),
        "Video unliked"
    ));
});

const getVideoCommentLike = asyncHandler(async (req, res) => {
    const comment = await findVideoComment(req.params.commentId);
    return res.status(200).json(new ApiResponse(
        200,
        await getCommentLikeState(comment._id, req.user._id),
        "Comment like state fetched"
    ));
});

const likeVideoComment = asyncHandler(async (req, res) => {
    const comment = await findVideoComment(req.params.commentId);
    try {
        await Like.updateOne(
            { comment: comment._id, likedby: req.user._id },
            { $setOnInsert: { comment: comment._id, likedby: req.user._id } },
            { upsert: true }
        );
    } catch (error) {
        if (error?.code !== 11000) throw error;
    }
    return res.status(200).json(new ApiResponse(
        200,
        await getCommentLikeState(comment._id, req.user._id),
        "Comment liked"
    ));
});

const unlikeVideoComment = asyncHandler(async (req, res) => {
    const comment = await findVideoComment(req.params.commentId);
    await Like.deleteOne({ comment: comment._id, likedby: req.user._id });
    return res.status(200).json(new ApiResponse(
        200,
        await getCommentLikeState(comment._id, req.user._id),
        "Comment unliked"
    ));
});

const playlistVideoAdd = asyncHandler(async (req, res) => {
    const { playlistId, videoId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(playlistId)) throw new ApiError(400, "Invalid playlist id");
    const video = await findVideo(videoId);
    const playlist = await Playlist.findOne({ _id: playlistId, owner: req.user._id });
    if (!playlist) throw new ApiError(404, "Playlist not found");
    if (playlist.videos.some((item) => item.toString() === video._id.toString())) {
        throw new ApiError(400, "Video already exists in the playlist");
    }

    playlist.videos.push(video._id);
    await playlist.save();
    return res.status(200).json(new ApiResponse(200, playlist, "Video added to playlist"));
});

const getUserPlaylists = asyncHandler(async (req, res) => {
    const playlists = await Playlist.find({ owner: req.user._id })
        .populate({
            path: "videos",
            populate: { path: "owner", select: "username fullName avatar" },
        })
        .select("-owner -__v")
        .sort({ createdAt: -1 });
    return res.status(200).json(new ApiResponse(200, playlists, "User playlists fetched"));
});

const createPlaylist = asyncHandler(async (req, res) => {
    const playlistName = typeof req.body?.playlistName === "string" ? req.body.playlistName.trim() : "";
    const description = typeof req.body?.description === "string" ? req.body.description.trim() : "";
    if (!playlistName || !description) {
        throw new ApiError(400, "Playlist name and description are required");
    }
    if (playlistName.length > 100 || description.length > 1000) {
        throw new ApiError(400, "Playlist name or description is too long");
    }

    const playlist = await Playlist.create({
        playlistName,
        description,
        owner: req.user._id,
    });
    return res.status(201).json(new ApiResponse(201, playlist, "Playlist created"));
});

const removeVideoFromPlaylist = asyncHandler(async (req, res) => {
    const { playlistId, videoId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(playlistId)) throw new ApiError(400, "Invalid playlist id");
    const video = await findVideo(videoId);
    const playlist = await Playlist.findOne({ _id: playlistId, owner: req.user._id });
    if (!playlist) throw new ApiError(404, "Playlist not found");
    if (!playlist.videos.some((item) => item.toString() === video._id.toString())) {
        throw new ApiError(400, "Video does not exist in the playlist");
    }

    playlist.videos.pull(video._id);
    await playlist.save();
    return res.status(200).json(new ApiResponse(200, playlist, "Video removed from playlist"));
});

const getPlaylistVideos = asyncHandler(async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.playlistId)) {
        throw new ApiError(400, "Invalid playlist id");
    }
    const playlist = await Playlist.findOne({
        _id: req.params.playlistId,
        owner: req.user._id,
    }).populate({
        path: "videos",
        populate: { path: "owner", select: "username fullName avatar" },
    });
    if (!playlist) throw new ApiError(404, "Playlist not found");
    return res.status(200).json(new ApiResponse(200, playlist.videos, "Playlist videos fetched"));
});

export {
    commentOnVideo,
    createPlaylist,
    createVideo,
    deleteVideo,
    deleteVideoComment,
    deleteWatchHistory,
    exploreVideos,
    getLikedVideos,
    getMyVideos,
    getPlaylistVideos,
    getUserPlaylists,
    getVideo,
    getVideoCommentLike,
    getVideoLike,
    getVideos,
    getWatchHistory,
    likeVideo,
    likeVideoComment,
    listVideoComments,
    playlistVideoAdd,
    recordWatchHistory,
    removeVideoFromPlaylist,
    unlikeVideo,
    unlikeVideoComment,
    updateVideo,
};
