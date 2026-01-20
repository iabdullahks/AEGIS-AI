# User Migration Quick Reference

## Quick Start

### 1. Configure Environment
```bash
# Edit .env file
MONOLITH_DB_HOST=localhost
MONOLITH_DB_PORT=5432
MONOLITH_DB_NAME=verifywise
MONOLITH_DB_USER=postgres
MONOLITH_DB_PASSWORD=your_password

AUTH_DB_HOST=localhost
AUTH_DB_PORT=5433
AUTH_DB_NAME=auth_service
AUTH_DB_USER=auth_user
AUTH_DB_PASSWORD=auth_password
```

### 2. Dry Run (Test)
```bash
# Linux/Mac
./scripts/migrate-users.sh --dry-run

# Windows
scripts\migrate-users.bat --dry-run
```

### 3. Run Migration
```bash
# Linux/Mac
./scripts/migrate-users.sh

# Windows
scripts\migrate-users.bat
```

## What Gets Migrated

✅ User accounts (email, password hash, name)  
✅ User roles and permissions  
✅ User status (active/inactive)  
✅ Last login timestamps  
✅ Account creation dates  

❌ Organization IDs (not in Auth Service schema)  
❌ Profile photo IDs (not in Auth Service schema)  

## Schema Changes

| Old (Monolith) | New (Auth Service) |
|----------------|-------------------|
| Integer IDs | UUID IDs |
| `name` | `firstName` |
| `surname` | `lastName` |
| `password_hash` | `passwordHash` |
| `role_id` FK | `user_roles` table |
| `is_demo` boolean | `status` enum |

## Output Files

- `exports/user-export-{timestamp}.json` - Raw exported data
- `exports/id-mapping-{timestamp}.json` - Old ID → New UUID mapping

## Verification Checks

✓ User count matches  
✓ No duplicate emails  
✓ All users have roles  
✓ Password hashes preserved  
✓ Sample data accuracy  

## Common Commands

```bash
# View help
./scripts/migrate-users.sh --help

# Check export files
ls -la exports/

# Verify Auth Service database
psql -h localhost -p 5433 -U auth_user -d auth_service -c "SELECT COUNT(*) FROM users;"

# Check user-role mappings
psql -h localhost -p 5433 -U auth_user -d auth_service -c "SELECT COUNT(*) FROM user_roles;"
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Connection failed | Check database credentials and connectivity |
| Duplicate emails | Clean up monolith database first |
| Transaction rollback | Check database logs and permissions |
| Missing dependencies | Run `npm install` |

## Post-Migration Checklist

- [ ] Test user login with existing credentials
- [ ] Verify role permissions work correctly
- [ ] Update other services with new UUID mappings
- [ ] Backup export and mapping files
- [ ] Monitor Auth Service logs
- [ ] Configure API Gateway routing

## Emergency Rollback

```sql
-- Connect to Auth Service database
TRUNCATE TABLE user_roles CASCADE;
TRUNCATE TABLE users CASCADE;
TRUNCATE TABLE roles CASCADE;

-- Then re-run migration
```

## Support

See `USER_MIGRATION_GUIDE.md` for detailed documentation.
