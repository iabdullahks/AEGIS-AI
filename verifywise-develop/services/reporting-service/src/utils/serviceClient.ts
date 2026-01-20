import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import { config } from '../config';
import logger from './logger';
import { addTraceHeaders } from './tracing';

export interface ServiceClientConfig {
  baseURL: string;
  timeout?: number;
  retries?: number;
  retryDelay?: number;
  circuitBreakerConfig?: CircuitBreakerConfig;
  cacheConfig?: CacheConfig;
}

export interface CircuitBreakerConfig {
  failureThreshold: number;
  resetTimeout: number;
  monitoringPeriod: number;
}

export interface CacheConfig {
  ttl: number; // Time to live in seconds
  maxSize: number; // Maximum number of cached items
}

export interface CacheEntry<T> {
  data: T;
  timestamp: number;
  ttl: number;
}

export enum CircuitBreakerState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN'
}

export class CircuitBreaker {
  private state: CircuitBreakerState = CircuitBreakerState.CLOSED;
  private failureCount = 0;
  // private lastFailureTime?: Date; // Commented out as it's not used
  private nextAttemptTime?: Date;

  constructor(private config: CircuitBreakerConfig) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.state === CircuitBreakerState.OPEN) {
      if (this.shouldAttemptReset()) {
        this.state = CircuitBreakerState.HALF_OPEN;
        logger.info('Circuit breaker transitioning to HALF_OPEN state');
      } else {
        throw new Error('Circuit breaker is OPEN - service unavailable');
      }
    }

    try {
      const result = await operation();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private shouldAttemptReset(): boolean {
    return this.nextAttemptTime ? Date.now() >= this.nextAttemptTime.getTime() : false;
  }

  private onSuccess(): void {
    this.failureCount = 0;
    this.state = CircuitBreakerState.CLOSED;
    this.nextAttemptTime = undefined;
    logger.debug('Circuit breaker reset to CLOSED state');
  }

  private onFailure(): void {
    this.failureCount++;
    // this.lastFailureTime = new Date(); // Commented out as it's not used

    if (this.failureCount >= this.config.failureThreshold) {
      this.state = CircuitBreakerState.OPEN;
      this.nextAttemptTime = new Date(Date.now() + this.config.resetTimeout);
      logger.warn(`Circuit breaker opened after ${this.failureCount} failures`);
    }
  }

  getState(): CircuitBreakerState {
    return this.state;
  }

  getFailureCount(): number {
    return this.failureCount;
  }
}

export class ServiceCache<T = any> {
  private cache = new Map<string, CacheEntry<T>>();
  private maxSize: number;
  private cleanupInterval?: NodeJS.Timeout;

  constructor(config: CacheConfig) {
    this.maxSize = config.maxSize;
    
    // Set up periodic cache cleanup only if not in test environment
    if (process.env.NODE_ENV !== 'test') {
      this.cleanupInterval = setInterval(() => {
        this.cleanup();
      }, 60000); // Clean up every minute
    }
  }

  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = undefined;
    }
    this.clear();
  }

  get(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) {
      return null;
    }

    // Check if entry has expired
    if (Date.now() - entry.timestamp > entry.ttl * 1000) {
      this.cache.delete(key);
      return null;
    }

    // Move to end for LRU (delete and re-add)
    this.cache.delete(key);
    this.cache.set(key, entry);

    return entry.data;
  }

  set(key: string, data: T, ttl: number): void {
    // Handle edge cases
    if (ttl <= 0) {
      // Don't cache items with zero or negative TTL
      return;
    }

    if (this.maxSize <= 0) {
      // Don't cache anything if maxSize is 0
      return;
    }

    // Implement LRU eviction if cache is full
    if (this.cache.size >= this.maxSize && !this.cache.has(key)) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl
    });
  }

  delete(key: string): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }

  // Clean up expired entries
  cleanup(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl * 1000) {
        this.cache.delete(key);
      }
    }
  }
}

export class ServiceClient {
  private client: AxiosInstance;
  private retries: number;
  private retryDelay: number;
  private circuitBreaker?: CircuitBreaker;
  private cache?: ServiceCache;
  private serviceName: string;

