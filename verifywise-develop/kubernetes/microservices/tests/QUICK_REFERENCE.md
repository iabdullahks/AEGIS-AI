# API Gateway Integration Tests - Quick Reference

## 🚀 Quick Start

```bash
cd verifywise-develop/kubernetes/microservices/tests
./run-tests.sh dev
```

## 📋 Prerequisites Checklist

- [ ] Node.js v18+ installed
- [ ] kubectl configured
- [ ] API Gateway deployed to Kubernetes
- [ ] Port 8080 available (or use different port)

## 🧪 Common Test Commands

```bash
# Run all tests
npm test

# Run specific test suite
npm test -- --testNamePattern="Path-Based Routing"
npm test -- --testNamePattern="Rate Limiting"
npm test -- --testNamePattern="CORS Configuration"

# Run with verbose output
npm run test:verbose

# Run in watch mode
npm run test:watch
```

## 🎯 What Gets Tested

| Category | Count | Time |
|----------|-------|------|
| Routing | 27 tests | ~20s |
| Rate Limiting | 5 tests | ~70s |
| CORS | 11 tests | ~15s |
| Headers | 2 tests | ~5s |
| **Total** | **45 tests** | **~90s** |

## ✅ Expected Results

### Routing Tests
- ✅ Status ≠ 502 (Bad Gateway)
- ✅ May return 404, 401, 503 (OK if services not deployed)
- ❌ Fails only on 502 (routing error)

### Rate Limiting Tests
- ✅ Returns 429 after exceeding limit
- ✅ Allows requests within limit
- ✅ Recovers after time window

### CORS Tests
- ✅ All responses have CORS headers
- ✅ OPTIONS returns 204
- ✅ Headers match configuration

## 🔧 Quick Troubleshooting

### Connection Refused
```bash
# Check gateway is running
kubectl get pods -n verifywise-dev -l app=api-gateway

# Restart port-forward
kubectl port-forward -n verifywise-dev service/api-gateway 8080:80
```

### Rate Limit Tests Fail
```bash
# Wait for rate limit reset
sleep 65

# Run rate limit tests only
npm test -- --testNamePattern="Rate Limiting"
```

### CORS Headers Missing
```bash
# Restart gateway
kubectl rollout restart deployment/api-gateway -n verifywise-dev
```

## 📊 Test Coverage

```
✅ Auth Service (2 routes)
✅ Project Service (3 routes)
✅ Risk Service (2 routes)
✅ Model Service (1 route)
✅ Policy Service (3 routes)
✅ Evaluation Service (3 routes)
✅ Notification Service (4 routes)
✅ Reporting Service (4 routes)
✅ Rate Limiting (auth + API)
✅ CORS (all methods)
```

## 🔗 Quick Links

- [Full Execution Guide](./TEST_EXECUTION_GUIDE.md)
- [Implementation Summary](./IMPLEMENTATION_SUMMARY.md)
- [API Gateway README](../infrastructure/API_GATEWAY_README.md)

## 💡 Pro Tips

1. **Skip slow tests**: `npm test -- --testNamePattern="^(?!.*Rate Limit Recovery).*$"`
2. **Run in parallel**: Tests already run in parallel by default
3. **CI/CD ready**: Use `npm test` for proper exit codes
4. **Debug mode**: Use `npm run test:verbose` for detailed output

## 📝 Requirements Validated

- ✅ **Requirement 2.2**: Path-based routing to microservices
- ✅ **Requirement 2.4**: Rate limiting and CORS configuration

## 🎓 Test Philosophy

These tests validate **gateway behavior**, not backend service availability:
- Gateway routes correctly → ✅ PASS
- Backend service unavailable → ✅ PASS (not gateway's fault)
- Gateway routing error (502) → ❌ FAIL

## ⏱️ Execution Time

- **Fast tests** (routing + CORS): ~35 seconds
- **Full suite** (includes rate limit recovery): ~90 seconds
- **CI/CD mode**: Same as full suite

## 🚨 Common Mistakes

❌ Running tests without port-forward  
✅ Use `./run-tests.sh` which handles it automatically

❌ Expecting 200 responses when services not deployed  
✅ Tests pass with 404/503 - validates routing, not service availability

❌ Running rate limit tests repeatedly without waiting  
✅ Wait 65 seconds between runs or use `./run-tests.sh`

## 📞 Need Help?

1. Check [TEST_EXECUTION_GUIDE.md](./TEST_EXECUTION_GUIDE.md) for detailed troubleshooting
2. Review gateway logs: `kubectl logs -n verifywise-dev -l app=api-gateway`
3. Verify gateway config: `kubectl get configmap api-gateway-config -n verifywise-dev -o yaml`

---

**Last Updated**: January 14, 2026  
**Task**: 2.1 Write integration tests for API Gateway routing  
**Status**: ✅ COMPLETED
