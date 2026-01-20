# Model Data Migration - Quick Reference

## Quick Start

### 1. Configure Environment
```bash
# Copy and edit .env file
cp .env.example .env
# Edit .env with your database credentials
```

### 2. Dry Run (Preview)
```bash
# Unix/Linux/Mac
./scripts/migrate-models.sh --dry-run

# Windows
scripts\migrate-models.bat --dry-run
```

### 3. Run Migration
```bash
# Unix/Linux/Mac
./scripts/migrate-models.sh

# Windows
scripts\migrate-models.bat
```

## Command Options

| Option | Description | Example |
|--------|-------------|---------|
| `--dry-run` | Preview without changes | `./scripts/migrate-models.sh --dry-run` |
| `--batch-size N` | Set batch size | `./scripts/migrate-models.sh --batch-size 50` |
| `--help` | Show help | `./scripts/migrate-models.sh --help` |

## Environment Variables

### Required
```bash
# Monolithic Database
MONOLITH_DB_HOST=localhost
MONOLITH_DB_PORT=5432
MONOLITH_DB_NAME=verifywise
MONOLITH_DB_USER=postgres
MONOLITH_DB_PASSWORD=your_password

# Model Service Database
MODEL_SERVICE_DB_HOST=localhost
MODEL_SERVICE_DB_PORT=5432
MODEL_SERVICE_DB_NAME=model_service
MODEL_SERVICE_DB_USER=postgres
MODEL_SERVICE_DB_PASSWORD=your_password
```

### Optional
```bash
DRY_RUN=false          # Set to 'true' for preview mode
BATCH_SIZE=100         # Number of records per batch
```

## Data Mapping

### Status Mapping
- `PENDING` → `draft`
- `APPROVED` → `deployed`
- `RESTRICTED` → `retired`
- `REJECTED` → `failed`

### Model Type Detection
Based on capabilities field:
- NLP keywords → `nlp`
- Vision keywords → `computer_vision`
- Generative keywords → `generative`
- Classification keywords → `classification`
- Other patterns → `regression`, `clustering`, `reinforcement_learning`
- Default → `other`

## Verification Queries

### Check Record Count
```sql
SELECT COUNT(*) FROM models;
```

### View Recent Migrations
```sql
SELECT name, version, status, created_at
FROM models
ORDER BY created_at DESC
LIMIT 10;
```

### Check Metadata
```sql
SELECT 
  name,
  metadata->>'original_id' as original_id,
  metadata->>'approver' as approver
FROM models
LIMIT 5;
```

## Common Issues

### Connection Failed
- Check database credentials in `.env`
- Verify databases are running
- Test connection: `psql -h localhost -U postgres -d model_service`

### Duplicate Records
- Script automatically skips existing records
- Check output for "Skipping existing model" messages

### Out of Memory
- Reduce batch size: `--batch-size 50`
- Increase Node memory: `export NODE_OPTIONS=--max-old-space-size=4096`

## Rollback

```sql
-- Delete all migrated records
DELETE FROM models 
WHERE metadata->>'migrated_at' IS NOT NULL;
```

## Post-Migration

### 1. Update Owner IDs
```sql
UPDATE models m
SET owner_id = u.id
FROM users u
WHERE m.metadata->>'approver' = u.email;
```

### 2. Create Model Versions
```sql
INSERT INTO model_versions (model_id, version, deployment_status)
SELECT id, version, 'deployed'::deployment_status
FROM models
WHERE status = 'deployed';
```

## Migration Checklist

- [ ] Backup databases
- [ ] Configure `.env`
- [ ] Run dry-run
- [ ] Review output
- [ ] Run migration
- [ ] Verify counts
- [ ] Update owner IDs
- [ ] Create versions
- [ ] Test API

## Support

- Full guide: `MIGRATION_GUIDE.md`
- Script help: `./scripts/migrate-models.sh --help`
- Logs: Check console output for errors
