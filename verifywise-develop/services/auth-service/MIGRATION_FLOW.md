# User Data Migration Flow

## Visual Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                    USER DATA MIGRATION PROCESS                       │
└─────────────────────────────────────────────────────────────────────┘

┌──────────────────┐
│  STEP 1: EXPORT  │
└────────┬─────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Monolithic Database (PostgreSQL)                                    │
│  ┌──────────────┐  ┌──────────────┐                                │
│  │    users     │  │    roles     │                                │
│  │              │  │              │                                │
│  │ id (int)     │  │ id (int)     │                                │
│  │ name         │  │ name         │                                │
│  │ surname      │  │ description  │                                │
│  │ email        │  │ is_demo      │                                │
│  │ password_hash│  │ created_at   │                                │
│  │ role_id (FK) │  └──────────────┘                                │
│  │ created_at   │                                                   │
│  │ last_login   │                                                   │
│  │ is_demo      │                                                   │
│  │ org_id       │                                                   │
│  └──────────────┘                                                   │
└────────────────────────────────┬────────────────────────────────────┘
                                 │
                                 │ SQL Query
                                 │
                                 ▼
                    ┌────────────────────────┐
                    │  Export JSON File      │
                    │  ─────────────────     │
                    │  {                     │
                    │    users: [...],       │
                    │    roles: [...],       │
                    │    timestamp: "..."    │
                    │  }                     │
                    └────────┬───────────────┘
                             │
                             │
┌────────────────────────────┴────────────────────────────┐
│                  STEP 2: TRANSFORM                       │
└────────────────────────────┬────────────────────────────┘
                             │
                             ▼
                    ┌────────────────────────┐
                    │  Data Transformation   │
                    │  ──────────────────    │
                    │  • id → UUID           │
                    │  • name → firstName    │
                    │  • surname → lastName  │
                    │  • password_hash →     │
                    │    passwordHash        │
                    │  • is_demo → status    │
                    │  • Generate permissions│
                    │  • Create ID mappings  │
                    └────────┬───────────────┘
                             │
                             │
┌────────────────────────────┴────────────────────────────┐
│                   STEP 3: IMPORT                         │
└────────────────────────────┬────────────────────────────┘
                             │
                             ▼
┌─────────────────────────────────────────────────────────────────────┐
│  Auth Service Database (PostgreSQL)                                  │
│                                                                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐             │
│  │    users     │  │    roles     │  │  user_roles  │             │
│  │              │  │              │  │              │             │
│  │ id (UUID)    │  │ id (UUID)    │  │ userId (FK)  │             │
│  │ email        │  │ name         │  │ roleId (FK)  │             │
│  │ passwordHash │  │ description  │  │ assignedAt   │             │
│  │ firstName    │  │ permissions  │  └──────────────┘             │
│  │ lastName     │  │ createdAt    │                                │
│  │ status       │  │ updatedAt    │                                │
│  │ lastLoginAt  │  └──────────────┘                                │
│  │ createdAt    │                                                   │
│  │ updatedAt    │                                                   │
│  └──────────────┘                                                   │
│                                                                       │
│  Transaction: BEGIN → INSERT roles → INSERT users →                 │
│               INSERT user_roles → COMMIT                             │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             │
┌────────────────────────────┴────────────────────────────┐
│                  STEP 4: VERIFY                          │
└────────────────────────────┬────────────────────────────┘
                             │
                             ▼
                    ┌────────────────────────┐
                    │  Integrity Checks      │
                    │  ───────────────       │
                    │  ✓ User count match    │
                    │  ✓ Email uniqueness    │
                    │  ✓ Role assignments    │
                    │  ✓ Sample verification │
                    │  ✓ Password hashes     │
                    └────────┬───────────────┘
                             │
                             ▼
                    ┌────────────────────────┐
                    │  ID Mapping File       │
                    │  ─────────────────     │
                    │  {                     │
                    │    users: [            │
                    │      [1, "uuid-1"],    │
                    │      [2, "uuid-2"]     │
                    │    ],                  │
                    │    roles: [...]        │
                    │  }                     │
                    └────────────────────────┘
```

## Schema Transformation

```
MONOLITH USER                    AUTH SERVICE USER
─────────────────                ──────────────────
id: 1                    ──→     id: "550e8400-..."
name: "John"             ──→     firstName: "John"
surname: "Doe"           ──→     lastName: "Doe"
email: "john@example.com"──→     email: "john@example.com"
password_hash: "$2b..."  ──→     passwordHash: "$2b..."
role_id: 1               ──→     (user_roles table)
created_at: 2024-01-01   ──→     createdAt: 2024-01-01
last_login: 2024-01-15   ──→     lastLoginAt: 2024-01-15
is_demo: false           ──→     status: "active"
organization_id: 1       ──→     (not migrated)
profile_photo_id: 5      ──→     (not migrated)


MONOLITH ROLE                    AUTH SERVICE ROLE
─────────────────                ──────────────────
id: 1                    ──→     id: "7c9e6679-..."
name: "Admin"            ──→     name: "Admin"
description: "Admin"     ──→     description: "Admin role"
is_demo: false           ──→     (not migrated)
created_at: 2024-01-01   ──→     createdAt: 2024-01-01
                         ──→     updatedAt: 2024-01-15
                         ──→     permissions: [
                                   "users:read",
                                   "users:write",
                                   "users:delete",
                                   "roles:read",
                                   "roles:write",
                                   "roles:assign",
                                   "system:admin"
                                 ]


