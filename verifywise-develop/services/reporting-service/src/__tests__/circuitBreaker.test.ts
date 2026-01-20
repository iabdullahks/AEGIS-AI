import { CircuitBreaker, CircuitBreakerState, CircuitBreakerConfig } from '../utils/serviceClient';

describe('CircuitBreaker', () => {
  let circuitBreaker: CircuitBreaker;
  let mockOperation: jest.Mock;

  const defaultConfig: CircuitBreakerConfig = {
    failureThreshold: 3,
    resetTimeout: 100, // Shorter timeout for faster tests
    monitoringPeriod: 50,
  };

  beforeEach(() => {
    circuitBreaker = new CircuitBreaker(defaultConfig);
    mockOperation = jest.fn();
    jest.clearAllTimers();
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
  });

  describe('CLOSED state behavior', () => {
    it('should start in CLOSED state', () => {
      expect(circuitBreaker.getState()).toBe(CircuitBreakerState.CLOSED);
      expect(circuitBreaker.getFailureCount()).toBe(0);
    });

    it('should execute operation successfully when CLOSED', async () => {
      const expectedResult = 'success';
      mockOperation.mockResolvedValue(expectedResult);

      const result = await circuitBreaker.execute(mockOperation);

      expect(result).toBe(expectedResult);
      expect(mockOperation).toHaveBeenCalledTimes(1);
      expect(circuitBreaker.getState()).toBe(CircuitBreakerState.CLOSED);
      expect(circuitBreaker.getFailureCount()).toBe(0);
    });

    it('should increment failure count on operation failure', async () => {
      const error = new Error('Operation failed');
      mockOperation.mockRejectedValue(error);

      await expect(circuitBreaker.execute(mockOperation)).rejects.toThrow('Operation failed');

      expect(circuitBreaker.getFailureCount()).toBe(1);
      expect(circuitBreaker.getState()).toBe(CircuitBreakerState.CLOSED);
    });

    it('should transition to OPEN state after reaching failure threshold', async () => {
      const error = new Error('Operation failed');
      mockOperation.mockRejectedValue(error);

      // Fail 3 times (threshold)
      for (let i = 0; i < 3; i++) {
        await expect(circuitBreaker.execute(mockOperation)).rejects.toThrow('Operation failed');
      }

      expect(circuitBreaker.getState()).toBe(CircuitBreakerState.OPEN);
      expect(circuitBreaker.getFailureCount()).toBe(3);
    });
  });

  describe('OPEN state behavior', () => {
    beforeEach(async () => {
      // Force circuit breaker to OPEN state
      const error = new Error('Operation failed');
      mockOperation.mockRejectedValue(error);

      for (let i = 0; i < 3; i++) {
        await expect(circuitBreaker.execute(mockOperation)).rejects.toThrow('Operation failed');
      }

      expect(circuitBreaker.getState()).toBe(CircuitBreakerState.OPEN);
    });

    it('should reject operations immediately when OPEN', async () => {
      mockOperation.mockClear();

      await expect(circuitBreaker.execute(mockOperation)).rejects.toThrow('Circuit breaker is OPEN - service unavailable');

      expect(mockOperation).not.toHaveBeenCalled();
    });

    it('should transition to HALF_OPEN after reset timeout', async () => {
      mockOperation.mockClear();
      mockOperation.mockResolvedValue('success');

      // Fast-forward time to trigger reset timeout
      jest.advanceTimersByTime(150);

      // Should transition to HALF_OPEN and then CLOSED on success
      const result = await circuitBreaker.execute(mockOperation);
      expect(result).toBe('success');
      expect(circuitBreaker.getState()).toBe(CircuitBreakerState.CLOSED);
      expect(circuitBreaker.getFailureCount()).toBe(0);
    });
  });

  describe('HALF_OPEN state behavior', () => {
    beforeEach(async () => {
      // Force circuit breaker to OPEN state
      const error = new Error('Operation failed');
      mockOperation.mockRejectedValue(error);

      for (let i = 0; i < 3; i++) {
        await expect(circuitBreaker.execute(mockOperation)).rejects.toThrow('Operation failed');
      }

      // Fast-forward time to transition to HALF_OPEN
      jest.advanceTimersByTime(150);
    });

    it('should transition to CLOSED on successful operation', async () => {
      mockOperation.mockClear();
      mockOperation.mockResolvedValue('success');

      const result = await circuitBreaker.execute(mockOperation);

      expect(result).toBe('success');
      expect(circuitBreaker.getState()).toBe(CircuitBreakerState.CLOSED);
      expect(circuitBreaker.getFailureCount()).toBe(0);
    });

    it('should transition back to OPEN on failed operation', async () => {
      mockOperation.mockClear();
      const error = new Error('Still failing');
      mockOperation.mockRejectedValue(error);

      await expect(circuitBreaker.execute(mockOperation)).rejects.toThrow('Still failing');

      expect(circuitBreaker.getState()).toBe(CircuitBreakerState.OPEN);
    });
  });

  describe('Property-based test: Circuit Breaker State Transition', () => {
    /**
     * Property 8: Circuit Breaker State Transition
     * For any service experiencing failures, when the failure threshold is exceeded,
     * the circuit breaker should transition to open state and prevent further requests
     * until the timeout period expires.
     * Validates: Requirements 11.1, 11.2
     */
    it('should maintain correct state transitions under various failure patterns', async () => {
      const testCases = [
        { failures: 1, expectedState: CircuitBreakerState.CLOSED },
        { failures: 2, expectedState: CircuitBreakerState.CLOSED },
        { failures: 3, expectedState: CircuitBreakerState.OPEN },
        { failures: 5, expectedState: CircuitBreakerState.OPEN },
      ];

      for (const testCase of testCases) {
        const cb = new CircuitBreaker(defaultConfig);
        const failingOperation = jest.fn().mockRejectedValue(new Error('Test failure'));

        // Execute failing operations
        for (let i = 0; i < testCase.failures; i++) {
          try {
            await cb.execute(failingOperation);
          } catch (error) {
            // Expected to fail
          }
        }

        expect(cb.getState()).toBe(testCase.expectedState);
        
        if (testCase.expectedState === CircuitBreakerState.OPEN) {
          // Verify that further operations are rejected without execution
          const blockedOperation = jest.fn();
          await expect(cb.execute(blockedOperation)).rejects.toThrow('Circuit breaker is OPEN');
          expect(blockedOperation).not.toHaveBeenCalled();
        }
      }
    });

    it('should handle mixed success and failure patterns correctly', async () => {
      // Test case 1: Successes should reset failure count
      const cb1 = new CircuitBreaker(defaultConfig);
      
      // 2 failures, then success, then 2 more failures - should stay CLOSED
      const operations1 = [false, false, true, false, false];
      for (let i = 0; i < operations1.length; i++) {
        const operation = jest.fn();
        if (operations1[i]) {
          operation.mockResolvedValue(`success-${i}`);
        } else {
          operation.mockRejectedValue(new Error(`failure-${i}`));
        }

        try {
          await cb1.execute(operation);
        } catch (error) {
          // Expected for failures
        }
      }
      
      // Should still be CLOSED because success reset the failure count
      expect(cb1.getState()).toBe(CircuitBreakerState.CLOSED);

      // Test case 2: 3 consecutive failures should open circuit breaker
      const cb2 = new CircuitBreaker(defaultConfig);
      
      for (let i = 0; i < 3; i++) {
        const operation = jest.fn().mockRejectedValue(new Error(`failure-${i}`));
        try {
          await cb2.execute(operation);
        } catch (error) {
          // Expected
        }
      }
      
      expect(cb2.getState()).toBe(CircuitBreakerState.OPEN);

      // Test case 3: Circuit breaker should reject operations when OPEN
      const blockedOperation = jest.fn().mockResolvedValue('should-not-execute');
      await expect(cb2.execute(blockedOperation)).rejects.toThrow('Circuit breaker is OPEN');
      expect(blockedOperation).not.toHaveBeenCalled();
    });

    it('should reset properly after timeout period', async () => {
      const cb = new CircuitBreaker({ ...defaultConfig, resetTimeout: 50 });
      const failingOperation = jest.fn().mockRejectedValue(new Error('Test failure'));
      const successOperation = jest.fn().mockResolvedValue('success');

      // Force to OPEN state
      for (let i = 0; i < 3; i++) {
        try {
          await cb.execute(failingOperation);
        } catch (error) {
          // Expected
        }
      }

      expect(cb.getState()).toBe(CircuitBreakerState.OPEN);

      // Fast-forward time to trigger reset timeout
      jest.advanceTimersByTime(75);

      // Should transition to HALF_OPEN and then CLOSED on success
      const result = await cb.execute(successOperation);
      expect(result).toBe('success');
      expect(cb.getState()).toBe(CircuitBreakerState.CLOSED);
      expect(cb.getFailureCount()).toBe(0);
    });
  });

  describe('Configuration variations', () => {
    it('should respect different failure thresholds', async () => {
      const configs = [
        { failureThreshold: 1, resetTimeout: 50, monitoringPeriod: 25 },
        { failureThreshold: 5, resetTimeout: 50, monitoringPeriod: 25 },
        { failureThreshold: 10, resetTimeout: 50, monitoringPeriod: 25 },
      ];

      for (const config of configs) {
        const cb = new CircuitBreaker(config);
        const failingOperation = jest.fn().mockRejectedValue(new Error('Test failure'));

        // Execute failures up to threshold
        for (let i = 0; i < config.failureThreshold; i++) {
          try {
            await cb.execute(failingOperation);
          } catch (error) {
            // Expected
          }
        }

        expect(cb.getState()).toBe(CircuitBreakerState.OPEN);
        expect(cb.getFailureCount()).toBe(config.failureThreshold);
      }
    });

    it('should respect different reset timeouts', async () => {
      const shortTimeout = new CircuitBreaker({ failureThreshold: 2, resetTimeout: 25, monitoringPeriod: 10 });
      const longTimeout = new CircuitBreaker({ failureThreshold: 2, resetTimeout: 100, monitoringPeriod: 10 });
      
      const failingOperation = jest.fn().mockRejectedValue(new Error('Test failure'));
      const successOperation = jest.fn().mockResolvedValue('success');

      // Force both to OPEN state
      for (const cb of [shortTimeout, longTimeout]) {
        for (let i = 0; i < 2; i++) {
          try {
            await cb.execute(failingOperation);
          } catch (error) {
            // Expected
          }
        }
        expect(cb.getState()).toBe(CircuitBreakerState.OPEN);
      }

      // Fast-forward time for short timeout
      jest.advanceTimersByTime(50);

      // Short timeout should allow operation
      await shortTimeout.execute(successOperation);
      expect(shortTimeout.getState()).toBe(CircuitBreakerState.CLOSED);

      // Long timeout should still be OPEN
      await expect(longTimeout.execute(successOperation)).rejects.toThrow('Circuit breaker is OPEN');
      expect(longTimeout.getState()).toBe(CircuitBreakerState.OPEN);
    });
  });
});