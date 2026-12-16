# Vercel deployment guide

The source is published at [github.com/kimenyimiseach213/RP-SYNC](https://github.com/kimenyimiseach213/RP-SYNC) on `main`. The Vercel Hobby account can import this repository as a Next.js project. The app uses Prisma with a MySQL datasource, so it also needs a reachable MySQL-compatible database; Vercel's suggested Prisma Postgres integration is not compatible with the checked-in MySQL schema.

The Vercel Hobby plan is free within its usage limits. A MySQL-compatible option is TiDB Cloud Starter: its documented free quota is 5 GiB row storage, 5 GiB columnar storage, and 50 million request units per month; when a free instance reaches its quota, new connections are restricted until the quota resets. See [Vercel Hobby](https://vercel.com/docs/plans/hobby), [TiDB Starter quotas](https://docs.pingcap.com/tidbcloud/serverless-limitations/), and [TiDB's MySQL compatibility](https://docs.pingcap.com/tidbcloud/mysql-compatibility/).

## 1. Prepare the database

Create or select a MySQL-compatible hosted database. If using TiDB Cloud Starter, use its MySQL-compatible mode and the connection string generated for Prisma. The public connection must use TLS; follow the provider's Prisma instructions and keep the CA/TLS requirements in the connection string.

Keep the database URL private. It contains the database username and password. Do not put it in GitHub, source code, screenshots, or this document.

## 2. Configure Vercel

1. Import `kimenyimiseach213/RP-SYNC` from the Vercel dashboard. Use project name `rp-sync`, root directory `./`, Next.js preset, and branch `main`. The repository is already visible in the Vercel account's import list.
2. Use Vercel's normal Next.js build; the repository's Dockerfile is for Docker hosts and is not used for a Vercel Next.js deployment.
3. Set the Build Command to `npm run db:migrate && npm run build` after `DATABASE_URL` is configured. This runs the checked-in Prisma migrations before building each deployment; subsequent runs are a no-op when migrations are already applied.
4. Add these variables to the Vercel Production environment:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | The hosted MySQL-compatible provider's TLS connection URL. URL-encode special characters in the password. |
   | `NEXTAUTH_SECRET` | A unique random secret of at least 32 bytes. Generate locally with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. |
   | `APP_URL` | The Vercel production origin, such as `https://rp-sync.vercel.app`. Used to construct invitation links. |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional. Configure only when email invitations are needed. |

5. Create the Vercel project and deploy after the database and production variables are ready. A deployment creates an internet-accessible URL, so use demonstration data only and keep the seeded demo credentials out of real campus records.
6. After the first migration succeeds, seed demo data once with `npm run db:seed` using the production database URL. Seeded demo accounts use `Password123!`.
7. Replace the production server placeholder in `public/openapi.yaml` with the Vercel domain and push the update so Swagger's “Try it out” points at production.

## 3. Verify and submit

- `GET <APP_URL>/login` returns the sign-in page.
- `GET <APP_URL>/api/structure` returns the active units and classes.
- Sign in through the app or Swagger UI and confirm a session cookie is set.
- Create and read a notice; verify a student account only receives in-scope notices.
- Use a disposable notice to check PATCH and DELETE, and check receipt timestamps.
- Confirm invalid JSON returns `400`, unauthenticated protected requests return `401`, and unauthorized roles return `403`.
- Save the app URL, `/api-docs.html`, `/openapi.yaml`, and GitHub repository URL for submission.

## Current status

The GitHub repository is pushed, Vercel recognizes it, and the Vercel import form is ready with the `rp-sync` name and `main` branch. The Vercel project has not been created or deployed yet. Deployment still needs a MySQL-compatible hosted database and the private production values listed above. The live URL and production OpenAPI server entry remain pending.

## Production notes

- The app and database must be internet-reachable for marking; localhost is not a production deployment.
- Production startup requires `NEXTAUTH_SECRET`.
- Never use the sample `.env.example` values as production credentials.
- Demo accounts are provided for assessment. Use a unique administrator password and remove shared demo credentials before storing real student records.
