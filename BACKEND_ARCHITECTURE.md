# Playzone Backend Plan

## 1. Goal

This document describes a simple backend for the Playzone frontend. The focus
is on standard CRUD operations rather than infrastructure, real-time systems,
or cloud-gaming architecture.

The backend should replace the frontend's demo data and in-memory Redux state
with persistent users, games, carts, wishlists, and orders.

## 2. Recommended Stack

| Area | Technology |
| --- | --- |
| Backend framework | NestJS |
| Language | TypeScript |
| Database | PostgreSQL |
| Database access | Prisma |
| API style | REST |
| Authentication | JWT access/refresh tokens or cookie-based sessions |
| Validation | NestJS DTO validation with `class-validator` |
| API documentation | Swagger/OpenAPI |
| Testing | Jest and Supertest |

### Why PostgreSQL?

PostgreSQL is a good default because Playzone contains related records:

- Users have carts, wishlists, reviews, and orders.
- Games have editions, genres, images, and system requirements.
- Orders contain multiple purchased editions.
- A purchase creates ownership of a game.

These relationships benefit from foreign keys, unique constraints, and
transactions. A document database is possible, but it adds more responsibility
for manually enforcing relationships and consistency.

## 3. Project Structure

Keep the backend as a single NestJS application organized into feature modules.

```text
src/
  common/
    filters/
    guards/
    pagination/
  modules/
    auth/
    users/
    games/
    genres/
    publishers/
    wishlists/
    carts/
    orders/
    reviews/
    profiles/
  database/
    prisma/
      schema.prisma
      seed.ts
  main.ts
  app.module.ts
```

Each feature module should normally contain:

```text
feature/
  feature.module.ts
  feature.controller.ts
  feature.service.ts
  dto/
    create-feature.dto.ts
    update-feature.dto.ts
```

Controllers receive HTTP requests and return responses. Services contain the
business logic and database operations. Prisma access should stay in services
or small repository classes.

## 4. Core Modules

### 4.1 Authentication

Required operations:

- Register with email, gamer tag, and password
- Log in with email or gamer tag
- Get the current authenticated user
- Refresh an authentication session
- Log out
- Request and complete a password reset

Passwords should be hashed with a library such as `bcrypt` or `argon2`. Never
store plaintext passwords or return password hashes from an API.

For the first version, only email/password authentication is necessary.
Social login can be added later.

### 4.2 Users and Profiles

A user account stores login and status information:

```text
User
- id
- email
- gamerTag
- passwordHash
- role
- createdAt
- updatedAt
```

A profile stores information displayed on the profile page:

```text
Profile
- id
- userId
- displayName
- avatarUrl
- coverUrl
- bio
- country
- level
- xp
- isPublic
```

Keep internal account fields separate from public profile fields. Never expose
the user's password hash, reset tokens, or private account settings.

### 4.3 Games

The `Game` module is the main catalog CRUD module.

```text
Game
- id
- slug
- title
- subtitle
- description
- developer
-publisherId
- releaseDate
- coverImage
- status
- createdAt
- updatedAt
```

The frontend currently identifies games by string IDs. Prefer a stable opaque
`id` for database relationships and a separate `slug` for public URLs.
Existing frontend detail URLs can migrate from `/games/:id` to
`/games/:slug` once the API has been introduced.

The game detail response can also include:

- Editions
- Genres
- Gallery images
- Languages
- Features
- Content rating
- System requirements
- Average review score

Only administrators should create, update, or delete games. Regular users can
read published games.

### 4.4 Game Editions

Each game can have multiple editions.

```text
GameEdition
- id
- gameId
- name
- description
- price
- originalPrice
- currency
- discountPercentage
```

Money should be stored as integer minor units. For example, store `$59.99` as
`5999`, with a separate currency value such as `USD`.

The frontend currently expects standard and ultimate editions. Avoid hardcoding
those edition IDs in the backend; store them as normal records.

### 4.5 Genres and Publishers

Genres and publishers can initially be simple CRUD resources:

```text
Genre
- id
- name
- slug

Publisher
- id
- name
- slug
-description
-location
-tags
-accentColor
-foundedYear
-website
```

