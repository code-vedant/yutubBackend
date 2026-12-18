import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import multer from "multer";
import connectDB from "./db/index.db.js";

import userRouter from "./routes/user.routes.js";
import healthcheckRouter from "./routes/healthcheck.routes.js";
import tweetRouter from "./routes/tweet.routes.js";
import subscriptionRouter from "./routes/subscription.routes.js";
import videoRouter from "./routes/video.routes.js";
import photoRouter from "./routes/photo.routes.js";
import commentRouter from "./routes/comment.routes.js";
import likeRouter from "./routes/like.routes.js";
import playlistRouter from "./routes/playlist.routes.js";
import collectionRouter from "./routes/collection.routes.js";
import dashboardRouter from "./routes/dashboard.routes.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

const configuredOrigins = (process.env.CORS_ORIGINS || [
  "https://yutubapp.netlify.app",
  "https://yutubapp.vercel.app",
  "http://localhost:5173",
  "http://localhost:5174",
].join(","))
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    // Allow server-to-server and local tooling requests without an Origin header.
    if (!origin || configuredOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS"));
  },
  methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  credentials: true,
  maxAge: 86400,
}));

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(express.static("public"));
app.use(cookieParser());

app.get("/", (_req, res) => res.json({ success: true, message: "Yutub API is running" }));
app.use("/api/v1/healthcheck", healthcheckRouter);
app.use("/api/v1/users", userRouter);
app.use("/api/v1/tweets", tweetRouter);
app.use("/api/v1/subscriptions", subscriptionRouter);
app.use("/api/v1/videos", videoRouter);
app.use("/api/v1/photos", photoRouter);
app.use("/api/v1/comments", commentRouter);
app.use("/api/v1/likes", likeRouter);
app.use("/api/v1/playlist", playlistRouter);
app.use("/api/v1/collection", collectionRouter);
app.use("/api/v1/dashboard", dashboardRouter);

app.use((_req, res) => {
  res.status(404).json({ success: false, message: "API route not found" });
});

// Centralised error response; Multer errors are translated into client-safe messages.
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  if (error instanceof multer.MulterError) {
    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({ success: false, message: error.message });
  }
  const status = error.statusCode || (error.message === "Origin is not allowed by CORS" ? 403 : 500);
  if (status >= 500) console.error("Unhandled API error:", error);
  return res.status(status).json({
    success: false,
    message: status >= 500 ? "Internal server error" : error.message,
  });
});

const startServer = async () => {
  await connectDB();
  const port = Number(process.env.PORT) || 8000;
  app.listen(port, () => console.log(`API listening on port ${port}`));
};

startServer().catch((error) => {
  console.error("Unable to start API:", error);
  process.exit(1);
});

export default app;
