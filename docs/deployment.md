# GitHub and deployment guide

The project is published at [github.com/kimenyimiseach213/RP-SYNC](https://github.com/kimenyimiseach213/RP-SYNC), on the `main` branch. The repository includes a Dockerfile and Prisma migrations. The app needs a reachable MySQL 8 / MariaDB database; a MySQL instance running only on a student's PC is not reachable from a public host. Never commit `.env`, database passwords, SMTP credentials, or session secrets.

## 1. Create the hosted app and database

The checked-in Dockerfile can be built by a Docker-capable host such as Railway. Hosting and database services may incur charges; review the provider's current plan before provisioning resources.

1. In the hosting dashboard, create a project from `kimenyimiseach213/RP-SYNC` and select the `main` branch. The app service should build from the repository root using its Dockerfile.
2. Add a MySQL database service in the same project and region as the app. Railway's MySQL service provides a private `MYSQL_URL` variable for service-to-service access. See the [Railway MySQL guide](https://docs.railway.com/databases/mysql).
3. Add these variables to the app service, using the host's reference syntax for the database service variable:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Reference the MySQL service's private `MYSQL_URL` value. URL-encode special characters if entering a connection URL directly. |
   | `NEXTAUTH_SECRET` | A unique random value of at least 32 bytes. Generate locally with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. |
   | `APP_URL` | The public application origin, such as `https://your-project.up.railway.app`. Used to construct invitation links. |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional. Configure only when email invitations are needed. |

4. Generate the app's public domain and set the service health check path to `/login` if the host supports health checks.
5. The Docker container runs `prisma migrate deploy` before starting Next.js. This applies the checked-in migrations at startup.
6. After the first successful deployment, seed demonstration data once using `npm run db:seed` from the deployment environment. Seeded demo accounts all use `Password123!`; change or remove these credentials before using real campus data.
7. Open `<APP_URL>/api-docs.html` and `<APP_URL>/openapi.yaml`. Update the production server entry in `public/openapi.yaml` to the generated domain and push the change so Swagger's “Try it out” uses the deployed API.

## 2. Verify deployment

- `GET <APP_URL>/login` returns the sign-in page.
- `GET <APP_URL>/api/structure` returns the active units and classes.
- Sign in through the app or Swagger UI and confirm a session cookie is set.
- Create and read a notice; verify a student account only receives in-scope notices.
- Use a disposable notice to check PATCH and DELETE, and check receipt timestamps.
- Confirm invalid JSON returns `400`, unauthenticated protected requests return `401`, and unauthorized roles return `403`.
- Save the application URL, API documentation URL, OpenAPI file URL, and GitHub repository URL for the submission form.

## Production notes

- The app and database must be internet-reachable for marking; a local-only `localhost` URL is not a deployment.
- Production startup requires a configured `NEXTAUTH_SECRET`.
- Never use the sample `.env.example` values as production credentials.
- Demo accounts are provided for assessment. Set a unique administrator password and remove shared demo credentials before storing real student records.
