import mongoose, { Schema } from "mongoose";

const likeSchema = new Schema({
    comment:{
        type : Schema.Types.ObjectId , 
        ref: "Comment"
    },
    video:{
        type : Schema.Types.ObjectId , 
        ref: "Video"
    }, 
    post:{
        type : Schema.Types.ObjectId,
        ref: "Post"
    },
    likedby: {
        type : Schema.Types.ObjectId , 
        ref: "User"
    },
    tweet:{
        type : Schema.Types.ObjectId , 
        ref: "Tweet"
    }
} , {timestamps: true})

likeSchema.index(
    { post: 1, likedby: 1 },
    {
        unique: true,
        partialFilterExpression: { post: { $exists: true }, likedby: { $exists: true } },
    }
);
likeSchema.index(
    { video: 1, likedby: 1 },
    {
        unique: true,
        partialFilterExpression: { video: { $exists: true }, likedby: { $exists: true } },
    }
);
likeSchema.index(
    { comment: 1, likedby: 1 },
    {
        unique: true,
        partialFilterExpression: { comment: { $exists: true }, likedby: { $exists: true } },
    }
);

export const  Like  = mongoose.model("Like" , likeSchema);