# Model Data Migration Checklist

Use this checklist to ensure a smooth and successful migration.

## Pre-Migration

### Environment Setup
- [ ] Copy `.env.example` to `.env`
- [ ] Configure monolithic database credentials
  - [ ] `MONOLITH_DB_HOST`
  - [ ] `MONOLITH_DB_PORT`
  - [ ] `MONOLITH_DB_NAME`
  - [ ] `MONOLITH_DB_USER`
  - [ ] `MONOLITH_DB_PASSWORD`
- [ ] Configure Model Service database credentials
  - [ ] `MODEL_SERVICE_DB_HOST`
  - [ ] `MODEL_SERVICE_DB_PORT`
  - [ ] `MODEL_SERVICE_DB_NAME`
  - [ ] `MODEL_SERVICE_DB_USER`
  - [ ] `MODEL_SERVICE_DB_PASSWORD`
- [ ] Set migration options (optional)
  - [ ] `DRY_RUN` (default: false)
  - [ ] `BATCH_SIZE` (default: 100)

### Database Preparation
- [ ] Backup monolithic database
- [ ] Backup Model Service database
- [ ] Verify monolithic database is accessible
- [ ] Verify Model Service database is accessible
- [ ] Run Model Service database migrations
  ```bash
  npm run migrate
  ```
- [ ] Verify Model Service tables exist
  ```sql
  \dt  -- In psql
  ```

### Dependencies
- [ ] Install Node.js (v14 or higher)
- [ ] Install npm dependencies
  ```bash
  npm install
  ```
- [ ] Verify ts-node is available
  ```bash
  npx ts-node --version
  ```

## Migration Execution

### Dry Run (Preview)
- [ ] Run dry-run migration
  ```bash
  npm run migrate:models:dry-run
  ```
- [ ] Review dry-run output
- [ ] Check for any errors or warnings
- [ ] Verify expected record count
- [ ] Review sample transformations

### Actual Migration
- [ ] Run actual migration
  ```bash
  npm run migrate:models
  ```
- [ ] Monitor migration progress
- [ ] Check for errors in output
- [ ] Note migration statistics
  - [ ] Total records
  - [ ] Successful migrations
  - [ ] Failed migrations
  - [ ] Skipped records
- [ ] Save migration logs

## Post-Migration Verification

### Automated Verification
- [ ] Run verification script
  ```bash
  npm run verify:migration
  ```
- [ ] Review verification results
- [ ] Ensure all checks passed
  - [ ] Record count verification
  - [ ] Original ID preservation
  - [ ] Sample data integrity
  - [ ] Metadata preservation
  - [ ] Tags extraction

### Manual Verification

#### Record Count
- [ ] Check total record count
  ```sql
  SELECT COUNT(*) FROM models;
  ```
- [ ] Compare with monolithic count
  ```sql
  SELECT COUNT(*) FROM model_inventories 
  WHERE is_demo = false OR is_demo IS NULL;
  ```

#### Sample Data Inspection
- [ ] View recent migrations
  ```sql
  SELECT id, name, version, type, status, framework, created_at
  FROM models
  ORDER BY created_at DESC
  LIMIT 10;
  ```
- [ ] Check metadata preservation
  ```sql
  SELECT 
    name,
    version,
    metadata->>'original_id' as original_id,
    metadata->>'approver' as approver,
    metadata->>'biases' as biases
  FROM models
  LIMIT 5;
  ```
- [ ] Verify tags extraction
  ```sql
  SELECT name, version, tags
  FROM models
  WHERE array_length(tags, 1) > 0
  LIMIT 10;
  ```

#### Data Integrity
- [ ] Verify status mapping
  ```sql
  SELECT status, COUNT(*) 
  FROM models 
  GROUP BY status;
  ```
- [ ] Verify model types
  ```sql
  SELECT type, COUNT(*) 
  FROM models 
  GROUP BY type;
  ```
- [ ] Check for NULL values
  ```sql
  SELECT 
    COUNT(*) as total,
    COUNT(name) as has_name,
    COUNT(version) as has_version,
    COUNT(framework) as has_framework
  FROM models;
  ```

## Post-Migration Tasks

### Data Updates
- [ ] Update owner IDs
  ```sql
  UPDATE models m
  SET owner_id = u.id
  FROM users u
  WHERE m.metadata->>'approver' = u.email;
  ```
