/**
 * Configuration Service Property-Based Tests
 * 
 * These tests validate:
 * - Property 7: Configuration Isolation
 *   For any configuration change to one microservice, the change should not 
 *   affect the configuration of other services, ensuring configuration independence.
 * 
 * Requirements: 6.2, 6.3
 * 
 * Prerequisites:
 * - Consul Configuration Service must be deployed to Kubernetes
 * - Set CONSUL_URL environment variable (e.g., http://localhost:8500)
 * - Ensure Consul is accessible from test environment
 */

import * as fc from 'fast-check';
import axios, { AxiosInstance } from 'axios';

// Configuration
const CONSUL_URL = process.env.CONSUL_URL || 'http://localhost:8500';
const TEST_TIMEOUT = 60000; // 60 seconds for property tests
const MIN_RUNS = 100; // Minimum 100 iterations per property test

// Consul KV response structure
interface ConsulKVResponse {
  LockIndex: number;
  Key: string;
  Flags: number;
  Value: string; // Base64 encoded
  CreateIndex: number;
  ModifyIndex: number;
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

// Helper to set configuration value
async function setConfigValue(
  client: AxiosInstance,
  key: string,
  value: string
): Promise<void> {
  await client.put(/v1/kv/, value);
}

// Helper to get configuration value
async function getConfigValue(
  client: AxiosInstance,
  key: string
): Promise<string | null> {
  try {
    const response = await client.get<ConsulKVResponse[]>(/v1/kv/);
    if (response.data && response.data.length > 0) {
      return Buffer.from(response.data[0].Value, 'base64').toString('utf-8');
    }
    return null;
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

// Helper to get all keys under a prefix
async function getKeysWithPrefix(
  client: AxiosInstance,
  prefix: string
): Promise<string[]> {
  try {
    const response = await client.get<string[]>(/v1/kv/, {
      params: { keys: true }
    });
    return response.data || [];
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return [];
    }
    throw error;
  }
}

// Helper to generate configuration key for a service
function generateConfigKey(
  serviceName: string,
  environment: string,
  configKey: string
): string {
  return config///;
}

// Helper to set service configuration
async function setServiceConfig(
  client: AxiosInstance,
  serviceName: string,
  environment: string,
  config: Record<string, any>
): Promise<void> {
  for (const [key, value] of Object.entries(config)) {
    const configKey = generateConfigKey(serviceName, environment, key);
    await setConfigValue(client, configKey, JSON.stringify(value));
  }
}

// Helper to get service configuration
async function getServiceConfig(
  client: AxiosInstance,
  serviceName: string,
  environment: string
): Promise<Record<string, any>> {
  const prefix = config///;
  const keys = await getKeysWithPrefix(client, prefix);
  
  const config: Record<string, any> = {};
  
  for (const key of keys) {
    const value = await getConfigValue(client, key);
    if (value !== null) {
      const configKeyName = key.replace(prefix, '');
      try {
        config[configKeyName] = JSON.parse(value);
      } catch {
        config[configKeyName] = value;
      }
    }
  }
  
  return config;
}

// Helper to cleanup service configuration
async function cleanupServiceConfig(
  client: AxiosInstance,
  serviceName: string,
  environment: string
): Promise<void> {
  const prefix = config//;
  try {
    await client.delete(/v1/kv/, {
      params: { recurse: true }
    });
  } catch (error) {
    // Ignore errors during cleanup
  }
}

describe('Configuration Service Property-Based Tests', () => {
  let client: AxiosInstance;

  beforeAll(async () => {
    client = createConsulClient();
    
    // Verify Consul is accessible
    try {
      await client.get('/v1/status/leader');
    } catch (error) {
      throw new Error(Failed to connect to Consul at : A parameter cannot be found that matches parameter name 'Chord'. A parameter cannot be found that matches parameter name 'Chord'. A parameter cannot be found that matches parameter name 'Chord'. A parameter cannot be found that matches parameter name 'Chord'.);
    }
  });

  describe('Property 7: Configuration Isolation', () => {
    /**
     * Feature: microservices-architecture, Property 7: Configuration Isolation
     * 
     * For any configuration change to one microservice, the change should not 
     * affect the configuration of other services, ensuring configuration independence.
     * 
     * Validates: Requirements 6.2, 6.3
     */
    it('should isolate configuration changes between different services', async () => {
      await fc.assert(
        fc.asyncProperty(
          fc.constantFrom('auth-service', 'project-service', 'risk-service', 'model-service', 'policy-service'),
          fc.constantFrom('notification-service', 'evaluation-service', 'reporting-service'),
          fc.constantFrom('development', 'staging', 'production'),
          fc.record({
            database_host: fc.constantFrom('db1.example.com', 'db2.example.com', 'db3.example.com'),
            database_port: fc.integer({ min: 5432, max: 5435 }),
            api_timeout: fc.integer({ min: 1000, max: 10000 }),
            max_connections: fc.integer({ min: 10, max: 100 })
          }),
          fc.record({
            database_host: fc.constantFrom('dbA.example.com', 'dbB.example.com', 'dbC.example.com'),
            database_port: fc.integer({ min: 5432, max: 5435 }),
            cache_ttl: fc.integer({ min: 60, max: 3600 }),
            retry_attempts: fc.integer({ min: 1, max: 5 })
          }),
          async (serviceA, serviceB, environment, configA, configB) => {
            const testId = 	est--;
            const serviceAName = ${serviceA}-;
            const serviceBName = ${serviceB}-;
            
            try {
              await setServiceConfig(client, serviceAName, environment, configA);
              await setServiceConfig(client, serviceBName, environment, configB);
              await new Promise(resolve => setTimeout(resolve, 200));
              
              const initialConfigA = await getServiceConfig(client, serviceAName, environment);
              const initialConfigB = await getServiceConfig(client, serviceBName, environment);
              
              expect(initialConfigA).toMatchObject(configA);
              expect(initialConfigB).toMatchObject(configB);
              
              const updatedConfigA = {
                ...configA,
                database_host: 'updated-db.example.com',
                api_timeout: configA.api_timeout + 1000,
                new_setting: 'new_value'
              };
              
              await setServiceConfig(client, serviceAName, environment, updatedConfigA);
              await new Promise(resolve => setTimeout(resolve, 200));
              
              const modifiedConfigA = await getServiceConfig(client, serviceAName, environment);
              expect(modifiedConfigA.database_host).toBe('updated-db.example.com');
              expect(modifiedConfigA.api_timeout).toBe(configA.api_timeout + 1000);
              expect(modifiedConfigA.new_setting).toBe('new_value');
              
              const unchangedConfigB = await getServiceConfig(client, serviceBName, environment);
              expect(unchangedConfigB).toMatchObject(configB);
              expect(unchangedConfigB.database_host).toBe(configB.database_host);
              expect(unchangedConfigB.database_port).toBe(configB.database_port);
              expect(unchangedConfigB.cache_ttl).toBe(configB.cache_ttl);
              expect(unchangedConfigB.retry_attempts).toBe(configB.retry_attempts);
              expect(unchangedConfigB).not.toHaveProperty('new_setting');
              
            } finally {
              await cleanupServiceConfig(client, serviceAName, environment);
              await cleanupServiceConfig(client, serviceBName, environment);
            }
          }
        ),
        { numRuns: MIN_RUNS, verbose: true, endOnFailure: true }
      );
    }, TEST_TIMEOUT);
  });
});
