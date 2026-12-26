import assert from "node:assert/strict";
import test from "node:test";
import { Comment } from "../src/models/comment.module.js";
import { Playlist } from "../src/models/playlist.module.js";
import { Like } from "../src/models/like.module.js";
import { User } from "../src/models/user.model.js";
import { Video } from "../src/models/video.model.js";
import {
    createPlaylist,
    createVideo,
    deleteVideo,
    getMyVideos,
    getWatchHistory,
    likeVideo,
    recordWatchHistory,
    updateVideo,
    unlikeVideo,
} from "../src/controllers/video.controller.js";
import { getCloudinaryPublicId } from "../src/utils/cloudinary.js";

function invoke(handler, req) {
    return new Promise((resolve, reject) => {
        const res = {
            statusCode: 200,
            status(code) {
                this.statusCode = code;
                return this;
            },
            json(payload) {
                resolve({ statusCode: this.statusCode, payload });
                return this;
            },
        };

        handler(req, res, reject);
    });
}

function replaceMethod(model, method, replacement) {
    const original = model[method];
    model[method] = replacement;
    return () => {
        model[method] = original;
    };
}

test("video upload rejects requests without the required video file", async () => {
    const error = await new Promise((resolve) => {
        createVideo(
            { body: { title: "Video", description: "Description" }, files: {} },
            { status: () => ({ json: () => resolve(null) }) },
            resolve
        );
    });

    assert.equal(error.statusCode, 400);
    assert.equal(error.message, "A video file is required");
});

test("video upload rejects files above Cloudinary's 100 MiB limit before uploading", async () => {
    const error = await new Promise((resolve) => {
        createVideo(
            {
                body: { title: "Video", description: "Description" },
                files: {
                    video: [{
                        path: "/tmp/nonexistent-video-test",
                        size: 100 * 1024 * 1024 + 1,
                        mimetype: "video/mp4",
                    }],
                },
            },
            { status: () => ({ json: () => resolve(null) }) },
            resolve
        );
    });

    assert.equal(error.statusCode, 400);
    assert.equal(error.message, "Video file must be 100 MB or smaller (104,857,600 bytes)");
});

test("video thumbnail is optional in the video schema", async () => {
    const video = new Video({
        videoFile: "https://res.cloudinary.com/demo/video/upload/video.mp4",
        title: "Video",
        description: "Description",
        duration: 1,
    });
    assert.equal(await video.validate(), undefined);
});

test("video asset URLs resolve to Cloudinary public IDs without file extensions", () => {
    const originalCloudName = process.env.CLOUDINARY_NAME;
    process.env.CLOUDINARY_NAME = "demo-cloud";
    try {
        assert.equal(
            getCloudinaryPublicId(
                "https://res.cloudinary.com/demo-cloud/video/upload/v1700000000/videos/demo-clip.mp4",
                "video"
            ),
            "videos/demo-clip"
        );
        assert.equal(
            getCloudinaryPublicId(
                "https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/thumbnails/demo.jpg",
                "image"
            ),
            "thumbnails/demo"
        );
        assert.equal(getCloudinaryPublicId("https://example.com/video.mp4", "video"), null);
    } finally {
        if (originalCloudName === undefined) delete process.env.CLOUDINARY_NAME;
        else process.env.CLOUDINARY_NAME = originalCloudName;
    }
});

test("my videos are filtered by the authenticated owner and paginated", async () => {
    const ownerId = "507f1f77bcf86cd799439012";
    const video = { _id: "507f1f77bcf86cd799439011" };
    const restoreFind = replaceMethod(Video, "find", (filter) => {
        assert.deepEqual(filter, { owner: ownerId });
        const query = {
            select(fields) {
                assert.equal(fields, "-videoPublicId -thumbnailPublicId");
                return this;
            },
            sort: () => query,
            skip: () => query,
            limit: () => query,
            lean: async () => [video],
        };
        return query;
    });
    const restoreCount = replaceMethod(Video, "countDocuments", async () => 1);

    try {
        const response = await invoke(getMyVideos, {
            query: { page: "1", limit: "12" },
            user: { _id: ownerId },
        });
        assert.equal(response.statusCode, 200);
        assert.deepEqual(response.payload.data.items, [video]);
        assert.equal(response.payload.data.pagination.total, 1);
    } finally {
        restoreFind();
        restoreCount();
    }
});

