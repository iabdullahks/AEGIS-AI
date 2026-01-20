import axios from 'axios';
import { config } from '../config';
import { logger } from './logger';

const CONSUL_URL = `http://${config.consul.host}:${config.consul.port}`;

export async function registerService(): Promise<void> {
  try {
    const serviceDefinition = {
      ID: config.consul.serviceId,
      Name: config.serviceName,
      Address: config.consul.serviceHost,
      Port: config.consul.servicePort,
      Check: {
        HTTP: `http://${config.consul.serviceHost}:${config.consul.servicePort}/health`,
        Interval: '10s',
        Timeout: '5s',
        DeregisterCriticalServiceAfter: '30s',
      },
      Tags: ['notification', 'microservice', 'email', 'slack', 'webhooks'],
    };

    await axios.put(`${CONSUL_URL}/v1/agent/service/register`, serviceDefinition);
    logger.info(`Service registered with Consul: ${config.consul.serviceId}`);
  } catch (error) {
    logger.error('Failed to register service with Consul:', error);
    // Don't throw error to allow service to start even if Consul is unavailable
  }
}

export async function deregisterService(): Promise<void> {
  try {
    await axios.put(`${CONSUL_URL}/v1/agent/service/deregister/${config.consul.serviceId}`);
    logger.info(`Service deregistered from Consul: ${config.consul.serviceId}`);
  } catch (error) {
    logger.error('Failed to deregister service from Consul:', error);
  }
}

export async function discoverService(serviceName: string): Promise<string | null> {
  try {
    const response = await axios.get(`${CONSUL_URL}/v1/health/service/${serviceName}`, {
      params: { passing: true },
    });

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