MONOLITH RELATIONSHIP            AUTH SERVICE RELATIONSHIP
─────────────────────            ─────────────────────────
users.role_id = 1        ──→     user_roles:
(Foreign Key)                      userId: "550e8400-..."
                                   roleId: "7c9e6679-..."
                                   assignedAt: 2024-01-15
```

## Role Permission Mapping

```
┌──────────┬─────────────────────────────────────────────────────────┐
│   Role   │                     Permissions                          │
├──────────┼─────────────────────────────────────────────────────────┤
│  Admin   │ users:read, users:write, users:delete,                  │
│          │ roles:read, roles:write, roles:assign,                  │
│          │ system:admin                                            │
├──────────┼─────────────────────────────────────────────────────────┤
│ Reviewer │ users:read, projects:read, projects:review,             │
│          │ assessments:read, assessments:review                    │
├──────────┼─────────────────────────────────────────────────────────┤
│  Editor  │ users:read, projects:read, projects:write,              │
│          │ assessments:read, assessments:write                     │
├──────────┼─────────────────────────────────────────────────────────┤
│ Auditor  │ users:read, projects:read, assessments:read,            │
│          │ risks:read, audit:read                                  │
└──────────┴─────────────────────────────────────────────────────────┘
```

## Transaction Flow

```
BEGIN TRANSACTION
    │
    ├─→ INSERT INTO roles (...)
    │   VALUES (...), (...), (...), (...)
    │   ON CONFLICT (name) DO UPDATE
    │
    ├─→ INSERT INTO users (...)
    │   VALUES (...), (...), (...), ...
    │   ON CONFLICT (email) DO UPDATE
    │
    ├─→ INSERT INTO user_roles (...)
    │   VALUES (...), (...), (...), ...
    │   ON CONFLICT DO NOTHING
    │
    └─→ COMMIT
        │
        ├─→ SUCCESS: All data committed
        │
        └─→ ERROR: ROLLBACK (no partial data)
```

## Verification Process

```
┌─────────────────────────────────────────────────────────────┐
│                    VERIFICATION CHECKS                       │
└─────────────────────────────────────────────────────────────┘

1. User Count Match
   ┌──────────────┐         ┌──────────────┐
   │  Monolith    │         │ Auth Service │
   │  Users: 150  │  ═══?═══│  Users: 150  │
   └──────────────┘         └──────────────┘
   
2. Email Uniqueness
   SELECT COUNT(*) FROM (
     SELECT email FROM users 
     GROUP BY email 
     HAVING COUNT(*) > 1
   ) → Should be 0

3. Role Assignment
   SELECT COUNT(*) FROM users u 
   WHERE NOT EXISTS (
     SELECT 1 FROM user_roles ur 
     WHERE ur.userId = u.id
   ) → Should be 0

4. Sample Verification
   For random sample of users:
   ✓ Email matches
   ✓ Password hash matches
   ✓ Name matches
   ✓ Timestamps preserved

5. Password Hash Preservation
   monolith.password_hash === authService.passwordHash
```

## Error Handling

```
┌─────────────────────────────────────────────────────────────┐
│                      ERROR SCENARIOS                         │
└─────────────────────────────────────────────────────────────┘

Connection Error
    │
    ├─→ Retry connection
    │
    └─→ Fail with error message

Duplicate Email
    │
    ├─→ ON CONFLICT DO UPDATE
    │   (Update existing user)
    │
    └─→ Continue migration

Transaction Error
    │
    ├─→ ROLLBACK transaction
    │
    ├─→ Log error details
    │
    └─→ Exit with error code

Verification Failure
    │
    ├─→ Report which check failed
    │
    ├─→ Keep export files
    │
    └─→ Exit with error code
```

## File Outputs

```
exports/
├── user-export-1705315200000.json
│   └── Raw exported data from monolith
│       • users array
│       • roles array
│       • timestamp
│
└── id-mapping-1705315200000.json
    └── ID mappings for service updates
        • users: [[oldId, newUUID], ...]
        • roles: [[oldId, newUUID], ...]
```

## Usage Flow

```
┌─────────────────────────────────────────────────────────────┐
│                      USAGE WORKFLOW                          │
└─────────────────────────────────────────────────────────────┘

1. Configure Environment
   └─→ Edit .env with database credentials

2. Dry Run (Test)
   └─→ ./scripts/migrate-users.sh --dry-run
       ├─→ Connects to databases
       ├─→ Exports and transforms data
       ├─→ Shows what would be migrated
       └─→ Does NOT write to Auth Service

3. Review Dry Run Output
   └─→ Verify user counts and data

4. Production Migration
   └─→ ./scripts/migrate-users.sh
       ├─→ Exports data
       ├─→ Transforms data
       ├─→ Imports to Auth Service
       ├─→ Verifies integrity
       └─→ Saves export and mapping files

5. Post-Migration
   ├─→ Test user login
   ├─→ Verify permissions
   ├─→ Update other services with ID mappings
   └─→ Monitor Auth Service logs
```

This visual guide provides a comprehensive overview of the user data migration process, making it easy to understand the flow, transformations, and verification steps involved.
