# Risk Service Validation - Quick Start Guide

**Task 47: Checkpoint - Validate Risk Service**

## TL;DR - Run Validation in 5 Steps

```bash
# 1. Start Docker Desktop (GUI)

# 2. Start infrastructure services
cd verifywise-develop/services/risk-service
docker-compose up -d

# 3. Start Risk Service
npm install
npm run migrate
npm run dev

# 4. Run validation (in new terminal)
./scripts/validate-checkpoint.sh   # Linux/Mac
# OR
scripts\validate-checkpoint.bat    # Windows

# 5. Check results - should see 28/28 tests passed ✅
```

## Prerequisites Check

Before running validation, verify:

```bash
# Check Docker
docker --version
docker ps

# Check Node.js
node --version  # Should be v18+
npm --version

# Check ports are free
netstat -ano | findstr :3003   # Risk Service
netstat -ano | findstr :5434   # PostgreSQL
netstat -ano | findstr :5673   # RabbitMQ
netstat -ano | findstr :6380   # Redis
```

## Detailed Steps

### Step 1: Start Docker Desktop

1. Open Docker Desktop application
2. Wait for Docker to start (whale icon in system tray)
3. Verify: `docker ps` should work without errors

### Step 2: Start Infrastructure

```bash
cd verifywise-develop/services/risk-service

# Start all infrastructure services
docker-compose up -d

# Wait 10-15 seconds for services to initialize

# Verify all services are running
docker ps

# You should see:
# - risk-service-postgres (port 5434)
# - risk-service-rabbitmq (ports 5673, 15673)
# - risk-service-redis (port 6380)

# Check service health
docker ps --format "table {{.Names}}\t{{.Status}}"
```

### Step 3: Start Risk Service

```bash
# Still in verifywise-develop/services/risk-service

# Install dependencies (first time only)
npm install

# Run database migrations (first time only)
npm run migrate

# Start the service
npm run dev

# You should see:
# "Risk Service listening on port 3003"
# "Connected to PostgreSQL"
# "Connected to RabbitMQ"

# Verify service is running (in new terminal)
curl http://localhost:3003/health
# Should return: {"status":"healthy",...}
```

### Step 4: Run Validation

**Option A: Automated Script (Recommended)**

```bash
# Linux/Mac
cd verifywise-develop/services/risk-service
chmod +x scripts/validate-checkpoint.sh
./scripts/validate-checkpoint.sh

# Windows
cd verifywise-develop\services\risk-service
scripts\validate-checkpoint.bat
```

**Option B: Direct Execution**

```bash
cd verifywise-develop/services/risk-service
npx ts-node scripts/validate-checkpoint.ts
```

### Step 5: Review Results

The validation will output:
- ✅ Green checkmarks for passed tests
- ❌ Red X marks for failed tests
- Summary at the end

**Expected Output:**
```
╔════════════════════════════════════════════════════════════════════════════╗
║                   RISK SERVICE CHECKPOINT VALIDATION                       ║
╚════════════════════════════════════════════════════════════════════════════╝

📋 Testing Service Health...
  ✓ Service Health Check: Service is healthy

🎯 Testing Risk Management Workflows...
  ✓ Create Risk: Risk created successfully
  ✓ Get Risk: Risk retrieved successfully
  ✓ Update Risk: Risk updated successfully
  ✓ List Risks: Risks listed successfully
  ✓ Delete Risk: Risk deleted successfully

👥 Testing Vendor Risk Assessment...
  ✓ Create Vendor: Vendor created successfully
  ✓ Get Vendor: Vendor retrieved successfully
  ✓ Update Vendor: Vendor updated successfully
  ✓ List Vendors: Vendors listed successfully
  ✓ Delete Vendor: Vendor deleted successfully

🛡️ Testing Risk Mitigation...
  ✓ Create Mitigation: Mitigation created successfully
  ✓ Update Mitigation: Mitigation updated successfully
  ✓ List Mitigations: Mitigations listed successfully

🌐 Testing External Repositories...
  ✓ Sync MIT Repository: Sync completed
  ✓ Sync IBM Repository: Sync completed
  ✓ List External Risks: External risks retrieved

📤 Testing Event Publishing...
  ✓ Event Publishing: Events published successfully

📥 Testing Event Consumption...
  ✓ Event Subscriptions: Subscriptions active
  ✓ Event Handlers: Handlers registered

🏗️ Testing Infrastructure...
  ✓ Metrics Endpoint: Metrics available
  ✓ Service Registry: Service registered

╔════════════════════════════════════════════════════════════════════════════╗
║                    ✅ VALIDATION SUCCESSFUL                                 ║
╚════════════════════════════════════════════════════════════════════════════╝

OVERALL: 28/28 tests passed (100%)
```

