# Risk Service Data Migration Guide

This guide provides comprehensive instructions for migrating risk and vendor data from the monolithic VerifyWise backend to the Risk Service microservice.

## Table of Contents

- [Overview](#overview)
- [Prerequisites](#prerequisites)
- [Migration Process](#migration-process)
- [Data Mapping](#data-mapping)
- [Running the Migration](#running-the-migration)
- [Verification](#verification)
- [Troubleshooting](#troubleshooting)
- [Rollback](#rollback)

## Overview

The migration script transfers the following data from the monolithic database to the Risk Service:

- **Risks** (from `project_risks` table)
- **Vendors** (from `vendors` table)
- **Vendor Risks** (from `vendor_risks` table)
- **Risk Mitigations** (derived from risk mitigation fields)

### What Gets Migrated

✅ Active risks and vendors (non-deleted records)
✅ Risk metadata (severity, likelihood, status, etc.)
✅ Vendor information and risk scores
✅ Vendor risk associations
✅ Mitigation plans and strategies
✅ Timestamps and audit information

### What Doesn't Get Migrated

❌ Deleted records (is_deleted = true)
❌ Demo data (unless explicitly included)
❌ Junction tables for compliance frameworks
❌ Change history tables (these remain in monolith)

## Prerequisites

### 1. Database Access

You need connection strings for both databases:

- **Source Database**: Monolithic PostgreSQL database
- **Target Database**: Risk Service PostgreSQL database

Example connection strings:
```
Source: postgresql://user:password@localhost:5432/verifywise_monolith
Target: postgresql://user:password@localhost:5433/risk_service
```

### 2. Environment Setup

Ensure the Risk Service environment is configured:

```bash
# Navigate to risk-service directory
cd services/risk-service

# Install dependencies
npm install

# Build TypeScript
npm run build

# Set up target database
npm run migrate
```

### 3. Database Backup

**CRITICAL**: Always backup both databases before migration:

```bash
# Backup source database
pg_dump -h localhost -U user -d verifywise_monolith > backup_source.sql

# Backup target database
pg_dump -h localhost -U user -d risk_service > backup_target.sql
```

## Migration Process

### Phase 1: Dry Run

Always start with a dry run to validate the migration without committing changes:

```bash
# Unix/Linux/Mac
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:password@localhost:5432/verifywise_monolith" \
  --dry-run

# Windows
scripts\migrate-risks.bat ^
  --source-db="postgresql://user:password@localhost:5432/verifywise_monolith" ^
  --dry-run
```

The dry run will:
- Test database connections
- Count records to be migrated
- Validate data transformations
- Report any errors
- **NOT** commit any changes

### Phase 2: Test Migration (Single Tenant)

Test with a single tenant first:

```bash
# Unix/Linux/Mac
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:password@localhost:5432/verifywise_monolith" \
  --tenant="tenant_1" \
  --dry-run

# Windows
scripts\migrate-risks.bat ^
  --source-db="postgresql://user:password@localhost:5432/verifywise_monolith" ^
  --tenant="tenant_1" ^
  --dry-run
```

### Phase 3: Live Migration (Single Tenant)

Once dry run succeeds, perform live migration for one tenant:

```bash
# Unix/Linux/Mac
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:password@localhost:5432/verifywise_monolith" \
  --tenant="tenant_1"

# Windows
scripts\migrate-risks.bat ^
  --source-db="postgresql://user:password@localhost:5432/verifywise_monolith" ^
  --tenant="tenant_1"
```

### Phase 4: Verify Single Tenant

Verify the migrated data:

```bash
npm run verify:migration
```

### Phase 5: Full Migration

After successful single-tenant migration, migrate all tenants:

```bash
# Unix/Linux/Mac
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:password@localhost:5432/verifywise_monolith"

# Windows
scripts\migrate-risks.bat ^
  --source-db="postgresql://user:password@localhost:5432/verifywise_monolith"
```

## Data Mapping

### Risk Mapping

| Monolith Field | Risk Service Field | Transformation |
|----------------|-------------------|----------------|
| `id` | `id` | New UUID generated |
| `risk_name` | `title` | Direct copy |
| `risk_description` | `description` | Direct copy |
| `ai_lifecycle_phase` | `category` | Mapped to RiskCategory enum |
| `severity` | `severity` | Mapped to RiskSeverity enum |
| `likelihood` | `likelihood` | Mapped to RiskLikelihood enum |
| `mitigation_status` | `status` | Mapped to RiskStatus enum |
| `risk_owner` | `ownerId` | Converted to string UUID |
| N/A | `riskScore` | Calculated from severity × likelihood |
| N/A | `relatedEntityType` | Set to 'project' |
| N/A | `relatedEntityId` | Placeholder UUID |

### Category Mapping

| AI Lifecycle Phase | Risk Category |
|-------------------|---------------|
| Problem definition & planning | STRATEGIC |
| Data collection & processing | DATA |
| Model development & training | MODEL |
| Model validation & testing | MODEL |
| Deployment & integration | OPERATIONAL |
| Monitoring & maintenance | OPERATIONAL |
| Decommissioning & retirement | OPERATIONAL |

### Severity Mapping

| Monolith Severity | Risk Service Severity |
|------------------|----------------------|
| Negligible | LOW |
| Minor | LOW |
| Moderate | MEDIUM |
| Major | HIGH |
| Critical | CRITICAL |
| Catastrophic | CRITICAL |

### Likelihood Mapping

| Monolith Likelihood | Risk Service Likelihood |
|--------------------|------------------------|
| Rare | RARE |
| Unlikely | UNLIKELY |
| Possible | POSSIBLE |
| Likely | LIKELY |
| Almost Certain | ALMOST_CERTAIN |

### Status Mapping

| Monolith Mitigation Status | Risk Service Status |
|---------------------------|-------------------|
| Not Started | IDENTIFIED |
| In Progress | MITIGATING |
| Completed | MITIGATED |
| On Hold | ACCEPTED |
| Deferred | ACCEPTED |
| Canceled | CLOSED |
| Requires review | IDENTIFIED |

### Vendor Mapping

| Monolith Field | Risk Service Field | Transformation |
|----------------|-------------------|----------------|
| `id` | `id` | New UUID generated |
| `vendor_name` | `name` | Direct copy |
| `vendor_provides` | `description` | Direct copy |
| `vendor_contact_person` | `contactInfo.contactPerson` | Nested in JSON |
| `website` | `contactInfo.website` | Nested in JSON |
| `risk_score` | `riskLevel` | Mapped to RiskLevel enum |
| `review_status` | `complianceStatus` | Mapped to ComplianceStatus enum |

### Risk Score Calculation

Risk scores are calculated on a 0-100 scale:

```
score = (severity_value × likelihood_value) / 20 × 100

Where:
- severity_value: LOW=1, MEDIUM=2, HIGH=3, CRITICAL=4
- likelihood_value: RARE=1, UNLIKELY=2, POSSIBLE=3, LIKELY=4, ALMOST_CERTAIN=5
- Maximum: 4 × 5 = 20
```

Examples:
- LOW severity + RARE likelihood = 5 score
- MEDIUM severity + POSSIBLE likelihood = 30 score
- HIGH severity + LIKELY likelihood = 60 score
- CRITICAL severity + ALMOST_CERTAIN likelihood = 100 score

## Running the Migration

### Command Line Options

```bash
--source-db=<string>   # Source database connection string (REQUIRED)
--dry-run              # Run without committing changes
--tenant=<string>      # Migrate specific tenant only
--skip-vendors         # Skip vendor migration
--skip-risks           # Skip risk migration
```

### Examples

**Dry run for all tenants:**
```bash
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:pass@localhost:5432/monolith" \
  --dry-run
```

**Migrate only vendors:**
```bash
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:pass@localhost:5432/monolith" \
  --skip-risks
```

**Migrate only risks:**
```bash
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:pass@localhost:5432/monolith" \
  --skip-vendors
```

**Migrate specific tenant:**
```bash
./scripts/migrate-risks.sh \
  --source-db="postgresql://user:pass@localhost:5432/monolith" \
  --tenant="tenant_5"
```

### Using npm Scripts

```bash
# Run migration with environment variable
SOURCE_DB="postgresql://user:pass@localhost:5432/monolith" npm run migrate:risks

# Run dry run
SOURCE_DB="postgresql://user:pass@localhost:5432/monolith" npm run migrate:risks:dry-run

# Verify migration
npm run verify:migration
```

## Verification

### Automated Verification

Run the verification script after migration:

```bash
npm run verify:migration
```

The verification script checks:

✅ Database connectivity
✅ Record counts
✅ Required fields presence
✅ Enum value validity
✅ UUID format correctness
✅ Date validity
✅ Relationship integrity
✅ Data quality (no placeholders, valid ranges)

### Manual Verification

Connect to the Risk Service database and run queries:

```sql
-- Check risk counts
SELECT COUNT(*) FROM risks;

-- Check vendor counts
SELECT COUNT(*) FROM vendors;

-- Check risk distribution by category
SELECT category, COUNT(*) 
FROM risks 
GROUP BY category;

-- Check risk distribution by severity
SELECT severity, COUNT(*) 
FROM risks 
GROUP BY severity;

-- Check for placeholder owner IDs
SELECT COUNT(*) 
FROM risks 
WHERE owner_id = '00000000-0000-0000-0000-000000000000';

-- Check vendor risk associations
SELECT v.name, COUNT(r.id) as risk_count
FROM vendors v
LEFT JOIN risks r ON r.related_entity_id = v.id AND r.related_entity_type = 'vendor'
GROUP BY v.id, v.name
ORDER BY risk_count DESC;
```

### Comparison Queries

Compare counts between source and target:

```sql
-- Source database (monolith)
SELECT 
  (SELECT COUNT(*) FROM tenant_1.project_risks WHERE is_deleted = false) as risks,
  (SELECT COUNT(*) FROM tenant_1.vendors WHERE is_deleted = false) as vendors,
  (SELECT COUNT(*) FROM tenant_1.vendor_risks WHERE is_deleted = false) as vendor_risks;

-- Target database (risk service)
SELECT 
  (SELECT COUNT(*) FROM risks) as risks,
  (SELECT COUNT(*) FROM vendors) as vendors,
  (SELECT COUNT(*) FROM risks WHERE related_entity_type = 'vendor') as vendor_risks;
```

## Troubleshooting

### Common Issues

#### 1. Connection Errors

**Error**: `Failed to connect to source database`

**Solution**:
- Verify connection string format
- Check database is running
- Verify credentials
- Check network connectivity
- Ensure PostgreSQL accepts connections

#### 2. Missing Dependencies

**Error**: `Cannot find module 'sequelize'`

**Solution**:
```bash
npm install
npm run build
```

#### 3. Migration Fails Midway

**Error**: `Migration failed with exit code 1`

**Solution**:
- Check the error log for specific issues
- Verify data integrity in source database
- Check for constraint violations
- Review the errors array in migration output
- Run with `--dry-run` to identify issues

#### 4. Placeholder Owner IDs

**Warning**: `Found X risks with placeholder owner IDs`

**Solution**:
This is expected if user IDs from the monolith don't exist in the Auth Service yet. You'll need to:
1. Migrate users to Auth Service first
2. Create a mapping of old user IDs to new UUIDs
3. Update the migration script to use the mapping
4. Re-run the migration

#### 5. Duplicate Records

**Error**: `Unique constraint violation`

**Solution**:
- Check if migration was run multiple times
- Clear target database and re-run
- Use `--tenant` flag to migrate incrementally

### Debug Mode

Enable detailed logging:

```bash
# Set environment variable
export DEBUG=risk-migration:*

# Run migration
./scripts/migrate-risks.sh --source-db="..." --dry-run
```

### Getting Help

If you encounter issues:

1. Check the migration output for error details
2. Run verification script: `npm run verify:migration`
3. Review the errors array in migration stats
4. Check database logs
5. Consult the development team

## Rollback

### Automatic Rollback

The migration uses database transactions. If any error occurs during a tenant migration, changes are automatically rolled back for that tenant.

### Manual Rollback

If you need to rollback a completed migration:

```bash
# Restore from backup
psql -h localhost -U user -d risk_service < backup_target.sql
```

### Selective Rollback

To remove migrated data for a specific tenant:

```sql
-- Delete risks (this will cascade to mitigations)
DELETE FROM risks WHERE created_at >= '2024-01-01';

-- Delete vendors
DELETE FROM vendors WHERE created_at >= '2024-01-01';
```

**Note**: Adjust the date filter to match your migration timestamp.

## Best Practices

### Before Migration

1. ✅ Backup both databases
2. ✅ Run dry run first
3. ✅ Test with single tenant
4. ✅ Verify test migration
5. ✅ Schedule during low-traffic period
6. ✅ Notify stakeholders

### During Migration

1. ✅ Monitor migration progress
2. ✅ Watch for errors in output
3. ✅ Keep backup of migration logs
4. ✅ Don't interrupt the process
5. ✅ Have rollback plan ready

### After Migration

1. ✅ Run verification script
2. ✅ Perform manual spot checks
3. ✅ Compare record counts
4. ✅ Test Risk Service APIs
5. ✅ Update documentation
6. ✅ Keep backups for 30 days

## Migration Checklist

Use this checklist to ensure a smooth migration:

- [ ] Prerequisites completed
  - [ ] Database access verified
  - [ ] Dependencies installed
  - [ ] Target database set up
  - [ ] Backups created

- [ ] Dry Run Phase
  - [ ] Dry run executed successfully
  - [ ] No errors in output
  - [ ] Record counts verified
  - [ ] Data transformations reviewed

- [ ] Test Migration
  - [ ] Single tenant migrated
  - [ ] Verification passed
  - [ ] Manual checks completed
  - [ ] APIs tested

- [ ] Full Migration
  - [ ] All tenants migrated
  - [ ] Verification passed
  - [ ] Record counts match
  - [ ] No placeholder IDs (or documented)

- [ ] Post-Migration
  - [ ] Documentation updated
  - [ ] Team notified
  - [ ] Backups retained
  - [ ] Migration logs archived

## Support

For questions or issues:

- Check this guide first
- Review the troubleshooting section
- Run the verification script
- Contact the development team
- Create an issue in the project repository

## Related Documentation

- [Risk Service README](./README.md)
- [Risk Service Quick Reference](./QUICK_REFERENCE.md)
- [API Documentation](./API.md)
- [Deployment Guide](./DEPLOYMENT_GUIDE.md)
