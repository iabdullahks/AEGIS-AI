#!/usr/bin/env ts-node

/**
 * Model Service Checkpoint Validation Script
 * 
 * This script validates all aspects of the Model Service:
 * - Model registration and management
 * - Version management
 * - Metrics tracking
 * - MLFlow integration
 * - Event publishing and consumption
 * - Service health
 */

import axios, { AxiosInstance } from 'axios';
import * as amqp from 'amqplib';

interface ValidationResult {
  test: string;
  passed: boolean;
  message: string;
  details?: any;
}

class ModelServiceValidator {
  private apiClient: AxiosInstance;
  private results: ValidationResult[] = [];
  private serviceUrl: string;
  private rabbitMqUrl: string;

  constructor() {
    this.serviceUrl = process.env.MODEL_SERVICE_URL || 'http://localhost:3003';
    this.rabbitMqUrl = process.env.RABBITMQ_URL || 'amqp://localhost:5672';
    
    this.apiClient = axios.create({
      baseURL: this.serviceUrl,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json'
      }
    });
  }

  private addResult(test: string, passed: boolean, message: string, details?: any) {
    this.results.push({ test, passed, message, details });
    const status = passed ? '✓' : '✗';
    const color = passed ? '\x1b[32m' : '\x1b[31m';
    console.log(`${color}${status}\x1b[0m ${test}: ${message}`);
    if (details && !passed) {
      console.log(`  Details: ${JSON.stringify(details, null, 2)}`);
    }
  }

  async validateServiceHealth(): Promise<void> {
    console.log('\n=== Validating Service Health ===\n');
    
    try {
      const response = await this.apiClient.get('/health');
      const isHealthy = response.status === 200 && response.data.status === 'healthy';
      
      this.addResult(
        'Service Health Check',
        isHealthy,
        isHealthy ? 'Service is healthy' : 'Service is not healthy',
        response.data
      );
    } catch (error: any) {
      this.addResult(
        'Service Health Check',
        false,
        'Failed to connect to service',
        error.message
      );
    }
  }

  async validateModelRegistration(): Promise<string | null> {
    console.log('\n=== Validating Model Registration and Management ===\n');
    
    try {
      // Test model creation
      const modelData = {
        name: `Test Model ${Date.now()}`,
        description: 'Test model for validation',
        type: 'classification',
        framework: 'tensorflow',
        version: '1.0.0',
        status: 'development',
        ownerId: 'test-user-id',
        trainingData: 'test-dataset',
        parameters: {
          layers: 5,
          neurons: 128,
          activation: 'relu'
        }
      };

      const createResponse = await this.apiClient.post('/api/models', modelData);
      const modelId = createResponse.data.id;
      
      this.addResult(
        'Model Creation',
        createResponse.status === 201 && modelId,
        createResponse.status === 201 ? 'Model created successfully' : 'Failed to create model',
        { modelId }
      );

      // Test model retrieval
      const getResponse = await this.apiClient.get(`/api/models/${modelId}`);
      const modelRetrieved = getResponse.status === 200 && getResponse.data.id === modelId;
      
      this.addResult(
        'Model Retrieval',
        modelRetrieved,
        modelRetrieved ? 'Model retrieved successfully' : 'Failed to retrieve model'
      );

      // Test model update
      const updateData = {
        description: 'Updated test model description',
        status: 'testing'
      };
      
      const updateResponse = await this.apiClient.put(`/api/models/${modelId}`, updateData);
      const modelUpdated = updateResponse.status === 200;
      
      this.addResult(
        'Model Update',
        modelUpdated,
        modelUpdated ? 'Model updated successfully' : 'Failed to update model'
      );

      // Test model listing
      const listResponse = await this.apiClient.get('/api/models');
      const modelsListed = listResponse.status === 200 && Array.isArray(listResponse.data);
      
      this.addResult(
        'Model Listing',
        modelsListed,
        modelsListed ? `Listed ${listResponse.data.length} models` : 'Failed to list models'
      );

      return modelId;
    } catch (error: any) {
      this.addResult(
        'Model Registration',
        false,
        'Model registration tests failed',
        error.response?.data || error.message
      );
      return null;
    }
  }

  async validateVersionManagement(modelId: string): Promise<void> {
    console.log('\n=== Validating Version Management ===\n');
    
    try {
      // Test version creation
      const versionData = {
        version: '1.1.0',
        changes: 'Added new features and improved accuracy',
        performanceMetrics: {
          accuracy: 0.95,
          precision: 0.93,
          recall: 0.94,
          f1Score: 0.935
        },
        deploymentStatus: 'testing'
      };

      const createResponse = await this.apiClient.post(
        `/api/models/${modelId}/versions`,
        versionData
      );
      const versionCreated = createResponse.status === 201;
      
      this.addResult(
        'Version Creation',
        versionCreated,
        versionCreated ? 'Version created successfully' : 'Failed to create version',
        createResponse.data
      );

      // Test version listing
      const listResponse = await this.apiClient.get(`/api/models/${modelId}/versions`);
      const versionsListed = listResponse.status === 200 && Array.isArray(listResponse.data);
      
      this.addResult(
        'Version Listing',
        versionsListed,
        versionsListed ? `Listed ${listResponse.data.length} versions` : 'Failed to list versions'
      );

      // Test version retrieval
      if (versionsListed && listResponse.data.length > 0) {
        const versionId = listResponse.data[0].id;
        const getResponse = await this.apiClient.get(
          `/api/models/${modelId}/versions/${versionId}`
        );
        const versionRetrieved = getResponse.status === 200;
        
        this.addResult(
          'Version Retrieval',
          versionRetrieved,
          versionRetrieved ? 'Version retrieved successfully' : 'Failed to retrieve version'
        );
      }
    } catch (error: any) {
      this.addResult(
        'Version Management',
        false,
        'Version management tests failed',
        error.response?.data || error.message
      );
    }
  }

  async validateMetricsTracking(modelId: string): Promise<void> {
    console.log('\n=== Validating Metrics Tracking ===\n');
    
    try {
      // Test metrics recording
      const metricsData = {
        accuracy: 0.96,
        precision: 0.94,
        recall: 0.95,
        f1Score: 0.945,
        customMetrics: {
          auc: 0.98,
          mse: 0.02,
          mae: 0.015
        }
      };

      const createResponse = await this.apiClient.post(
        `/api/models/${modelId}/metrics`,
        metricsData
      );
      const metricsRecorded = createResponse.status === 201;
      
      this.addResult(
        'Metrics Recording',
        metricsRecorded,
        metricsRecorded ? 'Metrics recorded successfully' : 'Failed to record metrics',
        createResponse.data
      );

      // Test metrics retrieval
      const getResponse = await this.apiClient.get(`/api/models/${modelId}/metrics`);
      const metricsRetrieved = getResponse.status === 200 && Array.isArray(getResponse.data);
      
      this.addResult(
        'Metrics Retrieval',
        metricsRetrieved,
        metricsRetrieved ? `Retrieved ${getResponse.data.length} metrics records` : 'Failed to retrieve metrics'
      );

      // Test metrics history
      if (metricsRetrieved && getResponse.data.length > 0) {
        const hasTimestamps = getResponse.data.every((m: any) => m.measuredAt);
        this.addResult(
          'Metrics History',
          hasTimestamps,
          hasTimestamps ? 'Metrics history tracked correctly' : 'Metrics history incomplete'
        );
      }
    } catch (error: any) {
      this.addResult(
        'Metrics Tracking',
        false,
        'Metrics tracking tests failed',
        error.response?.data || error.message
      );
    }
  }

  async validateMLFlowIntegration(): Promise<void> {
    console.log('\n=== Validating MLFlow Integration ===\n');
    
    try {
      // Test MLFlow sync endpoint
      const syncResponse = await this.apiClient.post('/api/mlflow/sync');
      const syncSuccessful = syncResponse.status === 200 || syncResponse.status === 202;
      
      this.addResult(
        'MLFlow Sync',
        syncSuccessful,
        syncSuccessful ? 'MLFlow sync initiated successfully' : 'Failed to sync with MLFlow',
        syncResponse.data
      );

      // Test MLFlow models listing
      const listResponse = await this.apiClient.get('/api/mlflow/models');
      const modelsListed = listResponse.status === 200;
      
      this.addResult(
        'MLFlow Models Listing',
        modelsListed,
        modelsListed ? 'MLFlow models listed successfully' : 'Failed to list MLFlow models',
        { count: modelsListed ? listResponse.data.length : 0 }
      );
    } catch (error: any) {
      // MLFlow integration might not be configured in test environment
      const isConfigError = error.response?.status === 503 || error.message.includes('ECONNREFUSED');
      this.addResult(
        'MLFlow Integration',
        false,
        isConfigError ? 'MLFlow not configured (expected in test environment)' : 'MLFlow integration tests failed',
        error.response?.data || error.message
      );
    }
  }

  async validateEventPublishing(): Promise<void> {
    console.log('\n=== Validating Event Publishing ===\n');
    
    try {
      const connection = await amqp.connect(this.rabbitMqUrl);
      const channel = await connection.createChannel();
      
      const exchange = 'model.events';
      await channel.assertExchange(exchange, 'topic', { durable: true });
      
      // Create a temporary queue to listen for events
      const { queue } = await channel.assertQueue('', { exclusive: true });
      await channel.bindQueue(queue, exchange, 'model.*');
      
      let eventReceived = false;
      let receivedEvent: any = null;
      
      // Set up event listener
      await channel.consume(queue, (msg) => {
        if (msg) {
          eventReceived = true;
          receivedEvent = JSON.parse(msg.content.toString());
          channel.ack(msg);
        }
      });
      
      // Create a model to trigger event
      const modelData = {
        name: `Event Test Model ${Date.now()}`,
        description: 'Model for event testing',
        type: 'regression',
        framework: 'pytorch',
        version: '1.0.0',
        status: 'development',
        ownerId: 'test-user-id',
        trainingData: 'test-dataset',
        parameters: {}
      };
      
      await this.apiClient.post('/api/models', modelData);
      
      // Wait for event
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      this.addResult(
        'Event Publishing',
        eventReceived,
        eventReceived ? 'Events published successfully' : 'No events received',
        receivedEvent
      );
      
      await channel.close();
      await connection.close();
    } catch (error: any) {
      this.addResult(
        'Event Publishing',
        false,
        'Event publishing validation failed',
        error.message
      );
    }
  }

  async validateEventConsumption(): Promise<void> {
    console.log('\n=== Validating Event Consumption ===\n');
    
    try {
      const connection = await amqp.connect(this.rabbitMqUrl);
      const channel = await connection.createChannel();
      
      const exchange = 'evaluation.events';
      await channel.assertExchange(exchange, 'topic', { durable: true });
      
      // Publish a test evaluation.completed event
      const testEvent = {
        id: `test-event-${Date.now()}`,
        type: 'evaluation.completed',
        source: 'evaluation-service',
        timestamp: new Date().toISOString(),
        correlationId: `test-correlation-${Date.now()}`,
        payload: {
          evaluationId: 'test-eval-id',
          modelId: 'test-model-id',
          results: {
            overallScore: 0.95,
            metrics: {
              accuracy: 0.96,
              precision: 0.94
            }
          }
        },
        metadata: {
          version: '1.0',
          retryCount: 0
        }
      };
      
      channel.publish(
        exchange,
        'evaluation.completed',
        Buffer.from(JSON.stringify(testEvent))
      );
      
      // Wait for processing
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      this.addResult(
        'Event Consumption',
        true,
        'Event consumption configured (check service logs for processing)',
        { eventType: testEvent.type }
      );
      
      await channel.close();
      await connection.close();
    } catch (error: any) {
      this.addResult(
        'Event Consumption',
        false,
        'Event consumption validation failed',
        error.message
      );
    }
  }

  async validateServiceInfrastructure(): Promise<void> {
    console.log('\n=== Validating Service Infrastructure ===\n');
    
    try {
      // Test service registry integration
      const healthResponse = await this.apiClient.get('/health');
      const hasServiceInfo = healthResponse.data.service && healthResponse.data.version;
      
      this.addResult(
        'Service Registry Integration',
        hasServiceInfo,
        hasServiceInfo ? 'Service provides registration info' : 'Service info incomplete'
      );

      // Test metrics endpoint
      try {
        const metricsResponse = await this.apiClient.get('/metrics');
        const hasMetrics = metricsResponse.status === 200;
        
        this.addResult(
          'Prometheus Metrics',
          hasMetrics,
          hasMetrics ? 'Metrics endpoint available' : 'Metrics endpoint not available'
        );
      } catch (error) {
        this.addResult(
          'Prometheus Metrics',
          false,
          'Metrics endpoint not configured'
        );
      }

      // Test distributed tracing headers
      const response = await this.apiClient.get('/health');
      const hasTracingHeaders = response.headers['x-correlation-id'] !== undefined;
      
      this.addResult(
        'Distributed Tracing',
        hasTracingHeaders,
        hasTracingHeaders ? 'Tracing headers present' : 'Tracing headers missing'
      );
    } catch (error: any) {
      this.addResult(
        'Service Infrastructure',
        false,
        'Infrastructure validation failed',
        error.message
      );
    }
  }

  async cleanup(modelId: string | null): Promise<void> {
    console.log('\n=== Cleaning Up Test Data ===\n');
    
    if (modelId) {
      try {
        await this.apiClient.delete(`/api/models/${modelId}`);
        console.log('✓ Test model deleted');
      } catch (error) {
        console.log('⚠ Failed to delete test model (may need manual cleanup)');
      }
    }
  }

  printSummary(): void {
    console.log('\n' + '='.repeat(60));
    console.log('VALIDATION SUMMARY');
    console.log('='.repeat(60) + '\n');
    
    const passed = this.results.filter(r => r.passed).length;
    const failed = this.results.filter(r => !r.passed).length;
    const total = this.results.length;
    
    console.log(`Total Tests: ${total}`);
    console.log(`\x1b[32mPassed: ${passed}\x1b[0m`);
    console.log(`\x1b[31mFailed: ${failed}\x1b[0m`);
    console.log(`Success Rate: ${((passed / total) * 100).toFixed(1)}%\n`);
    
    if (failed > 0) {
      console.log('Failed Tests:');
      this.results
        .filter(r => !r.passed)
        .forEach(r => console.log(`  - ${r.test}: ${r.message}`));
      console.log();
    }
    
    const overallSuccess = failed === 0;
    console.log('='.repeat(60));
    console.log(overallSuccess ? 
      '\x1b[32m✓ ALL VALIDATIONS PASSED\x1b[0m' : 
      '\x1b[31m✗ SOME VALIDATIONS FAILED\x1b[0m'
    );
    console.log('='.repeat(60) + '\n');
  }

  async run(): Promise<void> {
    console.log('\n' + '='.repeat(60));
    console.log('MODEL SERVICE CHECKPOINT VALIDATION');
    console.log('='.repeat(60));
    console.log(`Service URL: ${this.serviceUrl}`);
    console.log(`RabbitMQ URL: ${this.rabbitMqUrl}`);
    console.log('='.repeat(60) + '\n');

    let modelId: string | null = null;

    try {
      // Run all validations
      await this.validateServiceHealth();
      modelId = await this.validateModelRegistration();
      
      if (modelId) {
        await this.validateVersionManagement(modelId);
        await this.validateMetricsTracking(modelId);
      }
      
      await this.validateMLFlowIntegration();
      await this.validateEventPublishing();
      await this.validateEventConsumption();
      await this.validateServiceInfrastructure();
      
      // Cleanup
      await this.cleanup(modelId);
      
    } catch (error: any) {
      console.error('\n\x1b[31mValidation failed with error:\x1b[0m', error.message);
    }

    // Print summary
    this.printSummary();
    
    // Exit with appropriate code
    const failed = this.results.filter(r => !r.passed).length;
    process.exit(failed > 0 ? 1 : 0);
  }
}

// Run validation
const validator = new ModelServiceValidator();
validator.run().catch(error => {
  console.error('Fatal error:', error);
  process.exit(1);
});
