# Model Data Migration Guide

This guide provides instructions for migrating model inventory data from the monolithic database to the Model Service database.

## Overview

The migration script performs the following operations:

1. **Export**: Retrieves all model inventory records from the monolithic database
2. **Transform**: Converts monolithic schema to Model Service schema
3. **Import**: Inserts transformed data into Model Service database
4. **Verify**: Validates data integrity after migration

## Prerequisites

- Node.js (v14 or higher)
- npm or yarn
- Access to both monolithic and Model Service databases
- Database credentials configured in `.env` file

## Configuration

### Environment Variables

Create or update the `.env` file in the Model Service directory with the following variables:

```bash
# Monolithic Database Configuration
MONOLITH_DB_HOST=localhost
MONOLITH_DB_PORT=5432
MONOLITH_DB_NAME=verifywise
MONOLITH_DB_USER=postgres
MONOLITH_DB_PASSWORD=your_password

# Model Service Database Configuration
MODEL_SERVICE_DB_HOST=localhost
MODEL_SERVICE_DB_PORT=5432
MODEL_SERVICE_DB_NAME=model_service
MODEL_SERVICE_DB_USER=postgres
MODEL_SERVICE_DB_PASSWORD=your_password

# Migration Options (optional)
DRY_RUN=false
BATCH_SIZE=100
```

## Data Transformation

The migration script transforms data as follows:

### Model Inventory → Models

| Monolithic Field | Model Service Field | Transformation |
|-----------------|---------------------|----------------|
| `id` | `metadata.original_id` | Stored in metadata |
| `provider` | `framework` | Direct mapping |
| `model` | `name` | Combined with provider |
| `version` | `version` | Direct mapping |
| `status` | `status` | Mapped (PENDING→draft, APPROVED→deployed, etc.) |
| `capabilities` | `tags` | Split by comma into array |
| `capabilities` | `type` | Analyzed to determine model type |
| `approver` | `metadata.approver` | Stored in metadata |
| `security_assessment` | `metadata.security_assessment` | Stored in metadata |
| `reference_link` | `training_data` | Direct mapping |
| `biases` | `metadata.biases` | Stored in metadata |
| `limitations` | `metadata.limitations` | Stored in metadata |
| `hosting_provider` | `metadata.hosting_provider` | Stored in metadata |
| `security_assessment_data` | `metadata.security_assessment_data` | Stored in metadata |

### Status Mapping

| Monolithic Status | Model Service Status |
|------------------|---------------------|
| PENDING | draft |
| APPROVED | deployed |
| RESTRICTED | retired |
| REJECTED | failed |

### Model Type Detection

The script analyzes the `capabilities` field to determine the model type:

- **nlp**: Contains "nlp", "language", or "text"
- **computer_vision**: Contains "vision", "image", or "video"
- **generative**: Contains "generative", "generation", or "gpt"
- **classification**: Contains "classification" or "classifier"
- **regression**: Contains "regression"
- **clustering**: Contains "clustering"
- **reinforcement_learning**: Contains "reinforcement"
- **other**: Default if no match found

## Running the Migration

### Dry Run (Recommended First)

Preview the migration without making changes:

**Unix/Linux/Mac:**
```bash
cd services/model-service
./scripts/migrate-models.sh --dry-run
```

**Windows:**
```cmd
cd services\model-service
scripts\migrate-models.bat --dry-run
```

### Actual Migration

Perform the actual migration:

**Unix/Linux/Mac:**
```bash
cd services/model-service
./scripts/migrate-models.sh
```

**Windows:**
```cmd
cd services\model-service
scripts\migrate-models.bat
```

### Custom Batch Size

Process records in smaller or larger batches:

**Unix/Linux/Mac:**
```bash
./scripts/migrate-models.sh --batch-size 50
```

**Windows:**
```cmd
scripts\migrate-models.bat --batch-size 50
```

## Migration Output

The script provides detailed output including:

- Connection status for both databases
- Export progress
- Batch processing progress
- Success/failure counts
- Error details (if any)
- Data integrity verification
- Final summary

### Example Output

```
🚀 Model Data Migration Script
============================================================
Monolithic DB: localhost:5432/verifywise
Model Service DB: localhost:5432/model_service
============================================================

🔌 Initializing database connections...
✅ Connected to monolithic database
✅ Connected to Model Service database

📤 Exporting model inventories from monolithic database...
✅ Exported 150 model inventories

🚀 Starting migration of 150 models...
📦 Batch size: 100
🔍 Dry run: NO

📦 Processing batch 1/2 (records 1-100)...
✅ Imported model: OpenAI GPT-4 v1.0.0
✅ Imported model: Google BERT v2.0.0
...
📊 Progress: 66.7% (100/150)

📦 Processing batch 2/2 (records 101-150)...
✅ Imported model: Meta LLaMA v1.0.0
...
📊 Progress: 100.0% (150/150)

🔍 Verifying data integrity...

📊 Verification Results:
   Model Service records: 150
   Expected migrations: 150
✅ Data integrity check passed

============================================================
📊 MIGRATION SUMMARY
============================================================
Total records:          150
Successful migrations:  150
Failed migrations:      0
Skipped records:        0
============================================================

✅ Migration completed!
```

