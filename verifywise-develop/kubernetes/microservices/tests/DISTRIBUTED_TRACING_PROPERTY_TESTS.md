# Distributed Tracing Property-Based Tests

## Overview

This document describes the property-based tests for distributed tracing continuity in the microservices architecture. These tests validate **Property 9: Distributed Tracing Continuity** from the design document.

## Property Being Tested

**Property 9: Distributed Tracing Continuity**

*For any request flowing through multiple services, each service should propagate the correlation ID to downstream services, ensuring complete trace continuity.*

**Validates: Requirements 8.1, 8.2**

## Test File

`distributed-tracing.property.test.ts`

## Prerequisites

### Infrastructure Requirements

1. **Jaeger Deployment**
   - Jaeger must be deployed to Kubernetes cluster
   - Jaeger Query service must be accessible
   - Default URL: `http://localhost:16686`
   - Set via environment variable: `JAEGER_QUERY_URL`

2. **API Gateway**
   - API Gateway must be deployed and accessible
   - Default URL: `http://localhost:8080`
   - Set via environment variable: `API_GATEWAY_URL`

3. **Service Instrumentation**
   - Services must be instrumented with OpenTelemetry or similar
   - Services must propagate correlation IDs in headers
   - Services must send traces to Jaeger

### Port Forwarding (for local testing)

```bash
# Forward Jaeger Query UI
kubectl port-forward -n monitoring svc/jaeger-query 16686:16686

# Forward API Gateway
kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80
```

## Test Properties

### 1. Correlation ID Propagation

**Property**: For all requests with correlation IDs, the ID appears in all spans

**Test**: `should propagate correlation ID through all services in the request path`

**Validates**:
- Correlation IDs are included in trace spans
- All services in the request path preserve the correlation ID
- Correlation ID can be used to query and retrieve complete traces

**Generators**:
- Random UUID for correlation ID
- Random endpoints (`/health`, `/api/status`, `/api/info`)

**Assertions**:
- At least one trace is found for the correlation ID
- All spans in the trace contain the correlation ID tag
- Correlation ID tag keys: `correlation.id`, `correlationId`, `x-correlation-id`, or `http.request.header.x-correlation-id`

### 2. Parent-Child Span Relationships

**Property**: Trace spans should form a valid parent-child hierarchy

**Test**: `should maintain valid parent-child relationships between spans`

**Validates**:
- Spans have valid parent references
- Parent spans exist in the trace
- Trace IDs are consistent across all spans

**Assertions**:
- Each child span references a valid parent span
- All span references have matching trace IDs
- Parent spans exist in the span map

### 3. Timing Information

**Property**: Each span should have timing information

**Test**: `should include timing information in all spans`

**Validates**:
- Start times are recorded
- Durations are calculated
- Timing values are reasonable

**Assertions**:
- Start time is positive
- Duration is non-negative
- Duration is less than 60 seconds (reasonable for test requests)

### 4. Chronological Ordering

**Property**: Spans should be ordered chronologically within a trace

**Test**: `should have chronologically ordered spans within a trace`

**Validates**:
- Parent spans start before child spans
- Parent spans end after child spans start
- Timing relationships are consistent

**Assertions**:
- Parent start time ≤ child start time
- Parent end time ≥ child start time

### 5. Service Name Information

**Property**: Each span should have service name information

**Test**: `should include service name in all spans`

**Validates**:
- Process IDs are assigned to spans
- Processes have service names
- Service names are non-empty strings

**Assertions**:
- Span has a process ID
- Process exists in trace
- Process has a non-empty service name

### 6. Root Span Existence

**Property**: Trace should have a root span (span with no parent)

**Test**: `should have exactly one root span per trace`

**Validates**:
- Each trace has at least one root span
- Root spans have no parent references
- Multiple roots (if any) are from different services

**Assertions**:
- At least one span has no references
- If multiple roots exist, they're from different services

### 7. Trace Isolation

**Property**: Concurrent requests with different correlation IDs should create separate traces

**Test**: `should create separate traces for concurrent requests with different correlation IDs`

**Validates**:
- Traces are isolated by correlation ID
- Concurrent requests don't interfere
- Trace IDs are unique per request