A genre should expose stable `id` and URL-safe `slug` values. The frontend
currently uses values such as `action-rpg` and `nova-forge` for both fields,
but the backend should keep them separate so names and slugs can change
independently.

A game can have many genres, and a genre can belong to many games. Implement
this with an explicit join table such as `GameGenre` or a Prisma implicit
many-to-many relation. Catalog filtering should use the genre relationship,
and multi-genre filtering should require a game to match every requested genre
unless an explicit `any`/`all` mode is added.

A game belongs to one primary publisher. Represent this with `publisherId`.
The publisher detail experience should include publisher metadata plus a
paginated game catalog.

Genre and publisher list responses should include enough metadata for their
discovery pages:

```text
Genre
- id
- name
- slug
- description
- image
- icon
- accentColor
- gameCount

Publisher
- id
- name
- slug
- description
- image
- location
- tags
- accentColor
- foundedYear
- website
- gameCount
```

Counts and top-hit information should be calculated by the catalog service
rather than stored and maintained manually.

Developers can initially be a text field on `Game`. A separate `Developer`
table can be introduced if developer pages or developer administration become
necessary.

### 4.6 Cart

Each user should have one active cart. Guest-cart persistence is optional for
the first version.

```text
Cart
- id
- userId
- updatedAt

CartItem
- id
- cartId
- gameEditionId
- quantity
- createdAt
```

The backend should calculate cart totals. The frontend must not provide trusted
prices when it adds an item.

Basic cart operations:

- Read current cart
- Add an edition
- Change quantity
- Remove an item
- Clear all items

Use a unique constraint on `cartId + gameEditionId` so the same edition is
represented by one cart item.

### 4.7 Orders

An order stores a snapshot of a completed purchase. Keep order records even if a
game's current title or price changes later.

```text
Order
- id
- userId
- orderNumber
- status
- currency
- subtotal
- discount
- total
- createdAt

OrderItem
- id
- orderId
- gameEditionId
- gameTitle
- editionName
- quantity
- unitPrice
```

Basic order operations:

- Create an order from the cart
- Read the current user's order history
- Read one order
- Update order status through a controlled service method

For the first version, payment can be represented by a simple status:

```text
pending
paid
cancelled
refunded
```

Do not implement card collection directly. If real payments are later added,
use a payment provider and treat provider confirmation as the authoritative
payment status.

### 4.8 Ownership and Library

After an order becomes paid, grant the user ownership of the purchased edition.

```text
UserGame
- id
- userId
- gameId
- gameEditionId
- orderId
- purchasedAt
```

The library endpoint should return owned games, selected editions, purchase
dates, and optional play progress.

Library records should be created by the order service. A normal user should
not be able to insert ownership directly.

### 4.9 Wishlists

```text
WishlistItem
- id
- userId
- gameId
- createdAt
```

Basic operations:

- List a user's wishlist
- Add a game
- Remove a game

Use a unique constraint on `userId + gameId` to prevent duplicates.

### 4.10 Reviews

```text
Review
- id
- userId
- gameId
- rating
- content
- createdAt
- updatedAt
```

Basic operations:

- List reviews for a game
- Create a review
- Update the user's own review
- Delete the user's own review
- Get average score and review count for catalog responses

An optional rule is to allow reviews only from users who own the game.

### 4.11 Profile Library and Achievements

The current profile design displays game progress and achievements. For a
simple version, these can be basic CRUD records.

```text
GameProgress
- id
- userId
- gameId
- hoursPlayed
- completionPercentage
- lastPlayedAt

AchievementDefinition
- id
- gameId
- name
- description
- rarity

UserAchievement
- id
- userId
- achievementDefinitionId
- unlockedAt
```

Ordinary users may read their data. Progress and achievement writes would
normally come from a trusted game client or administrative interface, not from
an unrestricted browser endpoint.

## 5. Suggested REST Endpoints

Use a common prefix such as `/api`.

### Authentication

| Method | Endpoint | Description |
| --- | --- | --- |
| POST | `/auth/register` | Register a user |
| POST | `/auth/login` | Log in |
| POST | `/auth/refresh` | Refresh a session |
| POST | `/auth/logout` | Log out |
| GET | `/auth/me` | Get the authenticated user |

