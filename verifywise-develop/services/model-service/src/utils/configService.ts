import axios from 'axios';
import { config } from '../config';
import { logger } from './logger';

class ConfigService {
  private consulUrl: string;
  private configCache: Map<string, any> = new Map();

  constructor() {
    this.consulUrl = `http://${config.configService.host}:${config.configService.port}`;
  }

  async loadConfig(): Promise<void> {
    try {
      // Load service-specific configuration
      const serviceConfig = await this.getConfig(`services/${config.serviceRegistry.serviceName}`);
      if (serviceConfig) {
        this.configCache.set('service', serviceConfig);
        logger.info('Service configuration loaded');
      }

      // Load shared configuration
      const sharedConfig = await this.getConfig('shared');
      if (sharedConfig) {
        this.configCache.set('shared', sharedConfig);
        logger.info('Shared configuration loaded');
      }
    } catch (error) {
      logger.error('Failed to load configuration:', error);
      // Don't throw - use default config if Consul is unavailable
    }
  }

  private async getConfig(key: string): Promise<any> {
    try {
      const response = await axios.get(
        `${this.consulUrl}/v1/kv/${key}?raw=true`
      );
      return JSON.parse(response.data);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        logger.warn(`Configuration key not found: ${key}`);
        return null;
      }
      throw error;
    }
  }

  get(key: string, defaultValue?: any): any {
    // Check service config first
    const serviceConfig = this.configCache.get('service');
    if (serviceConfig && key in serviceConfig) {
      return serviceConfig[key];
    }

    // Check shared config
    const sharedConfig = this.configCache.get('shared');
    if (sharedConfig && key in sharedConfig) {
      return sharedConfig[key];
    }

    return defaultValue;
  }

  async set(key: string, value: any): Promise<void> {
    try {
      await axios.put(
        `${this.consulUrl}/v1/kv/services/${config.serviceRegistry.serviceName}/${key}`,
        JSON.stringify(value)
      );
      
      // Update cache
      const serviceConfig = this.configCache.get('service') || {};
      serviceConfig[key] = value;
      this.configCache.set('service', serviceConfig);
      
      logger.info(`Configuration updated: ${key}`);
    } catch (error) {
      logger.error(`Failed to set configuration ${key}:`, error);
      throw error;
    }
  }
}

export const configService = new ConfigService();