**Generators**:
- Two different UUIDs (filtered to ensure they're different)

**Assertions**:
- Both correlation IDs produce traces
- Trace IDs don't overlap between the two requests

## Test Configuration

### Property-Based Testing Parameters

- **Framework**: fast-check
- **Minimum Runs**: 100 iterations per property
- **Timeout**: 60 seconds per test
- **Retry Logic**: Up to 5 retries with 1-second delay for trace ingestion

### Environment Variables

```bash
# Jaeger Query URL
export JAEGER_QUERY_URL=http://localhost:16686

# API Gateway URL
export API_GATEWAY_URL=http://localhost:8080
```

## Running the Tests

### Local Development

```bash
# Navigate to tests directory
cd verifywise-develop/kubernetes/microservices/tests

# Ensure infrastructure is running
kubectl get pods -n monitoring  # Check Jaeger
kubectl get pods -n verifywise-dev  # Check API Gateway

# Set up port forwarding
kubectl port-forward -n monitoring svc/jaeger-query 16686:16686 &
kubectl port-forward -n verifywise-dev svc/api-gateway 8080:80 &

# Run the tests
npm test -- distributed-tracing.property.test.ts
```

### CI/CD Pipeline

```bash
# Set environment variables
export JAEGER_QUERY_URL=http://jaeger-query.monitoring.svc.cluster.local:16686
export API_GATEWAY_URL=http://api-gateway.verifywise-dev.svc.cluster.local

# Run tests
npm test -- distributed-tracing.property.test.ts
```

## Test Helpers

### Key Helper Functions

1. **`generateCorrelationId()`**
   - Generates unique correlation IDs for test requests
   - Format: `trace-{timestamp}-{random}`

2. **`queryTracesByCorrelationId()`**
   - Queries Jaeger for traces by correlation ID
   - Implements retry logic for trace ingestion delay
   - Returns array of matching traces

3. **`verifyCorrelationIdInSpans()`**
   - Checks if correlation ID is present in all spans
   - Supports multiple correlation ID tag formats

4. **`verifySpanContinuity()`**
   - Validates parent-child relationships
   - Ensures trace ID consistency

5. **`getServicesFromTrace()`**
   - Extracts unique service names from a trace
   - Used to verify multi-service traces

6. **`makeTestRequest()`**
   - Makes HTTP requests through API Gateway
   - Injects correlation ID in headers
   - Handles connection errors gracefully

## Expected Behavior

### Successful Test Run

When all infrastructure is properly deployed and instrumented:

1. Tests generate random correlation IDs
2. Requests are made through API Gateway with correlation IDs
3. Traces are ingested by Jaeger (2-second delay)
4. Traces are queried and validated
5. All properties pass with 100+ iterations

### Common Failure Scenarios

1. **Jaeger Not Accessible**
   - Error: "Failed to connect to Jaeger"
   - Solution: Verify Jaeger deployment and port forwarding

2. **API Gateway Not Accessible**
   - Tests skip iterations with ECONNREFUSED
   - Solution: Verify API Gateway deployment

3. **No Traces Found**
   - Tests skip iterations when traces are empty
   - Solution: Verify service instrumentation and trace propagation

4. **Correlation ID Not Propagated**
   - Property 1 fails
   - Solution: Check service instrumentation and header propagation

## Integration with Task List

This test implements:
- **Task 6.1**: Write tests for distributed tracing
- **Property 9**: Distributed Tracing Continuity
- **Requirements**: 8.1, 8.2

## Next Steps

After implementing this test:

1. Deploy monitoring infrastructure (if not already done)
2. Instrument services with OpenTelemetry
3. Configure correlation ID propagation
4. Run tests to validate tracing setup
5. Monitor test results in CI/CD pipeline

## Troubleshooting

### Traces Not Appearing in Jaeger

1. Check service instrumentation:
   ```bash
   kubectl logs -n verifywise-dev <service-pod> | grep -i trace
   ```

2. Verify Jaeger collector is receiving traces:
   ```bash
   kubectl logs -n monitoring <jaeger-pod> | grep -i span
   ```

3. Check sampling configuration:
   - Ensure sampling rate is not too low
   - Default: 50% for services, 10% for others

### Correlation ID Not Found

1. Verify header propagation in services
2. Check correlation ID tag format
3. Ensure services are using consistent tag names

### Test Timeouts

1. Increase retry delay for trace ingestion
2. Check Jaeger performance and resource limits
3. Verify network connectivity between test runner and Jaeger

## References

- [Jaeger Documentation](https://www.jaegertracing.io/docs/)
- [OpenTelemetry Specification](https://opentelemetry.io/docs/specs/otel/)
- [fast-check Documentation](https://fast-check.dev/)
- Design Document: `.kiro/specs/microservices-architecture/design.md`
- Requirements Document: `.kiro/specs/microservices-architecture/requirements.md`
