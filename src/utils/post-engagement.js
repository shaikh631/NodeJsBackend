import { Comment } from "../models/comment.module.js";
import { Like } from "../models/like.module.js";

export async function addPostEngagement(posts, viewerId) {
    if (posts.length === 0) return posts;

    const postIds = posts.map((post) => post._id);
    const viewerMatch = viewerId
        ? { $sum: { $cond: [{ $eq: ["$likedby", viewerId] }, 1, 0] } }
        : { $sum: 0 };

    const [likes, comments] = await Promise.all([
        Like.aggregate([
            { $match: { post: { $in: postIds } } },
            {
                $group: {
                    _id: "$post",
                    count: { $sum: 1 },
                    viewerLiked: viewerMatch,
                },
            },
        ]),
        Comment.aggregate([
            { $match: { post: { $in: postIds } } },
            { $group: { _id: "$post", count: { $sum: 1 } } },
        ]),
    ]);

    const likesByPost = new Map(likes.map((entry) => [entry._id.toString(), entry]));
    const commentsByPost = new Map(comments.map((entry) => [entry._id.toString(), entry.count]));

    return posts.map((post) => {
        const key = post._id.toString();
        const likeData = likesByPost.get(key);
        return {
            ...post,
            likesCount: likeData?.count ?? 0,
            commentsCount: commentsByPost.get(key) ?? 0,
            likedByViewer: Boolean(likeData?.viewerLiked),
        };
    });
}
