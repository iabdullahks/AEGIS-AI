# Policy Data Migration Guide

This guide explains how to migrate policy data from the monolithic VerifyWise database to the Policy Service database.

## Overview

The migration script transfers:
- **Policies** from `policy_manager` table
- **Policy Versions** (created automatically for each policy)
- **Policy Templates** (if they exist in the tenant schema)

## Prerequisites

1. **Source Database Access**: Connection string to the monolithic database
2. **Target Database Setup**: Policy Service database must be initialized with migrations
3. **Node.js and TypeScript**: Required to run the migration script
4. **Environment Variables**: Properly configured `.env` file

## Environment Setup

Create or update `.env` file in the Policy Service directory:

```bash
# Target Database (Policy Service)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=policy_service_db
DB_USER=postgres
DB_PASSWORD=postgres

# Optional: Service Registry, Event Bus, etc.
# (Not required for migration, but needed for service operation)
```

## Migration Steps

### Step 1: Dry Run (Recommended)

Always perform a dry run first to preview the migration without making changes:

```bash
# Unix/Linux/Mac
./scripts/migrate-policies.sh --source-db="postgresql://user:password@host:port/database" --dry-run

# Windows
scripts\migrate-policies.bat --source-db="postgresql://user:password@host:port/database" --dry-run

# Or using npm
npm run migrate:policies -- --source-db="postgresql://user:password@host:port/database" --dry-run
```

### Step 2: Review Dry Run Output

The dry run will show:
- Number of tenants to migrate
- Number of policies per tenant
- Number of policy templates (if any)
- Any potential errors or warnings

Example output:
```
🚀 Starting Policy Data Migration
Mode: DRY RUN
Tenant: ALL
-----------------------------------

🔌 Testing database connections...
✅ Source database connected
✅ Target database connected

Found 3 tenant(s) to migrate

📦 Migrating tenant: tenant_1
   Organization: Acme Corp
-----------------------------------

📋 Migrating policies...
   Found 25 policies
   [DRY RUN] Would create policy: AI Ethics Policy
   [DRY RUN] Would create policy: Data Privacy Policy
   ...
✅ Policies migrated: 25/25

📊 Migration Summary
===================
Mode: DRY RUN

Policies:
  Processed: 25
  Created: 25
  Failed: 0
  Versions Created: 25
```

### Step 3: Run Live Migration

Once you're satisfied with the dry run, perform the actual migration:

```bash
# Unix/Linux/Mac
./scripts/migrate-policies.sh --source-db="postgresql://user:password@host:port/database"

# Windows
scripts\migrate-policies.bat --source-db="postgresql://user:password@host:port/database"

# Or using npm
npm run migrate:policies -- --source-db="postgresql://user:password@host:port/database"
```

### Step 4: Verify Migration

After migration, verify data integrity:

```bash
npm run verify:migration
```

The verification script checks:
- Policy count
- Policy versions (each policy should have at least one version)
- Policy templates
- Orphaned records
- Data integrity (NULL fields)
- Required fields
- Status distribution
- Category distribution

## Migration Options

### Migrate Specific Tenant

To migrate only a specific tenant:

```bash
npm run migrate:policies -- --source-db="..." --tenant=tenant_123
```

### Skip Policy Templates

To skip policy template migration:

```bash
npm run migrate:policies -- --source-db="..." --skip-templates
```

### Skip Policies

To migrate only templates (not policies):

```bash
npm run migrate:policies -- --source-db="..." --skip-policies
```

## Data Transformation

### Policy Status Mapping

The migration maps monolithic statuses to Policy Service statuses:

| Monolithic Status | Policy Service Status |
|-------------------|----------------------|
| Draft             | draft                |
| Under Review      | under_review         |
| Approved          | approved             |
| Published         | published            |
| Archived          | archived             |
| Deprecated        | archived             |

### Policy Category Determination

Categories are determined from policy tags:

| Tags                                    | Category            |
|-----------------------------------------|---------------------|
| AI ethics, Fairness                     | ai_ethics           |
| Privacy, Data governance                | data_privacy        |
| Security                                | security            |
| Model risk, LLM                         | model_governance    |
| Compliance, EU AI Act, ISO              | compliance          |
| Vendor management                       | vendor_management   |
| Risk-related tags                       | risk_management     |
| Other                                   | general             |

### User ID Conversion

