# Project Data Migration Guide

This guide provides comprehensive instructions for migrating project data from the monolithic VerifyWise backend to the Project Service microservice.

## Overview

The migration process extracts the following data from the monolithic database:
- **Projects** → Project Service projects
- **Assessments** → Project Service assessments (expanded for multiple compliance frameworks)
- **Controls** → Project Service tasks
- **Project Members** → Project team members
- **Questions/Topics/Subtopics** → Assessment questions
- **Auto-generated Milestones** → Project milestones
- **Auto-generated Compliance Records** → Compliance tracking

## Prerequisites

### 1. Environment Setup

Ensure both databases are accessible:

```bash
# Monolithic database (source)
export MONOLITH_DB_HOST="localhost"
export MONOLITH_DB_PORT="5432"
export MONOLITH_DB_NAME="verifywise"
export MONOLITH_DB_USER="postgres"
export MONOLITH_DB_PASSWORD="your_password"

# Project Service database (target)
export PROJECT_SERVICE_DB_HOST="localhost"
export PROJECT_SERVICE_DB_PORT="5432"
export PROJECT_SERVICE_DB_NAME="project_service"
export PROJECT_SERVICE_DB_USER="postgres"
export PROJECT_SERVICE_DB_PASSWORD="your_password"
```

### 2. Dependencies

Install required dependencies:

```bash
cd verifywise-develop/services/project-service
npm install
```

### 3. Database Setup

Ensure the Project Service database exists and migrations are run:

```bash
# Create database if it doesn't exist
createdb -h $PROJECT_SERVICE_DB_HOST -U $PROJECT_SERVICE_DB_USER $PROJECT_SERVICE_DB_NAME

# Run migrations
npm run migrate
```

## Migration Process

### Step 1: Pre-Migration Checks

1. **Backup existing data** (if any):
   ```bash
   export BACKUP_BEFORE_MIGRATION=true
   ```

2. **Verify database connections**:
   ```bash
   # Test monolithic database
   pg_isready -h $MONOLITH_DB_HOST -p $MONOLITH_DB_PORT -U $MONOLITH_DB_USER -d $MONOLITH_DB_NAME

   # Test Project Service database
   pg_isready -h $PROJECT_SERVICE_DB_HOST -p $PROJECT_SERVICE_DB_PORT -U $PROJECT_SERVICE_DB_USER -d $PROJECT_SERVICE_DB_NAME
   ```

### Step 2: Run Migration

Execute the migration script:

```bash
# Linux/macOS
./scripts/migrate-projects.sh

# Windows
scripts\migrate-projects.bat

# Or run directly with Node.js
npx ts-node scripts/migrate-projects.ts
```

### Step 3: Verify Migration

Run the verification script to ensure data integrity:

```bash
npx ts-node scripts/verify-migration.ts
```

## Data Mapping

### Projects Mapping

| Monolithic Field | Project Service Field | Transformation |
|------------------|----------------------|----------------|
| `id` | `id` | Integer → UUID |
| `project_title` | `name` | Direct mapping |
| `description` | `description` | Enhanced with goal, industry, risk classification |
| `owner` | `ownerId` | Integer → UUID (via user mapping) |
| `start_date` | `startDate` | Direct mapping |
| N/A | `endDate` | Set to null (not available in monolith) |
| `ai_risk_classification` | `complianceFrameworks` | Mapped to appropriate frameworks |
| N/A | `status` | Derived from `last_updated` |
| N/A | `teamMembers` | From `projects_members` table |

### Assessments Mapping

| Monolithic Field | Project Service Field | Transformation |
|------------------|----------------------|----------------|
| `id` | `id` | Integer → UUID |
| `project_id` | `projectId` | Integer → UUID (via project mapping) |
| N/A | `framework` | Multiple assessments created per framework |
| N/A | `status` | Derived from question completion |
| N/A | `completionPercentage` | Calculated from answered questions |
| Topics/Subtopics/Questions | `questions` | Hierarchical structure flattened |

### Tasks Mapping (from Controls)

| Monolithic Field | Project Service Field | Transformation |
|------------------|----------------------|----------------|
| `id` | `id` | Integer → UUID |
| `control_category_id` → `project_id` | `projectId` | Via control categories |
| `title` | `title` | Direct mapping |
| `description` | `description` | Enhanced with implementation details |
| `owner` | `assigneeId` | Integer → UUID (via user mapping) |
| `status` | `status` | Mapped to task status enum |
| `due_date` | `dueDate` | Direct mapping |
| N/A | `priority` | Derived from status |

## Generated Data

### Milestones

For each migrated project, the following milestones are automatically created:

1. **Project Initiation** (1 week after start date)
2. **Risk Assessment Complete** (1 month after start date)
3. **Compliance Review** (2 months after start date)

