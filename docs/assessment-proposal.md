# RP Sync: project proposal

## Problem

Students and staff receive class changes, exam information, and campus notices through separate channels. A change can be missed when it is posted to the wrong group, arrives late, or has no way to confirm who received it. Staff also spend time repeating the same message and cannot easily see whether urgent notices were read.

## Proposed solution

RP Sync is a mobile-first campus communication system for Rwanda Polytechnic – Kigali College. The Next.js application exposes REST endpoints backed by MySQL and Prisma. Authorized staff publish notices to a college, department, class, or assigned class/module audience. Students and lecturers see notices in their feed; delivery receipts, seen timestamps, and urgent acknowledgements provide a basic audit trail.

## Objectives

1. Provide one authenticated API and web interface for campus notices and class changes.
2. Limit notice publishing to a user's institutional role and assigned audience.
3. Record per-recipient delivery, read time, and acknowledgement for urgent updates.
4. Maintain departments, classes, user accounts, lecturer assignments, and invites in a relational database.
5. Document, validate, secure, and deploy the API so its behavior can be demonstrated.

## Intended users

| User | Main needs |
| --- | --- |
| Students | View notices for their class, department, and the whole college; mark notices as seen and acknowledge urgent changes. |
| Lecturers | Receive campus notices and publish class/module changes only to assigned classes. |
| Heads of Department | Publish to their department and manage lecturer invitations. |
| Principal | Publish approved college-wide notices. |
| Campus management heads | Publish relevant campus notices such as hostel or hygiene updates. |
| Super Admin | Manage the college structure, create staff accounts, set initial teacher passwords, publish college notices, and review analytics. |

## Functional requirements

- Users can sign in and sign out; students can register with a valid class.
- The server stores passwords as bcrypt hashes and uses a signed, HTTP-only session cookie.
- Role checks restrict account, structure, analytics, invite, and notice operations.
- Staff can create notices with title, message, category, urgency, and optional room/time details.
- Lecturers without saved assignments choose the classes they teach and the lesson for each class at first sign-in; each class can have a different lesson.
- A notice is delivered to eligible active users and stored with an individual receipt.
- Authorized readers can view their notice feed and mark a notice seen or acknowledged.
- Notice authors and the Super Admin can retrieve, update, and delete individual notices.
- Super Admins can maintain units/classes and view delivery/read analytics.
- Units and classes with linked records can be archived from active lists without deleting their history.
- HODs can invite lecturers; invite tokens are single-use and expire after 48 hours.

## Non-functional requirements

- Validate request JSON, lengths, date values, enums, and foreign-key references before writes.
- Use parameterized ORM queries; do not build SQL from user input.
- Return predictable JSON errors and HTTP status codes.
- Keep database credentials and the production session secret in environment variables.
- Serve a responsive interface and a machine-readable OpenAPI specification.
- Use relational constraints and unique keys to prevent orphaned or duplicate records.

## Scope and assumptions

The pilot models one college. Recipient lists are recorded when each notice is created; editing notice text does not redeliver it. Timetable automation, browser push, and WhatsApp delivery are outside this project. The local setup uses MySQL/MariaDB; a deployed environment must provide a reachable MySQL database and production environment variables.