test("video owners can update metadata and private Cloudinary IDs are omitted", async () => {
    const videoId = "507f1f77bcf86cd799439011";
    const ownerId = "507f1f77bcf86cd799439012";
    const video = {
        _id: videoId,
        owner: ownerId,
        title: "Old title",
        description: "Old description",
        videoPublicId: "videos/private-id",
        save: async () => {},
        populate: async () => {},
        toObject() {
            return { ...this };
        },
    };
    const restore = replaceMethod(Video, "findOne", async (filter) => {
        assert.deepEqual(filter, { _id: videoId, owner: ownerId });
        return video;
    });

    try {
        const response = await invoke(updateVideo, {
            params: { videoId },
            body: { title: "  Updated title  ", description: "  Updated description  " },
            user: { _id: ownerId },
        });
        assert.equal(response.statusCode, 200);
        assert.equal(response.payload.data.title, "Updated title");
        assert.equal(response.payload.data.description, "Updated description");
        assert.equal("videoPublicId" in response.payload.data, false);
    } finally {
        restore();
    }
});

test("video deletion is owner-only and removes associated database references", async () => {
    const videoId = "507f1f77bcf86cd799439011";
    const ownerId = "507f1f77bcf86cd799439012";
    let query;
    const video = {
        _id: videoId,
        videoFile: "not-a-cloudinary-url",
        thumbnail: "not-a-cloudinary-url",
        deleteOne: async () => {},
    };
    const restoreVideo = replaceMethod(Video, "findOne", (filter) => {
        query = filter;
        return { select: async () => video };
    });
    const restoreCommentsFind = replaceMethod(Comment, "find", () => ({
        select: () => ({ lean: async () => [{ _id: "507f1f77bcf86cd799439013" }] }),
    }));
    let likesDeleted = false;
    let userHistoryCleared = false;
    let playlistVideosCleared = false;
    let commentsDeleted = false;
    const restoreLikes = replaceMethod(Like, "deleteMany", async (filter) => {
        assert.deepEqual(filter, {
            $or: [
                { video: videoId },
                { comment: { $in: ["507f1f77bcf86cd799439013"] } },
            ],
        });
        likesDeleted = true;
    });
    const restoreUsers = replaceMethod(User, "updateMany", async () => {
        userHistoryCleared = true;
    });
    const restorePlaylists = replaceMethod(Playlist, "updateMany", async () => {
        playlistVideosCleared = true;
    });
    const restoreCommentDelete = replaceMethod(Comment, "deleteMany", async () => {
        commentsDeleted = true;
    });

    try {
        const response = await invoke(deleteVideo, {
            params: { videoId },
            user: { _id: ownerId },
        });
        assert.deepEqual(query, { _id: videoId, owner: ownerId });
        assert.equal(response.statusCode, 200);
        assert.equal(response.payload.data.mediaCleanupWarning, true);
        assert.equal(likesDeleted, true);
        assert.equal(userHistoryCleared, true);
        assert.equal(playlistVideosCleared, true);
        assert.equal(commentsDeleted, true);
    } finally {
        restoreVideo();
        restoreCommentsFind();
        restoreLikes();
        restoreUsers();
        restorePlaylists();
        restoreCommentDelete();
    }
});