### Compliance Records

Compliance records are created for each project based on their compliance frameworks:

- EU AI Act (for high-risk AI systems)
- ISO 42001 (for all AI projects)
- NIST AI RMF (for all AI projects)
- ISO 27001 (for all projects)

## Troubleshooting

### Common Issues

1. **Connection Errors**
   ```
   Error: Connection refused
   ```
   - Verify database is running
   - Check connection parameters
   - Ensure firewall allows connections

2. **Permission Errors**
   ```
   Error: Permission denied
   ```
   - Verify database user has required permissions
   - Check if user can create/read/write tables

3. **Data Type Errors**
   ```
   Error: Invalid UUID format
   ```
   - Ensure user ID mappings are properly loaded
   - Check if Auth Service migration was completed first

4. **Foreign Key Violations**
   ```
   Error: Foreign key constraint violation
   ```
   - Verify project relationships exist
   - Check if referenced projects were migrated successfully

### Recovery Steps

1. **Rollback Migration**
   ```bash
   # Restore from backup if created
   psql -h $PROJECT_SERVICE_DB_HOST -U $PROJECT_SERVICE_DB_USER -d $PROJECT_SERVICE_DB_NAME < backup_file.sql
   ```

2. **Partial Re-run**
   ```bash
   # Clear specific tables and re-run
   psql -h $PROJECT_SERVICE_DB_HOST -U $PROJECT_SERVICE_DB_USER -d $PROJECT_SERVICE_DB_NAME -c "TRUNCATE TABLE projects CASCADE;"
   ```

3. **Debug Mode**
   ```bash
   # Run with detailed logging
   DEBUG=true npx ts-node scripts/migrate-projects.ts
   ```

## Validation Checklist

After migration, verify the following:

- [ ] All projects migrated successfully
- [ ] Project owners are correctly mapped
- [ ] Team members are properly assigned
- [ ] Assessments created for appropriate frameworks
- [ ] Assessment questions populated correctly
- [ ] Tasks created from controls
- [ ] Task assignments preserved
- [ ] Milestones created for all projects
- [ ] Compliance records generated
- [ ] No orphaned records
- [ ] Foreign key relationships intact
- [ ] Data types correct
- [ ] Timestamps preserved where possible

## Post-Migration Steps

1. **Update API Gateway**
   - Configure routing for Project Service endpoints
   - Test routing rules

2. **Test API Endpoints**
   ```bash
   # Test project endpoints
   curl -X GET http://localhost:3000/api/projects
   curl -X GET http://localhost:3000/api/projects/{project-id}
   
   # Test assessment endpoints
   curl -X GET http://localhost:3000/api/projects/{project-id}/assessments
   
   # Test task endpoints
   curl -X GET http://localhost:3000/api/projects/{project-id}/tasks
   ```

3. **Frontend Integration**
   - Update frontend to use new API endpoints
   - Test all project-related functionality
   - Verify data displays correctly

4. **Performance Testing**
   - Test with production data volumes
   - Monitor query performance
   - Optimize indexes if needed

## Monitoring

After migration, monitor the following metrics:

- **Data Integrity**: Regular verification scripts
- **Performance**: Query response times
- **Error Rates**: API endpoint error rates
- **Usage Patterns**: Most accessed endpoints

## Support

For issues during migration:

1. Check the troubleshooting section above
2. Review migration logs for specific errors
3. Run the verification script to identify issues
4. Consult the Project Service documentation

## Migration Script Reference

### Main Scripts

- `migrate-projects.ts` - Main migration logic
- `migrate-projects.sh` - Linux/macOS execution script
- `migrate-projects.bat` - Windows execution script
- `verify-migration.ts` - Post-migration verification

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `MONOLITH_DB_HOST` | Monolithic database host | localhost |
| `MONOLITH_DB_PORT` | Monolithic database port | 5432 |
| `MONOLITH_DB_NAME` | Monolithic database name | verifywise |
| `MONOLITH_DB_USER` | Monolithic database user | postgres |
| `MONOLITH_DB_PASSWORD` | Monolithic database password | password |
| `PROJECT_SERVICE_DB_HOST` | Project Service database host | localhost |
| `PROJECT_SERVICE_DB_PORT` | Project Service database port | 5432 |
| `PROJECT_SERVICE_DB_NAME` | Project Service database name | project_service |
| `PROJECT_SERVICE_DB_USER` | Project Service database user | postgres |
| `PROJECT_SERVICE_DB_PASSWORD` | Project Service database password | password |
| `BACKUP_BEFORE_MIGRATION` | Create backup before migration | false |

This migration ensures a smooth transition from the monolithic architecture to the Project Service microservice while preserving all critical project data and relationships.