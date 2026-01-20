# Project Service Checkpoint Validation Guide

This guide provides comprehensive instructions for validating the Project Service implementation as part of the microservices architecture migration checkpoint.

## Overview

The Project Service checkpoint validation tests the following key areas:

1. **Project Management Workflows** - CRUD operations, team management, status tracking
2. **Assessment Workflows** - Assessment creation, question answering, progress tracking
3. **Task Management** - Task creation, assignment, status updates, project task listing
4. **CE Marking Registry** - Compliance record management and CE marking status tracking
5. **Event Publishing and Consumption** - Verification of event-driven architecture integration
6. **Service Health Monitoring** - Health checks, metrics, and service status

## Prerequisites

### 1. Service Dependencies

Ensure the following infrastructure services are running:

- **PostgreSQL Database** - For data persistence
- **RabbitMQ/Event Bus** - For event publishing and consumption
- **Service Registry** (Consul/Eureka) - For service discovery
- **Configuration Service** - For centralized configuration

### 2. Environment Setup

1. **Database Setup**:
   ```bash
   # Run database migrations
   npm run migrate
   ```

2. **Environment Variables**:
   ```bash
   # Copy environment template
   cp .env.example .env
   
   # Configure required variables:
   # - DATABASE_URL
   # - RABBITMQ_URL
   # - SERVICE_REGISTRY_URL
   # - CONFIG_SERVICE_URL
   ```

3. **Dependencies**:
   ```bash
   # Install dependencies
   npm install
   
   # Build the project
   npm run build
   ```

## Running the Validation

### Method 1: Automated Script (Recommended)

#### On Linux/macOS:
```bash
# Make script executable
chmod +x scripts/validate-checkpoint.sh

# Run validation
./scripts/validate-checkpoint.sh
```

#### On Windows:
```cmd
# Run validation
scripts\validate-checkpoint.bat
```

### Method 2: Manual Execution

1. **Start the Project Service**:
   ```bash
   npm run dev
   ```

2. **Run Validation Script**:
   ```bash
   npx ts-node scripts/validate-checkpoint.ts
   ```

### Method 3: Using npm script

Add to package.json scripts section:
```json
{
  "scripts": {
    "validate": "ts-node scripts/validate-checkpoint.ts"
  }
}
```

Then run:
```bash
npm run validate
```

## Validation Test Categories

### 1. Service Health Validation

**Tests:**
- Health endpoint (`/health`) responds correctly
- Metrics endpoint (`/metrics`) returns Prometheus metrics
- Service identifies itself correctly

**Expected Results:**
- Health status: `healthy`
- Service name: `project-service`
- Metrics contain project service specific metrics

### 2. Project Management Workflows

**Tests:**
- Create project with team members and compliance frameworks
- Retrieve project by ID
- List all projects
- Update project details
- Add team members to project

**Expected Results:**
- All CRUD operations work correctly
- Team member management functions properly
- Project data persists correctly

### 3. Assessment Workflows

**Tests:**
- Create assessment for EU AI Act framework
- Retrieve assessment details
- Answer assessment questions
- Track assessment progress

**Expected Results:**
- Assessment creation generates default questions
- Question answering updates completion percentage
- Progress tracking works accurately

### 4. Task Management

**Tests:**
- Create task with assignment and due date
- Retrieve task details
- Update task assignment
- Update task status
- List tasks for project

**Expected Results:**
- Task CRUD operations work correctly
- Task assignment and status updates function properly
- Project-task relationships maintained

### 5. CE Marking Registry (Compliance Records)

**Tests:**
- Create compliance record for project
- Retrieve compliance record
- Update CE marking status
- List compliance records for project

**Expected Results:**
- Compliance record management works correctly
- CE marking status tracking functions properly
- Project-compliance record relationships maintained

### 6. Event Publishing and Consumption

**Tests:**
- Verify service can publish events (indirect testing)
- Verify service can consume events (service startup validation)
- Check event bus connectivity

**Expected Results:**
- Service starts without event bus connection errors
- Operations that should trigger events complete successfully

## Interpreting Results

### Success Indicators

- ✅ **All tests pass**: Service is ready for production
- 🎯 **Success rate > 95%**: Minor issues that don't affect core functionality
- 📊 **Comprehensive coverage**: All major workflows tested

### Failure Indicators

- ❌ **Health check fails**: Service not running or misconfigured
- ❌ **Database operations fail**: Database connectivity or migration issues
- ❌ **Event publishing fails**: Event bus connectivity issues

### Common Issues and Solutions

#### 1. Service Not Running
```
❌ Service Health Check: Health check failed: Request failed: connect ECONNREFUSED
```

