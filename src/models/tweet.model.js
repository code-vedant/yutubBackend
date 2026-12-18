import mongoose, { Schema } from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";

const tweetSchema = new Schema({
    content: {
        type: String,
        required: true,
    },
    images: {
        type: [String],
        default: [],
    },
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
    },
},{timestamps: true});

tweetSchema.plugin(mongooseAggregatePaginate)

tweetSchema.index({ createdAt: -1 });
tweetSchema.index({ createdAt: -1, _id: -1 });
tweetSchema.index({ owner: 1, createdAt: -1 });

export const Tweet = mongoose.model("Tweet", tweetSchema);