### Catalog

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/games` | List/search games |
| GET | `/games/:slug` | Get game details |
| POST | `/games` | Create a game |
| PATCH | `/games/:id` | Update a game |
| DELETE | `/games/:id` | Delete/archive a game |
| GET | `/genres` | List genres |
| GET | `/genres/:slug` | Get one genre |
| GET | `/genres/:slug/games` | List games in a genre |
| POST | `/genres` | Create a genre |
| PATCH | `/genres/:id` | Update a genre |
| DELETE | `/genres/:id` | Delete a genre |
| GET | `/publishers` | List publishers |
| GET | `/publishers/:slug` | Get one publisher |
| GET | `/publishers/:slug/games` | List games from a publisher |
| POST | `/publishers` | Create a publisher |
| PATCH | `/publishers/:id` | Update a publisher |
| DELETE | `/publishers/:id` | Delete a publisher |

### User features

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/profile` | Get current user's profile |
| PATCH | `/profile` | Update current user's profile |
| GET | `/users/:gamerTag` | Get a public profile |
| GET | `/library` | List owned games |
| GET | `/wishlist` | List wishlist items |
| POST | `/wishlist/:gameId` | Add to wishlist |
| DELETE | `/wishlist/:gameId` | Remove from wishlist |

### Cart and orders

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/cart` | Get current cart |
| POST | `/cart/items` | Add an edition |
| PATCH | `/cart/items/:id` | Update quantity |
| DELETE | `/cart/items/:id` | Remove an item |
| DELETE | `/cart` | Clear cart |
| POST | `/orders` | Create an order from the cart |
| GET | `/orders` | List the user's orders |
| GET | `/orders/:id` | Get one order |

### Reviews

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/games/:gameId/reviews` | List game reviews |
| POST | `/games/:gameId/reviews` | Create a review |
| PATCH | `/reviews/:id` | Update own review |
| DELETE | `/reviews/:id` | Delete own review |

## 6. Catalog Queries

`GET /games` should support the controls currently shown by the frontend:

- `search`
- `genre`
- `publisher`
- `minPrice`
- `maxPrice`
- `onSale`
- `platform`
- `sort`
- `page`
- `limit`

Example:

```text
GET /api/games?search=neon&genre=action-rpg&publisher=nova-forge&sort=price-asc&page=1&limit=12
```

Responses should use one pagination format everywhere:

```json
{
  "items": [],
  "page": 1,
  "limit": 12,
  "total": 100,
  "totalPages": 9
}
```

Use slugs in public list/filter parameters. Accept IDs only for administrative
DTOs or internal database operations. The backend may normalize repeated genre
parameters, for example `genre=action-rpg&genre=adventure`, or accept one
comma-separated value; document and validate whichever convention is chosen.

The frontend Store route should map these query parameters to `/games`:

```text
/store -> GET /games
/store?genre=action-rpg -> GET /games?genre=action-rpg
/store?publisher=nova-forge -> GET /games?publisher=nova-forge
/store/genres/:slug -> GET /genres/:slug/games
/store/publishers/:slug -> GET /publishers/:slug/games
```

Return hardcoded-style labels such as "3,480 on discount" only after deriving
them from the database.

## 7. DTO Examples

### Create game

```ts
class CreateGameDto {
  title: string;
  slug: string;
  subtitle?: string;
  description: string;
  developer: string;
  publisherId: string;
  releaseDate: string;
  coverImage: string;
  genreIds: string[];
}
```

Catalog discovery resources can use dedicated DTOs:

```ts
class CreateGenreDto {
  name: string;
  slug: string;
  description: string;
  image: string;
  icon: string;
  accentColor?: string;
}

class CreatePublisherDto {
  name: string;
  slug: string;
  description: string;
  image: string;
  location: string;
  tags: string[];
  accentColor?: string;
  foundedYear?: number;
  website?: string;
}
```

### Add cart item

```ts
class AddCartItemDto {
  gameEditionId: string;
  quantity: number;
}
```

### Create review

```ts
class CreateReviewDto {
  rating: number;
  content: string;
}
```

Apply validation such as required fields, string length limits, UUID validation,
minimum/maximum rating, and positive quantity limits.

## 8. Access Rules

