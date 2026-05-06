# Aragon Challenge

Image upload + gallery app. Clients request presigned S3 URLs from the API, upload directly to S3, and the server tracks each image in Postgres so the gallery can render previews via presigned download URLs.

## Stack

- **Backend**: Node.js, Express 5, TypeScript, Prisma (PostgreSQL), AWS SDK v3 (S3 presigned URLs)
- **Frontend**: Next.js 15, React 19, Tailwind CSS

## Project structure

```
.
├── src/                    # Express API
│   ├── app.ts              # express app (cors, json, routes, error handler)
│   ├── server.ts           # http server entrypoint
│   ├── config.ts           # env-driven config
│   ├── routes/             # route registration
│   ├── controller/         # ImageController (presigned-batch, list)
│   ├── lib/s3.ts           # S3 client + presigned URL helpers
│   ├── db/prisma.ts        # prisma client
│   ├── middleware/         # asyncHandler
│   └── scripts/            # one-off scripts (e.g. apply-bucket-cors)
├── prisma/
│   ├── schema.prisma       # Image model
│   └── migrations/
├── frontend/               # Next.js app (uploader + gallery)
└── s3-cors.json            # CORS policy applied to the S3 bucket
```

## Prerequisites

- Node.js 20+
- PostgreSQL
- An AWS S3 bucket and IAM credentials with `PutObject` / `GetObject` permission

## Environment

Create a `.env` in the repo root:

```env
PORT=9000
DATABASE_URL=postgresql://user:pass@localhost:5432/aragon
S3_REGION=us-east-1
S3_BUCKET=your-bucket-name
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
CORS_ORIGIN=http://localhost:3000
```

And `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:9000
```

## Setup

```bash
# install deps
npm install
cd frontend && npm install && cd ..

# database
npm run db:migrate
npm run db:generate

# (one-time) apply CORS to the S3 bucket
npx ts-node src/scripts/apply-bucket-cors.ts
```

## Run

```bash
# backend  (http://localhost:9000)
npm run dev

# frontend (http://localhost:3000)
cd frontend && npm run dev
```

## API

Base path: `/api`

### `POST /api/images/presigned-batch`

Request a batch of presigned upload URLs. Limited to 50 files per call. Allowed MIME types: `image/jpeg`, `image/png`, `image/webp`, `image/gif`, `image/heic`.

Request:
```json
{
  "files": [
    { "filename": "cat.jpg", "contentType": "image/jpeg" }
  ]
}
```

Response:
```json
{
  "expiresIn": 900,
  "uploads": [
    {
      "id": "uuid",
      "filename": "cat.jpg",
      "key": "uploads/2026-05-06/<uuid>.jpg",
      "uploadUrl": "https://...s3...",
      "contentType": "image/jpeg"
    }
  ]
}
```

The client `PUT`s each file directly to its `uploadUrl`. A row is created in `images` at request time.

### `GET /api/images?page=1&limit=20`

Paginated list of non-deleted images, ordered by `createdAt` desc. Each item includes a 1-hour presigned `previewUrl`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Compile and run the API with nodemon |
| `npm run db:migrate` | Run Prisma migrations |
| `npm run db:generate` | Regenerate the Prisma client |
| `npm run db:studio` | Open Prisma Studio |
