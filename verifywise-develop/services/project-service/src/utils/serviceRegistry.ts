import axios from 'axios';
import { config } from '../config';
import logger from './logger';

class ServiceRegistry {
  private consulUrl: string;
  private serviceId: string;
  private serviceName: string;
  private healthCheckInterval: NodeJS.Timeout | null = null;

  constructor() {
    this.consulUrl = `http://${config.serviceRegistry.host}:${config.serviceRegistry.port}`;
    this.serviceId = config.serviceRegistry.serviceId;
    this.serviceName = config.serviceRegistry.serviceName;
  }

  async register(): Promise<void> {
    try {
      const registration = {
        ID: this.serviceId,
        Name: this.serviceName,
        Address: config.serviceRegistry.serviceHost,
        Port: config.serviceRegistry.servicePort,
        Check: {
          HTTP: `http://${config.serviceRegistry.serviceHost}:${config.serviceRegistry.servicePort}/health`,
          Interval: '10s',
          Timeout: '5s',
        },
        Tags: ['project', 'assessment', 'task', 'milestone', 'compliance'],
      };

      await axios.put(
        `${this.consulUrl}/v1/agent/service/register`,
        registration
      );

      logger.info(`Service registered: ${this.serviceId}`);

      // Start health check interval
      this.startHealthCheck();
    } catch (error) {
      logger.error('Failed to register service:', error);
      throw error;
    }
  }

  async deregister(): Promise<void> {
    try {
      if (this.healthCheckInterval) {
        clearInterval(this.healthCheckInterval);
      }

      await axios.put(
        `${this.consulUrl}/v1/agent/service/deregister/${this.serviceId}`
      );

      logger.info(`Service deregistered: ${this.serviceId}`);
    } catch (error) {
      logger.error('Failed to deregister service:', error);
    }
  }

  private startHealthCheck(): void {
    this.healthCheckInterval = setInterval(async () => {
      try {
        await axios.get(`http://${config.serviceRegistry.serviceHost}:${config.serviceRegistry.servicePort}/health`);
      } catch (error) {
        logger.error('Health check failed:', error);
      }
    }, 30000); // Check every 30 seconds
  }

  async discoverService(serviceName: string): Promise<string | null> {
    try {
      const response = await axios.get(
        `${this.consulUrl}/v1/health/service/${serviceName}?passing=true`
      );

      if (response.data && response.data.length > 0) {
        const service = response.data[0].Service;
        return `http://${service.Address}:${service.Port}`;
      }

      return null;
    } catch (error) {
      logger.error(`Failed to discover service ${serviceName}:`, error);
      return null;
    }
  }
}

export const serviceRegistry = new ServiceRegistry();