| Resource | Public | Authenticated user | Admin |
| --- | ---: | ---: | ---: |
| Published games | Read | Read | Create/read/update/delete |
| Published genres | Read | Read | Create/read/update/delete |
| Published publishers | Read | Read | Create/read/update/delete |
| Profile | Read public profile | Read/update own profile | Read/update as required |
| Cart | No | Manage own cart | Read for support if needed |
| Orders | No | Read own orders | Read/manage status |
| Wishlist | No | Manage own wishlist | Read for support if needed |
| Reviews | Read | Manage own reviews | Moderate/delete |
| Library | No | Read own library | Read for support if needed |

Use NestJS guards for:

- Authentication
- Role checks
- Ownership checks

The user ID must come from the authenticated token/session, not from a request
body.

## 9. Frontend Migration

Replace the current frontend data sources incrementally:

1. Fetch catalog games from `GET /games`.
2. Fetch genre and publisher discovery data from `GET /genres` and
   `GET /publishers`.
3. Replace route-level dummy filtering with genre/publisher detail endpoints.
4. Replace login and registration demo behavior with authentication endpoints.
5. Store authenticated user state using `/auth/me`.
6. Replace Redux-only cart mutations with cart API calls.
7. Build the checkout pages from server-calculated cart totals.
8. Create an order and clear the cart after a successful result.
9. Load profile, library, wishlist, and achievements from the API.
10. Remove `dummy_data.ts` after database seed data covers the required screens.

Redux can remain for lightweight UI state. If a query library is introduced,
RTK Query or TanStack Query is appropriate for API state and caching.

## 10. Seed Data

Create a Prisma seed script that inserts:

- The six current demo games
- Their editions and genres
- Publishers and publisher metadata
- Genre metadata and icon names
- Gallery images
- Languages and system requirements
- A test user
- Example orders, ownership, reviews, wishlist items, and achievements

Seed data should only run in local/test environments.

## 11. Basic Tests

Test the important CRUD paths:

- Register, log in, and reject invalid credentials
- Create, read, update, and archive a game as an admin
- Reject catalog writes by a normal user
-Create and update genres and publishers as an admin
-List genre and publisher discovery resources
-Load a genre catalog and publisher catalog by slug
-Filter games by one or multiple genres and by publisher
-Reject duplicate genre names/slugs and publisher slugs
- Add, update, and remove cart items
- Recalculate cart totals from database prices
- Create an order containing price snapshots
- Prevent one user from reading another user's cart or order
- Add and remove wishlist items without duplicates
- Create and update only the review owner
- Load a library only from completed purchases

Add a small end-to-end flow:

```text
register
-> log in
-> list games
-> add an edition to cart
-> create order
-> view order
-> view library
```

## 12. Configuration

Required environment variables:

```text
NODE_ENV
PORT
DATABASE_URL
JWT_ACCESS_SECRET
JWT_REFRESH_SECRET
WEB_URL
```

Use separate values for development, testing, and production. Do not commit
secrets to the repository.

## 13. Implementation Phases

### Phase 1: Catalog

- NestJS, Prisma, and PostgreSQL setup
- Games, editions, genres, and publishers
- Game listing, searching, filtering, and detail endpoint
-Genre and publisher discovery endpoints
-Genre detail and publisher detail game catalogs
- Seed current demo data

### Phase 2: Authentication and Profile

- Registration, login, session handling, and logout
- User profile CRUD
- Protected-route guards
- Profile page integration

### Phase 3: Cart and Orders

- Cart CRUD
- Server-calculated totals
- Order creation and history
- Ownership and library records

### Phase 4: Player Features

- Wishlist CRUD
- Reviews CRUD
- Basic game progress
- Achievements
- Profile statistics

## 14. Intentionally Out of Scope

The initial backend plan does not include:

- AWS or other cloud-provider-specific architecture
- Game streaming or cloud-gaming servers
- WebSocket or realtime infrastructure
- Microservices and event buses
- Search engines such as Elasticsearch
- Object-storage/CDN infrastructure
- Direct messaging, presence, and social feeds
- Real card handling or a custom payment system
- Anti-cheat, telemetry pipelines, or game-server integration

These features can be designed separately if the product requires them later.
