import { ServiceCache, CacheConfig } from '../utils/serviceClient';

describe('ServiceCache', () => {
  let cache: ServiceCache;

  const defaultConfig: CacheConfig = {
    ttl: 300, // 5 minutes
    maxSize: 100,
  };

  beforeEach(() => {
    cache = new ServiceCache(defaultConfig);
  });

  describe('Basic cache operations', () => {
    it('should store and retrieve data', () => {
      const key = 'test-key';
      const data = { id: 1, name: 'test' };

      cache.set(key, data, 300);
      const retrieved = cache.get(key);

      expect(retrieved).toEqual(data);
    });

    it('should return null for non-existent keys', () => {
      const result = cache.get('non-existent-key');
      expect(result).toBeNull();
    });

    it('should delete entries', () => {
      const key = 'test-key';
      const data = { id: 1, name: 'test' };

      cache.set(key, data, 300);
      expect(cache.get(key)).toEqual(data);

      cache.delete(key);
      expect(cache.get(key)).toBeNull();
    });

    it('should clear all entries', () => {
      cache.set('key1', 'data1', 300);
      cache.set('key2', 'data2', 300);
      
      expect(cache.size()).toBe(2);

      cache.clear();
      
      expect(cache.size()).toBe(0);
      expect(cache.get('key1')).toBeNull();
      expect(cache.get('key2')).toBeNull();
    });
  });

  describe('TTL (Time To Live) functionality', () => {
    it('should expire entries after TTL', async () => {
      const key = 'expiring-key';
      const data = 'expiring-data';
      const shortTtl = 0.1; // 100ms

      cache.set(key, data, shortTtl);
      expect(cache.get(key)).toBe(data);

      // Wait for expiration
      await new Promise(resolve => setTimeout(resolve, 150));

      expect(cache.get(key)).toBeNull();
    });

    it('should not expire entries before TTL', async () => {
      const key = 'non-expiring-key';
      const data = 'non-expiring-data';
      const longTtl = 10; // 10 seconds

      cache.set(key, data, longTtl);
      expect(cache.get(key)).toBe(data);

      // Wait a short time (much less than TTL)
      await new Promise(resolve => setTimeout(resolve, 50));

      expect(cache.get(key)).toBe(data);
    });

    it('should handle different TTL values for different entries', async () => {
      const shortTtl = 0.1; // 100ms
      const longTtl = 10; // 10 seconds

      cache.set('short-lived', 'data1', shortTtl);
      cache.set('long-lived', 'data2', longTtl);

      expect(cache.get('short-lived')).toBe('data1');
      expect(cache.get('long-lived')).toBe('data2');

      // Wait for short TTL to expire
      await new Promise(resolve => setTimeout(resolve, 150));

      expect(cache.get('short-lived')).toBeNull();
      expect(cache.get('long-lived')).toBe('data2');
    });
  });

  describe('Size limits and LRU eviction', () => {
    it('should respect maximum size limit', () => {
      const smallCache = new ServiceCache({ ttl: 300, maxSize: 3 });

      smallCache.set('key1', 'data1', 300);
      smallCache.set('key2', 'data2', 300);
      smallCache.set('key3', 'data3', 300);

      expect(smallCache.size()).toBe(3);

      // Adding a 4th item should evict the first (LRU)
      smallCache.set('key4', 'data4', 300);

      expect(smallCache.size()).toBe(3);
      expect(smallCache.get('key1')).toBeNull(); // Should be evicted
      expect(smallCache.get('key2')).toBe('data2');
      expect(smallCache.get('key3')).toBe('data3');
      expect(smallCache.get('key4')).toBe('data4');
    });

    it('should not evict when updating existing key', () => {
      const smallCache = new ServiceCache({ ttl: 300, maxSize: 2 });

      smallCache.set('key1', 'data1', 300);
      smallCache.set('key2', 'data2', 300);

      expect(smallCache.size()).toBe(2);

      // Update existing key - should not trigger eviction
      smallCache.set('key1', 'updated-data1', 300);

      expect(smallCache.size()).toBe(2);
      expect(smallCache.get('key1')).toBe('updated-data1');
      expect(smallCache.get('key2')).toBe('data2');
    });

    it('should implement LRU eviction correctly', () => {
      const smallCache = new ServiceCache({ ttl: 300, maxSize: 3 });

      // Fill cache
      smallCache.set('key1', 'data1', 300);
      smallCache.set('key2', 'data2', 300);
      smallCache.set('key3', 'data3', 300);

      // Access key1 to make it recently used
      smallCache.get('key1');

      // Add new item - should evict key2 (least recently used)
      smallCache.set('key4', 'data4', 300);

      expect(smallCache.get('key1')).toBe('data1'); // Should still exist
      expect(smallCache.get('key2')).toBeNull(); // Should be evicted
      expect(smallCache.get('key3')).toBe('data3');
      expect(smallCache.get('key4')).toBe('data4');
    });
  });

  describe('Cleanup functionality', () => {
    it('should remove expired entries during cleanup', async () => {
      const shortTtl = 0.1; // 100ms
      const longTtl = 10; // 10 seconds

      cache.set('expired1', 'data1', shortTtl);
      cache.set('expired2', 'data2', shortTtl);
      cache.set('valid', 'data3', longTtl);

      expect(cache.size()).toBe(3);

      // Wait for some entries to expire
      await new Promise(resolve => setTimeout(resolve, 150));

      // Cleanup should remove expired entries
      cache.cleanup();

      expect(cache.size()).toBe(1);
      expect(cache.get('expired1')).toBeNull();
      expect(cache.get('expired2')).toBeNull();
      expect(cache.get('valid')).toBe('data3');
    });

    it('should not remove valid entries during cleanup', () => {
      cache.set('key1', 'data1', 300);
      cache.set('key2', 'data2', 300);
      cache.set('key3', 'data3', 300);

      const sizeBefore = cache.size();
      cache.cleanup();
      const sizeAfter = cache.size();

      expect(sizeBefore).toBe(sizeAfter);
      expect(cache.get('key1')).toBe('data1');
      expect(cache.get('key2')).toBe('data2');
      expect(cache.get('key3')).toBe('data3');
    });
  });

  describe('Data type handling', () => {
    it('should handle different data types', () => {
      const testCases = [
        { key: 'string', data: 'test string' },
        { key: 'number', data: 42 },
        { key: 'boolean', data: true },
        { key: 'object', data: { id: 1, name: 'test' } },
        { key: 'array', data: [1, 2, 3, 'test'] },
        { key: 'null', data: null },
        { key: 'undefined', data: undefined },
      ];

      testCases.forEach(({ key, data }) => {
        cache.set(key, data, 300);
        expect(cache.get(key)).toEqual(data);
      });
    });

    it('should handle complex nested objects', () => {
      const complexObject = {
        id: 1,
        user: {
          name: 'John Doe',
          email: 'john@example.com',
          preferences: {
            theme: 'dark',
            notifications: true,
            languages: ['en', 'es', 'fr']
          }
        },
        metadata: {
          created: new Date('2023-01-01'),
          tags: ['important', 'user-data'],
          scores: [95, 87, 92]
        }
      };

      cache.set('complex', complexObject, 300);
      const retrieved = cache.get('complex');

      expect(retrieved).toEqual(complexObject);
      expect(retrieved.user.preferences.languages).toEqual(['en', 'es', 'fr']);
    });
  });

  describe('Edge cases and error handling', () => {
    it('should handle zero TTL', () => {
      cache.set('zero-ttl', 'data', 0);
      // With 0 TTL, data should be immediately expired
      expect(cache.get('zero-ttl')).toBeNull();
    });

    it('should handle negative TTL', () => {
      cache.set('negative-ttl', 'data', -1);
      // With negative TTL, data should be immediately expired
      expect(cache.get('negative-ttl')).toBeNull();
    });

    it('should handle empty string keys', () => {
      cache.set('', 'empty-key-data', 300);
      expect(cache.get('')).toBe('empty-key-data');
    });

    it('should handle very large TTL values', () => {
      const largeTtl = Number.MAX_SAFE_INTEGER;
      cache.set('large-ttl', 'data', largeTtl);
      expect(cache.get('large-ttl')).toBe('data');
    });

    it('should handle cache with maxSize of 1', () => {
      const tinyCache = new ServiceCache({ ttl: 300, maxSize: 1 });

      tinyCache.set('key1', 'data1', 300);
      expect(tinyCache.get('key1')).toBe('data1');
      expect(tinyCache.size()).toBe(1);

      tinyCache.set('key2', 'data2', 300);
      expect(tinyCache.get('key1')).toBeNull(); // Should be evicted
      expect(tinyCache.get('key2')).toBe('data2');
      expect(tinyCache.size()).toBe(1);
    });

    it('should handle cache with maxSize of 0', () => {
      const zeroCache = new ServiceCache({ ttl: 300, maxSize: 0 });

      zeroCache.set('key1', 'data1', 300);
      expect(zeroCache.get('key1')).toBeNull();
      expect(zeroCache.size()).toBe(0);
    });
  });

  describe('Performance characteristics', () => {
    it('should handle large number of entries efficiently', () => {
      const largeCache = new ServiceCache({ ttl: 300, maxSize: 10000 });
      const startTime = Date.now();

      // Add many entries
      for (let i = 0; i < 1000; i++) {
        largeCache.set(`key-${i}`, `data-${i}`, 300);
      }

      const insertTime = Date.now() - startTime;
      expect(insertTime).toBeLessThan(1000); // Should complete within 1 second

      // Verify all entries exist
      for (let i = 0; i < 1000; i++) {
        expect(largeCache.get(`key-${i}`)).toBe(`data-${i}`);
      }

      expect(largeCache.size()).toBe(1000);
    });

    it('should handle frequent get operations efficiently', () => {
      // Pre-populate cache
      for (let i = 0; i < 100; i++) {
        cache.set(`key-${i}`, `data-${i}`, 300);
      }

      const startTime = Date.now();

      // Perform many get operations
      for (let i = 0; i < 10000; i++) {
        const key = `key-${i % 100}`;
        cache.get(key);
      }

      const getTime = Date.now() - startTime;
      expect(getTime).toBeLessThan(1000); // Should complete within 1 second
    });
  });
});