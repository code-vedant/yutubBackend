import mongoose, { Schema } from "mongoose";

const likeSchema = new Schema(
  {
    video: {
      type: Schema.Types.ObjectId,
      ref: "Video",
    },
    likedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
    },
    tweet: {
        type: Schema.Types.ObjectId,
        ref: "Tweet",
    },
    comment: {
        type: Schema.Types.ObjectId,
        ref: "Comment",
    },
    photo: {
      type: Schema.Types.ObjectId,
      ref: "Photo",
    }
  },
  { timestamps: true }
);

likeSchema.index({ likedBy: 1, video: 1 }, { unique: true, partialFilterExpression: { video: { $exists: true } } });
likeSchema.index({ likedBy: 1, tweet: 1 }, { unique: true, partialFilterExpression: { tweet: { $exists: true } } });
likeSchema.index({ likedBy: 1, comment: 1 }, { unique: true, partialFilterExpression: { comment: { $exists: true } } });
likeSchema.index({ likedBy: 1, photo: 1 }, { unique: true, partialFilterExpression: { photo: { $exists: true } } });
likeSchema.index({ video: 1 });
likeSchema.index({ tweet: 1 });
likeSchema.index({ comment: 1 });
likeSchema.index({ photo: 1 });

export const Like = mongoose.model("Like", likeSchema);
