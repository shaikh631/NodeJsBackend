import express from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors';

const app = express();

app.use(cors({
    origin: process.env.CORS_ORIGIN
        ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim().replace(/\/+$/, ""))
        : "http://localhost:5173",
    credentials : true
}))

app.use(express.json({ limit: "16kb" }))
app.use(express.urlencoded({ extended: true, limit: "16kb" }))
app.use(express.static('public'))
app.use(cookieParser())

// Health Check Routes

app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Vynzo Backend is running successfully!"
    });
});

app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Server is healthy",
        timestamp: new Date()
    });
});


// routes
import userRoutes from './routes/user.routes.js'
import videoRoutes from './routes/video.routes.js'
import postRoutes from './routes/post.routes.js'

app.use('/api/v1/users' , userRoutes);
app.use('/api/v1/videos' , videoRoutes);
app.use('/api/v1/posts', postRoutes);

app.use((error, req, res, next) => {
    const statusCode = error.statusCode || (error.code === "LIMIT_FILE_SIZE" ? 400 : 500);

    res.status(statusCode).json({
        success: false,
        message: error.code === "LIMIT_FILE_SIZE"
            ? error.field === "video"
                ? "Video file must be 100 MB or smaller (104,857,600 bytes)"
                : "Uploaded file exceeds the upload size limit"
            : error.message || 'Internal Server Error',
        errors: error.error || []
    });
});

export {app} 


