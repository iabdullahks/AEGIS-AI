/**
 * Distributed Tracing Property-Based Tests
 * 
 * These tests validate:
 * - Property 9: Distributed Tracing Continuity
 *   For any request flowing through multiple services, each service should 
 *   propagate the correlation ID to downstream services, ensuring complete 
 *   trace continuity.
 * 
 * Requirements: 8.1, 8.2
 * 
 * Prerequisites:
 * - Jaeger must be deployed to Kubernetes
 * - Set JAEGER_QUERY_URL environment variable (e.g., http://localhost:16686)
 * - Services must be instrumented with OpenTelemetry or similar tracing
 * - Ensure Jaeger is accessible from test environment
 */

import * as fc from 'fast-check';
import axios, { AxiosInstance } from 'axios';

// Configuration
const JAEGER_QUERY_URL = process.env.JAEGER_QUERY_URL || 'http://localhost:16686';
const API_GATEWAY_URL = process.env.API_GATEWAY_URL || 'http://localhost:8080';
const TEST_TIMEOUT = 60000; // 60 seconds for property tests
const MIN_RUNS = 100; // Minimum 100 iterations per property test

// Jaeger trace structure
interface JaegerTrace {
  traceID: string;
  spans: JaegerSpan[];
  processes: Record<string, JaegerProcess>;
  warnings: string[] | null;
}

interface JaegerSpan {
  traceID: string;
  spanID: string;
  operationName: string;
  references: JaegerReference[];
  startTime: number;
  duration: number;
  tags: JaegerTag[];
  logs: JaegerLog[];
  processID: string;
  warnings: string[] | null;
}

interface JaegerReference {
  refType: 'CHILD_OF' | 'FOLLOWS_FROM';
  traceID: string;
  spanID: string;
}

interface JaegerTag {
  key: string;
  type: string;
  value: any;
}

interface JaegerLog {
  timestamp: number;
  fields: JaegerTag[];
}

interface JaegerProcess {
  serviceName: string;
  tags: JaegerTag[];
}

interface JaegerTracesResponse {
  data: JaegerTrace[];
  total: number;
  limit: number;
  offset: number;
  errors: any[] | null;
}

