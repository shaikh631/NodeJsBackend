import mongoose, { Schema } from "mongoose";

const postSchema = new Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        content: {
            type: String,
            required: true,
        },
        views: {
            type: Number,
            default: 0,
            min: 0,
        },
        featuredImage: {
            type: String,
        },
        videoUrl: {
            type: String,
            trim: true,
        },
        status: {
            type: String,
            enum: ["active", "inactive"],
            default: "active",
        },
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    { timestamps: true }
);

postSchema.index({ status: 1, createdAt: -1 });
postSchema.index({ owner: 1, status: 1, createdAt: -1 });

postSchema.pre("validate", function () {
    if (!this.featuredImage && !this.videoUrl) {
        this.invalidate("featuredImage", "A post must have at least an image or a video");
    }
});

export const Post = mongoose.model("Post", postSchema);
