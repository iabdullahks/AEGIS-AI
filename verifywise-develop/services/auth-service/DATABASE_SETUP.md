# Auth Service Database Setup Guide

This guide explains how to set up the PostgreSQL database for the Auth Service.

## Prerequisites

- PostgreSQL 14+ installed and running
- Node.js 18+ and npm installed
- Auth Service dependencies installed (`npm install`)

## Quick Start

### Option 1: Automated Setup (Recommended)

Run the automated setup script:

```bash
# Cross-platform Node.js script
npm run db:setup

# Or use platform-specific scripts:
# Linux/Mac
npm run db:setup:bash

# Windows
npm run db:setup:windows
```

This script will:
1. Check PostgreSQL connection
2. Create the `auth_db` database (if it doesn't exist)
3. Run all database migrations
4. Seed initial roles and permissions
5. Verify the setup

### Option 2: Manual Setup

If you prefer to set up the database manually:

#### 1. Create the Database

```bash
# Using psql
createdb auth_db

# Or using SQL
psql -U postgres -c "CREATE DATABASE auth_db;"
```

#### 2. Run Migrations

```bash
npm run migrate
```

This will execute all SQL migration files in the `migrations/` directory:
- `001-create-users-table.sql` - Creates users table with status enum
- `002-create-roles-table.sql` - Creates roles table and seeds default roles
- `003-create-user-roles-table.sql` - Creates user_roles junction table
- `004-create-sessions-table.sql` - Creates sessions table

#### 3. Verify Setup

Connect to the database and verify tables:

```bash
psql -d auth_db -c "\dt"
```

You should see the following tables:
- `users`
- `roles`
- `user_roles`
- `sessions`

Check that default roles were seeded:

```bash
psql -d auth_db -c "SELECT name, description FROM roles;"
```

Expected roles:
- `admin` - Administrator with full access
- `user` - Standard user with basic access
- `editor` - Editor with content management access
- `viewer` - Viewer with read-only access
- `auditor` - Auditor with audit and compliance access

## Database Schema

### Users Table

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  status user_status NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

**Status Enum Values:**
- `active` - User is active and can log in
- `inactive` - User is inactive but not deleted
- `suspended` - User is temporarily suspended
- `pending` - User registration is pending verification

### Roles Table

```sql
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

**Default Roles:**

| Role | Description | Permissions |
|------|-------------|-------------|
| admin | Administrator with full access | `["*"]` |
| user | Standard user with basic access | `["read:own", "write:own"]` |
| editor | Editor with content management access | `["read:all", "write:all"]` |
| viewer | Viewer with read-only access | `["read:all"]` |
| auditor | Auditor with audit and compliance access | `["read:all", "audit:all"]` |

### User Roles Table

```sql
CREATE TABLE user_roles (
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, role_id)
);
```

### Sessions Table

```sql
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

## Environment Configuration

Configure database connection in `.env`:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=auth_db
DB_USER=postgres
DB_PASSWORD=postgres
DB_DIALECT=postgres
```

## Troubleshooting

### Connection Refused

If you get a "connection refused" error:

1. Check if PostgreSQL is running:
   ```bash
   # Linux/Mac
   sudo systemctl status postgresql
   
   # Windows
   sc query postgresql-x64-14
   ```

2. Verify PostgreSQL is listening on the correct port:
   ```bash
   psql -U postgres -c "SHOW port;"
   ```

3. Check your firewall settings

### Authentication Failed

If you get an "authentication failed" error:

1. Verify your credentials in `.env`
2. Check PostgreSQL authentication configuration (`pg_hba.conf`)
3. Try connecting manually:
   ```bash
   psql -h localhost -p 5432 -U postgres -d postgres
   ```

### Database Already Exists

If the database already exists, the setup script will skip creation and proceed with migrations. To start fresh:

```bash
# Drop and recreate the database
dropdb auth_db
npm run db:setup
```

**Warning:** This will delete all data in the database!

### Migration Errors

If migrations fail:

1. Check the migration logs for specific errors
2. Verify database permissions
3. Manually run migrations one by one:
   ```bash
   psql -d auth_db -f migrations/001-create-users-table.sql
   psql -d auth_db -f migrations/002-create-roles-table.sql
   # etc.
   ```

## Database Maintenance

### Cleaning Up Expired Sessions

The database includes a function to clean up expired sessions:

```sql
-- Run manually
SELECT cleanup_expired_sessions();

-- Or set up a cron job to run periodically
```

### Backing Up the Database

```bash
# Create a backup
pg_dump -U postgres auth_db > auth_db_backup.sql

# Restore from backup
psql -U postgres auth_db < auth_db_backup.sql
```

### Resetting the Database

To completely reset the database:

```bash
# Drop all tables
psql -d auth_db -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"

# Re-run migrations
npm run migrate
```

## Production Considerations

### Security

1. **Use strong passwords** for database users
2. **Enable SSL/TLS** for database connections
3. **Restrict network access** to the database
4. **Use connection pooling** (already configured in Sequelize)
5. **Regularly rotate credentials**

### Performance

1. **Add indexes** for frequently queried columns (already included in migrations)
2. **Monitor query performance** using PostgreSQL's query analyzer
3. **Configure connection pool** based on your load:
   ```javascript
   pool: {
     max: 10,      // Maximum connections
     min: 0,       // Minimum connections
     acquire: 30000, // Maximum time to acquire connection
     idle: 10000,   // Maximum idle time
   }
   ```

### Monitoring

1. **Enable query logging** in development
2. **Monitor connection pool** usage
3. **Set up alerts** for connection failures
4. **Track slow queries**

## Next Steps

After setting up the database:

1. Start the Auth Service: `npm run dev`
2. Test the health endpoint: `curl http://localhost:3001/health`
3. Register a test user: `POST http://localhost:3001/api/auth/register`
4. Verify the user was created: `psql -d auth_db -c "SELECT * FROM users;"`

## Additional Resources

- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [Sequelize Documentation](https://sequelize.org/docs/v6/)
- [Auth Service README](./README.md)
- [API Documentation](./API.md)