## Verification

After migration, verify the data:

### 1. Check Record Count

```sql
-- In Model Service database
SELECT COUNT(*) FROM models;
```

### 2. Sample Data Inspection

```sql
-- View migrated models
SELECT 
  id,
  name,
  version,
  type,
  status,
  framework,
  created_at
FROM models
ORDER BY created_at DESC
LIMIT 10;
```

### 3. Check Metadata

```sql
-- Verify metadata preservation
SELECT 
  name,
  version,
  metadata->>'original_id' as original_id,
  metadata->>'approver' as approver,
  metadata->>'biases' as biases
FROM models
LIMIT 5;
```

### 4. Verify Tags

```sql
-- Check tags extraction
SELECT 
  name,
  version,
  tags
FROM models
WHERE array_length(tags, 1) > 0
LIMIT 10;
```

## Troubleshooting

### Connection Errors

**Problem**: Cannot connect to database

**Solution**:
- Verify database credentials in `.env`
- Ensure databases are running
- Check network connectivity
- Verify firewall rules

### Duplicate Records

**Problem**: Migration fails with duplicate key errors

**Solution**:
- The script automatically skips existing records
- Check for duplicate model names and versions
- Review the skipped records in the output

### Type Conversion Errors

**Problem**: Invalid enum type errors

**Solution**:
- Verify the Model Service database has the correct enum types
- Run migrations: `npm run migrate`
- Check for custom status values in monolithic database

### Memory Issues

**Problem**: Out of memory errors with large datasets

**Solution**:
- Reduce batch size: `--batch-size 50`
- Process in multiple runs with filters
- Increase Node.js memory: `NODE_OPTIONS=--max-old-space-size=4096`

## Rollback

If you need to rollback the migration:

```sql
-- In Model Service database
-- Delete all migrated records (use with caution!)
DELETE FROM models 
WHERE metadata->>'migrated_at' IS NOT NULL;
```

Or delete specific records:

```sql
-- Delete records from a specific migration run
DELETE FROM models 
WHERE metadata->>'migrated_at' >= '2024-01-15T00:00:00Z';
```

## Post-Migration Tasks

After successful migration:

1. **Update Owner IDs**: Map placeholder owner IDs to actual user IDs
   ```sql
   -- Example: Update owner_id based on approver name
   UPDATE models m
   SET owner_id = u.id
   FROM users u
   WHERE m.metadata->>'approver' = u.email;
   ```

2. **Link Projects**: Associate models with projects if applicable
   ```sql
   -- Example: Link models to projects based on metadata
   UPDATE models m
   SET project_id = p.id
   FROM projects p
   WHERE m.metadata->>'project_name' = p.name;
   ```

3. **Create Model Versions**: Generate initial version records
   ```sql
   -- Create version 1.0.0 for each model
   INSERT INTO model_versions (model_id, version, deployment_status)
   SELECT id, version, 'deployed'::deployment_status
   FROM models
   WHERE status = 'deployed';
   ```

4. **Verify Relationships**: Ensure all foreign keys are valid

5. **Update Application**: Point application to use Model Service API

## Best Practices

1. **Always run dry-run first** to preview changes
2. **Backup databases** before migration
3. **Run during maintenance window** to avoid conflicts
4. **Monitor logs** for errors and warnings
5. **Verify data integrity** after migration
6. **Keep migration logs** for audit trail
7. **Test thoroughly** in staging before production

## Support

For issues or questions:
- Check the troubleshooting section
- Review migration logs
- Contact the development team
- Create an issue in the project repository

## Migration Checklist

- [ ] Backup monolithic database
- [ ] Backup Model Service database
- [ ] Configure `.env` with correct credentials
- [ ] Run dry-run migration
- [ ] Review dry-run output
- [ ] Run actual migration
- [ ] Verify record counts
- [ ] Inspect sample data
- [ ] Update owner IDs
- [ ] Link projects (if applicable)
- [ ] Create model versions
- [ ] Test Model Service API
- [ ] Update application configuration
- [ ] Monitor for issues
- [ ] Document any custom transformations
- [ ] Archive migration logs
