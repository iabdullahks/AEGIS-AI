import { serviceRegistry } from '../utils/serviceRegistry';
import { configService } from '../utils/configService';
import { getTraceContext, createTraceContext } from '../utils/tracing';
import { getMetrics, trackDashboardView } from '../utils/metrics';

describe('Infrastructure Integration', () => {
  describe('Service Registry', () => {
    it('should have correct service configuration', () => {
      expect(serviceRegistry.getServiceName()).toBe('reporting-service');
      expect(serviceRegistry.getServiceId()).toContain('reporting-service');
    });
  });

  describe('Configuration Service', () => {
    it('should provide default values when config is not available', () => {
      const defaultValue = 'test-default';
      const result = configService.get('non-existent-key', defaultValue);
      expect(result).toBe(defaultValue);
    });
  });

  describe('Distributed Tracing', () => {
    it('should create trace context with required fields', () => {
      const serviceName = 'test-service';
      const context = createTraceContext(serviceName);
      
      expect(context.serviceName).toBe(serviceName);
      expect(context.correlationId).toBeDefined();
      expect(context.spanId).toBeDefined();
      expect(context.traceId).toBeDefined();
      expect(context.timestamp).toBeDefined();
    });

    it('should return undefined when no trace context is set', () => {
      const context = getTraceContext();
      expect(context).toBeUndefined();
    });
  });

  describe('Metrics', () => {
    it('should track dashboard views', () => {
      expect(() => {
        trackDashboardView('executive');
      }).not.toThrow();
    });

    it('should provide metrics endpoint data', async () => {
      const metrics = await getMetrics();
      expect(typeof metrics).toBe('string');
      expect(metrics.length).toBeGreaterThan(0);
    });
  });
});