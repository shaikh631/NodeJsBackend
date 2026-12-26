import { Router } from "express";
import { VerifyJWT } from "../middlewares/auth.middleware.js";
import { uploadVideo } from "../middlewares/multer.js";
import {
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
} from "../controllers/video.controller.js";

const router = Router();

router.use(VerifyJWT);

router.route('/watch-history')
    .get(getWatchHistory)
    .delete(deleteWatchHistory);
router.route('/watch-history/:videoId').put(recordWatchHistory);

router.route('/').get(getVideos);
router.route('/mine').get(getMyVideos);
router.route('/upload').post(
    uploadVideo.fields([
        { name: "video", maxCount: 1 },
        { name: "thumbnail", maxCount: 1 },
    ]),
    createVideo
);
router.route('/explore').get(exploreVideos);
router.route('/liked-videos').get(getLikedVideos);

router.route('/:videoId/comments')
    .get(listVideoComments)
    .post(commentOnVideo);
router.route('/comments/:commentId').delete(deleteVideoComment);
router.route('/videos/:videoId/like')
    .get(getVideoLike)
    .post(likeVideo)
    .put(likeVideo)
    .delete(unlikeVideo);
router.route('/comments/:commentId/like')
    .get(getVideoCommentLike)
    .post(likeVideoComment)
    .put(likeVideoComment)
    .delete(unlikeVideoComment);

router.route('/playlists')
    .get(getUserPlaylists)
    .post(createPlaylist);
router.route('/playlists/:playlistId/videos').get(getPlaylistVideos);
router.route('/playlists/:playlistId/videos/:videoId')
    .post(playlistVideoAdd)
    .delete(removeVideoFromPlaylist);
router.route('/:videoId')
    .get(getVideo)
    .patch(updateVideo)
    .delete(deleteVideo);

export default router;