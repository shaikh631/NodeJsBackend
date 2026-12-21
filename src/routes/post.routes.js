import { Router } from "express";
import { createPost, deletePost, getMyPosts, getPost, getPostForEdit, getPosts, updatePost } from "../controllers/post.controller.js";
import { OptionalJWT, VerifyJWT } from "../middlewares/auth.middleware.js";
import { uploadPostMedia } from "../middlewares/multer.js";
import {
    createPostComment,
    deletePostComment,
    likePost,
    listPostComments,
    unlikePost,
    updatePostComment,
} from "../controllers/post-interaction.controller.js";

const router = Router();

router.route("/").get(OptionalJWT, getPosts).post(
    VerifyJWT,
    uploadPostMedia.fields([
        { name: "featuredImage", maxCount: 1 },
        { name: "video", maxCount: 1 },
    ]),
    createPost
);
router.route("/mine").get(VerifyJWT, getMyPosts);
router.route("/manage/:slug").get(VerifyJWT, getPostForEdit);
router.route("/:slug")
    .get(OptionalJWT, getPost)
    .patch(VerifyJWT, uploadPostMedia.fields([
        { name: "featuredImage", maxCount: 1 },
        { name: "video", maxCount: 1 },
    ]), updatePost)
    .delete(VerifyJWT, deletePost);

router.route("/:slug/like")
    .put(VerifyJWT, likePost)
    .delete(VerifyJWT, unlikePost);
router.route("/:slug/comments")
    .get(OptionalJWT, listPostComments)
    .post(VerifyJWT, createPostComment);
router.route("/comments/:commentId")
    .patch(VerifyJWT, updatePostComment)
    .delete(VerifyJWT, deletePostComment);

export default router;
