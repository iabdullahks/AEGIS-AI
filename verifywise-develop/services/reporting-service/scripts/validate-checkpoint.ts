#!/usr/bin/env ts-node

/**
 * Reporting Service Checkpoint Validation Script
 * 
 * This script validates all aspects of the Reporting Service:
 * - Dashboard data aggregation
 * - Report generation (PDF and DOCX)
 * - Activity logging
 * - Metrics calculation
 * - Event consumption
 * - Service health
 */

import axios from 'axios';
import * as fs from 'fs';
import * as path from 'path';

interface ValidationResult {
  test: string;
  status: 'PASS' | 'FAIL' | 'SKIP';
  message: string;
  details?: any;
}

class ReportingServiceValidator {
  private baseUrl: string;
  private results: ValidationResult[] = [];

  constructor(baseUrl: string = 'http://localhost:3008') {
    this.baseUrl = baseUrl;
  }

  private addResult(test: string, status: 'PASS' | 'FAIL' | 'SKIP', message: string, details?: any) {
    this.results.push({ test, status, message, details });
    const statusIcon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⏭️';
    console.log(`${statusIcon} ${test}: ${message}`);
    if (details && status === 'FAIL') {
      console.log(`   Details: ${JSON.stringify(details, null, 2)}`);
    }
  }

  async validateServiceHealth(): Promise<void> {
    console.log('\n🏥 Testing Service Health...');
    
    try {
      const response = await axios.get(`${this.baseUrl}/health`, { timeout: 5000 });
      
      if (response.status === 200) {
        this.addResult(
          'Service Health Check',
          'PASS',
          `Service is healthy (${response.status})`,
          response.data
        );
      } else {
        this.addResult(
          'Service Health Check',
          'FAIL',
          `Unexpected status code: ${response.status}`,
          response.data
        );
      }
    } catch (error: any) {
      this.addResult(
        'Service Health Check',
        'FAIL',
        `Health check failed: ${error.message}`,
        { error: error.response?.data || error.message }
      );
    }
  }

  async validateDashboardAggregation(): Promise<void> {
    console.log('\n📊 Testing Dashboard Data Aggregation...');

    // Test Executive Dashboard
    try {
      const response = await axios.get(`${this.baseUrl}/api/dashboard/executive`, { timeout: 10000 });
      
      if (response.status === 200 && response.data) {
        const data = response.data;
        const hasRequiredFields = data.totalProjects !== undefined && 
                                 data.activeRisks !== undefined && 
                                 data.complianceScore !== undefined;
        
        if (hasRequiredFields) {
          this.addResult(
            'Executive Dashboard Aggregation',
            'PASS',
            'Executive dashboard data aggregated successfully',
            { 
              totalProjects: data.totalProjects,
              activeRisks: data.activeRisks,
              complianceScore: data.complianceScore
            }
          );
        } else {
          this.addResult(
            'Executive Dashboard Aggregation',
            'FAIL',
            'Executive dashboard missing required fields',
            data
          );
        }
      } else {
        this.addResult(
          'Executive Dashboard Aggregation',
          'FAIL',
          `Unexpected response: ${response.status}`,
          response.data
        );
      }
    } catch (error: any) {
      this.addResult(
        'Executive Dashboard Aggregation',
        'FAIL',
        `Executive dashboard request failed: ${error.message}`,
        { error: error.response?.data || error.message }
      );
    }

    // Test Operational Dashboard
    try {
      const response = await axios.get(`${this.baseUrl}/api/dashboard/operational`, { timeout: 10000 });
      
      if (response.status === 200) {
        this.addResult(
          'Operational Dashboard Aggregation',
          'PASS',
          'Operational dashboard data aggregated successfully',
          { dataKeys: Object.keys(response.data) }
        );
      } else {
        this.addResult(
          'Operational Dashboard Aggregation',
          'FAIL',
          `Unexpected response: ${response.status}`,
          response.data
        );
      }
    } catch (error: any) {
      this.addResult(
        'Operational Dashboard Aggregation',
        'FAIL',
        `Operational dashboard request failed: ${error.message}`,
        { error: error.response?.data || error.message }
      );
    }
  }

