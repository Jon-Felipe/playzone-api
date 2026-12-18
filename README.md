# Playzone API

REST API for the Playzone game catalog, built with NestJS, TypeScript,
PostgreSQL, and Prisma.

The API currently implements game catalog CRUD, published-game search and
pagination, and game archive/restore operations.

## Tech stack

- NestJS 12
- TypeScript
- PostgreSQL
- Prisma 7 with the PostgreSQL driver adapter
- `class-validator` and `class-transformer`
- Vitest and Supertest
- Oxlint and Prettier

## Prerequisites

- Node.js 22.22 or newer
- npm
- PostgreSQL

## Getting started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create an `.env` file in the repository root:

   ```dotenv
   DATABASE_URL="postgresql://user:password@localhost:5432/playzone?schema=public"
   JWT_SECRET="replace-with-a-long-random-secret"
   PORT=3000
   CORS_ORIGINS="http://localhost:5173"
   ```

   `DATABASE_URL` and `JWT_SECRET` are required. `PORT` defaults to `3000`, and
   `CORS_ORIGINS` defaults to `http://localhost:5173`. Separate multiple allowed
   origins with commas.

3. Apply the database migrations:

   ```bash
   npx prisma migrate deploy
   ```

   During local schema development, use `npx prisma migrate dev` instead.

4. Generate the Prisma client when needed:

   ```bash
   npx prisma generate
   ```

5. Start the development server:

   ```bash
   npm run start:dev
   ```

The API is available at `http://localhost:3000/api`.

## API

All application routes use the `/api` prefix.

### Health check

| Method | Endpoint | Description            |
| ------ | -------- | ---------------------- |
| GET    | `/api`   | Returns `Hello World!` |

### Games

| Method | Endpoint                 | Description                    |
| ------ | ------------------------ | ------------------------------ |
| GET    | `/api/games`             | List published games           |
| GET    | `/api/games/:slug`       | Find a game by slug            |
| POST   | `/api/games`             | Create a game (publisher only) |
| PATCH  | `/api/games/:id`         | Update an owned game           |
| DELETE | `/api/games/:id`         | Delete an owned game           |
| PATCH  | `/api/games/:id/archive` | Archive an owned game          |
| PATCH  | `/api/games/:id/restore` | Restore an owned game          |

Game status values are `draft`, `published`, and `archived`. The collection
endpoint returns only `published` games.

Each game in `GET /api/games` includes a `standardEdition` summary:

```json
{
  "id": "game-id",
  "title": "Neon Horizon",
  "slug": "neon-horizon",
  "standardEdition": {
    "id": "edition-id",
    "slug": "standard",
    "name": "Standard Edition",
    "price": 4999,
    "originalPrice": 5999,
    "currency": "USD",
    "discountPercentage": 17
  }
}
```

`standardEdition` is `null` when the game has no active edition with the
`standard` slug. Prices use integer minor units, so `4999` represents
`49.99 USD`.

Game mutations require a publisher bearer token. The backend derives the
publisher from the token and prevents publishers from modifying games owned by
another publisher.

### Create a game

```http
POST /api/games
Content-Type: application/json
Authorization: Bearer <publisher-access-token>

{
  "title": "Neon Horizon",
  "slug": "neon-horizon",
  "subtitle": "Beyond the last signal",
  "description": "A science-fiction action game.",
  "developer": "Nova Forge",
  "releaseDate": "2027-03-15T00:00:00.000Z",
  "coverImage": "https://example.com/neon-horizon.jpg",
  "status": "published"
}
```

Fields other than `subtitle` are required when creating a game. Slugs accept
lowercase letters, numbers, and single separating hyphens. String lengths,
dates, URLs, enum values, and unknown request properties are validated
globally.

Updates use the same fields as creation, but every field is optional.

### Publishers

| Method | Endpoint             | Description                        |
| ------ | -------------------- | ---------------------------------- |
| GET    | `/api/publishers`    | List publishers                    |
| POST   | `/api/publishers`    | Create a publisher for a user     |
| GET    | `/api/publishers/me` | Get the current user's publisher  |
| GET    | `/api/publishers/:slug` | Get a publisher by slug         |

```http
POST /api/publishers
Content-Type: application/json
Authorization: Bearer <access-token>

{
  "name": "Nova Forge",
  "slug": "nova-forge",
  "description": "Independent science-fiction game studio.",
  "image": "https://cdn.example.com/nova-forge.png",
  "location": "Brazil",
  "tags": ["indie", "sci-fi"],
  "accentColor": "#7C3AED",
  "foundedYear": 2024,
  "website": "https://novaforge.example.com"
}
```

The user must first register and authenticate as a customer. The endpoint
creates the publisher and atomically links it to the current user while
changing their role to `publisher`. Existing publisher users cannot create an
additional publisher. The current access token remains valid because account
authorization is refreshed from the database on authenticated requests.
`accentColor`, `foundedYear`, and `website` are optional. Duplicate publisher
slugs return `409 Conflict`.

`GET /api/publishers/me` requires a publisher bearer token and returns the
publisher associated with that account.

`GET /api/publishers` and `GET /api/publishers/:slug` are public and include
`publishedGameCount`. The collection endpoint supports `search`, `page`, `limit`,
and `sort` (`asc` or `desc`) query parameters.

