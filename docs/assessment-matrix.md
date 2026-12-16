# Practical assessment coverage

This matrix maps the provided practical question to the implementation and evidence. The PDF lists Tasks 1–5, then Tasks 7–8; no Task 6 appears in the document. The listed marks add to 50 without a Task 6, so no missing task has been inferred.

| Task | Marks | What the assessment asks for | RP Sync evidence |
| --- | ---: | --- | --- |
| 1. Problem identification and requirements | 4 | Describe a real problem, objectives, functional requirements, and users. | [Project proposal](assessment-proposal.md) describes missed campus notices, objectives, users, and requirements. |
| 2. Database design and implementation | 7 | ERD; relational database; at least three related tables; keys, foreign keys, integrity; app connection. | [Database design](database-design.md), `prisma/schema.prisma`, `rp_sync.sql`, `seed.sql`, and the `db` Prisma client. Eight related tables and constraints are represented. |
| 3. API design and development | 12 | Suitable stack; REST endpoints; CRUD; HTTP methods/status codes; validation/errors; source structure. | Next.js App Router API routes under `src/app/api`; notice list/create plus single-notice GET/PUT/PATCH/DELETE; authors and Super Admins can edit an update from its notice card; JSON validation and status codes; `public/openapi.yaml`. |
| 4. API security | 7 | Authentication; authorization; secure password hashing; injection and common vulnerability protection; environment variables. | Bcrypt password hashing in registration, activation, account creation, and seed; signed HTTP-only, SameSite session cookie; role/audience checks; Prisma parameterization; production session key from `NEXTAUTH_SECRET` or the private `DATABASE_URL`; credentials use `.env`. |
| 5. API documentation | 5 | Endpoint methods/URLs/parameters/auth; examples and status codes; Swagger/OpenAPI/Postman or equivalent. | Interactive Swagger UI at `/api-docs.html`; OpenAPI 3 specification at `/openapi.yaml`; the specification includes endpoint descriptions, request schemas, auth, and response codes. |
| 6. | — | No Task 6 is present in the supplied PDF. | No additional task assumed. |
| 7. API deployment | 5 | Deploy app and database; production configuration; accessible base URL; demonstrate API operation. | The app is deployed at [rp-sync.vercel.app](https://rp-sync.vercel.app) and the repo is on GitHub. The production API currently returns 500 because `DATABASE_URL` is absent. A hosted MySQL-compatible database, production environment values, migration, seed, and API verification remain. See the [deployment guide](deployment.md). |
| 8. Project presentation and demonstration | 10 | Present problem/solution; demonstrate deployed APIs; explain technologies, design, security; answer questions. | [Five-minute presentation plan](presentation.md) has the timed walkthrough and live URLs. Complete database setup and test login/API operations before the presentation demo. |

## Evidence to capture for submission

- Screenshot or short recording of a successful login and role-based notice feed.
- Successful notice create, list, update, delete, and receipt requests in Swagger UI or Postman.
- API documentation URL and downloadable OpenAPI specification URL.
- Database ERD and a view of the related tables/foreign keys in the database tool.
- Live application URL and API base URL after deployment.
- [GitHub repository](https://github.com/kimenyimiseach213/RP-SYNC).
