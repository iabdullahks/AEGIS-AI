import axios from 'axios';
import { config } from '../config';
import { logger } from './logger';

interface ConfigServiceResponse {
  [key: string]: any;
}

class ConfigServiceClient {
  private configCache: ConfigServiceResponse = {};
  private lastFetchTime: number = 0;
  private readonly CACHE_TTL = 60000; // 1 minute

  /**
   * Fetch configuration from Configuration Service
   */
  async fetchConfig(): Promise<ConfigServiceResponse> {
    if (!config.configService.enabled) {
      logger.info('Configuration Service is disabled, using environment variables');
      return {};
    }

    try {
      const now = Date.now();
      if (now - this.lastFetchTime < this.CACHE_TTL && Object.keys(this.configCache).length > 0) {
        logger.debug('Using cached configuration');
        return this.configCache;
      }

      const response = await axios.get(
        `${config.configService.url}/v1/config/${config.serviceName}/${config.nodeEnv}`,
        {
          timeout: 5000,
        }
      );

      this.configCache = response.data;
      this.lastFetchTime = now;
      logger.info('Configuration fetched from Configuration Service');
      return this.configCache;
    } catch (error) {
      logger.warn('Failed to fetch configuration from Configuration Service, using defaults:', error);
      return {};
    }
  }

  /**
   * Get a specific configuration value
   */
  async getConfig(key: string, defaultValue?: any): Promise<any> {
    const config = await this.fetchConfig();
    return config[key] !== undefined ? config[key] : defaultValue;
  }

  /**
   * Merge fetched configuration with environment variables
   * Environment variables take precedence
   */
  async mergeWithEnv(envConfig: any): Promise<any> {
    const remoteConfig = await this.fetchConfig();
    return {
      ...remoteConfig,
      ...envConfig,
    };
  }

  /**
   * Watch for configuration changes
   */
  watchConfig(callback: (config: ConfigServiceResponse) => void, interval: number = 30000): NodeJS.Timeout {
    return setInterval(async () => {
      try {
        const oldConfig = { ...this.configCache };
        const newConfig = await this.fetchConfig();

        if (JSON.stringify(oldConfig) !== JSON.stringify(newConfig)) {
          logger.info('Configuration changed, notifying callback');
          callback(newConfig);
        }
      } catch (error) {
        logger.error('Error watching configuration:', error);
      }
    }, interval);
  }

  /**
   * Clear configuration cache
   */
  clearCache(): void {
    this.configCache = {};
    this.lastFetchTime = 0;
    logger.debug('Configuration cache cleared');
  }
}

export const configServiceClient = new ConfigServiceClient();