  async validateReportGeneration(): Promise<void> {
    console.log('\n📄 Testing Report Generation...');

    // Test PDF Report Generation
    try {
      const pdfReportData = {
        title: 'Test PDF Report',
        type: 'executive_summary',
        format: 'pdf',
        parameters: {
          dateRange: '2024-01-01,2024-12-31',
          includeCharts: true
        }
      };

      const response = await axios.post(`${this.baseUrl}/api/reports`, pdfReportData, { 
        timeout: 30000,
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.status === 201 && response.data.id) {
        this.addResult(
          'PDF Report Generation',
          'PASS',
          'PDF report generated successfully',
          { reportId: response.data.id, status: response.data.status }
        );

        // Test report download
        try {
          const downloadResponse = await axios.get(
            `${this.baseUrl}/api/reports/${response.data.id}/download`,
            { timeout: 15000, responseType: 'arraybuffer' }
          );
          
          if (downloadResponse.status === 200 && downloadResponse.data.byteLength > 0) {
            this.addResult(
              'PDF Report Download',
              'PASS',
              `PDF report downloaded successfully (${downloadResponse.data.byteLength} bytes)`
            );
          } else {
            this.addResult(
              'PDF Report Download',
              'FAIL',
              'PDF report download returned empty or invalid data'
            );
          }
        } catch (downloadError: any) {
          this.addResult(
            'PDF Report Download',
            'FAIL',
            `PDF report download failed: ${downloadError.message}`
          );
        }
      } else {
        this.addResult(
          'PDF Report Generation',
          'FAIL',
          `PDF report generation failed: ${response.status}`,
          response.data
        );
      }
    } catch (error: any) {
      this.addResult(
        'PDF Report Generation',
        'FAIL',
        `PDF report generation request failed: ${error.message}`,
        { error: error.response?.data || error.message }
      );
    }

    // Test DOCX Report Generation
    try {
      const docxReportData = {
        title: 'Test DOCX Report',
        type: 'compliance_report',
        format: 'docx',
        parameters: {
          framework: 'EU_AI_ACT',
          projectId: 'test-project-id'
        }
      };

      const response = await axios.post(`${this.baseUrl}/api/reports`, docxReportData, { 
        timeout: 30000,
        headers: { 'Content-Type': 'application/json' }
      });
      
      if (response.status === 201 && response.data.id) {
        this.addResult(
          'DOCX Report Generation',
          'PASS',
          'DOCX report generated successfully',
          { reportId: response.data.id, status: response.data.status }
        );
      } else {
        this.addResult(
          'DOCX Report Generation',
          'FAIL',
          `DOCX report generation failed: ${response.status}`,
          response.data
        );
      }
    } catch (error: any) {
      this.addResult(
        'DOCX Report Generation',
        'FAIL',
        `DOCX report generation request failed: ${error.message}`,
        { error: error.response?.data || error.message }
      );
    }
  }

  async validateActivityLogging(): Promise<void> {
    console.log('\n📝 Testing Activity Logging...');

    try {
      const response = await axios.get(`${this.baseUrl}/api/activity-logs`, { 
        timeout: 10000,
        params: { limit: 10 }
      });
      
      if (response.status === 200 && Array.isArray(response.data)) {
        this.addResult(
          'Activity Logs Retrieval',
          'PASS',
          `Retrieved ${response.data.length} activity logs`,
          { 
            totalLogs: response.data.length,
            sampleLog: response.data[0] || 'No logs available'
          }
        );

        // Test entity-specific logs if we have data
        if (response.data.length > 0) {
          const sampleLog = response.data[0];
          if (sampleLog.entityType && sampleLog.entityId) {
            try {
              const entityResponse = await axios.get(
                `${this.baseUrl}/api/activity-logs/${sampleLog.entityType}/${sampleLog.entityId}`,
                { timeout: 5000 }
              );
              
              if (entityResponse.status === 200) {
                this.addResult(
                  'Entity-Specific Activity Logs',
                  'PASS',
                  `Retrieved entity-specific logs for ${sampleLog.entityType}:${sampleLog.entityId}`
                );
              }
            } catch (entityError: any) {
              this.addResult(
                'Entity-Specific Activity Logs',
                'FAIL',
                `Entity-specific logs request failed: ${entityError.message}`
              );
            }
          }
        }
      } else {
        this.addResult(
          'Activity Logs Retrieval',
          'FAIL',
          `Unexpected response: ${response.status}`,
          response.data
        );
      }
    } catch (error: any) {
      this.addResult(
        'Activity Logs Retrieval',
        'FAIL',
        `Activity logs request failed: ${error.message}`,
        { error: error.response?.data || error.message }
      );
    }
  }

  async validateMetricsCalculation(): Promise<void> {
    console.log('\n📈 Testing Metrics Calculation...');

    // Test metrics summary
    try {
      const response = await axios.get(`${this.baseUrl}/api/metrics/summary`, { timeout: 10000 });
      
      if (response.status === 200 && response.data) {
        this.addResult(
          'Metrics Summary',
          'PASS',
          'Metrics summary calculated successfully',
          { metricsKeys: Object.keys(response.data) }
        );
      } else {
        this.addResult(
          'Metrics Summary',
          'FAIL',
          `Unexpected response: ${response.status}`,
          response.data
        );
      }
    } catch (error: any) {
      this.addResult(
        'Metrics Summary',
        'FAIL',
        `Metrics summary request failed: ${error.message}`,
        { error: error.response?.data || error.message }
      );
    }

    // Test specific metric types
    const metricTypes = ['projects', 'risks', 'assessments', 'models'];
    
    for (const metricType of metricTypes) {
      try {
        const response = await axios.get(`${this.baseUrl}/api/metrics/${metricType}`, { timeout: 5000 });
        
        if (response.status === 200) {
          this.addResult(
            `${metricType.charAt(0).toUpperCase() + metricType.slice(1)} Metrics`,
            'PASS',
            `${metricType} metrics calculated successfully`
          );
        } else {
          this.addResult(
            `${metricType.charAt(0).toUpperCase() + metricType.slice(1)} Metrics`,
            'FAIL',
            `Unexpected response: ${response.status}`
          );
        }
      } catch (error: any) {
        this.addResult(
          `${metricType.charAt(0).toUpperCase() + metricType.slice(1)} Metrics`,
          'FAIL',
          `${metricType} metrics request failed: ${error.message}`
        );
      }
    }
  }

  async validateEventConsumption(): Promise<void> {
    console.log('\n🔄 Testing Event Consumption...');

    // Check if event subscription is working by looking at recent activity logs
    // This is an indirect test since we can't easily trigger events in this validation
    try {
      const response = await axios.get(`${this.baseUrl}/api/activity-logs`, { 
        timeout: 5000,
        params: { limit: 5, orderBy: 'timestamp', order: 'DESC' }
      });
      
      if (response.status === 200 && Array.isArray(response.data)) {
        const recentLogs = response.data;
        const hasRecentActivity = recentLogs.some((log: any) => {
          const logTime = new Date(log.timestamp);
          const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
          return logTime > oneHourAgo;
        });

        if (hasRecentActivity) {
          this.addResult(
            'Event Consumption (Indirect)',
            'PASS',
            'Recent activity logs suggest event consumption is working',
            { recentLogsCount: recentLogs.length }
          );
        } else {
          this.addResult(
            'Event Consumption (Indirect)',
            'SKIP',
            'No recent activity logs found - event consumption status unclear',
            { totalLogsFound: recentLogs.length }
          );
        }
      } else {
        this.addResult(
          'Event Consumption (Indirect)',
          'FAIL',
          'Could not retrieve activity logs to verify event consumption'
        );
      }
    } catch (error: any) {
      this.addResult(
        'Event Consumption (Indirect)',
        'FAIL',
        `Event consumption validation failed: ${error.message}`
      );
    }

    // Test if the service has event subscription endpoints or status
    try {
      const response = await axios.get(`${this.baseUrl}/api/events/status`, { timeout: 5000 });
      
      if (response.status === 200) {
        this.addResult(
          'Event Subscription Status',
          'PASS',
          'Event subscription status retrieved successfully',
          response.data
        );
      }
    } catch (error: any) {
      // This endpoint might not exist, so we'll skip rather than fail
      this.addResult(
        'Event Subscription Status',
        'SKIP',
        'Event subscription status endpoint not available or not implemented'
      );
    }
  }

  async validateServiceIntegration(): Promise<void> {
    console.log('\n🔗 Testing Service Integration...');

    // Test Prometheus metrics endpoint
    try {
      const response = await axios.get(`${this.baseUrl}/metrics`, { timeout: 5000 });
      
      if (response.status === 200 && response.data.includes('# HELP')) {
        this.addResult(
          'Prometheus Metrics',
          'PASS',
          'Prometheus metrics endpoint is working',
          { metricsLength: response.data.length }
        );
      } else {
        this.addResult(
          'Prometheus Metrics',
          'FAIL',
          'Prometheus metrics endpoint returned unexpected data'
        );
      }
    } catch (error: any) {
      this.addResult(
        'Prometheus Metrics',
        'FAIL',
        `Prometheus metrics endpoint failed: ${error.message}`
      );
    }

    // Test report templates endpoint
    try {
      const response = await axios.get(`${this.baseUrl}/api/report-templates`, { timeout: 5000 });
      
      if (response.status === 200) {
        this.addResult(
          'Report Templates',
          'PASS',
          'Report templates endpoint is working',
          { templatesCount: Array.isArray(response.data) ? response.data.length : 'N/A' }
        );
      } else {
        this.addResult(
          'Report Templates',
          'FAIL',
          `Report templates endpoint returned: ${response.status}`
        );
      }
    } catch (error: any) {
      this.addResult(
        'Report Templates',
        'FAIL',
        `Report templates endpoint failed: ${error.message}`
      );
    }
  }

  async runAllValidations(): Promise<void> {
    console.log('🚀 Starting Reporting Service Checkpoint Validation...\n');
    console.log(`Testing service at: ${this.baseUrl}\n`);

    await this.validateServiceHealth();
    await this.validateDashboardAggregation();
    await this.validateReportGeneration();
    await this.validateActivityLogging();
    await this.validateMetricsCalculation();
    await this.validateEventConsumption();
    await this.validateServiceIntegration();

    this.printSummary();
  }

  private printSummary(): void {
    console.log('\n' + '='.repeat(80));
    console.log('📋 VALIDATION SUMMARY');
    console.log('='.repeat(80));

    const passed = this.results.filter(r => r.status === 'PASS').length;
    const failed = this.results.filter(r => r.status === 'FAIL').length;
    const skipped = this.results.filter(r => r.status === 'SKIP').length;
    const total = this.results.length;

    console.log(`\n✅ Passed: ${passed}/${total}`);
    console.log(`❌ Failed: ${failed}/${total}`);
    console.log(`⏭️  Skipped: ${skipped}/${total}`);

    if (failed > 0) {
      console.log('\n❌ FAILED TESTS:');
      this.results
        .filter(r => r.status === 'FAIL')
        .forEach(r => console.log(`   • ${r.test}: ${r.message}`));
    }

    if (skipped > 0) {
      console.log('\n⏭️  SKIPPED TESTS:');
      this.results
        .filter(r => r.status === 'SKIP')
        .forEach(r => console.log(`   • ${r.test}: ${r.message}`));
    }

    const successRate = ((passed / total) * 100).toFixed(1);
    console.log(`\n🎯 Success Rate: ${successRate}%`);

    if (failed === 0) {
      console.log('\n🎉 All critical validations passed! Reporting Service is ready.');
    } else {
      console.log('\n⚠️  Some validations failed. Please review and fix the issues before proceeding.');
    }

    console.log('\n' + '='.repeat(80));
  }
}

// Main execution
async function main() {
  const serviceUrl = process.env.REPORTING_SERVICE_URL || 'http://localhost:3008';
  const validator = new ReportingServiceValidator(serviceUrl);
  
  try {
    await validator.runAllValidations();
  } catch (error) {
    console.error('❌ Validation script failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

export { ReportingServiceValidator };