- [ ] Verify owner ID updates
  ```sql
  SELECT COUNT(*) 
  FROM models 
  WHERE owner_id != '00000000-0000-0000-0000-000000000000';
  ```

### Create Related Records
- [ ] Create model versions
  ```sql
  INSERT INTO model_versions (model_id, version, deployment_status)
  SELECT id, version, 'deployed'::deployment_status
  FROM models
  WHERE status = 'deployed';
  ```
- [ ] Verify version creation
  ```sql
  SELECT COUNT(*) FROM model_versions;
  ```

### Link Projects (if applicable)
- [ ] Link models to projects
  ```sql
  UPDATE models m
  SET project_id = p.id
  FROM projects p
  WHERE m.metadata->>'project_name' = p.name;
  ```
- [ ] Verify project links
  ```sql
  SELECT COUNT(*) 
  FROM models 
  WHERE project_id IS NOT NULL;
  ```

## Application Integration

### API Testing
- [ ] Test Model Service API endpoints
  - [ ] GET /api/models
  - [ ] GET /api/models/:id
  - [ ] POST /api/models
  - [ ] PUT /api/models/:id
  - [ ] DELETE /api/models/:id
- [ ] Verify API responses
- [ ] Check error handling

### Frontend Integration
- [ ] Update frontend configuration
- [ ] Point to Model Service API
- [ ] Test model listing
- [ ] Test model details
- [ ] Test model creation
- [ ] Test model updates

### Event Publishing
- [ ] Verify event publishing works
- [ ] Check RabbitMQ for events
- [ ] Test event consumption by other services

## Monitoring and Validation

### Service Health
- [ ] Check Model Service health endpoint
  ```bash
  curl http://localhost:3003/health
  ```
- [ ] Verify service registration in Consul
- [ ] Check service metrics in Prometheus
- [ ] Review service logs

### Performance
- [ ] Monitor query performance
- [ ] Check database connection pool
- [ ] Review API response times
- [ ] Monitor memory usage

### Error Monitoring
- [ ] Set up error alerts
- [ ] Monitor error logs
- [ ] Check for any migration-related errors
- [ ] Review application logs

## Documentation

### Update Documentation
- [ ] Document any custom transformations
- [ ] Update API documentation
- [ ] Update deployment guides
- [ ] Document any issues encountered

### Archive Logs
- [ ] Save migration logs
- [ ] Save verification results
- [ ] Document migration date and time
- [ ] Note any special considerations

## Rollback Plan (if needed)

### Preparation
- [ ] Document current state
- [ ] Backup current Model Service data
- [ ] Prepare rollback SQL script

### Rollback Execution
- [ ] Stop Model Service
- [ ] Execute rollback script
  ```sql
  DELETE FROM models 
  WHERE metadata->>'migrated_at' IS NOT NULL;
  ```
- [ ] Verify rollback
- [ ] Restart Model Service
- [ ] Test application

## Final Validation

### Smoke Tests
- [ ] Create a new model via API
- [ ] Retrieve model by ID
- [ ] Update model
- [ ] Delete model
- [ ] List all models

### User Acceptance
- [ ] Notify stakeholders
- [ ] Conduct user acceptance testing
- [ ] Gather feedback
- [ ] Address any issues

### Sign-off
- [ ] Technical lead approval
- [ ] Product owner approval
- [ ] Document completion
- [ ] Close migration ticket

## Post-Migration Cleanup

### Optional Cleanup
- [ ] Remove migration scripts (if desired)
- [ ] Archive migration documentation
- [ ] Update runbooks
- [ ] Share lessons learned

### Monitoring Period
- [ ] Monitor for 24 hours
- [ ] Check error rates
- [ ] Review performance metrics
- [ ] Address any issues

## Success Criteria

- [ ] All records migrated successfully
- [ ] No data loss
- [ ] All verification checks passed
- [ ] API endpoints working
- [ ] Frontend integration complete
- [ ] No critical errors
- [ ] Performance acceptable
- [ ] Stakeholder approval received

---

## Notes

Use this space to document any issues, decisions, or special considerations:

```
Date: _______________
Executed by: _______________
Issues encountered: _______________
Resolution: _______________
```

---

**Migration Status**: ⬜ Not Started | ⬜ In Progress | ⬜ Complete

**Completion Date**: _______________

**Signed off by**: _______________