Unknown slugs return `404 Not Found`. Published games should be retrieved
through a dedicated paginated publisher-games endpoint rather than embedded in
the publisher response.

### Cart

| Method | Endpoint          | Description                     |
| ------ | ----------------- | ------------------------------- |
| GET    | `/api/cart`       | Get the authenticated user's cart |
| POST   | `/api/cart/items` | Add or replace a game edition   |
| POST   | `/api/cart/merge` | Merge a guest cart              |

`GET /api/cart` requires a bearer token and creates an empty cart when the user
does not have one. It returns the cart revision, current catalog pricing, an
availability state for each line, and totals calculated from available items.
Prices use integer minor units and `tax` is currently `0`.

`POST /api/cart/items` accepts an active edition from a published game:

```json
{
  "gameEditionId": "edition-uuid",
  "quantity": 1
}
```

Adding another edition of a game already in the cart replaces that game's
item. Carts cannot mix currencies. The endpoint calculates the authoritative
cart response after incrementing its revision.

`POST /api/cart/merge` atomically merges a guest cart and uses guest items for
edition conflicts on the same game:

```json
{
  "items": [
    {
      "gameEditionId": "edition-uuid",
      "quantity": 1
    }
  ]
}
```

All editions are validated before any cart changes are made. Missing, inactive,
or unpublished items cause the complete merge to fail without partially
modifying the cart.

### Authentication

| Method | Endpoint             | Description                         |
| ------ | -------------------- | ----------------------------------- |
| POST   | `/api/auth/register` | Register a customer account         |
| POST   | `/api/auth/login`    | Sign in and receive an access token |
| GET    | `/api/auth/me`       | Return the authenticated identity   |

Registration and login access tokens expire after 15 minutes. Passwords are
stored as Argon2id hashes and are never returned by the API.
Login and registration return only minimal user identity. Use the profile
endpoint when full profile information is needed.

### User profile

`GET /api/users/me/profile` returns the authenticated user's identity and
profile. A valid bearer token is required.

Registration requires a unique `gamerTag` containing 3-30 letters, numbers,
underscores, or hyphens. Display capitalization is preserved, while a separate
normalized value enforces case-insensitive uniqueness.

Authenticated users can update their identity and profile fields with:

```http
PATCH /api/users/me/profile
Content-Type: application/json
Authorization: Bearer <access-token>

{
  "displayName": "Player One",
  "gamerTag": "player-one",
  "avatarUrl": "https://cdn.example.com/avatar.png",
  "coverUrl": "https://cdn.example.com/cover.png",
  "bio": "Competitive player and game collector.",
  "country": "Brazil",
  "isPublic": true
}
```

All fields are optional. `displayName` may contain up to 100 characters,
`gamerTag` must follow the registration rules and remain unique, and `bio` may
contain up to 500 characters. `displayName`, `bio`, and image fields may accept
`null` to clear an existing value. Image fields must be absolute URLs when
provided. `country` also accepts `null` to clear an existing value. Progress
fields such as `level` and `xp` remain server-managed and cannot be updated
through this endpoint. Text fields are trimmed before they are saved.

### List and search games

Supported query parameters:

| Parameter | Type    | Default | Rules                                             |
| --------- | ------- | ------- | ------------------------------------------------- |
| `search`  | string  | -       | Case-insensitive match against title and subtitle |
| `page`    | integer | `1`     | Minimum `1`                                       |
| `limit`   | integer | `6`     | Minimum `1`, maximum `100`                        |
| `sort`    | string  | -       | `asc` or `desc`; sorts by title                   |

Example:

```http
GET /api/games?search=neon&page=1&limit=12&sort=asc
```

Response:

```json
{
  "items": [],
  "page": 1,
  "limit": 12,
  "total": 0,
  "totalPages": 0
}
```

Duplicate slugs return `409 Conflict`. Missing records return `404 Not Found`.

## Project structure

```text
src/
  database/              # Global Prisma module and database lifecycle
  generated/prisma/      # Generated Prisma client (ignored by Git)
  modules/
    auth/                # JWT strategy, guards, authentication, and role DTOs
    games/
      dto/               # Create, update, and query validation DTOs
      games.controller.ts
      games.module.ts
      games.service.ts
  app.module.ts
  main.ts
prisma/
  migrations/
  schema.prisma
test/
  app.e2e-spec.ts
```

## Scripts

```bash
# Build
npm run build

# Run in development, debug, or production mode
npm run start:dev
npm run start:debug
npm run start:prod

# Unit and end-to-end tests
npm test
npm run test:e2e

# Test watch and coverage
npm run test:watch
npm run test:cov

# Lint and format
npm run lint
npm run format
```

The end-to-end tests require a reachable PostgreSQL database through
`DATABASE_URL`.

## Production

Build and run the compiled application:

```bash
npm run build
npx prisma migrate deploy
npm run start:prod
```

Set `DATABASE_URL`, `PORT`, and `CORS_ORIGINS` through the deployment
environment. Do not commit the `.env` file or database credentials.

## Current limitations

This repository is under active development. Authentication, authorization,
users, editions, genres, publishers, carts, orders, and other planned modules
are not implemented yet. In particular, game write routes are currently
unprotected and should not be exposed publicly until authentication and role
guards are added.

## License

This project is private and currently marked `UNLICENSED`.
