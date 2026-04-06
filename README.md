# NovaNews — Backend

The Express.js REST API server that powers **NovaNews**. It handles authentication, proxies news data from [NewsAPI](https://newsapi.org), generates AI summaries via Google Gemini, and manages each user's saved article library.

---

## Tech Stack

| Layer              | Technology                                     |
| ------------------ | ---------------------------------------------- |
| **Runtime**        | Node.js (CommonJS)                             |
| **Framework**      | Express 5                                      |
| **Database**       | MongoDB via Mongoose 9                         |
| **Auth**           | Passport.js (Local, Google OAuth 2.0, GitHub)  |
| **Sessions**       | `express-session` + `connect-mongo` store      |
| **AI**             | `@google/generative-ai` (Gemini 2.5 Flash Lite)|
| **HTTP Client**    | Axios                                          |
| **Dev Tooling**    | Nodemon                                        |

---

## Architecture Overview

```
server.js                  ← Express app entry point, middleware pipeline, DB connection
│
├── config/
│   └── passport.js        ← Passport strategy definitions (Local, Google, GitHub)
│
├── middleware/
│   └── auth.js            ← isAuthenticated guard for protected routes
│
├── models/
│   ├── User.js            ← User schema (multi-provider auth support)
│   └── SavedArticle.js    ← Saved article schema (per-user, compound unique index)
│
└── routes/
    ├── auth.js            ← Auth endpoints (register, login, OAuth flows, logout)
    ├── news.js            ← News proxy and AI summarization endpoints
    └── library.js         ← CRUD operations for saved articles (protected)
```

### Request Flow

```
Client → CORS → JSON parser → Session → Passport → Route Handler → Response
```

1. **CORS** — Allows the frontend origin (`CLIENT_URL`) with credentials.
2. **Body Parsing** — `express.json()` and `express.urlencoded()`.
3. **Session** — Server-side sessions stored in MongoDB via `connect-mongo` with a 24-hour TTL.
4. **Passport** — Initializes the user session and deserializes the user on subsequent requests.
5. **Route Handlers** — Business logic per endpoint.

---

## Data Models

### `User`

| Field       | Type     | Notes                                        |
| ----------- | -------- | -------------------------------------------- |
| `name`      | String   | Required, trimmed                            |
| `email`     | String   | Required, unique, lowercase                  |
| `password`  | String   | `select: false` (excluded from queries by default). Hashed with bcrypt (12 rounds) via a `pre('save')` hook. |
| `avatar`    | String   | Profile picture URL (from OAuth providers)   |
| `googleId`  | String   | Unique + sparse — only set for Google users  |
| `githubId`  | String   | Unique + sparse — only set for GitHub users  |
| `provider`  | String   | Enum: `local`, `google`, `github`            |
| *timestamps*|          | Auto-generated `createdAt` / `updatedAt`     |

**Instance Methods:**
- `comparePassword(candidatePassword)` — Compares a plaintext password against the stored bcrypt hash.

### `SavedArticle`

| Field         | Type     | Notes                                    |
| ------------- | -------- | ---------------------------------------- |
| `userId`      | ObjectId | Ref → `User`, indexed                   |
| `title`       | String   | Required                                 |
| `description` | String   | Defaults to `""`                         |
| `url`         | String   | Required                                 |
| `urlToImage`  | String   | Article thumbnail URL                    |
| `source`      | String   | Defaults to `"Unknown"`                  |
| `publishedAt` | String   | ISO date string from NewsAPI             |
| `aiSummary`   | String   | AI-generated summary saved with article  |
| *timestamps*  |          | Auto-generated `createdAt` / `updatedAt` |

**Indexes:**
- Compound unique index on `{ userId, url }` — prevents duplicate saves per user.

---

## Authentication

Three Passport strategies are configured:

### 1. Local Strategy (Email + Password)
- Authenticates with `email` and `password` fields.
- Looks up the user, verifies password via `comparePassword()`.
- Falls back with a helpful error if the account uses social login.

### 2. Google OAuth 2.0
- Redirects to Google for consent, callback at `/auth/google/callback`.
- Automatically links accounts if an email match is found in the database.
- Creates a new user if no match exists.

### 3. GitHub OAuth
- Redirects to GitHub for consent, callback at `/auth/github/callback`.
- Same account-linking and creation logic as Google.

**Session Serialization:** Only the user `id` is stored in the session. Deserialization fetches the full user from MongoDB.

---

## API Endpoints

### Auth — `/auth`

| Method | Path                 | Auth     | Description                               |
| ------ | -------------------- | -------- | ----------------------------------------- |
| POST   | `/register`          | Public   | Create a local account (name, email, password). Auto-logs in on success. |
| POST   | `/login`             | Public   | Log in with email + password.             |
| GET    | `/google`            | Public   | Initiate Google OAuth flow.               |
| GET    | `/google/callback`   | Public   | Google OAuth callback → redirect to frontend. |
| GET    | `/github`            | Public   | Initiate GitHub OAuth flow.               |
| GET    | `/github/callback`   | Public   | GitHub OAuth callback → redirect to frontend. |
| GET    | `/me`                | Session  | Get the currently authenticated user.     |
| POST   | `/logout`            | Session  | Destroy session, clear cookie, log out.   |

### News — `/api/news`

| Method | Path               | Auth   | Description                                  |
| ------ | ------------------ | ------ | -------------------------------------------- |
| GET    | `/top-headlines`   | Public | Proxy to NewsAPI `top-headlines`. Accepts `category`, `q`, `page`, `pageSize`, `country` query params. |
| GET    | `/search`          | Public | Proxy to NewsAPI `everything`. Requires `q`; accepts `page`, `pageSize`, `sortBy`. |
| POST   | `/summarize`       | Public | Sends article data to Gemini to generate a concise 2-sentence summary. |

**Article normalization:** Both headline and search endpoints normalize the NewsAPI response to a flat schema: `{ title, description, url, urlToImage, source, publishedAt, content, author }`.

### Library — `/api/library`

All library routes are protected by the `isAuthenticated` middleware.

| Method | Path       | Auth       | Description                                      |
| ------ | ---------- | ---------- | ------------------------------------------------ |
| GET    | `/`        | Required   | Fetch all saved articles for the current user, sorted newest-first. |
| POST   | `/save`    | Required   | Save an article. Returns `409` if already saved. |
| DELETE | `/:id`     | Required   | Remove a saved article (ownership verified).     |
| GET    | `/check`   | Required   | Check if a URL has already been saved by the user. Returns `{ saved, articleId }`. |

---

## Environment Variables

Create a `.env` file in the backend root:

```env
# Server
PORT=5000
CLIENT_URL=http://localhost:5173

# MongoDB
MONGO_URI=mongodb://localhost:27017/novanews

# Session
SESSION_SECRET=your_session_secret

# NewsAPI
NEWS_API_KEY=your_newsapi_key

# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# GitHub OAuth
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret

# Google Gemini AI
GEMINI_API_KEY=your_gemini_api_key
```

---

## Getting Started

```bash
# Install dependencies
npm install

# Start development server (with Nodemon hot-reload)
npm run dev
```

The server starts at `http://localhost:5000` by default.

### Health Check

```
GET / → { "message": "NovaNews API is running 🚀" }
```
