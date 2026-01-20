# Project Data Migration - Quick Reference

## Quick Start

```bash
# 1. Set environment variables
export MONOLITH_DB_HOST="localhost"
export MONOLITH_DB_NAME="verifywise"
export MONOLITH_DB_USER="postgres"
export MONOLITH_DB_PASSWORD="your_password"

export PROJECT_SERVICE_DB_HOST="localhost"
export PROJECT_SERVICE_DB_NAME="project_service"
export PROJECT_SERVICE_DB_USER="postgres"
export PROJECT_SERVICE_DB_PASSWORD="your_password"

# 2. Run migration
cd verifywise-develop/services/project-service
./scripts/migrate-projects.sh

# 3. Verify migration
npx ts-node scripts/verify-migration.ts
```

## Migration Commands

| Command | Description |
|---------|-------------|
| `./scripts/migrate-projects.sh` | Run full migration (Linux/macOS) |
| `scripts\migrate-projects.bat` | Run full migration (Windows) |
| `npx ts-node scripts/migrate-projects.ts` | Run migration directly |
| `npx ts-node scripts/verify-migration.ts` | Verify migration results |
| `npm run migrate` | Run database migrations |

## Environment Variables

### Required
- `MONOLITH_DB_HOST` - Source database host
- `MONOLITH_DB_NAME` - Source database name
- `MONOLITH_DB_USER` - Source database user
- `MONOLITH_DB_PASSWORD` - Source database password
- `PROJECT_SERVICE_DB_HOST` - Target database host
- `PROJECT_SERVICE_DB_NAME` - Target database name
- `PROJECT_SERVICE_DB_USER` - Target database user
- `PROJECT_SERVICE_DB_PASSWORD` - Target database password

### Optional
- `BACKUP_BEFORE_MIGRATION=true` - Create backup before migration
- `DEBUG=true` - Enable debug logging

## Data Mapping Summary

| Source | Target | Count |
|--------|--------|-------|
| `projects` | `projects` | 1:1 |
| `assessments` | `assessments` | 1:N (per framework) |
| `controls` | `tasks` | 1:1 |
| `projects_members` | `project.teamMembers` | N:1 |
| `topics/subtopics/questions` | `assessment.questions` | N:1 |
| Auto-generated | `milestones` | 3 per project |
| Auto-generated | `compliance_records` | Per framework |

## Verification Checklist

- [ ] Database connections successful
- [ ] Project count matches
- [ ] All projects have owners
- [ ] All projects have names
- [ ] Assessments linked to projects
- [ ] Tasks linked to projects
- [ ] Milestones created (3 per project)
- [ ] Compliance records created
- [ ] No orphaned records
- [ ] Relationships intact

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| Connection refused | Check database is running and accessible |
| Permission denied | Verify user has required database permissions |
| UUID format error | Ensure Auth Service migration completed first |
| Foreign key violation | Check project relationships exist |
| Count mismatch | Review migration logs for skipped records |

## Post-Migration Steps

1. **Test API endpoints**
   ```bash
   curl -X GET http://localhost:3000/api/projects
   ```

2. **Update API Gateway routing**
   - Configure `/api/projects/*` routes
   - Configure `/api/assessments/*` routes
   - Configure `/api/tasks/*` routes

3. **Frontend integration**
   - Update API calls to new endpoints
   - Test project functionality

## Rollback

```bash
# If backup was created
psql -h $PROJECT_SERVICE_DB_HOST -U $PROJECT_SERVICE_DB_USER -d $PROJECT_SERVICE_DB_NAME < backup_file.sql

# Or truncate and re-run
psql -h $PROJECT_SERVICE_DB_HOST -U $PROJECT_SERVICE_DB_USER -d $PROJECT_SERVICE_DB_NAME -c "TRUNCATE TABLE projects CASCADE;"
```

## Support Files

- `MIGRATION_GUIDE.md` - Detailed migration guide
- `scripts/migrate-projects.ts` - Main migration script
- `scripts/verify-migration.ts` - Verification script
- `scripts/migrate-projects.sh` - Linux/macOS runner
- `scripts/migrate-projects.bat` - Windows runner

## Success Indicators

✅ Migration completed without errors
✅ Verification script shows all tests passed
✅ API endpoints respond correctly
✅ Data displays properly in frontend
✅ No performance issues observed

## Next Steps After Migration

1. Monitor Project Service performance
2. Update monitoring dashboards
3. Train team on new API endpoints
4. Plan monolith decommissioning
5. Document lessons learned