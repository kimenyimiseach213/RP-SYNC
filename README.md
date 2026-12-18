# RP Sync

RP Sync is a campus communication and notice tracking system for Rwanda Polytechnic – Kigali College. It gives students and staff one place to receive class changes and official campus notices, while role-based access controls who can publish each notice.

## Technology

- Next.js App Router and TypeScript for the web app and REST API.
- Prisma ORM with MySQL/MariaDB.
- `bcryptjs` password hashing, signed HTTP-only session cookies, revocable eight-hour Bearer API tokens, and a basic login-attempt limit.
- OpenAPI 3.0 API reference, available at `/api-docs.html` when the app is running.

## Live deployment

- Application: <https://rp-sync.vercel.app>
- Swagger UI: <https://rp-sync.vercel.app/lapi/doc> (also available at <https://rp-sync.vercel.app/api-docs.html>)
- OpenAPI specification: <https://rp-sync.vercel.app/openapi.yaml>

The application is deployed on Vercel and uses a hosted TiDB MySQL database. Vercel's build worker cannot reach the TiDB endpoint, so the `api_tokens` migration was applied from a trusted connection. See the [deployment guide](./docs/deployment.md) for future database updates.

## Run locally

Requirements: Node.js 20 or newer and MySQL 8 / MariaDB 10.6 or newer. XAMPP is supported.

1. Start MySQL in XAMPP.
2. Copy `.env.example` to `.env`; set `DATABASE_URL` for your MySQL database and choose a long random `NEXTAUTH_SECRET`.
3. Run:

   ```sh
   npm install
   npm run db:generate
   npm run db:seed
   npm run dev
   ```

5. Open <http://localhost:3000>.

The seed command is safe to run more than once. It upserts only the project's fixed demo records and hashes demo passwords with bcrypt. For a fresh database, use the Prisma migration workflow (`npm run db:migrate`) or the development schema command (`npm run db:push`). `rp_sync.sql` is a manual schema import that drops and recreates the project's tables, so importing it erases existing RP Sync data. `seed.sql` is a one-time raw SQL seed; for repeatable seeding, use `npm run db:seed`.

## Demo accounts

All seeded demo accounts use `Password123!`.

| Role | Email |
| --- | --- |
| Super Admin | `admin@rp.ac.rw` |
| Principal | `principal@rp.ac.rw` |
| IT HOD | `hod.it@rp.ac.rw` |
| FTV HOD | `hod.ftv@rp.ac.rw` |
| Hostel Manager | `hostels@rp.ac.rw` |
| Lecturer | `lecturer@rp.ac.rw` |
| Student, Year 1 IT | `student.it@rp.ac.rw` |
| Student, Year 2 GDA | `student.gda@rp.ac.rw` |
| Student, Year 2 FTV | `student.ftv@rp.ac.rw` |

These are demonstration credentials. The production deployment cannot use them until the database is configured and seeded. Keep the public demo separate from real campus records, and use unique administrator credentials and a unique session secret before storing real data.

## Assessment and project documents

- [Problem proposal and requirements](./docs/assessment-proposal.md)
- [Database design and ERD](./docs/database-design.md)
- [Assessment coverage checklist](./docs/assessment-matrix.md)
- [OpenAPI specification](./public/openapi.yaml)
- [Five-minute presentation plan](./docs/presentation.md)
- [Deployment and GitHub guide](./docs/deployment.md)

## API documentation

For local development, visit <http://localhost:3000/api-docs.html>. The live Swagger UI is at <https://rp-sync.vercel.app/lapi/doc> (also available at <https://rp-sync.vercel.app/api-docs.html>). It reads the checked-in OpenAPI file at `/openapi.yaml`. Endpoints use JSON. Protected endpoints accept either the `rps_session` cookie or an `Authorization: Bearer <accessToken>` header. `POST /api/auth/login` returns an eight-hour access token; `POST /api/auth/logout` clears the cookie and revokes that user's active API tokens.

## Email invites

With SMTP unset, lecturer invites return a local `/join?token=...` link for activation. To send email, configure these values in `.env`:

```dotenv
SMTP_HOST="smtp.example.com"
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
SMTP_FROM="RP Sync <no-reply@rp.ac.rw>"
APP_URL="http://localhost:3000"
```

Invite tokens are single-use, expire after 48 hours, and are stored as SHA-256 digests.

## Project scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run typecheck` | Run the TypeScript compiler without emitting files |
| `npm run build` | Create the production build |
| `npm run db:generate` | Generate Prisma Client |
| `npm run db:push` | Sync the local schema during development |
| `npm run db:migrate` | Apply checked-in migrations to production |
| `npm run db:seed` | Upsert demonstration data |
| `npm run test:api` | Run the local API smoke test against a running app |

## Scope notes

The timetable panel is a visual schedule scaffold. Recurring timetable ingestion, browser push delivery, and the WhatsApp share bridge are outside this pilot. Notice delivery and read tracking operate in-app.
