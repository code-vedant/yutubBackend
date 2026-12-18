import { Schema, model } from "mongoose";
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2";

const photoSchema = new Schema(
    {
        photoFile: {
            type: String,
            required: true,
        },
        title: {
            type: String,
            required: true,
        },
        description: {
            type: String,
            required: true,
        },
        likes: {
            type: Number,
            default: 0,
        },
        isPublished: {
            type: Boolean,
            default: true,
        },
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
            required: true,
        }
    }
,{
    timestamps: true,
})

photoSchema.plugin(mongooseAggregatePaginate)

photoSchema.index({ isPublished: 1, createdAt: -1 });
photoSchema.index({ isPublished: 1, createdAt: -1, _id: -1 });
photoSchema.index({ owner: 1, createdAt: -1 });

const Photo = model("Photo", photoSchema);

export default Photo;