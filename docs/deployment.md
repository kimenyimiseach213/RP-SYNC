# GitHub and deployment guide

The repository includes a Dockerfile that Railway detects automatically. The app requires a reachable MySQL 8 / MariaDB database; XAMPP on a student's PC is not reachable from a public host. Do not commit `.env`, database passwords, SMTP credentials, or session secrets.

## 1. Prepare and push the repository

1. Create a GitHub repository for the practical project. A private repository is appropriate until the lecturer confirms the preferred visibility.
2. From the project folder, add the new repository as `origin`, commit the reviewed project files, and push the `master` branch (or the default branch selected on GitHub).
3. Confirm the repository contains the proposal, ERD, API spec, source code, migration, and deployment files. Confirm `.env` is absent.

The current local checkout has no GitHub remote or commits yet. Use the actual repository URL supplied by its owner; do not publish the `.env` file.

## 2. Create the hosted app and database

1. Create a Railway project from the GitHub repository. Railway detects the root `Dockerfile` and builds the app from it.
2. Add a MySQL-compatible database service in the same project and region as the application.
3. Add these application variables in Railway. Use a variable reference to the database service's private connection URL where available:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | Reference the MySQL service's `MYSQL_URL` value, or use the private URL such as `mysql://USER:PASSWORD@HOST:3306/DATABASE`. URL-encode special characters in the password. |
   | `NEXTAUTH_SECRET` | A new random value of at least 32 bytes. Generate locally with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. |
   | `APP_URL` | The public application origin, such as `https://your-project.up.railway.app`. |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional. Configure only if email invites are needed. |

4. Generate a public domain in Railway. Set the service health check path to `/login`; the API base is the same origin plus `/api`.
5. On startup, the container runs `prisma migrate deploy` and then starts Next.js. The checked-in initial migration includes the relational schema and foreign keys.
6. To load demonstration users and notices once, run `npm run db:seed` from the deployed service's shell/CLI after the first successful migration. All seeded accounts use `Password123!`; change or remove demo accounts before using the site for real campus data.
7. Open `<APP_URL>/api-docs.html` and `<APP_URL>/openapi.yaml`. In `public/openapi.yaml`, replace the placeholder production server URL with the generated domain and redeploy so Swagger's “Try it out” points to the hosted app.

## 3. Verify deployment

- `GET <APP_URL>/login` returns the sign-in page.
- `GET <APP_URL>/api/structure` returns the active units and classes.
- Sign in through the app or Swagger UI and confirm a session cookie is set.
- Create and read a notice; then verify a student account only receives in-scope notices.
- Use a disposable notice to check PATCH and DELETE, and check receipt timestamps.
- Confirm invalid JSON returns `400`, unauthenticated protected requests return `401`, and unauthorized roles return `403`.
- Save the application URL, API documentation URL, OpenAPI file URL, and GitHub repository URL for the submission form.

## Production notes

- The deployed app and its database must be internet-reachable for marking; a local-only `localhost` URL is not a deployment.
- Set `NEXTAUTH_SECRET` before the app accepts sessions. Production startup fails if it is missing.
- Never use the sample `.env.example` values as production credentials.
- This assessment setup includes demonstration accounts. Use a unique admin password and remove shared demo credentials before storing real student records.
