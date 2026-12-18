# Vercel deployment guide

The source is published at [github.com/kimenyimiseach213/RP-SYNC](https://github.com/kimenyimiseach213/RP-SYNC) on `main`. The Next.js app has been imported into Vercel and is deployed at [https://rp-sync.vercel.app](https://rp-sync.vercel.app). The app uses Prisma with a MySQL datasource, so the live API also needs a reachable MySQL-compatible database. Vercel's suggested Prisma Postgres integration does not match the checked-in MySQL schema.

The Vercel Hobby plan is free within its usage limits. One MySQL-compatible option is TiDB Cloud Starter; its published free quota is 5 GiB row storage, 5 GiB columnar storage, and 50 million request units per month. At quota, the free instance restricts new connections until its quota resets. See [Vercel Hobby](https://vercel.com/docs/plans/hobby), [TiDB Starter quotas](https://docs.pingcap.com/tidbcloud/serverless-limitations/), and [TiDB's MySQL compatibility](https://docs.pingcap.com/tidbcloud/mysql-compatibility/).

## Current deployment status

- The public frontend and Swagger UI are deployed at [rp-sync.vercel.app](https://rp-sync.vercel.app) and [rp-sync.vercel.app/lapi/doc](https://rp-sync.vercel.app/lapi/doc). Swagger UI is also available at [rp-sync.vercel.app/api-docs.html](https://rp-sync.vercel.app/api-docs.html).
- The production OpenAPI specification points to the live domain at [rp-sync.vercel.app/openapi.yaml](https://rp-sync.vercel.app/openapi.yaml).
- The Production `DATABASE_URL` points to TiDB Cloud, but the Vercel build worker cannot reach the TiDB endpoint (`P1001`). The `api_tokens` migration was applied from a trusted connection; runtime sign-in is being verified.
- Login and other database-backed routes still require the TiDB cluster to be running and seeded. Bearer tokens are stored as hashes and revoked on logout.

## 1. Prepare the database

Create or select a hosted MySQL-compatible database. If using TiDB Cloud Starter, choose its MySQL-compatible mode and use the TLS connection URL generated for Prisma. Confirm that the database allows connections from Vercel and keep the URL private; it contains database credentials.

## 2. Configure the Vercel project

The existing project is named `rp-sync`, uses the `main` branch of `kimenyimiseach213/RP-SYNC`, and has the production domain above. Use Vercel's normal Next.js build; the repository's Dockerfile is for Docker hosts and is not used for this deployment.

In the Vercel project settings, add these variables to the **Production** environment:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Hosted MySQL-compatible provider's TLS connection URL. URL-encode special characters in the password. |
| `NEXTAUTH_SECRET` | Optional if `DATABASE_URL` is configured; production sessions derive a signing key from the private database URL. For a separate session key, set a unique random value of at least 32 bytes. |
| `APP_URL` | `https://rp-sync.vercel.app`; used to construct invitation links. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional. Configure only when email invitations should be sent. |

Keep Vercel's build command as `npm run build`; this generates Prisma Client before compiling Next.js. Vercel build workers currently cannot reach this TiDB endpoint to apply migrations, so apply future checked-in Prisma migrations from an environment that can connect to TiDB. The `20261218090000_add_api_tokens` migration has already been applied to Production.

Once the migrations have completed, seed the production database once with `npm run db:seed`, using the production database URL from a trusted terminal. Do not put the URL or generated session secret in GitHub, source code, screenshots, or chat. The demo records use `Password123!`; use them only for the public assessment demonstration, not for real campus data.

## 3. Verify and submit

- `GET https://rp-sync.vercel.app/login` returns the sign-in page.
- `GET https://rp-sync.vercel.app/api/structure` returns the active units and classes.
- Sign in through the app or Swagger UI and confirm that the session cookie is set.
- Create and read a notice; verify that a student account only receives in-scope notices.
- Use a disposable notice to check PATCH and DELETE, and check receipt timestamps.
- Confirm invalid JSON returns `400`, unauthenticated protected requests return `401`, and unauthorized roles return `403`.
- Save the app, Swagger UI, OpenAPI specification, and [GitHub repository](https://github.com/kimenyimiseach213/RP-SYNC) links for submission.

## Production notes

- The app and database must both be internet-reachable for marking; localhost is not a production deployment.
- Keep production credentials and session secrets in Vercel environment variables only.
- Use demonstration data only on the public deployment. Change the shared demo credentials before storing any real campus records.
