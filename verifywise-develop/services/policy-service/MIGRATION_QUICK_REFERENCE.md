# Policy Migration Quick Reference

## Quick Start

```bash
# 1. Dry run (preview migration)
npm run migrate:policies -- --source-db="postgresql://user:pass@host:port/db" --dry-run

# 2. Live migration
npm run migrate:policies -- --source-db="postgresql://user:pass@host:port/db"

# 3. Verify migration
npm run verify:migration
```

## Common Commands

### Migrate All Tenants
```bash
npm run migrate:policies -- --source-db="postgresql://user:pass@host:port/db"
```

### Migrate Specific Tenant
```bash
npm run migrate:policies -- --source-db="..." --tenant=tenant_123
```

### Dry Run
```bash
npm run migrate:policies -- --source-db="..." --dry-run
```

### Skip Templates
```bash
npm run migrate:policies -- --source-db="..." --skip-templates
```

### Verify Migration
```bash
npm run verify:migration
```

## Platform-Specific Scripts

### Unix/Linux/Mac
```bash
./scripts/migrate-policies.sh --source-db="..." [options]
```

### Windows
```cmd
scripts\migrate-policies.bat --source-db="..." [options]
```

## Migration Options

| Option | Description |
|--------|-------------|
| `--source-db=<string>` | Source database connection string (required) |
| `--dry-run` | Preview migration without committing changes |
| `--tenant=<string>` | Migrate specific tenant only |
| `--skip-templates` | Skip policy template migration |
| `--skip-policies` | Skip policy migration (templates only) |

## Status Mapping

| Monolithic | Policy Service |
|------------|----------------|
| Draft | draft |
| Under Review | under_review |
| Approved | approved |
| Published | published |
| Archived | archived |
| Deprecated | archived |

## Category Mapping

| Tags | Category |
|------|----------|
| AI ethics, Fairness | ai_ethics |
| Privacy, Data | data_privacy |
| Security | security |
| Model, LLM | model_governance |
| Compliance, EU AI Act, ISO | compliance |
| Vendor | vendor_management |
| Risk | risk_management |
| Other | general |

## Verification Checks

The verification script checks:
- ✅ Policy count
- ✅ Policy versions (each policy has ≥1 version)
- ✅ Policy templates
- ✅ No orphaned records
- ✅ No NULL required fields
- ✅ Required fields populated
- ✅ Status distribution
- ✅ Category distribution

## Quick Troubleshooting

### Connection Failed
```bash
# Check database is running
pg_isready -h localhost -p 5432

# Test connection
psql -h localhost -p 5432 -U postgres -d policy_service_db
```

### Missing Tables
```bash
# Run migrations first
npm run migrate
```

### Verification Failed
```bash
# Check logs for specific errors
npm run verify:migration

# Review failed checks and fix issues
```

## Post-Migration SQL Queries

### Check Policy Count
```sql
SELECT COUNT(*) FROM policies;
```

### Check Status Distribution
```sql
SELECT status, COUNT(*) 
FROM policies 
GROUP BY status;
```

### Check Category Distribution
```sql
SELECT category, COUNT(*) 
FROM policies 
GROUP BY category;
```

### Find Policies Without Versions
```sql
SELECT p.id, p.title 
FROM policies p 
WHERE NOT EXISTS (
  SELECT 1 FROM policy_versions pv 
  WHERE pv.policy_id = p.id
);
```

### Check User ID Placeholders
```sql
SELECT COUNT(*) 
FROM policies 
WHERE owner_id LIKE '00000000-0000-0000-0000-%';
```

## Rollback

```sql
-- Delete all migrated data
BEGIN;
DELETE FROM policy_versions;
DELETE FROM policies WHERE metadata->>'migrated_at' IS NOT NULL;
DELETE FROM policy_templates WHERE metadata->>'migrated_at' IS NOT NULL;
COMMIT;
```

## Environment Variables

Required in `.env`:
```bash
DB_HOST=localhost
DB_PORT=5432
DB_NAME=policy_service_db
DB_USER=postgres
DB_PASSWORD=postgres
```

## Support

- 📖 Full guide: `MIGRATION_GUIDE.md`
- 🐛 Issues: Check migration logs
- ✅ Verification: `npm run verify:migration`
