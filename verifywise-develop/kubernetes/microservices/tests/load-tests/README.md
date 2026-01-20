# Load Testing for VerifyWise Microservices

This directory contains comprehensive load testing scenarios for the VerifyWise microservices architecture. The tests are designed to validate system performance, reliability, and scalability under various load conditions.

## Overview

The load testing suite includes the following test scenarios:

1. **Authentication Load Testing** - Tests concurrent user authentication, registration, and token management
2. **Project Creation Load Testing** - Tests concurrent project, assessment, and task creation
3. **Dashboard Load Testing** - Tests dashboard performance with many concurrent users
4. **Report Generation Load Testing** - Tests report generation under load
5. **Concurrent Users Testing** - Tests system with many concurrent users performing various operations
6. **Stress Testing** - Tests system beyond normal capacity to identify breaking points
7. **Spike Testing** - Tests system response to sudden load spikes
8. **Volume Testing** - Tests system with large amounts of data over extended periods

## Prerequisites

### Required Software

1. **k6** - Load testing tool
   ```bash
   # Install k6 (choose your platform)
   
   # macOS
   brew install k6
   
   # Windows (using Chocolatey)
   choco install k6
   
   # Linux (Ubuntu/Debian)
   sudo gpg -k
   sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
   echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
   sudo apt-get update
   sudo apt-get install k6
   ```

2. **Node.js** (for analysis scripts)
   - Version 14 or higher
   - Required for result analysis and reporting

3. **jq** (for shell script result parsing)
   ```bash
   # macOS
   brew install jq
   
   # Ubuntu/Debian
   sudo apt-get install jq
   
   # Windows
   # Download from https://stedolan.github.io/jq/download/
   ```

### System Requirements

- **Target System**: VerifyWise microservices must be running and accessible
- **Network**: Stable network connection to target environment
- **Resources**: Sufficient local resources to generate load (CPU, memory, network)

## Configuration

### Environment Setup

Set the target environment using the `ENVIRONMENT` variable:

```bash
# For development (default)
export ENVIRONMENT=development

# For staging
export ENVIRONMENT=staging

# For production (use with caution)
export ENVIRONMENT=production
```

### Test Configuration

Edit `config/test-config.js` to customize:

- Base URLs for different environments
- Test user credentials
- Performance thresholds
- Test data generation parameters

### User Accounts

Ensure test user accounts exist in the target system:

```javascript
// Default test users (update in config/test-config.js)
testUsers: {
  admin: {
    email: 'admin@verifywise.com',
    password: 'admin123'
  },
  user1: {
    email: 'user1@verifywise.com',
    password: 'user123'
  },
  user2: {
    email: 'user2@verifywise.com',
    password: 'user123'
  }
}
```

## Running Load Tests

### Quick Start

Run all load tests with default settings:

```bash
# Linux/macOS
./scripts/run-load-tests.sh

# Windows
scripts\run-load-tests.bat
```

### Individual Test Scenarios

Run specific test scenarios:

```bash
# Authentication load testing
k6 run --vus 50 --duration 60s scenarios/auth-load.js

# Project creation testing
k6 run --vus 30 --duration 60s scenarios/project-creation.js

# Dashboard load testing
k6 run --vus 100 --duration 120s scenarios/dashboard-load.js

# Report generation testing
k6 run --vus 20 --duration 90s scenarios/report-generation.js

# Concurrent users testing
k6 run scenarios/concurrent-users.js

# Stress testing
k6 run scenarios/stress-test.js

# Spike testing
k6 run scenarios/spike-test.js

# Volume testing
k6 run --vus 50 --duration 600s scenarios/volume-test.js
```

### Custom Test Parameters

Override default parameters:

