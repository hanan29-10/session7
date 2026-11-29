# Library Book Management API — Session 6

A REST API for managing library books using Express 5, TypeScript, PostgreSQL, Prisma ORM, and Zod. The API uses Prisma for all runtime database access.

## Technologies

Node.js, Express 5, TypeScript, PostgreSQL, Prisma ORM, Zod, Vitest, and Supertest.

## Installation and configuration

```powershell
npm.cmd install
Copy-Item .env.example .env
```

Set `DATABASE_URL` in `.env` to your PostgreSQL database. Do not commit `.env`.

## Prisma migration

Create an empty database, then apply the committed initial migration:

```powershell
npm.cmd run prisma:generate
npm.cmd run prisma:deploy
```

For local schema changes: `npm.cmd run prisma:migrate -- --name describe_your_change`.

The migration preserves the Session 5 table design, foreign keys, defaults, unique requirements, and checks. Creating a book requires an existing category because `category_id` is required; create one manually before adding books.

## Run

```powershell
npm.cmd run dev
# production build
npm.cmd run build
npm.cmd start
```

The default address is `http://localhost:3000`; set `PORT` to change it.

## API endpoints

| Method | Endpoint | Success | Purpose |
| --- | --- | --- | --- |
| GET | `/api/books` | 200 | List books, newest first. |
| POST | `/api/books` | 201 | Create a book. |
| GET | `/api/books/:id` | 200 | Get one book. |
| PATCH | `/api/books/:id` | 200 | Update provided fields. |
| DELETE | `/api/books/:id` | 204 | Delete a book. |

Responses use `{ "data": ... }`; errors use `{ "error": { "message": ... } }`.

```json
{
  "categoryId": 1,
  "title": "Clean Code",
  "author": "Robert C. Martin",
  "isbn": "9780132350884",
  "publishedYear": 2008,
  "totalCopies": 3,
  "availableCopies": 3
}
```

`categoryId`, `title`, `author`, and a 13-digit `isbn` are required. `publishedYear` is 1000–2100; `totalCopies` is positive; `availableCopies` is 0 through `totalCopies`. Invalid IDs return 400, missing books return 404, and duplicate ISBNs return 409. Import `postman/Library-Book-Management-API.postman_collection.json` for all CRUD requests.

## Testing

```powershell
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
```

Integration tests run CRUD, validation, invalid-ID, and not-found checks only when `DATABASE_URL` is set. Run the migration first. To verify persistence: create a book, restart the server, and request it by ID.

## Current verification

The initial migration is applied to the configured local PostgreSQL database. Prisma connectivity, type checking, production build, and all four tests (including database CRUD integration tests) have been run successfully. See `AI_USAGE.md` for the precise record.