## Success Criteria

✅ **Validation Passed** if:
- All 28 tests pass (100%)
- No red X marks in output
- Final message shows "VALIDATION SUCCESSFUL"
- Exit code is 0

❌ **Validation Failed** if:
- Any tests fail
- Red X marks appear
- Final message shows "VALIDATION FAILED"
- Exit code is non-zero

## Quick Troubleshooting

### Problem: Docker not running
```
Error: failed to connect to the docker API
```
**Fix:** Start Docker Desktop and wait for it to initialize

### Problem: Port already in use
```
Error: port 3003 already in use
```
**Fix:** 
```bash
# Find and kill process using port
netstat -ano | findstr :3003
taskkill /PID <PID> /F
```

### Problem: Database connection failed
```
Error: ECONNREFUSED localhost:5434
```
**Fix:**
```bash
# Restart PostgreSQL
docker-compose restart postgres
# Wait 10 seconds
docker ps
```

### Problem: RabbitMQ connection failed
```
Error: ECONNREFUSED localhost:5673
```
**Fix:**
```bash
# Restart RabbitMQ
docker-compose restart rabbitmq
# Wait 10 seconds
docker ps
```

### Problem: Service won't start
```
Error: Cannot find module...
```
**Fix:**
```bash
# Reinstall dependencies
rm -rf node_modules package-lock.json
npm install
```

## After Validation

### If Validation Passed ✅

1. **Mark task complete:**
   - Update `.kiro/specs/microservices-architecture/tasks.md`
   - Change `- [-] 47.` to `- [x] 47.`

2. **Stop services (optional):**
   ```bash
   # Stop Risk Service (Ctrl+C in terminal)
   
   # Stop infrastructure
   docker-compose down
   ```

3. **Proceed to next phase:**
   - Move to Task 48: Create Policy Service project structure

### If Validation Failed ❌

1. **Review error messages** in the output
2. **Check service logs:**
   ```bash
   # Risk Service logs (in terminal where it's running)
   
   # Docker logs
   docker logs risk-service-postgres
   docker logs risk-service-rabbitmq
   docker logs risk-service-redis
   ```

3. **Fix issues** and re-run validation

4. **Get help:**
   - Check `CHECKPOINT_VALIDATION_GUIDE.md` for detailed troubleshooting
   - Review `TASK_47_VALIDATION_REPORT.md` for comprehensive information

## Manual Verification (Optional)

If you want to manually verify specific functionality:

```bash
# Test risk creation
curl -X POST http://localhost:3003/api/risks \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Test Risk",
    "description": "Manual test",
    "category": "data_privacy",
    "severity": "high",
    "likelihood": "medium",
    "ownerId": "test-user",
    "relatedEntityType": "project",
    "relatedEntityId": "test-project"
  }'

# Test health check
curl http://localhost:3003/health

# Test metrics
curl http://localhost:3003/metrics

# Check RabbitMQ Management UI
# Open http://localhost:15673 in browser
# Login: guest/guest
```

## Cleanup

When done with validation:

```bash
# Stop Risk Service (Ctrl+C)

# Stop and remove infrastructure
cd verifywise-develop/services/risk-service
docker-compose down

# Optional: Remove volumes (deletes data)
docker-compose down -v
```

## Need More Help?

- **Detailed Guide:** `CHECKPOINT_VALIDATION_GUIDE.md`
- **Full Report:** `TASK_47_VALIDATION_REPORT.md`
- **Quick Reference:** `CHECKPOINT_QUICK_REFERENCE.md`
- **Service README:** `README.md`

---

**Quick Start Version:** 1.0.0  
**Last Updated:** 2024-01-17  
**Estimated Time:** 10-15 minutes