  constructor(clientConfig: ServiceClientConfig) {
    this.retries = clientConfig.retries || 3;
    this.retryDelay = clientConfig.retryDelay || 1000;
    this.serviceName = new URL(clientConfig.baseURL).hostname;

    // Initialize circuit breaker if config provided
    if (clientConfig.circuitBreakerConfig) {
      this.circuitBreaker = new CircuitBreaker(clientConfig.circuitBreakerConfig);
    }

    // Initialize cache if config provided
    if (clientConfig.cacheConfig) {
      this.cache = new ServiceCache(clientConfig.cacheConfig);
    }

    this.client = axios.create({
      baseURL: clientConfig.baseURL,
      timeout: clientConfig.timeout || 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor for logging and correlation ID
    this.client.interceptors.request.use(
      (config) => {
        // Add distributed tracing headers
        const tracingHeaders = addTraceHeaders();
        config.headers = {
          ...config.headers,
          ...tracingHeaders,
        } as any;

        logger.debug(`Making request to ${config.baseURL}${config.url}`, {
          correlationId: tracingHeaders['X-Correlation-ID'],
          method: config.method?.toUpperCase(),
          service: this.serviceName
        });
        return config;
      },
      (error) => {
        logger.error('Request interceptor error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor for error handling and metrics
    this.client.interceptors.response.use(
      (response) => {
        logger.debug(`Successful response from ${this.serviceName}`, {
          status: response.status,
          correlationId: response.config.headers?.['X-Correlation-ID']
        });
        return response;
      },
      (error) => {
        const correlationId = error.config?.headers?.['X-Correlation-ID'];
        logger.error(`Service call failed to ${this.serviceName}:`, {
          error: error.message,
          status: error.response?.status,
          correlationId,
          service: this.serviceName
        });
        return Promise.reject(error);
      }
    );
  }

  async get<T>(url: string, config?: AxiosRequestConfig & { cacheTtl?: number }): Promise<T> {
    const cacheKey = this.generateCacheKey('GET', url, config);
    
    // Try cache first for GET requests
    if (this.cache && config?.cacheTtl) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        logger.debug(`Cache hit for ${this.serviceName}${url}`);
        return cached;
      }
    }

    const result = await this.executeWithCircuitBreaker(
      () => this.executeWithRetry(() => this.client.get<T>(url, config))
    );

    // Cache successful GET responses
    if (this.cache && config?.cacheTtl) {
      this.cache.set(cacheKey, result, config.cacheTtl);
      logger.debug(`Cached response for ${this.serviceName}${url}`);
    }

    return result as T;
  }

  async post<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.executeWithCircuitBreaker(
      () => this.executeWithRetry(() => this.client.post<T>(url, data, config))
    );
  }

  async put<T>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    return this.executeWithCircuitBreaker(
      () => this.executeWithRetry(() => this.client.put<T>(url, data, config))
    );
  }

  async delete<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    return this.executeWithCircuitBreaker(
      () => this.executeWithRetry(() => this.client.delete<T>(url, config))
    );
  }

  // Health check method
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.get('/health', { timeout: 5000 });
      return true;
    } catch (error) {
      logger.warn(`Health check failed for ${this.serviceName}:`, error);
      return false;
    }
  }

  // Get circuit breaker status
  getCircuitBreakerState(): CircuitBreakerState | null {
    return this.circuitBreaker?.getState() || null;
  }

  // Get cache statistics
  getCacheStats(): { size: number; maxSize: number } | null {
    if (!this.cache) return null;
    return {
      size: this.cache.size(),
      maxSize: this.cache['maxSize']
    };
  }

  // Clear cache
  clearCache(): void {
    this.cache?.clear();
  }

  private async executeWithCircuitBreaker<T>(operation: () => Promise<T>): Promise<T> {
    if (this.circuitBreaker) {
      return this.circuitBreaker.execute(operation);
    }
    return operation();
  }

  private async executeWithRetry<T>(operation: () => Promise<any>): Promise<T> {
    let lastError: Error;

    for (let attempt = 1; attempt <= this.retries; attempt++) {
      try {
        const response = await operation();
        return response.data;
      } catch (error: any) {
        lastError = error;
        
        if (attempt === this.retries) {
          break;
        }

        // Don't retry on 4xx errors (client errors) except 408 (timeout) and 429 (rate limit)
        if (error.response && error.response.status >= 400 && error.response.status < 500) {
          if (error.response.status !== 408 && error.response.status !== 429) {
            break;
          }
        }

        const delay = this.retryDelay * Math.pow(2, attempt - 1); // Exponential backoff
        logger.warn(`Service call attempt ${attempt} failed, retrying in ${delay}ms...`, {
          service: this.serviceName,
          error: error.message,
          attempt,
          maxRetries: this.retries
        });
        await this.delay(delay);
      }
    }

    throw lastError!;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private generateCacheKey(method: string, url: string, config?: any): string {
    const params = config?.params ? JSON.stringify(config.params) : '';
    return `${method}:${url}:${params}`;
  }
}

// Default circuit breaker configuration
const defaultCircuitBreakerConfig: CircuitBreakerConfig = {
  failureThreshold: 5,
  resetTimeout: 60000, // 1 minute
  monitoringPeriod: 30000, // 30 seconds
};

// Default cache configuration for read-heavy operations
const defaultCacheConfig: CacheConfig = {
  ttl: 300, // 5 minutes
  maxSize: 1000,
};

