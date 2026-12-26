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

## Social demo database seed

The repeatable MongoDB seeder creates 200 clearly marked demo accounts, 1,200 active posts, follows, likes, and comments using the existing schemas. The larger demo network allows some posts to receive hundreds of distinct, genuine `Like` records. Posts are paginated and read through the existing APIs; the frontend does not contain demo post fixtures.

Set `MONGODB_URI`, `SEED_OWNER_USERNAME`, and `DEMO_USER_PASSWORD` in the private `.env`. The owner account must already exist and must not be a demo account. Demo accounts share `DEMO_USER_PASSWORD` (minimum 12 characters). Validate the target and generated records first; dry-run performs database reads and schema validation but writes nothing:

```bash
npm run seed:social -- --dry-run
```

For a local database, confirm the write explicitly:

```bash
CONFIRM_SOCIAL_DEMO_SEED=yes npm run seed:social
```

The seeder never deletes records or updates existing accounts/posts. Stable IDs and natural-key upserts make reruns safe; conflicts with non-demo accounts or posts stop the run. MongoDB relationships are stored through `Subscription`, `Like`, and `Comment` records, so counts and social actions use the normal API behavior. The seed creates 200 users and 1,200 posts (about 4–8 posts per account) to support genuine high-like posts.

After a successful non-production run, the script writes local usernames, emails, and the shared password to `DEMO_CREDENTIALS.md` with restrictive file permissions. That file is Git-ignored; do not publish it. Production seeding is blocked by default. Only run it after review with both `CONFIRM_SOCIAL_DEMO_SEED=yes` and `ALLOW_SOCIAL_DEMO_SEED_IN_PRODUCTION=true`; the local plaintext credentials file is not written for production.

Run the generator tests without connecting to MongoDB:

```bash
npm test
```

## Demo CSV files for MongoDB import

The generator reads the configured owner ID from MongoDB but does not insert or update database records. It writes five CSV files (`users.csv`, `posts.csv`, `follows.csv`, `likes.csv`, and `comments.csv`) under `demo-import/`; password fields contain bcrypt hashes, not plaintext. Generate them with the same private `MONGODB_URI`, `SEED_OWNER_USERNAME`, and `DEMO_USER_PASSWORD` values used for local testing:

```bash
npm run generate:demo-csv
```

`SEED_OWNER_USERNAME` must be an existing account in the configured database. All demo accounts use the `DEMO_USER_PASSWORD` value (at least 12 characters); for example, `demo_maya_chen` is a demo username. Keep the password private and do not use it for production accounts.

Use the included Mongoose importer rather than `mongoimport`: CSV stores ObjectId references as strings, and the importer casts them to BSON ObjectIds and checks the owner and cross-file references. Run its dry run first; it verifies the CSVs and existing database records without writing documents. Set `CONFIRM_DEMO_CSV_IMPORT=yes` only for the actual import:

```bash
npm run import:demo-csv -- --dry-run
CONFIRM_DEMO_CSV_IMPORT=yes npm run import:demo-csv
```

The importer adds records without deleting data or overwriting existing documents. Stable demo IDs make repeated runs idempotent; conflicting existing user or post records stop the import. It verifies all files and relationships before writing and requires the referenced non-demo owner to exist. Generate and import against the same database. Imports are blocked when `NODE_ENV=production` unless `ALLOW_DEMO_CSV_IMPORT_IN_PRODUCTION=true` is also deliberately set. Do not publish the CSVs or credentials as production demo accounts.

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
| `GET` | `/` | Lists published videos with pagination. |
| `GET` | `/explore?q=...` | Searches video titles and descriptions; supports `page` and `limit`. |
| `GET` | `/liked-videos` | Lists videos liked by the authenticated user. |
| `GET` | `/mine` | Lists videos uploaded by the authenticated user. |
| `POST` | `/upload` | Creates a standalone video from multipart fields `video`, `title`, and `description`; optional `thumbnail`. Video files are limited to 100 MiB (104,857,600 bytes) and thumbnails to 10 MB. |
| `GET` | `/:videoId` | Fetches video details and engagement state. |
| `PATCH` | `/:videoId` | Updates the title and/or description of a video owned by the caller. |
| `DELETE` | `/:videoId` | Permanently deletes an owned video, its comments and likes, and playlist/watch-history references. The response flags incomplete Cloudinary cleanup. |
| `GET` | `/watch-history` | Fetches the user's watch history. |
| `PUT` | `/watch-history/:videoId` | Records a video in watch history and increments its view count. |
| `DELETE` | `/watch-history` | Clears the user's watch history. |
| `GET` | `/:videoId/comments` | Lists paginated video comments and like state. |
| `POST` | `/:videoId/comments` | Adds a comment; JSON body: `{ "content": "..." }`. |
| `DELETE` | `/comments/:commentId` | Deletes a video comment owned by the caller. |
| `GET`, `PUT`, `DELETE` | `/videos/:videoId/like` | Reads, adds, or removes the caller's video like. The extra `videos` segment is part of the current route. |
| `GET`, `PUT`, `DELETE` | `/comments/:commentId/like` | Reads, adds, or removes the caller's comment like. |
| `GET` | `/playlists` | Lists the user's playlists. |
| `POST` | `/playlists` | Creates a playlist from `playlistName` and `description`. |
| `GET` | `/playlists/:playlistId/videos` | Lists videos in a playlist. |
| `POST` | `/playlists/:playlistId/videos/:videoId` | Adds a video to a playlist owned by the caller. |
| `DELETE` | `/playlists/:playlistId/videos/:videoId` | Removes a video from a playlist owned by the caller. |

Standalone video records use the `Video` model and are separate from video attachments on blog posts. Blog-post media continues to use the `/posts` endpoints above.

## Project layout

- `src/app.js` — Express middleware, CORS, error handling, and API route mounts.
- `src/index.js` — environment loading, MongoDB startup, and HTTP server.
- `src/db/` — Mongoose connection.
- `src/models/` — user, post, video, playlist, comment, like, and subscription schemas. Likes and follows have compound unique indexes to prevent duplicates.
- `src/controllers/` — request handling and persistence logic.
- `src/routes/` — API route definitions.
- `src/middlewares/` — JWT authentication and Multer upload configuration.
- `src/utils/` — API responses/errors, async handler, Cloudinary upload/deletion helpers, pagination, and post engagement aggregation.

## Current limitations

- Standalone video editing currently changes its title and description; replacing the original video or thumbnail is not supported.
- Uploading media requires valid Cloudinary credentials and an account that permits the selected file size, format, and dimensions. Check the Cloudinary environment's media limits and the hosting service's request and disk capacity for the effective deployment limits.
