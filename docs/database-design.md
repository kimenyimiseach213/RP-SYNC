# Database design

RP Sync uses MySQL/MariaDB with Prisma. The schema separates identity, campus structure, teaching scope, notices, and per-user delivery state. IDs are UUID strings; email, unit name, module name, and registration number are unique where supplied.

## Entity relationship diagram

```mermaid
erDiagram
    UNIT ||--o{ COHORT : contains
    UNIT o|--o{ USER : groups
    COHORT o|--o{ USER : enrolls
    USER ||--o{ INVITE : receives
    USER ||--o{ TEACHING_ASSIGNMENT : teaches
    COHORT ||--o{ TEACHING_ASSIGNMENT : scheduled_for
    MODULE ||--o{ TEACHING_ASSIGNMENT : covers
    USER ||--o{ NOTICE : authors
    UNIT o|--o{ NOTICE : targets
    COHORT o|--o{ NOTICE : targets
    MODULE o|--o{ NOTICE : concerns
    NOTICE ||--o{ NOTICE_RECEIPT : delivered_as
    USER ||--o{ NOTICE_RECEIPT : receives

    UNIT {
        char36 id PK
        varchar name UK
        varchar code UK
        enum type
        boolean active
    }
    COHORT {
        char36 id PK
        varchar name
        char36 unit_id FK
        boolean active
        unique unit_id_name
    }
    USER {
        char36 id PK
        varchar email UK
        varchar registration_number UK
        varchar password_hash
        enum role
        enum status
        char36 unit_id FK
        char36 class_id FK
    }
    MODULE {
        char36 id PK
        varchar name UK
    }
    TEACHING_ASSIGNMENT {
        char36 id PK
        char36 lecturer_id FK
        char36 cohort_id FK
        char36 module_id FK
        unique lecturer_cohort_module
    }
    INVITE {
        char36 id PK
        char64 token_hash UK
        char36 user_id FK
        datetime expires_at
        datetime used_at
    }
    NOTICE {
        char36 id PK
        char36 sender_id FK
        char36 unit_id FK
        char36 cohort_id FK
        char36 module_id FK
        varchar title
        text body
        enum audience
        enum urgency
    }
    NOTICE_RECEIPT {
        char36 id PK
        char36 notice_id FK
        char36 user_id FK
        datetime delivered_at
        datetime seen_at
        datetime acknowledged_at
        unique notice_id_user_id
    }
```

## Tables and integrity

| Table | Purpose | Important constraints |
| --- | --- | --- |
| `users` | Accounts, role/status, department/class membership, bcrypt password hash. | Unique email and optional registration number; indexed role/status; nullable unit/class foreign keys. |
| `units` | Academic departments and management units. | Unique name and optional code; `ACADEMIC` or `MANAGEMENT` type. |
| `cohorts` | Classes belonging to an academic unit. | Unique `(unit_id, name)`; required unit foreign key. |
| `modules` | Teaching modules. | Unique module name. |
| `teaching_assignments` | Lecturer-to-class/module scope. | Foreign keys to user, class, and module; unique lecturer/class/module tuple. |
| `invites` | One-time lecturer activation links. | Unique SHA-256 token digest; user foreign key; expiry and used timestamp. |
| `notices` | Campus message and its targeting metadata. | Sender foreign key; optional unit/class/module foreign keys; indexed creation time and class/module. |
| `notice_receipts` | Delivery, read, and urgent acknowledgement state per user. | Cascading notice/user foreign keys; unique `(notice_id, user_id)`; indexed `(user_id, seen_at)`. |

## Relationships

- A unit contains classes and can group staff or notices. Empty units can be deleted; units or classes with dependent accounts, assignments, or notices are archived so those records remain intact and are hidden from active selections.
- A user may belong to one unit and one class. A user can author notices and receive invites.
- `teaching_assignments` joins lecturers, classes, and modules while enforcing one assignment for each combination.
- A notice can target a unit, class, or module and is authored by one user.
- `notice_receipts` records the many-to-many delivery relationship between notices and users, with delivery/read/acknowledgement timestamps.

## Data lifecycle

Deleting a notice cascades its receipts. Deleting a user cascades their receipts and invitations, while notice sender references are restricted to preserve the author audit trail. Removing a class or unit with dependent accounts, assignments, or notices archives it through the structure API; empty records can be deleted. Deleting a module clears the optional module reference on notices and assignments are removed by cascade.

## Enumerated values

- User role: `SUPER_ADMIN`, `PRINCIPAL`, `HOD`, `MANAGEMENT_HEAD`, `LECTURER`, `STUDENT`.
- Account status: `PENDING`, `ACTIVE`, `SUSPENDED`.
- Unit type: `ACADEMIC`, `MANAGEMENT`.
- Notice urgency: `NORMAL`, `URGENT`.
- Audience and notice categories are defined in `prisma/schema.prisma` and in the OpenAPI schema.
