/**
 * Service Registry Property-Based Tests
 * 
 * These tests validate:
 * - Property 6: Service Discovery Consistency
 *   For any healthy service instance registered with the Service Registry, 
 *   the registry should return that instance's location when queried.
 * 
 * Requirements: 5.3, 5.6
 * 
 * Prerequisites:
 * - Consul Service Registry must be deployed to Kubernetes
 * - Set CONSUL_URL environment variable (e.g., http://localhost:8500)
 * - Ensure Consul is accessible from test environment
 */

import * as fc from 'fast-check';
import axios, { AxiosInstance } from 'axios';

// Configuration
const CONSUL_URL = process.env.CONSUL_URL || 'http://localhost:8500';
const TEST_TIMEOUT = 60000; // 60 seconds for property tests
const MIN_RUNS = 100; // Minimum 100 iterations per property test

// Service registration data
interface ServiceRegistration {
  ID: string;
  Name: string;
  Tags: string[];
  Address: string;
  Port: number;
  Check?: {
    HTTP?: string;
    TCP?: string;
    Interval: string;
    Timeout: string;
    DeregisterCriticalServiceAfter: string;
  };
  Meta?: Record<string, string>;
}

// Service instance from health query
interface ServiceInstance {
  Node: {
    ID: string;
    Node: string;
    Address: string;
  };
  Service: {
    ID: string;
    Service: string;
    Tags: string[];
    Address: string;
    Port: number;
    Meta: Record<string, string>;
  };
  Checks: Array<{
    Node: string;
    CheckID: string;
    Name: string;
    Status: string;
    Output: string;
  }>;
}