// Create service clients for each microservice with enhanced configurations
export const authServiceClient = new ServiceClient({
  baseURL: config.services.auth,
  timeout: 15000,
  retries: 3,
  retryDelay: 1000,
  circuitBreakerConfig: defaultCircuitBreakerConfig,
  cacheConfig: { ...defaultCacheConfig, ttl: 600 }, // Cache auth data longer
});

export const projectServiceClient = new ServiceClient({
  baseURL: config.services.project,
  timeout: 20000, // Projects might have complex queries
  retries: 3,
  retryDelay: 1000,
  circuitBreakerConfig: defaultCircuitBreakerConfig,
  cacheConfig: defaultCacheConfig,
});

export const riskServiceClient = new ServiceClient({
  baseURL: config.services.risk,
  timeout: 15000,
  retries: 3,
  retryDelay: 1000,
  circuitBreakerConfig: defaultCircuitBreakerConfig,
  cacheConfig: defaultCacheConfig,
});

export const modelServiceClient = new ServiceClient({
  baseURL: config.services.model,
  timeout: 15000,
  retries: 3,
  retryDelay: 1000,
  circuitBreakerConfig: defaultCircuitBreakerConfig,
  cacheConfig: defaultCacheConfig,
});

export const policyServiceClient = new ServiceClient({
  baseURL: config.services.policy,
  timeout: 15000,
  retries: 3,
  retryDelay: 1000,
  circuitBreakerConfig: defaultCircuitBreakerConfig,
  cacheConfig: { ...defaultCacheConfig, ttl: 900 }, // Cache policies longer
});

export const evaluationServiceClient = new ServiceClient({
  baseURL: config.services.evaluation,
  timeout: 30000, // Evaluations can take longer
  retries: 2, // Fewer retries for long-running operations
  retryDelay: 2000,
  circuitBreakerConfig: {
    ...defaultCircuitBreakerConfig,
    failureThreshold: 3, // More sensitive for evaluation service
    resetTimeout: 120000, // 2 minutes
  },
  cacheConfig: { ...defaultCacheConfig, ttl: 1800 }, // Cache evaluation results longer
});

export const notificationServiceClient = new ServiceClient({
  baseURL: config.services.notification,
  timeout: 10000,
  retries: 3,
  retryDelay: 1000,
  circuitBreakerConfig: defaultCircuitBreakerConfig,
  // No caching for notification service (real-time data)
});

// Service health monitoring
export class ServiceHealthMonitor {
  private healthStatus = new Map<string, boolean>();
  private clients: Map<string, ServiceClient>;
  private healthCheckInterval?: NodeJS.Timeout;
  private isMonitoring = false;

  constructor() {
    this.clients = new Map([
      ['auth', authServiceClient],
      ['project', projectServiceClient],
      ['risk', riskServiceClient],
      ['model', modelServiceClient],
      ['policy', policyServiceClient],
      ['evaluation', evaluationServiceClient],
      ['notification', notificationServiceClient],
    ]);

    // Start health monitoring only if not in test environment
    if (process.env.NODE_ENV !== 'test') {
      this.startHealthMonitoring();
    }
  }

  startHealthMonitoring(): void {
    if (this.isMonitoring) return;
    
    this.isMonitoring = true;
    // Check health every 30 seconds
    this.healthCheckInterval = setInterval(async () => {
      await this.checkAllServices();
    }, 30000);

    // Initial health check
    this.checkAllServices();
  }

  stopHealthMonitoring(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = undefined;
    }
    this.isMonitoring = false;
  }

  private async checkAllServices(): Promise<void> {
    const healthChecks = Array.from(this.clients.entries()).map(async ([serviceName, client]) => {
      try {
        const isHealthy = await client.healthCheck();
        this.healthStatus.set(serviceName, isHealthy);
        
        if (!isHealthy) {
          logger.warn(`Service ${serviceName} is unhealthy`);
        }
      } catch (error) {
        this.healthStatus.set(serviceName, false);
        logger.error(`Health check failed for ${serviceName}:`, error);
      }
    });

    await Promise.allSettled(healthChecks);
  }

  getServiceHealth(serviceName: string): boolean {
    return this.healthStatus.get(serviceName) || false;
  }

  getAllServiceHealth(): Record<string, boolean> {
    return Object.fromEntries(this.healthStatus);
  }

  getCircuitBreakerStates(): Record<string, CircuitBreakerState | null> {
    const states: Record<string, CircuitBreakerState | null> = {};
    
    for (const [serviceName, client] of this.clients) {
      states[serviceName] = client.getCircuitBreakerState();
    }
    
    return states;
  }

  getCacheStatistics(): Record<string, { size: number; maxSize: number } | null> {
    const stats: Record<string, { size: number; maxSize: number } | null> = {};
    
    for (const [serviceName, client] of this.clients) {
      stats[serviceName] = client.getCacheStats();
    }
    
    return stats;
  }
}

// Global service health monitor instance
export const serviceHealthMonitor = new ServiceHealthMonitor();

export default ServiceClient;