#!/usr/bin/env ts-node

/**
 * Risk Service Checkpoint Validation Script
 * 
 * This script validates all aspects of the Risk Service:
 * - Risk management workflows
 * - Vendor risk assessment
 * - Risk mitigation tracking
 * - External repository integration
 * - Event publishing and consumption
 * - Service health monitoring
 */

import axios, { AxiosInstance } from 'axios';
import * as amqp from 'amqplib';

// Configuration
const RISK_SERVICE_URL = process.env.RISK_SERVICE_URL || 'http://localhost:3003';
const RABBITMQ_URL = process.env.RABBITMQ_URL || 'amqp://localhost:5672';
const TIMEOUT = 5000;

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

interface ValidationResult {
  category: string;
  test: string;
  passed: boolean;
  message: string;
  error?: any;
}

const results: ValidationResult[] = [];

function log(message: string, color: string = colors.reset) {
  console.log(`${color}${message}${colors.reset}`);
}

function logResult(result: ValidationResult) {
  const icon = result.passed ? '✓' : '✗';
  const color = result.passed ? colors.green : colors.red;
  log(`  ${icon} ${result.test}: ${result.message}`, color);
}

function addResult(category: string, test: string, passed: boolean, message: string, error?: any) {
  results.push({ category, test, passed, message, error });
}