**Solution:**
```bash
# Start the service
npm run dev

# Or check if running on different port
netstat -tulpn | grep :3003
```

#### 2. Database Connection Issues
```
❌ Project Creation: Project creation failed: Connection refused
```

**Solution:**
```bash
# Check database connection
psql -h localhost -U your_user -d project_service_db

# Run migrations
npm run migrate
```

#### 3. Missing Dependencies
```
❌ Cannot find module 'some-package'
```

**Solution:**
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

#### 4. Event Bus Connection Issues
```
❌ Event Publishing Capability: Cannot connect to RabbitMQ
```

**Solution:**
```bash
# Check RabbitMQ status
sudo systemctl status rabbitmq-server

# Or start RabbitMQ
sudo systemctl start rabbitmq-server
```

## Validation Report

The validation script generates a comprehensive report including:

- **Test Summary**: Pass/fail counts and success rate
- **Detailed Results**: Individual test results with error messages
- **Performance Metrics**: Response times for API calls
- **Cleanup Status**: Verification that test data was properly cleaned up

### Sample Output

```
🚀 Starting Project Service Checkpoint Validation
============================================================

🔍 Validating Service Health...
✅ Service Health Check: Service is healthy and responding
✅ Metrics Endpoint: Metrics endpoint is working

📋 Validating Project Management Workflows...
✅ Project Creation: Project created successfully
✅ Project Retrieval: Project retrieved successfully
✅ Project Listing: Retrieved 1 projects
✅ Project Update: Project updated successfully
✅ Team Member Addition: Team member added successfully

📊 Validating Assessment Workflows...
✅ Assessment Creation: Assessment created successfully
✅ Assessment Retrieval: Assessment retrieved successfully
✅ Assessment Question Answering: Question answered successfully
✅ Assessment Progress Tracking: Progress tracking working: 20%

✅ Validating Task Management...
✅ Task Creation: Task created successfully
✅ Task Retrieval: Task retrieved successfully
✅ Task Assignment: Task assigned successfully
✅ Task Status Update: Task status updated successfully
✅ Project Tasks Listing: Retrieved 1 tasks for project

🏷️ Validating CE Marking Registry (Compliance Records)...
✅ Compliance Record Creation: Compliance record created successfully
✅ Compliance Record Retrieval: Compliance record retrieved successfully
✅ CE Marking Status Update: CE marking status updated successfully
✅ Project Compliance Records Listing: Retrieved 1 compliance records

📡 Validating Event Publishing and Consumption...
✅ Event Publishing Capability: Service appears to have event publishing capability
✅ Event Consumption Capability: Service started successfully

🧹 Cleaning up test data...
✅ Cleanup - Compliance Record: Test compliance record deleted
✅ Cleanup - Task: Test task deleted
✅ Cleanup - Assessment: Test assessment deleted
✅ Cleanup - Project: Test project deleted

============================================================
📊 VALIDATION SUMMARY
============================================================
✅ Passed: 20
❌ Failed: 0
⏭️  Skipped: 0
📊 Total: 20
🎯 Success Rate: 100.0%

============================================================
🎉 All tests passed! Project Service is ready for production.
```

## Next Steps

After successful validation:

1. **Document Results**: Save validation report for audit trail
2. **Update Status**: Mark checkpoint as complete in project tracking
3. **Notify Team**: Inform stakeholders of successful validation
4. **Proceed to Next Phase**: Continue with next service in migration plan

## Troubleshooting

### Debug Mode

For detailed debugging, modify the validation script:

```typescript
// Enable debug logging
const DEBUG = true;

// Add more detailed error logging
catch (error: any) {
  if (DEBUG) {
    console.log('Full error details:', error);
  }
  // ... rest of error handling
}
```

### Manual Testing

If automated validation fails, you can manually test endpoints:

```bash
# Health check
curl http://localhost:3003/health

# Create project
curl -X POST http://localhost:3003/api/projects \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Project","ownerId":"user1"}'

# List projects
curl http://localhost:3003/api/projects
```

### Logs Analysis

Check service logs for detailed error information:

```bash
# If running with npm run dev
# Logs will appear in console

# If running as service
journalctl -u project-service -f

# Or check log files
tail -f logs/project-service.log
```

## Support

For issues with validation:

1. Check this guide for common solutions
2. Review service logs for detailed error messages
3. Verify all prerequisites are met
4. Contact the development team with validation report

---

**Note**: This validation is part of the microservices migration checkpoint process. Successful completion indicates the Project Service is ready for production deployment and integration with other microservices.