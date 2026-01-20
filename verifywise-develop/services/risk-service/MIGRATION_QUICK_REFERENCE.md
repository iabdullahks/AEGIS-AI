# Risk Service Migration - Quick Reference

Quick commands and tips for migrating risk data from the monolithic backend to the Risk Service.

## Quick Start

### 1. Dry Run (Test Migration)

```bash
# Unix/Linux/Mac
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:password@host:port/database" \
  --dry-run

# Windows
scripts\migrate-risks.bat ^
  --source-db="postgresql://user:password@host:port/database" ^
  --dry-run
```

### 2. Live Migration (Single Tenant)

```bash
# Unix/Linux/Mac
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:password@host:port/database" \
  --tenant="tenant_1"

# Windows
scripts\migrate-risks.bat ^
  --source-db="postgresql://user:password@host:port/database" ^
  --tenant="tenant_1"
```

### 3. Verify Migration

```bash
npm run verify:migration
```

### 4. Full Migration (All Tenants)

```bash
# Unix/Linux/Mac
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:password@host:port/database"

# Windows
scripts\migrate-risks.bat ^
  --source-db="postgresql://user:password@host:port/database"
```

## Command Options

| Option | Description | Example |
|--------|-------------|---------|
| `--source-db` | Source database connection string (required) | `--source-db="postgresql://..."` |
| `--dry-run` | Test migration without committing | `--dry-run` |
| `--tenant` | Migrate specific tenant only | `--tenant="tenant_5"` |
| `--skip-vendors` | Skip vendor migration | `--skip-vendors` |
| `--skip-risks` | Skip risk migration | `--skip-risks` |

## Common Scenarios

### Migrate Only Vendors

```bash
./scripts/migrate-risks.sh \
  --source-db="postgresql://..." \
  --skip-risks
```

### Migrate Only Risks

```bash
./scripts/migrate-risks.sh \
  --source-db="postgresql://..." \
  --skip-vendors
```

### Test Specific Tenant

```bash
./scripts/migrate-risks.sh \
  --source-db="postgresql://..." \
  --tenant="tenant_3" \
  --dry-run
```

## Verification Queries

### Check Record Counts

```sql
-- Risk Service database
SELECT 
  (SELECT COUNT(*) FROM risks) as risks,
  (SELECT COUNT(*) FROM vendors) as vendors,
  (SELECT COUNT(*) FROM risk_mitigations) as mitigations;
```

### Check for Issues

```sql
-- Placeholder owner IDs
SELECT COUNT(*) FROM risks 
WHERE owner_id = '00000000-0000-0000-0000-000000000000';

-- Invalid risk scores
SELECT COUNT(*) FROM risks 
WHERE risk_score < 0 OR risk_score > 100;

-- Missing required fields
SELECT COUNT(*) FROM risks WHERE title IS NULL OR description IS NULL;
```

### Compare with Source

```sql
-- Source database (monolith)
SELECT COUNT(*) FROM tenant_1.project_risks WHERE is_deleted = false;

-- Target database (risk service)
SELECT COUNT(*) FROM risks;
```

## Troubleshooting

### Connection Failed

```bash
# Test source connection
psql "postgresql://user:password@host:port/database" -c "SELECT 1"

# Test target connection
psql "postgresql://user:password@localhost:5433/risk_service" -c "SELECT 1"
```

### Migration Failed

1. Check error output
2. Run with `--dry-run`
3. Verify source data integrity
4. Check target database constraints

### Rollback

```bash
# Restore from backup
psql -h localhost -U user -d risk_service < backup_target.sql
```

## Pre-Migration Checklist

- [ ] Backup source database
- [ ] Backup target database
- [ ] Install dependencies (`npm install`)
- [ ] Build TypeScript (`npm run build`)
- [ ] Run migrations (`npm run migrate`)
- [ ] Test connection to both databases

## Post-Migration Checklist

- [ ] Run verification script
- [ ] Check record counts
- [ ] Verify data quality
- [ ] Test Risk Service APIs
- [ ] Update documentation

## Data Mapping Summary

### Risk Fields

- `risk_name` → `title`
- `risk_description` → `description`
- `ai_lifecycle_phase` → `category` (mapped)
- `severity` → `severity` (mapped)
- `likelihood` → `likelihood` (mapped)
- `mitigation_status` → `status` (mapped)
- `risk_owner` → `ownerId` (converted to UUID)

### Vendor Fields

- `vendor_name` → `name`
- `vendor_provides` → `description`
- `risk_score` → `riskLevel` (mapped)
- `review_status` → `complianceStatus` (mapped)

## Migration Stats

After migration, you'll see:

```
📊 Migration Summary
===================
Mode: LIVE

Vendors:
  Processed: 50
  Created: 50
  Failed: 0

Risks:
  Processed: 200
  Created: 200
  Failed: 0

Related:
  Vendor Risks: 75
  Mitigations: 150
```

## Support

- Full documentation: [MIGRATION_GUIDE.md](./MIGRATION_GUIDE.md)
- Risk Service docs: [README.md](./README.md)
- API reference: [API.md](./API.md)

## Emergency Contacts

If migration fails:

1. Stop the migration
2. Check error logs
3. Run verification script
4. Contact development team
5. Restore from backup if needed
