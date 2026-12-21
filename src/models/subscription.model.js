import mongoose, { Schema } from "mongoose";


const subscriptionSchema  = new Schema({
    channel : {
        type : Schema.Types.ObjectId ,
        ref : "User",
        required: true,
    },
    subscriber : {
        type : Schema.Types.ObjectId ,
        ref : "User",
        required: true,
    }
} , {timestamps : true})

subscriptionSchema.index({ channel: 1, subscriber: 1 }, { unique: true });
subscriptionSchema.index({ channel: 1, createdAt: -1 });
subscriptionSchema.index({ subscriber: 1, createdAt: -1 });

export const Subscription = mongoose.model("Subscription" ,subscriptionSchema );