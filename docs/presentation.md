# Five-minute presentation plan

## Before presenting

- Open the deployed application at <https://rp-sync.vercel.app>, Swagger UI at <https://rp-sync.vercel.app/api-docs.html>, and database ERD in separate tabs.
- Sign in with a demo account prepared for the demonstration. Do not rely on a first-time schema import during the five-minute slot.
- Keep one student account and one lecturer/admin account ready to show audience scoping.
- The public frontend is live, but production API access currently awaits the hosted database setup. Finish that setup and verify the prepared accounts before presenting.

## Timed outline and speaking notes

| Time | Section | What to show and say |
| --- | --- | --- |
| 0:00–0:35 | Problem | “Campus updates arrive through different channels, so students can miss room changes or urgent information. RP Sync puts class and campus notices in one role-aware feed and records who received and read each notice.” |
| 0:35–1:15 | Users and solution | Show the dashboard. Introduce students, lecturers, HODs, principal, management heads, and Super Admin. Explain that publishing scope follows the user's role and teaching assignment. |
| 1:15–1:55 | Database design | Show the ERD. Point out `users`, `units`, `cohorts`, `modules`, `teaching_assignments`, `notices`, and `notice_receipts`. Explain the assignment table and unique receipt pair. |
| 1:55–3:05 | API demonstration | Open Swagger UI. Sign in, create a class notice, list it, fetch it by ID, patch its title, and show the receipt update. Explain `201`, `200`, `204`, `400`, `401`, and `403` responses. Delete the temporary notice if using a disposable demo record. |
| 3:05–3:55 | Security | Explain bcrypt hashes, the signed HTTP-only SameSite cookie, role checks, audience restrictions, request validation, Prisma queries, and environment variables. Explain that the production session secret and database URL stay in host settings, outside the repository. |
| 3:55–4:30 | Documentation and deployment | Show the live API docs and explain the app and database deployment. State the deployed base URL and [GitHub repository](https://github.com/kimenyimiseach213/RP-SYNC). |
| 4:30–5:00 | Summary and questions | Re-state the problem solved, one result from the demo, and invite technical questions. |

## Likely questions

**How do you stop one lecturer from publishing to another class?**  
The publish route checks that the selected class and module pair exists in the lecturer's assignments before creating a notice.

**How do you know who read an urgent notice?**  
Each delivery has a unique receipt row with `deliveredAt`, `seenAt`, and optional `acknowledgedAt` timestamps.

**How are passwords protected?**  
The application stores bcrypt hashes with a cost factor of 12. It never returns password hashes from directory APIs.

**How is SQL injection prevented?**  
Database access uses Prisma's parameterized query API. The only raw query is a fixed aggregate expression with no user-provided SQL fragments.

**What is outside the pilot?**  
Automatic recurring timetable ingestion, browser push, and WhatsApp delivery are future integrations; in-app notice delivery and read tracking are implemented.

**What is the main deployment requirement?**  
A public MySQL-compatible database and a unique `NEXTAUTH_SECRET`, supplied as host environment variables.
