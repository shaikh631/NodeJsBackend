# MegaBlog Backend

Express 5 REST API for MegaBlog. It uses MongoDB through Mongoose, JWT authentication, Multer for multipart uploads, and Cloudinary for image and video storage.

## Requirements

- Node.js and npm
- MongoDB connection string
- Cloudinary account credentials for profile images, post images, and post videos

## Setup

From this directory:

```bash
npm install
```

Create a private `.env` file in `Backend-node.js/` and configure the variables required by the server: `PORT`, `NODE_ENV`, `CORS_ORIGIN`, `MONGODB_URI`, the access/refresh token secrets and expiries, and the Cloudinary configuration. Supply credential values through your private environment; do not put them in this README or commit them.

`MONGODB_URI` is used as the MongoDB host/base URI. The database name `Vedio` is appended by the backend in [`src/constants.js`](src/constants.js). `CORS_ORIGIN` may contain multiple comma-separated origins.

Start the development server:

```bash
npm run dev
```

The server connects to MongoDB before listening on `PORT` (default `8000`). Locally, use `PORT=8000` and allow your Vite origin (normally `http://localhost:5173`) in `CORS_ORIGIN`. Set `VITE_API_BASE_URL=http://localhost:8000/api/v1` in `../Frontend-React/.env.local`.

For the deployed frontend at `https://mega-blog-ten-gamma.vercel.app`, set the Render service's `CORS_ORIGIN` environment variable to `https://mega-blog-ten-gamma.vercel.app` (no trailing slash) and `NODE_ENV=production`, then redeploy the service. Production auth cookies require HTTPS and use `SameSite=None` so browsers can send them between Vercel and Render. The Vercel project may set `VITE_API_BASE_URL` to the backend origin (`https://vynzo.onrender.com`) or the versioned API base (`https://vynzo.onrender.com/api/v1`); the frontend adds `/api/v1` when it is not already present. Redeploy Vercel after changing frontend code or its environment.

## API conventions

All routes are prefixed with `/api/v1`. Successful API responses use this shape:

```json
{
  "statusCode": 200,
  "data": {},
  "message": "Success",
  "success": true
}
```

Errors return `success: false`, a `message`, and an `errors` array. Authentication uses HTTP-only `accesstoken` and `refreshtoken` cookies; protected endpoints also accept `Authorization: Bearer <access-token>`. Browser requests that use cookies must include credentials.

## User and authentication endpoints

Base path: `/api/v1/users`

| Method | Path | Auth | Details |
| --- | --- | --- | --- |
| `POST` | `/register` | No | Multipart fields: `fullName`, `username`, `email`, `password`, required `avatar`; optional `coverImage`. |
| `POST` | `/login` | No | JSON body with `email` or `username`, and `password`. Sets auth cookies. |po
| `POST` | `/logout` | Yes | Clears the auth cookies and refresh token. |
| `POST` | `/refresh-token` | Refresh token | Refreshes the access token using the refresh cookie or a `refreshToken` body field. |
| `POST` | `/change-password` | Yes | JSON fields: `OldPassword`, `NewPassword`, `ConfirmPassword`. |
| `GET` | `/current-user` | Yes | Returns the authenticated user. |
| `PATCH` | `/update-account` | Yes | JSON fields: `fullName` and/or `email`. |
| `PATCH` | `/update-avatar` | Yes | Multipart field: `avatar`. |
| `PATCH` | `/update-coverImage` | Yes | Multipart field: `coverImage`. |
| `GET` | `/c/:username` | Yes | Returns the user channel profile. |
| `DELETE` | `/delete-account` | Yes | Deletes the authenticated user. |

## Blog post endpoints

Base path: `/api/v1/posts`

| Method | Path | Auth | Details |
| --- | --- | --- | --- |
| `GET` | `/` | No | Lists active posts. |
| `GET` | `/mine` | Yes | Lists the authenticated user's posts, including drafts. |
| `GET` | `/manage/:slug` | Yes | Fetches the authenticated user's post for editing. |
| `GET` | `/:slug` | Optional | Fetches an active post; its owner may also fetch their own draft. |
| `POST` | `/` | Yes | Creates a post with multipart fields `title`, `slug`, `content`, and optional `status` (`active` or `inactive`). Upload `featuredImage`, `video`, or both. |
| `PATCH` | `/:slug` | Yes | Updates a post owned by the caller. Send `featuredImage`, `video`, or both to replace media; existing media is retained when no replacement is sent. Set `removeImage=true` or `removeVideo=true` to remove existing media. At least one media item must remain. |
| `DELETE` | `/:slug` | Yes | Deletes a post owned by the caller. |

Each post must have at least one media item and may have a photo, a video, or both. The application does not impose file-size or dimension limits. Files larger than Cloudinary's 100 MB single-request threshold use chunked uploads. Cloudinary plan-specific asset-size and pixel limits still apply; Render request, temporary-disk, or timeout limits may also affect very large uploads.

## Video, playlist, and watch-history endpoints

Base path: `/api/v1/videos`. All these routes require authentication.

| Method | Path | Details |
| --- | --- | --- |
| `GET` | `/watch-history` | Fetches the user's watch history. |
| `DELETE` | `/watch-history` | Clears the user's watch history. |
| `POST` | `/:videoId/comments` | Adds a comment; JSON body: `{ "content": "..." }`. |
| `POST` | `/videos/:videoId/like` | Adds a like to a video. |
| `POST` | `/comments/:commentId/like` | Adds a like to a comment. |
| `GET` | `/playlists` | Lists the user's playlists. |
| `GET` | `/playlists/:playlistId/videos` | Lists videos in a playlist. |
| `POST` | `/playlists/:playlistId/videos/:videoId` | Adds a video to a playlist owned by the caller. |
| `DELETE` | `/playlists/:playlistId/videos/:videoId` | Removes a video from a playlist owned by the caller. |

The `Video` database model exists, but this route set does not currently provide a video-record upload/create endpoint. Video attachments to blog posts use the `/posts` endpoints above.

## Project layout

- `src/app.js` — Express middleware, CORS, error handling, and API route mounts.
- `src/index.js` — environment loading, MongoDB startup, and HTTP server.
- `src/db/` — Mongoose connection.
- `src/models/` — user, post, video, playlist, comment, like, and subscription schemas.
- `src/controllers/` — request handling and persistence logic.
- `src/routes/` — API route definitions.
- `src/middlewares/` — JWT authentication and Multer upload configuration.
- `src/utils/` — API responses/errors, async handler, and Cloudinary uploads.

## Current limitations

- The package exposes a development script (`npm run dev`) but no automated test script.
- Video upload is supported as a blog-post attachment; standalone video-record creation is not implemented.
- Uploading media requires valid Cloudinary credentials and an account that permits the selected file size, format, and dimensions. Check the Cloudinary environment's media limits and the Render service's request and disk capacity for the effective deployment limits.