User IDs are converted from integers to UUIDs:
- **Placeholder Format**: `00000000-0000-0000-0000-{user_id_padded}`
- **Production**: Should be mapped to actual Auth Service user UUIDs

⚠️ **Important**: In production, you should map user IDs to actual Auth Service UUIDs before or after migration.

## Troubleshooting

### Connection Errors

**Problem**: Cannot connect to source or target database

**Solution**:
- Verify connection strings
- Check network connectivity
- Ensure databases are running
- Verify credentials

### Missing Tables

**Problem**: `policy_manager` table not found in tenant schema

**Solution**:
- Verify tenant hash is correct
- Check if tenant has any policies
- Ensure source database schema is correct

### Orphaned Records

**Problem**: Verification shows orphaned policy versions

**Solution**:
- Review migration logs for errors
- Check if policies were created successfully
- Re-run migration if needed

### NULL Required Fields

**Problem**: Verification shows NULL required fields

**Solution**:
- Review source data quality
- Check transformation logic
- Update migration script if needed

## Post-Migration Tasks

### 1. Update User ID Mappings

Map placeholder user IDs to actual Auth Service UUIDs:

```sql
-- Example: Update owner_id for policies
UPDATE policies
SET owner_id = (
  SELECT auth_user_id 
  FROM user_id_mapping 
  WHERE monolith_user_id = (metadata->>'author_id')::int
)
WHERE owner_id LIKE '00000000-0000-0000-0000-%';
```

### 2. Link Policies to Projects

If policies should be linked to specific projects:

```sql
-- Example: Link policies to projects based on metadata
UPDATE policies
SET metadata = jsonb_set(
  metadata,
  '{project_id}',
  to_jsonb(project_mapping.project_id)
)
FROM project_mapping
WHERE policies.metadata->>'original_id' = project_mapping.policy_id::text;
```

### 3. Set Up Policy Acknowledgments

If you need to migrate policy acknowledgment data:

```sql
-- This would require a separate migration script
-- based on your acknowledgment tracking in the monolith
```

### 4. Verify Compliance Framework Mappings

Ensure policies are properly mapped to compliance frameworks:

```bash
# Check framework distribution
SELECT 
  metadata->>'framework' as framework,
  COUNT(*) as count
FROM policies
GROUP BY metadata->>'framework';
```

## Rollback

If you need to rollback the migration:

```sql
-- Delete all migrated policies
DELETE FROM policy_versions;
DELETE FROM policies WHERE metadata->>'migrated_at' IS NOT NULL;
DELETE FROM policy_templates WHERE metadata->>'migrated_at' IS NOT NULL;
```

⚠️ **Warning**: This will delete all migrated data. Use with caution.

## Performance Considerations

- **Batch Size**: Migration processes policies one at a time for safety
- **Transaction Scope**: Each tenant is migrated in a single transaction
- **Large Datasets**: For tenants with >1000 policies, consider:
  - Running during off-peak hours
  - Monitoring database performance
  - Increasing connection pool size if needed

## Support

For issues or questions:
1. Check the migration logs for detailed error messages
2. Review the verification report
3. Consult the Policy Service documentation
4. Contact the development team

## Example: Complete Migration Workflow

```bash
# 1. Set up environment
cd services/policy-service
cp .env.example .env
# Edit .env with your database credentials

# 2. Run database migrations
npm run migrate

# 3. Dry run migration
npm run migrate:policies -- \
  --source-db="postgresql://user:pass@localhost:5432/verifywise" \
  --dry-run

# 4. Review output and verify everything looks correct

# 5. Run actual migration
npm run migrate:policies -- \
  --source-db="postgresql://user:pass@localhost:5432/verifywise"

# 6. Verify migration
npm run verify:migration

# 7. Check results
# - Review verification output
# - Spot-check a few policies in the database
# - Test Policy Service endpoints

# 8. Post-migration tasks
# - Update user ID mappings
# - Link policies to projects
# - Set up compliance framework mappings
```

## Migration Checklist

- [ ] Source database connection string obtained
- [ ] Target database initialized with migrations
- [ ] Environment variables configured
- [ ] Dry run completed successfully
- [ ] Dry run output reviewed
- [ ] Live migration executed
- [ ] Verification script run
- [ ] All verification checks passed
- [ ] User ID mappings updated
- [ ] Policy-project links established
- [ ] Compliance framework mappings verified
- [ ] Policy Service tested with migrated data
- [ ] Migration documented and logged