test("watch history populates Video and owner using model references and returns an array", async () => {
    const video = { _id: "507f1f77bcf86cd799439011" };
    const user = { watchHistory: [video, null] };
    let populateOptions;
    const restore = replaceMethod(User, "findById", () => ({
        select: (fields) => {
            assert.equal(fields, "watchHistory");
            return {
                populate: (options) => {
                    populateOptions = options;
                    return Promise.resolve(user);
                },
            };
        },
    }));

    try {
        const response = await invoke(getWatchHistory, { user: { _id: "user-id" } });
        assert.equal(response.statusCode, 200);
        assert.equal(response.payload.success, true);
        assert.deepEqual(response.payload.data, [video]);
        assert.equal(populateOptions.path, "watchHistory");
        assert.equal(populateOptions.populate.path, "owner");
    } finally {
        restore();
    }
});

test("playing a video moves it to the beginning of watch history", async () => {
    const videoId = "507f1f77bcf86cd799439011";
    const userId = "507f1f77bcf86cd799439012";
    const olderVideoId = "507f1f77bcf86cd799439013";
    const history = [olderVideoId, videoId];
    history.pull = function (id) {
        const index = this.indexOf(id);
        if (index !== -1) this.splice(index, 1);
    };
    const user = {
        watchHistory: history,
        save: async () => {},
    };
    const restoreVideo = replaceMethod(Video, "findById", () => ({
        select: () => Promise.resolve({ _id: videoId }),
    }));
    let viewsIncremented = false;
    const restoreViews = replaceMethod(Video, "updateOne", async (filter, update) => {
        assert.equal(filter._id, videoId);
        assert.equal(update.$inc.views, 1);
        viewsIncremented = true;
    });
    const restoreUser = replaceMethod(User, "findById", async () => user);

    try {
        const response = await invoke(recordWatchHistory, {
            params: { videoId },
            user: { _id: userId },
        });
        assert.equal(response.statusCode, 200);
        assert.deepEqual([...user.watchHistory], [videoId, olderVideoId]);
        assert.equal(viewsIncremented, true);
    } finally {
        restoreVideo();
        restoreViews();
        restoreUser();
    }
});

test("video likes are idempotent and unlike returns the updated state", async () => {
    const videoId = "507f1f77bcf86cd799439011";
    const userId = "507f1f77bcf86cd799439012";
    let liked = false;
    const restoreVideo = replaceMethod(Video, "findById", () => ({
        select: () => Promise.resolve({ _id: videoId }),
    }));
    const restoreUpdate = replaceMethod(Like, "updateOne", async () => {
        liked = true;
    });
    const restoreCount = replaceMethod(Like, "countDocuments", async () => Number(liked));
    const restoreExists = replaceMethod(Like, "exists", async () => liked);
    const restoreDelete = replaceMethod(Like, "deleteOne", async () => {
        liked = false;
    });

    try {
        const request = { params: { videoId }, user: { _id: userId } };
        const likedResponse = await invoke(likeVideo, request);
        assert.deepEqual(likedResponse.payload.data, { likesCount: 1, likedByViewer: true });

        const unlikedResponse = await invoke(unlikeVideo, request);
        assert.deepEqual(unlikedResponse.payload.data, { likesCount: 0, likedByViewer: false });
    } finally {
        restoreVideo();
        restoreUpdate();
        restoreCount();
        restoreExists();
        restoreDelete();
    }
});

test("playlist creation stores the authenticated owner and rejects blank fields", async () => {
    const ownerId = "507f1f77bcf86cd799439011";
    let createdPlaylist;
    const restore = replaceMethod(Playlist, "create", async (fields) => {
        createdPlaylist = fields;
        return fields;
    });

    try {
        const response = await invoke(createPlaylist, {
            body: { playlistName: "  Watch later ", description: "  Videos to view " },
            user: { _id: ownerId },
        });
        assert.equal(response.statusCode, 201);
        assert.deepEqual(createdPlaylist, {
            playlistName: "Watch later",
            description: "Videos to view",
            owner: ownerId,
        });

        const error = await new Promise((resolve) => {
            createPlaylist(
                { body: { playlistName: " ", description: "desc" }, user: { _id: ownerId } },
                { status: () => ({ json: () => resolve(null) }) },
                resolve
            );
        });
        assert.equal(error.statusCode, 400);
    } finally {
        restore();
    }
});