```bash
# Custom virtual users and duration
k6 run --vus 100 --duration 300s scenarios/auth-load.js

# Custom stages
k6 run --stages '[{"duration":"2m","target":50},{"duration":"5m","target":100},{"duration":"2m","target":0}]' scenarios/dashboard-load.js

# Environment-specific testing
ENVIRONMENT=staging k6 run scenarios/concurrent-users.js
```

## Test Results

### Result Files

Test results are saved in the `results/` directory with timestamps:

```
results/
├── 20240115_143022/
│   ├── auth-load_results.json
│   ├── project-creation_results.json
│   ├── dashboard-load_results.json
│   ├── report-generation_results.json
│   ├── concurrent-users_results.json
│   ├── stress-test_results.json
│   ├── spike-test_results.json
│   ├── volume-test_results.json
│   ├── load_test_report.html
│   └── analysis_report.json
```

### Result Analysis

Analyze test results using the analysis script:

```bash
# Analyze latest results
node scripts/analyze-results.js results/latest

# Analyze specific result set
node scripts/analyze-results.js results/20240115_143022
```

### HTML Reports

Open the generated HTML report in your browser:

```bash
# The report file location is shown at the end of test execution
open results/20240115_143022/load_test_report.html
```

## Performance Thresholds

The tests use the following performance thresholds:

### Response Time Thresholds
- **Excellent**: < 500ms
- **Good**: < 1000ms (1s)
- **Acceptable**: < 2000ms (2s)
- **Poor**: < 5000ms (5s)

### Error Rate Thresholds
- **Excellent**: < 1%
- **Good**: < 2%
- **Acceptable**: < 5%
- **Poor**: < 10%

### Throughput Thresholds
- **Minimum**: > 10 RPS
- **Good**: > 50 RPS
- **Excellent**: > 100 RPS

## Test Scenarios Details

### 1. Authentication Load Testing
- **Purpose**: Validate authentication service performance
- **Load Pattern**: Ramp up to 50 concurrent users
- **Duration**: 9 minutes
- **Operations**: Registration, login, token refresh, logout
- **Key Metrics**: Login success rate, token generation time

### 2. Project Creation Load Testing
- **Purpose**: Test project management service under load
- **Load Pattern**: Ramp up to 30 concurrent users
- **Duration**: 5 minutes
- **Operations**: Project creation, assessment creation, task management
- **Key Metrics**: Creation success rate, data consistency

### 3. Dashboard Load Testing
- **Purpose**: Test dashboard and reporting service performance
- **Load Pattern**: Ramp up to 150 concurrent users with spike
- **Duration**: 12 minutes
- **Operations**: Dashboard loading, metrics retrieval, activity logs
- **Key Metrics**: Dashboard load time, data aggregation performance

### 4. Report Generation Load Testing
- **Purpose**: Test report generation under concurrent load
- **Load Pattern**: 20 concurrent users (resource-intensive operations)
- **Duration**: 6 minutes
- **Operations**: PDF/DOCX report generation, template management
- **Key Metrics**: Report generation time, download success rate

### 5. Concurrent Users Testing
- **Purpose**: Simulate realistic mixed user behavior
- **Load Pattern**: Ramp up to 200 concurrent users
- **Duration**: 14 minutes
- **Operations**: Mixed workflows (registration, projects, dashboards, reports)
- **Key Metrics**: Overall system stability, mixed workload performance

### 6. Stress Testing
- **Purpose**: Find system breaking points
- **Load Pattern**: Ramp up to 400 concurrent users
- **Duration**: 27 minutes
- **Operations**: High-intensity operations, resource-heavy requests
- **Key Metrics**: System stability, failure recovery, resource limits

### 7. Spike Testing
- **Purpose**: Test system response to sudden load increases
- **Load Pattern**: Sudden spike from 10 to 1400 users
- **Duration**: 17 minutes
- **Operations**: Lightweight operations during spike, recovery testing
- **Key Metrics**: Spike handling, recovery time, system stability

