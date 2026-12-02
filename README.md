# Library Book Management API — Session 7

Secure Express 5, TypeScript, Prisma, PostgreSQL API using Zod validation, bcryptjs password hashing, and JWT authentication.

## Setup

```powershell
npm.cmd install
Copy-Item .env.example .env
npm.cmd run prisma:generate
npm.cmd run prisma:deploy
```

Configure `.env` (never commit it):

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string. |
| `PORT` | Optional HTTP port (default `3000`). |
| `ACCESS_TOKEN_SECRET` | Long, random access-token signing secret. |
| `REFRESH_TOKEN_SECRET` | Different long, random refresh-token signing secret. |

Use `npm.cmd run prisma:migrate -- --name describe_change` for local development migrations. Start with `npm.cmd run dev`; create a category in PostgreSQL before creating books.

## Authentication

`POST /api/auth/register` accepts `fullName`, `email`, `password` (8–72 characters), and optional `phone`. It generates a member number and always assigns `USER`; unknown fields such as `role` are rejected. Passwords are bcrypt-hashed and are never returned.

`POST /api/auth/login` accepts `{ "email", "password" }`. Both registration and login return a 15-minute access token and a 7-day refresh token. Renew both through `POST /api/auth/refresh` with `{ "refreshToken" }`.

Refresh tokens rotate on use. Reusing a consumed token revokes the whole session, including its access tokens. `POST /api/auth/logout` with the access-token bearer header revokes the current session. Store refresh tokens securely and avoid concurrent refresh requests: reuse revokes the session. Set both distinct secrets before startup; older `JWT_*` environment variable names must be renamed. Existing tokens issued before this migration are invalid.

### Existing member credentials

The credential setup migration converts the old placeholder hash to `NULL` without changing member IDs, roles, or borrowings. An operator with trusted database access can issue a 30-minute, single-use setup token for an active member who has no password:

```powershell
npm.cmd run credentials:issue -- <user-id>
```

The token appears on the operator's terminal: protect terminal output and deliver it to the verified member through a confidential channel. Do not put it in shell history, logs, or a URL. Issuing another token invalidates the previous one. The member sends `POST /api/auth/credential-setup` over HTTPS with JSON `{ "token": "<setup-token>", "password": "<new-password>" }`; success is `204`. The database stores only the token hash. This flow preserves the existing role and cannot reset an account that already has a password. Expired, invalid, or reused tokens return 400. No public endpoint issues tokens; without email delivery, identity verification and secure delivery are the operator's responsibility.

For private endpoints send:

```http
Authorization: Bearer <accessToken>
```

Missing, invalid, or expired access tokens return `401`; authenticated users without permission return `403`.

## Endpoints

| Method | Endpoint | Access | Success |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | 201 |
| POST | `/api/auth/login` | Public | 200 |
| POST | `/api/auth/refresh` | Valid refresh token | 200 |
| POST | `/api/auth/logout` | Authenticated session | 204 |
| POST | `/api/auth/credential-setup` | Valid single-use setup token | 204 |
| GET | `/api/books` | USER, ADMIN | 200 |
| GET | `/api/books/:id` | USER, ADMIN | 200 |
| POST | `/api/books` | ADMIN | 201 |
| PATCH | `/api/books/:id` | ADMIN | 200 |
| DELETE | `/api/books/:id` | ADMIN | 204 |

Create/update books with the Session 6 payload: `categoryId`, `title`, `author`, 13-digit `isbn`, optional `publishedYear`, `totalCopies`, and `availableCopies`.

## Roles

| Action | ADMIN | USER | Guest |
| --- | --- | --- | --- |
| View books | YES | YES | NO |
| View book details | YES | YES | NO |
| Add book | YES | NO | NO |
| Update book | YES | NO | NO |
| Delete book | YES | NO | NO |

Administrators must be provisioned through a trusted database/admin process; public registration cannot create them.

## Tests and Postman

```powershell
npm.cmd run typecheck
npm.cmd test
npm.cmd run build
```

Import [postman/Library-Book-Management-API.postman_collection.json](postman/Library-Book-Management-API.postman_collection.json). Register or log in first; the collection captures `accessToken`/`refreshToken`. Set `adminAccessToken` from a trusted ADMIN account for book write calls.

## Dependency security review

The last npm audit identified four high-severity package entries on the Prisma CLI dependency path: `prisma@6.16.2` → `@prisma/config@6.16.2` → `deepmerge-ts@7.1.5` and `effect@3.16.12`. The CLI is a development dependency; the project does not directly import these packages in HTTP handlers. This limits the obvious exposure, but does not establish that their vulnerable code is unreachable when running development or migration tooling. Avoid processing untrusted configuration and run tooling in a controlled environment.

| Advisory | Affected versions | Patched version |
| --- | --- | --- |
| [deepmerge-ts stack exhaustion](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) | < 8.0.0 | 8.0.0 |
| [effect context contamination](https://github.com/advisories/GHSA-38f7-945m-qr2g) | < 3.20.0 | 3.20.0 |
| [effect regular-expression denial of service](https://github.com/advisories/GHSA-7589-6fvf-x4pw) | <= 3.22.0 | > 3.22.0 |

The audit recommends Prisma 7.10.1, a major upgrade. The [Prisma 7 upgrade guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7) requires a PostgreSQL driver adapter, changes database URL configuration and client generation, and changes connection-pool behavior. A safe upgrade plan is to upgrade `prisma` and `@prisma/client` together, configure `prisma.config.ts` and the PostgreSQL adapter, regenerate the client, review pool/TLS settings, then test migrations on an isolated copy of the database and rerun integration tests and audit. This has not yet been performed.

Vitest was upgraded from 3.2.7 to 5.1.2 to address [mock redirect traversal](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), [mock registration injection](https://github.com/advisories/GHSA-qxg6-89mg-rqv8), and the tinypool [worker-options](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3) and [run-options](https://github.com/advisories/GHSA-85c8-ppgw-ccpr) prototype-pollution gadgets. Vitest 5 requires Node >= 22.12 and Vite >= 6.4; its mock defaults also change. Zod was upgraded from 3.24.1 to 4.6.7 for [oversized collection memory exhaustion](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5); Zod 4 changes validation issue details. The existing tests and build passed after each upgrade, although they do not prove compatibility for all clients or inputs.
