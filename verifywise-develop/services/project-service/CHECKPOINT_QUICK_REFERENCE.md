# Project Service Checkpoint - Quick Reference

## Quick Validation Commands

### Start Service
```bash
npm run dev
```

### Run Validation
```bash
# Linux/macOS
./scripts/validate-checkpoint.sh

# Windows
scripts\validate-checkpoint.bat

# Direct execution
npx ts-node scripts/validate-checkpoint.ts
```

## What Gets Tested

| Category | Tests | Expected Results |
|----------|-------|------------------|
| **Service Health** | Health endpoint, Metrics endpoint | ✅ Service responds, metrics available |
| **Project Management** | CRUD operations, team management | ✅ All operations work correctly |
| **Assessment Workflows** | Create, answer questions, track progress | ✅ Assessment lifecycle works |
| **Task Management** | Create, assign, update status | ✅ Task operations work correctly |
| **CE Marking Registry** | Compliance records, CE marking status | ✅ Compliance tracking works |
| **Event Integration** | Publishing/consumption capability | ✅ Event bus integration works |

## Success Criteria

- ✅ **All tests pass** (100% success rate)
- ✅ **Service health check passes**
- ✅ **All CRUD operations work**
- ✅ **Event integration functional**
- ✅ **Test data cleanup successful**

## Common Issues & Quick Fixes

| Issue | Quick Fix |
|-------|-----------|
| Service not running | `npm run dev` |
| Database connection failed | Check PostgreSQL, run `npm run migrate` |
| Dependencies missing | `npm install` |
| Port already in use | Change PORT in .env or kill process |
| Event bus connection failed | Check RabbitMQ status |

## Validation Output

```
🎯 Success Rate: 100.0%
✅ Passed: 20
❌ Failed: 0
⏭️ Skipped: 0
```

## Next Steps After Success

1. ✅ Mark task 63 as complete
2. 📋 Document validation results
3. 🚀 Proceed to Phase 9 (Reporting Service)
4. 👥 Notify team of successful checkpoint

## Emergency Contacts

- **Development Team**: Check service logs and error messages
- **Infrastructure Team**: For database/event bus issues
- **DevOps Team**: For deployment and environment issues