### 8. Volume Testing
- **Purpose**: Test system with large amounts of data
- **Load Pattern**: 50 concurrent users for extended period
- **Duration**: 15 minutes
- **Operations**: Large data creation, comprehensive reports, bulk operations
- **Key Metrics**: Data handling capacity, performance degradation over time

## Monitoring During Tests

### System Monitoring

Monitor the following during load tests:

1. **Application Metrics**
   - Response times
   - Error rates
   - Throughput (requests/second)
   - Active connections

2. **Infrastructure Metrics**
   - CPU utilization
   - Memory usage
   - Network I/O
   - Disk I/O

3. **Database Metrics**
   - Connection pool usage
   - Query performance
   - Lock contention
   - Storage utilization

4. **Kubernetes Metrics** (if applicable)
   - Pod resource usage
   - Service mesh metrics
   - Ingress controller performance
   - Auto-scaling behavior

### Recommended Monitoring Tools

- **Prometheus + Grafana**: Application and infrastructure metrics
- **Jaeger**: Distributed tracing
- **ELK Stack**: Log aggregation and analysis
- **k6 Cloud**: Advanced k6 result analysis (optional)

## Troubleshooting

### Common Issues

1. **Connection Refused Errors**
   - Verify target system is running
   - Check network connectivity
   - Validate base URLs in configuration

2. **Authentication Failures**
   - Verify test user accounts exist
   - Check credentials in configuration
   - Ensure authentication service is operational

3. **High Error Rates**
   - Check system resource utilization
   - Verify database connectivity
   - Review application logs for errors

4. **Slow Response Times**
   - Monitor system resources
   - Check database performance
   - Verify network latency

### Debug Mode

Run tests with verbose output:

```bash
k6 run --verbose scenarios/auth-load.js
```

Enable debug logging in test scripts by setting log level:

```javascript
// Add to test script
import { check } from 'k6';

export const options = {
  // ... other options
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(95)', 'p(99)', 'count'],
};
```

## Best Practices

### Test Environment

1. **Dedicated Environment**: Use dedicated test environment when possible
2. **Production-like Data**: Use realistic data volumes and complexity
3. **Network Conditions**: Test under realistic network conditions
4. **Resource Isolation**: Ensure test environment has adequate resources

### Test Execution

1. **Baseline Testing**: Establish performance baselines before changes
2. **Gradual Load Increase**: Start with low load and gradually increase
3. **Multiple Runs**: Run tests multiple times for consistency
4. **Peak Hours**: Test during expected peak usage times

### Result Analysis

1. **Trend Analysis**: Compare results over time
2. **Bottleneck Identification**: Focus on slowest components
3. **Capacity Planning**: Use results for capacity planning
4. **SLA Validation**: Ensure results meet SLA requirements

## Integration with CI/CD

### GitHub Actions Integration

Add load testing to your CI/CD pipeline:

```yaml
name: Load Tests
on:
  schedule:
    - cron: '0 2 * * *'  # Daily at 2 AM
  workflow_dispatch:

jobs:
  load-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      
      - name: Install k6
        run: |
          sudo gpg -k
          sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
          echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
          sudo apt-get update
          sudo apt-get install k6
      
      - name: Run Load Tests
        run: |
          cd kubernetes/microservices/tests/load-tests
          ENVIRONMENT=staging ./scripts/run-load-tests.sh
      
      - name: Upload Results
        uses: actions/upload-artifact@v2
        with:
          name: load-test-results
          path: kubernetes/microservices/tests/load-tests/results/
```

## Support

For questions or issues with load testing:

1. Check the troubleshooting section above
2. Review k6 documentation: https://k6.io/docs/
3. Check system logs and monitoring dashboards
4. Contact the development team for system-specific issues

## Contributing

When adding new load test scenarios:

1. Follow the existing naming conventions
2. Include appropriate performance thresholds
3. Add comprehensive error handling
4. Document the test purpose and expected behavior
5. Update this README with new scenario details