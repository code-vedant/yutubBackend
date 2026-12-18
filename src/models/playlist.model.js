import mongoose, { Schema } from "mongoose";


const playlistSchema = new Schema({
    name: {
        type: String,
        required: true,
    },
    description:  {
        type: String,
        required: true,
    },
    videos: [{
            type: Schema.Types.ObjectId,
            ref: "Video",
    }],
    owner: {
        type: Schema.Types.ObjectId,
        ref: "User",
        required: true,
    }
},{timestamps:true})


playlistSchema.index({ owner: 1, updatedAt: -1 });

export const Playlist = mongoose.model("Playlist", playlistSchema);