// Helper to create Consul client
function createConsulClient(): AxiosInstance {
  return axios.create({
    baseURL: CONSUL_URL,
    timeout: 5000,
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

// Helper to register a service
async function registerService(
  client: AxiosInstance,
  registration: ServiceRegistration
): Promise<void> {
  await client.put(`/v1/agent/service/register`, registration);
}

// Helper to deregister a service
async function deregisterService(
  client: AxiosInstance,
  serviceId: string
): Promise<void> {
  try {
    await client.put(`/v1/agent/service/deregister/${serviceId}`);
  } catch (error) {
    // Service might not exist, ignore
  }
}

// Helper to query service health
async function queryServiceHealth(
  client: AxiosInstance,
  serviceName: string,
  passing: boolean = false
): Promise<ServiceInstance[]> {
  const response = await client.get(`/v1/health/service/${serviceName}`, {
    params: { passing }
  });
  return response.data;
}

// Helper to query all services
async function queryAllServices(
  client: AxiosInstance
): Promise<Record<string, string[]>> {
  const response = await client.get('/v1/catalog/services');
  return response.data;
}

// Helper to wait for service to be registered
async function waitForServiceRegistration(
  client: AxiosInstance,
  serviceName: string,
  timeoutMs: number = 5000
): Promise<boolean> {
  const startTime = Date.now();
  
  while (Date.now() - startTime < timeoutMs) {
    try {
      const services = await queryAllServices(client);
      if (services[serviceName]) {
        return true;
      }
    } catch (error) {
      // Continue waiting
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  
  return false;
}

// Helper to generate random service registration
function generateServiceRegistration(
  serviceName: string,
  serviceId: string,
  address: string,
  port: number,
  tags: string[]
): ServiceRegistration {
  return {
    ID: serviceId,
    Name: serviceName,
    Tags: tags,
    Address: address,
    Port: port,
    Check: {
      TCP: `${address}:${port}`,
      Interval: '10s',
      Timeout: '5s',
      DeregisterCriticalServiceAfter: '30s'
    },
    Meta: {
      version: '1.0.0',
      environment: 'test'
    }
  };
}

describe('Service Registry Property-Based Tests', () => {
  let client: AxiosInstance;

  beforeAll(async () => {
    client = createConsulClient();
    
    // Verify Consul is accessible
    try {
      await client.get('/v1/status/leader');
    } catch (error) {
      throw new Error(`Failed to connect to Consul at ${CONSUL_URL}: ${error}`);
    }
  });

  describe('Property 6: Service Discovery Consistency', () => {
    /**
     * Feature: microservices-architecture, Property 6: Service Discovery Consistency
     * 
     * For any healthy service instance registered with the Service Registry, 
     * the registry should return that instance's location when queried, 
     * ensuring discoverable services.
     * 
     * Validates: Requirements 5.3, 5.6
     */
    it('should return location for any registered healthy service instance', async () => {
      // Property: For all registered services, querying the registry returns the service location
      
      await fc.assert(
        fc.asyncProperty(
          // Generate random service name
          fc.constantFrom('auth-service', 'project-service', 'risk-service', 'model-service', 'policy-service'),
          // Generate random IP address (using private IP ranges)
          fc.tuple(
            fc.integer({ min: 10, max: 10 }),
            fc.integer({ min: 0, max: 255 }),
            fc.integer({ min: 0, max: 255 }),
            fc.integer({ min: 1, max: 254 })
          ).map(([a, b, c, d]) => `${a}.${b}.${c}.${d}`),
          // Generate random port
          fc.integer({ min: 3000, max: 9000 }),
          // Generate random tags
          fc.array(
            fc.constantFrom('microservice', 'v1', 'v2', 'production', 'staging', 'test'),
            { minLength: 1, maxLength: 3 }
          ),
          async (serviceName, address, port, tags) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const serviceId = `${serviceName}-${testId}`;
            
            try {
              // Register service
              const registration = generateServiceRegistration(
                serviceName,
                serviceId,
                address,
                port,
                tags
              );
              
              await registerService(client, registration);
              
              // Wait for service to be registered
              const registered = await waitForServiceRegistration(client, serviceName, 3000);
              expect(registered).toBe(true);
              
              // Query service health (all instances, not just passing)
              const instances = await queryServiceHealth(client, serviceName, false);
              
              // Should find at least one instance (our registered service)
              expect(instances.length).toBeGreaterThanOrEqual(1);
              
              // Find our specific service instance
              const ourInstance = instances.find(inst => inst.Service.ID === serviceId);
              expect(ourInstance).toBeDefined();
              
              // Verify the returned location matches what we registered
              expect(ourInstance!.Service.Service).toBe(serviceName);
              expect(ourInstance!.Service.Address).toBe(address);
              expect(ourInstance!.Service.Port).toBe(port);
              expect(ourInstance!.Service.Tags).toEqual(expect.arrayContaining(tags));
              
            } finally {
              // Cleanup: deregister service
              await deregisterService(client, serviceId);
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
     * Property: Multiple instances of the same service should all be discoverable
     */
    it('should return all registered instances when multiple instances exist', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate service name
          fc.constantFrom('auth-service', 'project-service', 'notification-service'),
          // Generate number of instances (2-5)
          fc.integer({ min: 2, max: 5 }),
          // Generate base port
          fc.integer({ min: 3000, max: 8000 }),
          async (serviceName, instanceCount, basePort) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const serviceIds: string[] = [];
            const registrations: ServiceRegistration[] = [];
            
            try {
              // Register multiple instances
              for (let i = 0; i < instanceCount; i++) {
                const serviceId = `${serviceName}-${testId}-${i}`;
                const address = `10.0.0.${100 + i}`;
                const port = basePort + i;
                
                serviceIds.push(serviceId);
                
                const registration = generateServiceRegistration(
                  serviceName,
                  serviceId,
                  address,
                  port,
                  ['microservice', `instance-${i}`]
                );
                
                registrations.push(registration);
                await registerService(client, registration);
              }
              
              // Wait for all services to be registered
              await waitForServiceRegistration(client, serviceName, 3000);
              
              // Query service instances
              const instances = await queryServiceHealth(client, serviceName, false);
              
              // Should find at least as many instances as we registered
              const ourInstances = instances.filter(inst => 
                serviceIds.includes(inst.Service.ID)
              );
              
              expect(ourInstances.length).toBe(instanceCount);
              
              // Verify each registered instance is discoverable
              for (let i = 0; i < instanceCount; i++) {
                const expectedId = serviceIds[i];
                const expectedAddress = registrations[i].Address;
                const expectedPort = registrations[i].Port;
                
                const instance = ourInstances.find(inst => inst.Service.ID === expectedId);
                expect(instance).toBeDefined();
                expect(instance!.Service.Address).toBe(expectedAddress);
                expect(instance!.Service.Port).toBe(expectedPort);
              }
              
            } finally {
              // Cleanup: deregister all instances
              for (const serviceId of serviceIds) {
                await deregisterService(client, serviceId);
              }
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
     * Property: Services with different tags should be filterable
     */
    it('should return services matching tag filters', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate service name
          fc.constantFrom('model-service', 'evaluation-service', 'reporting-service'),
          // Generate version tags
          fc.constantFrom('v1', 'v2', 'v3'),
          // Generate environment tags
          fc.constantFrom('production', 'staging', 'development'),
          async (serviceName, version, environment) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const serviceId = `${serviceName}-${testId}`;
            const tags = ['microservice', version, environment];
            
            try {
              // Register service with specific tags
              const registration = generateServiceRegistration(
                serviceName,
                serviceId,
                '10.0.1.100',
                4000,
                tags
              );
              
              await registerService(client, registration);
              
              // Wait for service to be registered
              await waitForServiceRegistration(client, serviceName, 3000);
              
              // Query service instances
              const instances = await queryServiceHealth(client, serviceName, false);
              
              // Find our instance
              const ourInstance = instances.find(inst => inst.Service.ID === serviceId);
              expect(ourInstance).toBeDefined();
              
              // Verify tags are present
              expect(ourInstance!.Service.Tags).toEqual(expect.arrayContaining(tags));
              expect(ourInstance!.Service.Tags).toContain(version);
              expect(ourInstance!.Service.Tags).toContain(environment);
              
            } finally {
              // Cleanup
              await deregisterService(client, serviceId);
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
     * Property: Deregistered services should not be discoverable
     */
    it('should not return deregistered services', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate service name
          fc.constantFrom('auth-service', 'notification-service', 'policy-service'),
          // Generate address
          fc.tuple(
            fc.integer({ min: 10, max: 10 }),
            fc.integer({ min: 0, max: 255 }),
            fc.integer({ min: 0, max: 255 }),
            fc.integer({ min: 1, max: 254 })
          ).map(([a, b, c, d]) => `${a}.${b}.${c}.${d}`),
          // Generate port
          fc.integer({ min: 3000, max: 9000 }),
          async (serviceName, address, port) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const serviceId = `${serviceName}-${testId}`;
            
            try {
              // Register service
              const registration = generateServiceRegistration(
                serviceName,
                serviceId,
                address,
                port,
                ['microservice', 'test']
              );
              
              await registerService(client, registration);
              
              // Wait for service to be registered
              await waitForServiceRegistration(client, serviceName, 3000);
              
              // Verify service is discoverable
              let instances = await queryServiceHealth(client, serviceName, false);
              let ourInstance = instances.find(inst => inst.Service.ID === serviceId);
              expect(ourInstance).toBeDefined();
              
              // Deregister service
              await deregisterService(client, serviceId);
              
              // Wait a bit for deregistration to propagate
              await new Promise(resolve => setTimeout(resolve, 500));
              
              // Verify service is no longer discoverable
              instances = await queryServiceHealth(client, serviceName, false);
              ourInstance = instances.find(inst => inst.Service.ID === serviceId);
              expect(ourInstance).toBeUndefined();
              
            } finally {
              // Ensure cleanup
              await deregisterService(client, serviceId);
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
     * Property: Service metadata should be preserved and retrievable
     */
    it('should preserve and return service metadata', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate service name
          fc.constantFrom('risk-service', 'model-service', 'project-service'),
          // Generate metadata
          fc.record({
            version: fc.constantFrom('1.0.0', '1.1.0', '2.0.0'),
            environment: fc.constantFrom('test', 'staging', 'production'),
            region: fc.constantFrom('us-east-1', 'us-west-2', 'eu-west-1')
          }),
          async (serviceName, metadata) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const serviceId = `${serviceName}-${testId}`;
            
            try {
              // Register service with metadata
              const registration: ServiceRegistration = {
                ID: serviceId,
                Name: serviceName,
                Tags: ['microservice'],
                Address: '10.0.2.100',
                Port: 5000,
                Meta: metadata,
                Check: {
                  TCP: '10.0.2.100:5000',
                  Interval: '10s',
                  Timeout: '5s',
                  DeregisterCriticalServiceAfter: '30s'
                }
              };
              
              await registerService(client, registration);
              
              // Wait for service to be registered
              await waitForServiceRegistration(client, serviceName, 3000);
              
              // Query service instances
              const instances = await queryServiceHealth(client, serviceName, false);
              
              // Find our instance
              const ourInstance = instances.find(inst => inst.Service.ID === serviceId);
              expect(ourInstance).toBeDefined();
              
              // Verify metadata is preserved
              expect(ourInstance!.Service.Meta).toEqual(metadata);
              expect(ourInstance!.Service.Meta.version).toBe(metadata.version);
              expect(ourInstance!.Service.Meta.environment).toBe(metadata.environment);
              expect(ourInstance!.Service.Meta.region).toBe(metadata.region);
              
            } finally {
              // Cleanup
              await deregisterService(client, serviceId);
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
     * Property: Querying non-existent services should return empty results
     */
    it('should return empty results for non-existent services', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate random non-existent service name
          fc.string({ minLength: 10, maxLength: 30 })
            .filter(s => !s.includes(' ') && !s.includes('/'))
            .map(s => `nonexistent-service-${s}`),
          async (serviceName) => {
            try {
              // Query non-existent service
              const instances = await queryServiceHealth(client, serviceName, false);
              
              // Should return empty array
              expect(instances).toEqual([]);
              expect(instances.length).toBe(0);
              
            } catch (error) {
              // Some implementations might throw 404, which is also acceptable
              if (axios.isAxiosError(error) && error.response?.status === 404) {
                // This is acceptable behavior
                expect(error.response.status).toBe(404);
              } else {
                throw error;
              }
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
     * Property: Service registration should be idempotent
     */
    it('should handle re-registration of the same service idempotently', async () => {
      await fc.assert(
        fc.asyncProperty(
          // Generate service name
          fc.constantFrom('auth-service', 'project-service'),
          // Generate address and port
          fc.tuple(
            fc.integer({ min: 10, max: 10 }),
            fc.integer({ min: 0, max: 255 }),
            fc.integer({ min: 0, max: 255 }),
            fc.integer({ min: 1, max: 254 })
          ).map(([a, b, c, d]) => `${a}.${b}.${c}.${d}`),
          fc.integer({ min: 3000, max: 9000 }),
          async (serviceName, address, port) => {
            const testId = `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
            const serviceId = `${serviceName}-${testId}`;
            
            try {
              // Register service
              const registration = generateServiceRegistration(
                serviceName,
                serviceId,
                address,
                port,
                ['microservice', 'test']
              );
              
              await registerService(client, registration);
              await waitForServiceRegistration(client, serviceName, 3000);
              
              // Query to get initial state
              let instances = await queryServiceHealth(client, serviceName, false);
              let ourInstance = instances.find(inst => inst.Service.ID === serviceId);
              expect(ourInstance).toBeDefined();
              
              const initialAddress = ourInstance!.Service.Address;
              const initialPort = ourInstance!.Service.Port;
              
              // Re-register the same service (idempotent operation)
              await registerService(client, registration);
              await new Promise(resolve => setTimeout(resolve, 500));
              
              // Query again
              instances = await queryServiceHealth(client, serviceName, false);
              ourInstance = instances.find(inst => inst.Service.ID === serviceId);
              
              // Should still be discoverable with same details
              expect(ourInstance).toBeDefined();
              expect(ourInstance!.Service.Address).toBe(initialAddress);
              expect(ourInstance!.Service.Port).toBe(initialPort);
              
              // Should not create duplicate instances
              const duplicates = instances.filter(inst => inst.Service.ID === serviceId);
              expect(duplicates.length).toBe(1);
              
            } finally {
              // Cleanup
              await deregisterService(client, serviceId);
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