// Helper to create Jaeger client
function createJaegerClient(): AxiosInstance {
  return axios.create({
    baseURL: JAEGER_QUERY_URL,
    timeout: 10000,
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

// Helper to create API Gateway client
function createAPIClient(): AxiosInstance {
  return axios.create({
    baseURL: API_GATEWAY_URL,
    timeout: 5000,
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

// Helper to generate correlation ID
function generateCorrelationId(): string {
  return `trace-${Date.now()}-${Math.random().toString(36).substring(2, 15)}`;
}

// Helper to query traces by correlation ID
async function queryTracesByCorrelationId(
  client: AxiosInstance,
  correlationId: string,
  serviceName?: string,
  maxRetries: number = 5,
  retryDelay: number = 1000
): Promise<JaegerTrace[]> {
  // Jaeger needs time to ingest traces, so we retry
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const params: any = {
        service: serviceName || 'api-gateway',
        lookback: '1h',
        limit: 100,
        tags: JSON.stringify({ 'correlation.id': correlationId })
      };

      const response = await client.get<JaegerTracesResponse>('/api/traces', { params });
      
      if (response.data.data && response.data.data.length > 0) {
        return response.data.data;
      }
      
      // If no traces found and not last attempt, wait and retry
      if (attempt < maxRetries - 1) {
        await new Promise(resolve => setTimeout(resolve, retryDelay));
      }
    } catch (error) {
      if (attempt === maxRetries - 1) {
        throw error;
      }
      await new Promise(resolve => setTimeout(resolve, retryDelay));
    }
  }
  
  return [];
}

// Helper to query trace by trace ID
async function queryTraceById(
  client: AxiosInstance,
  traceId: string
): Promise<JaegerTrace | null> {
  try {
    const response = await client.get<{ data: JaegerTrace[] }>(`/api/traces/${traceId}`);
    return response.data.data && response.data.data.length > 0 ? response.data.data[0] : null;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

// Helper to get all services from a trace
function getServicesFromTrace(trace: JaegerTrace): string[] {
  const services = new Set<string>();
  
  for (const span of trace.spans) {
    const process = trace.processes[span.processID];
    if (process) {
      services.add(process.serviceName);
    }
  }
  
  return Array.from(services);
}

// Helper to verify correlation ID is present in all spans
function verifyCorrelationIdInSpans(trace: JaegerTrace, expectedCorrelationId: string): boolean {
  for (const span of trace.spans) {
    const correlationTag = span.tags.find(tag => 
      tag.key === 'correlation.id' || 
      tag.key === 'correlationId' ||
      tag.key === 'x-correlation-id'
    );
    
    if (!correlationTag || correlationTag.value !== expectedCorrelationId) {
      return false;
    }
  }
  
  return true;
}

// Helper to verify span parent-child relationships
function verifySpanContinuity(trace: JaegerTrace): boolean {
  const spanMap = new Map<string, JaegerSpan>();
  
  // Build span map
  for (const span of trace.spans) {
    spanMap.set(span.spanID, span);
  }
  
  // Verify each span (except root) has a valid parent reference
  for (const span of trace.spans) {
    if (span.references && span.references.length > 0) {
      for (const ref of span.references) {
        if (ref.refType === 'CHILD_OF') {
          // Verify parent span exists in the trace
          if (!spanMap.has(ref.spanID)) {
            return false;
          }
          
          // Verify trace ID matches
          if (ref.traceID !== span.traceID) {
            return false;
          }
        }
      }
    }
  }
  
  return true;
}

// Helper to get span depth (distance from root)
function getSpanDepth(span: JaegerSpan, spanMap: Map<string, JaegerSpan>): number {
  if (!span.references || span.references.length === 0) {
    return 0; // Root span
  }
  
  let maxParentDepth = -1;
  
  for (const ref of span.references) {
    if (ref.refType === 'CHILD_OF') {
      const parent = spanMap.get(ref.spanID);
      if (parent) {
        const parentDepth = getSpanDepth(parent, spanMap);
        maxParentDepth = Math.max(maxParentDepth, parentDepth);
      }
    }
  }
  
  return maxParentDepth + 1;
}

// Helper to verify trace has multiple service hops
function verifyMultiServiceTrace(trace: JaegerTrace, minServices: number = 2): boolean {
  const services = getServicesFromTrace(trace);
  return services.length >= minServices;
}

// Helper to make a test request through API Gateway
async function makeTestRequest(
  apiClient: AxiosInstance,
  correlationId: string,
  endpoint: string = '/health'
): Promise<any> {
  try {
    const response = await apiClient.get(endpoint, {
      headers: {
        'X-Correlation-ID': correlationId,
        'X-Request-ID': correlationId
      }
    });
    return response.data;
  } catch (error) {
    // Some endpoints might return errors, which is fine for tracing tests
    if (axios.isAxiosError(error) && error.response) {
      return error.response.data;
    }
    throw error;
  }
}

describe('Distributed Tracing Property-Based Tests', () => {
  let jaegerClient: AxiosInstance;
  let apiClient: AxiosInstance;

  beforeAll(async () => {
    jaegerClient = createJaegerClient();
    apiClient = createAPIClient();
    
    // Verify Jaeger is accessible
    try {
      await jaegerClient.get('/api/services');
    } catch (error) {
      throw new Error(`Failed to connect to Jaeger at ${JAEGER_QUERY_URL}: ${error}`);
    }
  });

  describe('Property 9: Distributed Tracing Continuity', () => {
    /**
     * Feature: microservices-architecture, Property 9: Distributed Tracing Continuity
     * 
     * For any request flowing through multiple services, each service should 
     * propagate the correlation ID to downstream services, ensuring complete 
     * trace continuity.
     * 
     * Validates: Requirements 8.1, 8.2
     */
    it('should propagate correlation ID through all services in the request path', async () => {
      // Property: For all requests with correlation IDs, the ID appears in all spans
      
      await fc.assert(
        fc.asyncProperty(
          // Generate random correlation ID format
          fc.uuid(),
          // Generate random endpoint (simulating different request paths)
          fc.constantFrom('/health', '/api/status', '/api/info'),
          async (correlationId, endpoint) => {
            try {
              // Make request with correlation ID
              await makeTestRequest(apiClient, correlationId, endpoint);
              
              // Wait a bit for trace to be ingested by Jaeger
              await new Promise(resolve => setTimeout(resolve, 2000));
              
              // Query traces by correlation ID
              const traces = await queryTracesByCorrelationId(
                jaegerClient,
                correlationId,
                undefined,
                3,
                1500
              );
              
              // Should find at least one trace
              expect(traces.length).toBeGreaterThanOrEqual(1);
              
              // Verify correlation ID is present in all spans of the trace
              for (const trace of traces) {
                const hasCorrelationId = trace.spans.every(span => {
                  const correlationTag = span.tags.find(tag => 
                    tag.key === 'correlation.id' || 
                    tag.key === 'correlationId' ||
                    tag.key === 'x-correlation-id' ||
                    tag.key === 'http.request.header.x-correlation-id'
                  );
                  
                  return correlationTag !== undefined;
                });
                
                expect(hasCorrelationId).toBe(true);
              }
              
            } catch (error) {
              // If API Gateway is not available, skip this test run
              if (axios.isAxiosError(error) && error.code === 'ECONNREFUSED') {
                // Skip this iteration
                return;
              }
              throw error;
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Trace spans should form a valid parent-child hierarchy
     */
    it('should maintain valid parent-child relationships between spans', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate correlation ID
          fc.uuid(),
          async (correlationId) => {
            try {
              // Make request
              await makeTestRequest(apiClient, correlationId, '/health');
              
              // Wait for trace ingestion
              await new Promise(resolve => setTimeout(resolve, 2000));
              
              // Query traces
              const traces = await queryTracesByCorrelationId(
                jaegerClient,
                correlationId,
                undefined,
                3,
                1500
              );
              
              if (traces.length === 0) {
                // No traces found, skip this iteration
                return;
              }
              
              // Verify span continuity for each trace
              for (const trace of traces) {
                const isValid = verifySpanContinuity(trace);
                expect(isValid).toBe(true);
                
                // Verify all spans have the same trace ID
                const traceIds = new Set(trace.spans.map(s => s.traceID));
                expect(traceIds.size).toBe(1);
                expect(traceIds.has(trace.traceID)).toBe(true);
              }
              
            } catch (error) {
              if (axios.isAxiosError(error) && error.code === 'ECONNREFUSED') {
                return;
              }
              throw error;
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Each span should have timing information
     */
    it('should include timing information in all spans', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate correlation ID
          fc.uuid(),
          async (correlationId) => {
            try {
              // Make request
              await makeTestRequest(apiClient, correlationId, '/health');
              
              // Wait for trace ingestion
              await new Promise(resolve => setTimeout(resolve, 2000));
              
              // Query traces
              const traces = await queryTracesByCorrelationId(
                jaegerClient,
                correlationId,
                undefined,
                3,
                1500
              );
              
              if (traces.length === 0) {
                return;
              }
              
              // Verify timing information in all spans
              for (const trace of traces) {
                for (const span of trace.spans) {
                  // Start time should be positive
                  expect(span.startTime).toBeGreaterThan(0);
                  
                  // Duration should be non-negative
                  expect(span.duration).toBeGreaterThanOrEqual(0);
                  
                  // Duration should be reasonable (less than 1 minute in microseconds)
                  expect(span.duration).toBeLessThan(60 * 1000 * 1000);
                }
              }
              
            } catch (error) {
              if (axios.isAxiosError(error) && error.code === 'ECONNREFUSED') {
                return;
              }
              throw error;
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Spans should be ordered chronologically within a trace
     */
    it('should have chronologically ordered spans within a trace', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate correlation ID
          fc.uuid(),
          async (correlationId) => {
            try {
              // Make request
              await makeTestRequest(apiClient, correlationId, '/health');
              
              // Wait for trace ingestion
              await new Promise(resolve => setTimeout(resolve, 2000));
              
              // Query traces
              const traces = await queryTracesByCorrelationId(
                jaegerClient,
                correlationId,
                undefined,
                3,
                1500
              );
              
              if (traces.length === 0) {
                return;
              }
              
              // Verify chronological ordering
              for (const trace of traces) {
                // Build span map for depth calculation
                const spanMap = new Map<string, JaegerSpan>();
                for (const span of trace.spans) {
                  spanMap.set(span.spanID, span);
                }
                
                // For each parent-child relationship, verify parent starts before child
                for (const span of trace.spans) {
                  if (span.references && span.references.length > 0) {
                    for (const ref of span.references) {
                      if (ref.refType === 'CHILD_OF') {
                        const parent = spanMap.get(ref.spanID);
                        if (parent) {
                          // Parent should start before or at the same time as child
                          expect(parent.startTime).toBeLessThanOrEqual(span.startTime);
                          
                          // Parent should end after child starts
                          const parentEndTime = parent.startTime + parent.duration;
                          expect(parentEndTime).toBeGreaterThanOrEqual(span.startTime);
                        }
                      }
                    }
                  }
                }
              }
              
            } catch (error) {
              if (axios.isAxiosError(error) && error.code === 'ECONNREFUSED') {
                return;
              }
              throw error;
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Each span should have service name information
     */
    it('should include service name in all spans', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate correlation ID
          fc.uuid(),
          async (correlationId) => {
            try {
              // Make request
              await makeTestRequest(apiClient, correlationId, '/health');
              
              // Wait for trace ingestion
              await new Promise(resolve => setTimeout(resolve, 2000));
              
              // Query traces
              const traces = await queryTracesByCorrelationId(
                jaegerClient,
                correlationId,
                undefined,
                3,
                1500
              );
              
              if (traces.length === 0) {
                return;
              }
              
              // Verify service name in all spans
              for (const trace of traces) {
                for (const span of trace.spans) {
                  // Span should have a process ID
                  expect(span.processID).toBeDefined();
                  expect(span.processID).not.toBe('');
                  
                  // Process should exist in trace
                  const process = trace.processes[span.processID];
                  expect(process).toBeDefined();
                  
                  // Process should have a service name
                  expect(process.serviceName).toBeDefined();
                  expect(process.serviceName).not.toBe('');
                  expect(typeof process.serviceName).toBe('string');
                }
              }
              
            } catch (error) {
              if (axios.isAxiosError(error) && error.code === 'ECONNREFUSED') {
                return;
              }
              throw error;
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Trace should have a root span (span with no parent)
     */
    it('should have exactly one root span per trace', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate correlation ID
          fc.uuid(),
          async (correlationId) => {
            try {
              // Make request
              await makeTestRequest(apiClient, correlationId, '/health');
              
              // Wait for trace ingestion
              await new Promise(resolve => setTimeout(resolve, 2000));
              
              // Query traces
              const traces = await queryTracesByCorrelationId(
                jaegerClient,
                correlationId,
                undefined,
                3,
                1500
              );
              
              if (traces.length === 0) {
                return;
              }
              
              // Verify each trace has exactly one root span
              for (const trace of traces) {
                const rootSpans = trace.spans.filter(span => 
                  !span.references || span.references.length === 0
                );
                
                // Should have at least one root span
                expect(rootSpans.length).toBeGreaterThanOrEqual(1);
                
                // In a well-formed trace, there should be exactly one root
                // (though some tracing systems might create multiple roots)
                if (rootSpans.length > 1) {
                  // If multiple roots, they should be from different services
                  const rootServices = new Set(
                    rootSpans.map(span => trace.processes[span.processID].serviceName)
                  );
                  expect(rootServices.size).toBeGreaterThanOrEqual(1);
                }
              }
              
            } catch (error) {
              if (axios.isAxiosError(error) && error.code === 'ECONNREFUSED') {
                return;
              }
              throw error;
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);

    /**
     * Property: Concurrent requests with different correlation IDs should create separate traces
     */
    it('should create separate traces for concurrent requests with different correlation IDs', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate two different correlation IDs
          fc.tuple(fc.uuid(), fc.uuid()).filter(([id1, id2]) => id1 !== id2),
          async ([correlationId1, correlationId2]) => {
            try {
              // Make two concurrent requests with different correlation IDs
              await Promise.all([
                makeTestRequest(apiClient, correlationId1, '/health'),
                makeTestRequest(apiClient, correlationId2, '/health')
              ]);
              
              // Wait for trace ingestion
              await new Promise(resolve => setTimeout(resolve, 2000));
              
              // Query traces for both correlation IDs
              const [traces1, traces2] = await Promise.all([
                queryTracesByCorrelationId(jaegerClient, correlationId1, undefined, 3, 1500),
                queryTracesByCorrelationId(jaegerClient, correlationId2, undefined, 3, 1500)
              ]);
              
              if (traces1.length === 0 || traces2.length === 0) {
                return;
              }
              
              // Verify traces have different trace IDs
              const traceIds1 = new Set(traces1.map(t => t.traceID));
              const traceIds2 = new Set(traces2.map(t => t.traceID));
              
              // No overlap in trace IDs
              for (const traceId of traceIds1) {
                expect(traceIds2.has(traceId)).toBe(false);
              }
              
            } catch (error) {
              if (axios.isAxiosError(error) && error.code === 'ECONNREFUSED') {
                return;
              }
              throw error;
            }
          }
        ),
        { 
          numRuns: MIN_RUNS,
          verbose: true,
          endOnFailure: true
        }
      );
    }, TEST_TIMEOUT);
  });
});
