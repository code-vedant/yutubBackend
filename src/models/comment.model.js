import mongoose, { Schema } from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";

const commentSchema = new Schema({
    content: {
        type: String,
        required: true,
    },
    video: {
        type: Schema.Types.ObjectId,
        ref: "Video",
    },
    tweet:{
        type: Schema.Types.ObjectId,
        ref: "Tweet",
    },
    photo:{
        type: Schema.Types.ObjectId,
        ref: "Photo",
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
    },
},{timestamps: true})

commentSchema.plugin(mongooseAggregatePaginate)

commentSchema.index({ video: 1, createdAt: -1 });
commentSchema.index({ video: 1, createdAt: -1, _id: -1 });
commentSchema.index({ tweet: 1, createdAt: -1, _id: -1 });
commentSchema.index({ photo: 1, createdAt: -1, _id: -1 });
commentSchema.index({ tweet: 1, createdAt: -1 });
commentSchema.index({ photo: 1, createdAt: -1 });
commentSchema.index({ owner: 1, createdAt: -1 });

export const Comment = mongoose.model("Comment", commentSchema);