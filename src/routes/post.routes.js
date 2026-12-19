import { Router } from "express";
import { createPost, deletePost, getMyPosts, getPost, getPostForEdit, getPosts, updatePost } from "../controllers/post.controller.js";
import { OptionalJWT, VerifyJWT } from "../middlewares/auth.middleware.js";
import { uploadPostMedia } from "../middlewares/multer.js";

const router = Router();

router.route("/").get(getPosts).post(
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

export default router;
