# Quick Database Setup Guide

## TL;DR

```bash
# 1. Start PostgreSQL (choose one):
docker-compose -f docker-compose.db.yml up -d  # Docker (recommended)
# OR ensure PostgreSQL is running locally

# 2. Setup database:
npm run db:setup

# 3. Start the service:
npm run dev

# 4. Test:
curl http://localhost:3001/health
```

## Three Ways to Set Up

### 🐳 Docker (Easiest)

```bash
# Start PostgreSQL + pgAdmin
docker-compose -f docker-compose.db.yml up -d

# Run migrations
npm run migrate

# Access pgAdmin: http://localhost:5050
# Email: admin@verifywise.com, Password: admin
```

### 🚀 Automated Script (Recommended)

```bash
# Ensure PostgreSQL is running, then:
npm run db:setup
```

### 🔧 Manual

```bash
createdb auth_db
npm run migrate
```

## Verify Setup

```bash
# Check tables
psql -d auth_db -c "\dt"

# Check roles (should show 5 default roles)
psql -d auth_db -c "SELECT name FROM roles;"
```

## Troubleshooting

### Can't connect to PostgreSQL?

```bash
# Check if running
docker ps  # If using Docker
# OR
pg_isready  # If local install

# Start if needed
docker-compose -f docker-compose.db.yml up -d
```

### Need to reset?

```bash
# Drop and recreate
dropdb auth_db
npm run db:setup
```

## What Gets Created

- ✅ Database: `auth_db`
- ✅ Tables: `users`, `roles`, `user_roles`, `sessions`
- ✅ Default Roles: admin, user, editor, viewer, auditor
- ✅ Indexes: Optimized for performance
- ✅ Functions: Session cleanup utility

## Next Steps

1. Start service: `npm run dev`
2. Register user: `POST /api/auth/register`
3. Login: `POST /api/auth/login`

For detailed documentation, see [DATABASE_SETUP.md](./DATABASE_SETUP.md)