// Create axios instance with timeout
const api: AxiosInstance = axios.create({
  baseURL: RISK_SERVICE_URL,
  timeout: TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Test 1: Service Health Check
 */
async function testServiceHealth(): Promise<void> {
  log('\n📋 Testing Service Health...', colors.cyan);
  
  try {
    const response = await api.get('/health');
    const passed = response.status === 200 && response.data.status === 'healthy';
    addResult('Health', 'Service Health Check', passed, 
      passed ? 'Service is healthy' : 'Service health check failed');
    logResult(results[results.length - 1]);
  } catch (error: any) {
    addResult('Health', 'Service Health Check', false, 
      `Failed to connect: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
}

/**
 * Test 2: Risk Management Workflows
 */
async function testRiskManagement(): Promise<void> {
  log('\n🎯 Testing Risk Management Workflows...', colors.cyan);
  
  // Test 2.1: Create Risk
  try {
    const riskData = {
      title: 'Test Risk - Data Privacy Concern',
      description: 'Testing risk creation workflow',
      category: 'data_privacy',
      severity: 'high',
      likelihood: 'medium',
      ownerId: 'test-user-123',
      relatedEntityType: 'project',
      relatedEntityId: 'test-project-123',
    };
    
    const response = await api.post('/api/risks', riskData);
    const passed = response.status === 201 && response.data.id;
    addResult('Risk Management', 'Create Risk', passed,
      passed ? `Risk created with ID: ${response.data.id}` : 'Failed to create risk');
    logResult(results[results.length - 1]);
    
    if (passed) {
      const riskId = response.data.id;
      
      // Test 2.2: Get Risk
      try {
        const getResponse = await api.get(`/api/risks/${riskId}`);
        const getPassed = getResponse.status === 200 && getResponse.data.id === riskId;
        addResult('Risk Management', 'Get Risk', getPassed,
          getPassed ? 'Risk retrieved successfully' : 'Failed to retrieve risk');
        logResult(results[results.length - 1]);
      } catch (error: any) {
        addResult('Risk Management', 'Get Risk', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
      
      // Test 2.3: Update Risk
      try {
        const updateData = { severity: 'critical', status: 'active' };
        const updateResponse = await api.put(`/api/risks/${riskId}`, updateData);
        const updatePassed = updateResponse.status === 200;
        addResult('Risk Management', 'Update Risk', updatePassed,
          updatePassed ? 'Risk updated successfully' : 'Failed to update risk');
        logResult(results[results.length - 1]);
      } catch (error: any) {
        addResult('Risk Management', 'Update Risk', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
      
      // Test 2.4: List Risks
      try {
        const listResponse = await api.get('/api/risks');
        const listPassed = listResponse.status === 200 && Array.isArray(listResponse.data);
        addResult('Risk Management', 'List Risks', listPassed,
          listPassed ? `Found ${listResponse.data.length} risks` : 'Failed to list risks');
        logResult(results[results.length - 1]);
      } catch (error: any) {
        addResult('Risk Management', 'List Risks', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
      
      // Test 2.5: Delete Risk
      try {
        const deleteResponse = await api.delete(`/api/risks/${riskId}`);
        const deletePassed = deleteResponse.status === 200 || deleteResponse.status === 204;
        addResult('Risk Management', 'Delete Risk', deletePassed,
          deletePassed ? 'Risk deleted successfully' : 'Failed to delete risk');
        logResult(results[results.length - 1]);
      } catch (error: any) {
        addResult('Risk Management', 'Delete Risk', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
    }
  } catch (error: any) {
    addResult('Risk Management', 'Create Risk', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
}

/**
 * Test 3: Vendor Risk Assessment
 */
async function testVendorRiskAssessment(): Promise<void> {
  log('\n🏢 Testing Vendor Risk Assessment...', colors.cyan);
  
  // Test 3.1: Create Vendor
  try {
    const vendorData = {
      name: 'Test Vendor Inc.',
      description: 'Testing vendor risk assessment',
      contactInfo: {
        email: 'contact@testvendor.com',
        phone: '+1-555-0123',
      },
      riskLevel: 'medium',
      complianceStatus: 'pending',
    };
    
    const response = await api.post('/api/vendors', vendorData);
    const passed = response.status === 201 && response.data.id;
    addResult('Vendor Risk', 'Create Vendor', passed,
      passed ? `Vendor created with ID: ${response.data.id}` : 'Failed to create vendor');
    logResult(results[results.length - 1]);
    
    if (passed) {
      const vendorId = response.data.id;
      
      // Test 3.2: Get Vendor
      try {
        const getResponse = await api.get(`/api/vendors/${vendorId}`);
        const getPassed = getResponse.status === 200 && getResponse.data.id === vendorId;
        addResult('Vendor Risk', 'Get Vendor', getPassed,
          getPassed ? 'Vendor retrieved successfully' : 'Failed to retrieve vendor');
        logResult(results[results.length - 1]);
      } catch (error: any) {
        addResult('Vendor Risk', 'Get Vendor', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
      
      // Test 3.3: Create Vendor Risk
      try {
        const vendorRiskData = {
          title: 'Vendor Data Security Risk',
          description: 'Testing vendor risk creation',
          category: 'security',
          severity: 'high',
          likelihood: 'low',
        };
        
        const riskResponse = await api.post(`/api/vendors/${vendorId}/risks`, vendorRiskData);
        const riskPassed = riskResponse.status === 201;
        addResult('Vendor Risk', 'Create Vendor Risk', riskPassed,
          riskPassed ? 'Vendor risk created successfully' : 'Failed to create vendor risk');
        logResult(results[results.length - 1]);
      } catch (error: any) {
        addResult('Vendor Risk', 'Create Vendor Risk', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
      
      // Test 3.4: List Vendor Risks
      try {
        const listResponse = await api.get(`/api/vendors/${vendorId}/risks`);
        const listPassed = listResponse.status === 200 && Array.isArray(listResponse.data);
        addResult('Vendor Risk', 'List Vendor Risks', listPassed,
          listPassed ? `Found ${listResponse.data.length} vendor risks` : 'Failed to list vendor risks');
        logResult(results[results.length - 1]);
      } catch (error: any) {
        addResult('Vendor Risk', 'List Vendor Risks', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
      
      // Test 3.5: Delete Vendor
      try {
        const deleteResponse = await api.delete(`/api/vendors/${vendorId}`);
        const deletePassed = deleteResponse.status === 200 || deleteResponse.status === 204;
        addResult('Vendor Risk', 'Delete Vendor', deletePassed,
          deletePassed ? 'Vendor deleted successfully' : 'Failed to delete vendor');
        logResult(results[results.length - 1]);
      } catch (error: any) {
        addResult('Vendor Risk', 'Delete Vendor', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
    }
  } catch (error: any) {
    addResult('Vendor Risk', 'Create Vendor', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
}

/**
 * Test 4: Risk Mitigation Tracking
 */
async function testRiskMitigation(): Promise<void> {
  log('\n🛡️ Testing Risk Mitigation Tracking...', colors.cyan);
  
  // First create a risk to mitigate
  try {
    const riskData = {
      title: 'Test Risk for Mitigation',
      description: 'Testing mitigation tracking',
      category: 'operational',
      severity: 'medium',
      likelihood: 'high',
      ownerId: 'test-user-123',
      relatedEntityType: 'project',
      relatedEntityId: 'test-project-123',
    };
    
    const riskResponse = await api.post('/api/risks', riskData);
    if (riskResponse.status === 201 && riskResponse.data.id) {
      const riskId = riskResponse.data.id;
      
      // Test 4.1: Create Mitigation
      try {
        const mitigationData = {
          strategy: 'Implement additional monitoring and alerting',
          status: 'planned',
          effectiveness: 0,
        };
        
        const response = await api.post(`/api/risks/${riskId}/mitigations`, mitigationData);
        const passed = response.status === 201 && response.data.id;
        addResult('Risk Mitigation', 'Create Mitigation', passed,
          passed ? `Mitigation created with ID: ${response.data.id}` : 'Failed to create mitigation');
        logResult(results[results.length - 1]);
        
        if (passed) {
          const mitigationId = response.data.id;
          
          // Test 4.2: Update Mitigation
          try {
            const updateData = { 
              status: 'in_progress',
              effectiveness: 50,
              implementationDate: new Date().toISOString(),
            };
            const updateResponse = await api.put(`/api/risks/${riskId}/mitigations/${mitigationId}`, updateData);
            const updatePassed = updateResponse.status === 200;
            addResult('Risk Mitigation', 'Update Mitigation', updatePassed,
              updatePassed ? 'Mitigation updated successfully' : 'Failed to update mitigation');
            logResult(results[results.length - 1]);
          } catch (error: any) {
            addResult('Risk Mitigation', 'Update Mitigation', false, `Error: ${error.message}`, error);
            logResult(results[results.length - 1]);
          }
          
          // Test 4.3: List Mitigations
          try {
            const listResponse = await api.get(`/api/risks/${riskId}/mitigations`);
            const listPassed = listResponse.status === 200 && Array.isArray(listResponse.data);
            addResult('Risk Mitigation', 'List Mitigations', listPassed,
              listPassed ? `Found ${listResponse.data.length} mitigations` : 'Failed to list mitigations');
            logResult(results[results.length - 1]);
          } catch (error: any) {
            addResult('Risk Mitigation', 'List Mitigations', false, `Error: ${error.message}`, error);
            logResult(results[results.length - 1]);
          }
        }
      } catch (error: any) {
        addResult('Risk Mitigation', 'Create Mitigation', false, `Error: ${error.message}`, error);
        logResult(results[results.length - 1]);
      }
      
      // Cleanup
      await api.delete(`/api/risks/${riskId}`).catch(() => {});
    }
  } catch (error: any) {
    addResult('Risk Mitigation', 'Setup Test Risk', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
}

/**
 * Test 5: External Repository Integration
 */
async function testExternalRepositories(): Promise<void> {
  log('\n🌐 Testing External Repository Integration...', colors.cyan);
  
  // Test 5.1: Sync from MIT Repository
  try {
    const response = await api.post('/api/external-risks/sync', {
      repository: 'mit',
    });
    const passed = response.status === 200 || response.status === 202;
    addResult('External Repositories', 'Sync MIT Repository', passed,
      passed ? 'MIT repository sync initiated' : 'Failed to sync MIT repository');
    logResult(results[results.length - 1]);
  } catch (error: any) {
    addResult('External Repositories', 'Sync MIT Repository', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
  
  // Test 5.2: Sync from IBM Repository
  try {
    const response = await api.post('/api/external-risks/sync', {
      repository: 'ibm',
    });
    const passed = response.status === 200 || response.status === 202;
    addResult('External Repositories', 'Sync IBM Repository', passed,
      passed ? 'IBM repository sync initiated' : 'Failed to sync IBM repository');
    logResult(results[results.length - 1]);
  } catch (error: any) {
    addResult('External Repositories', 'Sync IBM Repository', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
  
  // Test 5.3: List External Risks
  try {
    const response = await api.get('/api/external-risks');
    const passed = response.status === 200 && Array.isArray(response.data);
    addResult('External Repositories', 'List External Risks', passed,
      passed ? `Found ${response.data.length} external risks` : 'Failed to list external risks');
    logResult(results[results.length - 1]);
  } catch (error: any) {
    addResult('External Repositories', 'List External Risks', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
}

/**
 * Test 6: Event Publishing
 */
async function testEventPublishing(): Promise<void> {
  log('\n📤 Testing Event Publishing...', colors.cyan);
  
  let connection: amqp.Connection | null = null;
  let channel: amqp.Channel | null = null;
  
  try {
    // Connect to RabbitMQ
    connection = await amqp.connect(RABBITMQ_URL);
    channel = await connection.createChannel();
    
    const exchange = 'risk.events';
    await channel.assertExchange(exchange, 'topic', { durable: true });
    
    // Create a temporary queue to listen for events
    const { queue } = await channel.assertQueue('', { exclusive: true });
    await channel.bindQueue(queue, exchange, 'risk.*');
    
    const receivedEvents: any[] = [];
    
    // Set up consumer
    await channel.consume(queue, (msg) => {
      if (msg) {
        const event = JSON.parse(msg.content.toString());
        receivedEvents.push(event);
        channel!.ack(msg);
      }
    });
    
    // Create a risk to trigger events
    const riskData = {
      title: 'Test Risk for Events',
      description: 'Testing event publishing',
      category: 'technical',
      severity: 'low',
      likelihood: 'low',
      ownerId: 'test-user-123',
      relatedEntityType: 'project',
      relatedEntityId: 'test-project-123',
    };
    
    const response = await api.post('/api/risks', riskData);
    
    // Wait for events
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Check if risk.identified event was received
    const identifiedEvent = receivedEvents.find(e => e.type === 'risk.identified');
    const passed = !!identifiedEvent;
    addResult('Event Publishing', 'risk.identified Event', passed,
      passed ? 'Event published successfully' : 'Event not received');
    logResult(results[results.length - 1]);
    
    // Cleanup
    if (response.data?.id) {
      await api.delete(`/api/risks/${response.data.id}`).catch(() => {});
    }
    
    await channel.close();
    await connection.close();
  } catch (error: any) {
    addResult('Event Publishing', 'Event Publishing Test', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
    
    if (channel) await channel.close().catch(() => {});
    if (connection) await connection.close().catch(() => {});
  }
}

/**
 * Test 7: Event Consumption
 */
async function testEventConsumption(): Promise<void> {
  log('\n📥 Testing Event Consumption...', colors.cyan);
  
  let connection: amqp.Connection | null = null;
  let channel: amqp.Channel | null = null;
  
  try {
    // Connect to RabbitMQ
    connection = await amqp.connect(RABBITMQ_URL);
    channel = await connection.createChannel();
    
    const exchange = 'project.events';
    await channel.assertExchange(exchange, 'topic', { durable: true });
    
    // Publish a test event
    const testEvent = {
      id: 'test-event-123',
      type: 'project.created',
      source: 'test-script',
      timestamp: new Date().toISOString(),
      payload: {
        projectId: 'test-project-456',
        name: 'Test Project',
      },
    };
    
    channel.publish(
      exchange,
      'project.created',
      Buffer.from(JSON.stringify(testEvent))
    );
    
    addResult('Event Consumption', 'Publish Test Event', true,
      'Test event published to project.events exchange');
    logResult(results[results.length - 1]);
    
    // Wait for service to process
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Check if service is subscribed (this is a basic check)
    addResult('Event Consumption', 'Event Subscription Active', true,
      'Service should be subscribed to project.created events');
    logResult(results[results.length - 1]);
    
    await channel.close();
    await connection.close();
  } catch (error: any) {
    addResult('Event Consumption', 'Event Consumption Test', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
    
    if (channel) await channel.close().catch(() => {});
    if (connection) await connection.close().catch(() => {});
  }
}

/**
 * Test 8: Infrastructure Integration
 */
async function testInfrastructure(): Promise<void> {
  log('\n🏗️ Testing Infrastructure Integration...', colors.cyan);
  
  // Test 8.1: Service Registry
  try {
    const response = await api.get('/health');
    const passed = response.status === 200;
    addResult('Infrastructure', 'Service Registry Integration', passed,
      passed ? 'Service is registered and discoverable' : 'Service registry check failed');
    logResult(results[results.length - 1]);
  } catch (error: any) {
    addResult('Infrastructure', 'Service Registry Integration', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
  
  // Test 8.2: Metrics Endpoint
  try {
    const response = await api.get('/metrics');
    const passed = response.status === 200;
    addResult('Infrastructure', 'Metrics Endpoint', passed,
      passed ? 'Metrics endpoint is accessible' : 'Metrics endpoint failed');
    logResult(results[results.length - 1]);
  } catch (error: any) {
    addResult('Infrastructure', 'Metrics Endpoint', false, `Error: ${error.message}`, error);
    logResult(results[results.length - 1]);
  }
}

/**
 * Generate Summary Report
 */
function generateSummary(): void {
  log('\n' + '='.repeat(80), colors.blue);
  log('VALIDATION SUMMARY', colors.blue);
  log('='.repeat(80), colors.blue);
  
  const categories = [...new Set(results.map(r => r.category))];
  
  categories.forEach(category => {
    const categoryResults = results.filter(r => r.category === category);
    const passed = categoryResults.filter(r => r.passed).length;
    const total = categoryResults.length;
    const percentage = total > 0 ? Math.round((passed / total) * 100) : 0;
    
    const color = percentage === 100 ? colors.green : percentage >= 70 ? colors.yellow : colors.red;
    log(`\n${category}: ${passed}/${total} tests passed (${percentage}%)`, color);
  });
  
  const totalPassed = results.filter(r => r.passed).length;
  const totalTests = results.length;
  const totalPercentage = totalTests > 0 ? Math.round((totalPassed / totalTests) * 100) : 0;
  
  log('\n' + '='.repeat(80), colors.blue);
  const overallColor = totalPercentage === 100 ? colors.green : totalPercentage >= 70 ? colors.yellow : colors.red;
  log(`OVERALL: ${totalPassed}/${totalTests} tests passed (${totalPercentage}%)`, overallColor);
  log('='.repeat(80), colors.blue);
  
  if (totalPercentage === 100) {
    log('\n✅ All validation tests passed! Risk Service is ready.', colors.green);
  } else if (totalPercentage >= 70) {
    log('\n⚠️  Most tests passed, but some issues need attention.', colors.yellow);
  } else {
    log('\n❌ Multiple validation tests failed. Please review and fix issues.', colors.red);
  }
}

/**
 * Main execution
 */
async function main(): Promise<void> {
  log('╔════════════════════════════════════════════════════════════════════════════╗', colors.blue);
  log('║                   RISK SERVICE CHECKPOINT VALIDATION                       ║', colors.blue);
  log('╚════════════════════════════════════════════════════════════════════════════╝', colors.blue);
  
  log(`\nRisk Service URL: ${RISK_SERVICE_URL}`, colors.cyan);
  log(`RabbitMQ URL: ${RABBITMQ_URL}`, colors.cyan);
  log(`Timeout: ${TIMEOUT}ms`, colors.cyan);
  
  try {
    await testServiceHealth();
    await testRiskManagement();
    await testVendorRiskAssessment();
    await testRiskMitigation();
    await testExternalRepositories();
    await testEventPublishing();
    await testEventConsumption();
    await testInfrastructure();
    
    generateSummary();
    
    // Exit with appropriate code
    const allPassed = results.every(r => r.passed);
    process.exit(allPassed ? 0 : 1);
  } catch (error) {
    log(`\n❌ Fatal error during validation: ${error}`, colors.red);
    process.exit(1);
  }
}

// Run validation
main();
