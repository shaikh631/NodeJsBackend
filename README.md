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

## Local demo data

The repeatable seed adds 18 clearly labeled `demo_` accounts, 3-5 active posts per account, follow relationships with the selected owner account, and persistent likes and comments. Demo passwords are supplied through a private local environment variable and are hashed by the existing user model; the script never prints them. Demo emails use the reserved `.invalid` domain. Existing accounts and posts are never updated or deleted; seeded records are only inserted when their stable identifiers are absent.

Set these values in the private backend `.env` for local testing:

```env
SEED_OWNER_USERNAME=your_existing_username
DEMO_USER_PASSWORD=choose_a_local_only_password_at_least_12_chars
CONFIRM_DEMO_SEED=yes
```

Preview the planned data without connecting to MongoDB, then run the seed against your local database:

```bash
npm run seed:demo -- --dry-run
npm run seed:demo
```

All demo accounts use the `DEMO_USER_PASSWORD` value. For example, `demo_maya_chen` is the username for Maya's profile; use only the password you set in your private local environment. Re-running the seed does not reset existing demo passwords. Never commit the password or publish it for production accounts. The seed refuses to run when `NODE_ENV=production` unless `ALLOW_DEMO_SEED_IN_PRODUCTION=true` is explicitly set; production seeding is not recommended. The selected owner account must already exist. Image, avatar, cover, and video URLs are seeded from verified Random User, Unsplash, and Cloudinary demo assets.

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
| `POST` | `/login` | No | JSON body with `email` or `username`, and `password`. Sets auth cookies. |
| `POST` | `/logout` | Yes | Clears the auth cookies and refresh token. |
| `POST` | `/refresh-token` | Refresh token | Refreshes the access token using the refresh cookie or a `refreshToken` body field. |
| `POST` | `/change-password` | Yes | JSON fields: `OldPassword`, `NewPassword`, `ConfirmPassword`. |
| `GET` | `/current-user` | Yes | Returns the authenticated user. |
| `PATCH` | `/update-account` | Yes | JSON fields: `fullName`, `email`, and/or `bio`. |
| `PATCH` | `/update-avatar` | Yes | Multipart field: `avatar`. |
| `PATCH` | `/update-coverImage` | Yes | Multipart field: `coverImage`. |
| `GET` | `/search?q=...` | No | Searches public usernames and full names; supports `page` and `limit`. |
| `GET` | `/c/:username` | Optional | Returns public profile information and post/follower/following counts. |
| `GET` | `/c/:username/posts` | Optional | Returns a paginated profile post grid; owners also see their drafts. |
| `GET` | `/c/:username/followers` | Optional | Returns a paginated follower list. |
| `GET` | `/c/:username/following` | Optional | Returns a paginated following list. |
| `PUT` | `/c/:username/follow` | Yes | Follows a user; repeated requests do not create duplicate subscriptions. |
| `DELETE` | `/c/:username/follow` | Yes | Unfollows a user. |
| `DELETE` | `/delete-account` | Yes | Deletes the authenticated user. |

## Blog post endpoints

Base path: `/api/v1/posts`

| Method | Path | Auth | Details |
| --- | --- | --- | --- |
| `GET` | `/` | Optional | Lists active posts with pagination and like/comment/view counts. |
| `GET` | `/mine` | Yes | Lists the authenticated user's posts, including drafts, with pagination. |
| `GET` | `/manage/:slug` | Yes | Fetches the authenticated user's post for editing. |
| `GET` | `/:slug` | Optional | Fetches an active post; its owner may also fetch their own draft. |
| `POST` | `/` | Yes | Creates a post with multipart fields `title`, `slug`, `content`, and optional `status` (`active` or `inactive`). Upload `featuredImage`, `video`, or both. |
| `PATCH` | `/:slug` | Yes | Updates a post owned by the caller. Send `featuredImage`, `video`, or both to replace media; existing media is retained when no replacement is sent. Set `removeImage=true` or `removeVideo=true` to remove existing media. At least one media item must remain. |
| `DELETE` | `/:slug` | Yes | Deletes a post owned by the caller. |
| `PUT` | `/:slug/like` | Yes | Likes a post; duplicate likes are prevented by a unique database index. |
| `DELETE` | `/:slug/like` | Yes | Removes the authenticated user's like. |
| `GET` | `/:slug/comments` | Optional | Returns paginated comments with author information. |
| `POST` | `/:slug/comments` | Yes | Adds a comment to a post. |
| `PATCH` | `/comments/:commentId` | Yes | Edits a comment owned by the caller. |
| `DELETE` | `/comments/:commentId` | Yes | Deletes a comment owned by the caller. |

Each post must have at least one media item and may have a photo, a video, or both. Post detail views increment the persistent view count. Like counts and comment counts are queried from MongoDB. Post lists and comments use page/limit pagination.

The application does not impose file-size or dimension limits for media. Files larger than Cloudinary's 100 MB single-request threshold use chunked uploads. Cloudinary account-level asset-size and pixel limits still apply, as may Render request, temporary-disk, or timeout limits for very large uploads.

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
- `src/models/` — user, post, video, playlist, comment, like, and subscription schemas. Likes and follows have compound unique indexes to prevent duplicates.
- `src/controllers/` — request handling and persistence logic.
- `src/routes/` — API route definitions.
- `src/middlewares/` — JWT authentication and Multer upload configuration.
- `src/utils/` — API responses/errors, async handler, Cloudinary uploads, pagination, and post engagement aggregation.

## Current limitations

- The package exposes a development script (`npm run dev`) but no automated test script.
- Video upload is supported as a blog-post attachment; standalone video-record creation is not implemented.
- Uploading media requires valid Cloudinary credentials and an account that permits the selected file size, format, and dimensions. Check the Cloudinary environment's media limits and the Render service's request and disk capacity for the effective deployment limits.
