import mongoose, { Schema }  from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";

const commentSchema = new Schema({
    content:{
        type : String , 
        required : true
    },
    video:{
        type : Schema.Types.ObjectId ,
        ref: "Video"
    },
    vedio:{
        type : Schema.Types.ObjectId , 
        ref: "Video"
    },
    post:{
        type : Schema.Types.ObjectId,
        ref: "Post"
    },
    seedKey:{
        type: String,
        trim: true,
    },
    owner:{
        type : Schema.Types.ObjectId,
        ref :"User"
    }
} , {timestamps: true});

commentSchema.plugin(mongooseAggregatePaginate)
commentSchema.index({ post: 1, createdAt: -1 });
commentSchema.index({ seedKey: 1 }, { unique: true, sparse: true });

export const Comment = mongoose.model("Comment" , commentSchema)