#!/usr/bin/env ts-node

/**
 * Comprehensive Security Audit Runner
 * 
 * Orchestrates all security audit components for the microservices architecture
 * Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8
 */

import { SecurityAuditor, SecurityConfig } from './security-audit';
import { NetworkSecurityTester } from './network-security-test';
import { SecretsAuditor } from './secrets-audit';
import * as fs from 'fs';
import * as path from 'path';

interface AuditSummary {
  timestamp: string;
  overallStatus: 'PASS' | 'FAIL' | 'WARNING';
  components: {
    [key: string]: {
      status: 'PASS' | 'FAIL' | 'WARNING';
      passed: number;
      failed: number;
      warnings: number;
      total: number;
    };
  };
  criticalIssues: string[];
  recommendations: string[];
}

class ComprehensiveSecurityAudit {
  private config: SecurityConfig;
  private auditSummary: AuditSummary;

  constructor() {
    this.config = {
      apiGatewayUrl: process.env.API_GATEWAY_URL || 'http://localhost:8080',
      services: [
        'auth-service',
        'project-service',
        'risk-service',
        'model-service',
        'policy-service',
        'evaluation-service',
        'notification-service',
        'reporting-service'
      ],
      testCredentials: {
        validUser: {
          email: process.env.TEST_USER_EMAIL || 'test@verifywise.com',
          password: process.env.TEST_USER_PASSWORD || 'TestPassword123!'
        },
        invalidUser: {
          email: 'invalid@example.com',
          password: 'wrongpassword'
        }
      }
    };

    this.auditSummary = {
      timestamp: new Date().toISOString(),
      overallStatus: 'PASS',
      components: {},
      criticalIssues: [],
      recommendations: []
    };
  }

  /**
   * Print audit header
   */
  private printHeader(): void {
    console.log('🔒'.repeat(60));
    console.log('🔒' + ' '.repeat(58) + '🔒');
    console.log('🔒' + '  COMPREHENSIVE SECURITY AUDIT FOR MICROSERVICES  '.padEnd(58) + '🔒');
    console.log('🔒' + ' '.repeat(58) + '🔒');
    console.log('🔒' + '  Requirements: 12.1 - 12.8                       '.padEnd(58) + '🔒');
    console.log('🔒' + ' '.repeat(58) + '🔒');
    console.log('🔒'.repeat(60));
    console.log('');
    console.log('This audit will test:');
    console.log('  🔐 Authentication and Authorization (12.1, 12.2)');
    console.log('  🛡️  API Security - Rate Limiting & Input Validation (12.3, 12.4)');
    console.log('  🔑 Secrets Management (12.5)');
    console.log('  🌐 Network Policies and Isolation (12.6)');
    console.log('  🔗 Service-to-Service Authentication (12.7)');
    console.log('  🎯 Penetration Testing (12.8)');
    console.log('');
  }

  /**
   * Run authentication and authorization audit
   */
  async runAuthenticationAudit(): Promise<void> {
    console.log('🔐 PHASE 1: Authentication & Authorization Security Audit\n');
    console.log('='.repeat(60));

    try {
      const auditor = new SecurityAuditor(this.config);
      
      // Run only auth-related tests
      await auditor.auditAuthenticationAuthorization();
      
      // Get results (we'll need to modify SecurityAuditor to expose results)
      const results = (auditor as any).results || [];
      
      const summary = {
        status: results.some((r: any) => r.status === 'FAIL') ? 'FAIL' : 
                results.some((r: any) => r.status === 'WARNING') ? 'WARNING' : 'PASS',
        passed: results.filter((r: any) => r.status === 'PASS').length,
        failed: results.filter((r: any) => r.status === 'FAIL').length,
        warnings: results.filter((r: any) => r.status === 'WARNING').length,
        total: results.length
      };

      this.auditSummary.components['Authentication & Authorization'] = summary;

      // Collect critical issues
      const criticalIssues = results
        .filter((r: any) => r.status === 'FAIL')
        .map((r: any) => `Auth: ${r.test} - ${r.message}`);
      
      this.auditSummary.criticalIssues.push(...criticalIssues);

      console.log(`✅ Authentication audit completed: ${summary.passed} passed, ${summary.failed} failed, ${summary.warnings} warnings\n`);

    } catch (error: any) {
      console.error(`❌ Authentication audit failed: ${error.message}\n`);
      this.auditSummary.components['Authentication & Authorization'] = {
        status: 'FAIL',
        passed: 0,
        failed: 1,
        warnings: 0,
        total: 1
      };
      this.auditSummary.criticalIssues.push(`Auth: Audit execution failed - ${error.message}`);
    }
  }

  /**
   * Run API security audit
   */
  async runApiSecurityAudit(): Promise<void> {
    console.log('🛡️ PHASE 2: API Security Audit\n');
    console.log('='.repeat(60));

    try {
      const auditor = new SecurityAuditor(this.config);
      
      // Run only API security tests
      await auditor.auditApiSecurity();
      
      const results = (auditor as any).results || [];
      
      const summary = {
        status: results.some((r: any) => r.status === 'FAIL') ? 'FAIL' : 
                results.some((r: any) => r.status === 'WARNING') ? 'WARNING' : 'PASS',
        passed: results.filter((r: any) => r.status === 'PASS').length,
        failed: results.filter((r: any) => r.status === 'FAIL').length,
        warnings: results.filter((r: any) => r.status === 'WARNING').length,
        total: results.length
      };

      this.auditSummary.components['API Security'] = summary;

      const criticalIssues = results
        .filter((r: any) => r.status === 'FAIL')
        .map((r: any) => `API: ${r.test} - ${r.message}`);
      
      this.auditSummary.criticalIssues.push(...criticalIssues);

      console.log(`✅ API security audit completed: ${summary.passed} passed, ${summary.failed} failed, ${summary.warnings} warnings\n`);

    } catch (error: any) {
      console.error(`❌ API security audit failed: ${error.message}\n`);
      this.auditSummary.components['API Security'] = {
        status: 'FAIL',
        passed: 0,
        failed: 1,
        warnings: 0,
        total: 1
      };
      this.auditSummary.criticalIssues.push(`API: Audit execution failed - ${error.message}`);
    }
  }

  /**
   * Run secrets management audit
   */
  async runSecretsAudit(): Promise<void> {
    console.log('🔑 PHASE 3: Secrets Management Audit\n');
    console.log('='.repeat(60));

    try {
      const auditor = new SecretsAuditor();
      
      // Run secrets audit
      await auditor.auditKubernetesSecrets();
      await auditor.scanHardcodedSecrets();
      await auditor.auditEnvironmentVariables();
      await auditor.auditSecretRotation();
      await auditor.auditSecretEncryption();
      
      const results = (auditor as any).results || [];
      
      const summary = {
        status: results.some((r: any) => r.status === 'FAIL') ? 'FAIL' : 
                results.some((r: any) => r.status === 'WARNING') ? 'WARNING' : 'PASS',
        passed: results.filter((r: any) => r.status === 'PASS').length,
        failed: results.filter((r: any) => r.status === 'FAIL').length,
        warnings: results.filter((r: any) => r.status === 'WARNING').length,
        total: results.length
      };

      this.auditSummary.components['Secrets Management'] = summary;

      const criticalIssues = results
        .filter((r: any) => r.status === 'FAIL')
        .map((r: any) => `Secrets: ${r.test} - ${r.message}`);
      
      this.auditSummary.criticalIssues.push(...criticalIssues);

      console.log(`✅ Secrets audit completed: ${summary.passed} passed, ${summary.failed} failed, ${summary.warnings} warnings\n`);

    } catch (error: any) {
      console.error(`❌ Secrets audit failed: ${error.message}\n`);
      this.auditSummary.components['Secrets Management'] = {
        status: 'FAIL',
        passed: 0,
        failed: 1,
        warnings: 0,
        total: 1
      };
      this.auditSummary.criticalIssues.push(`Secrets: Audit execution failed - ${error.message}`);
    }
  }

  /**
   * Run network security audit
   */
  async runNetworkSecurityAudit(): Promise<void> {
    console.log('🌐 PHASE 4: Network Security Audit\n');
    console.log('='.repeat(60));

    try {
      const tester = new NetworkSecurityTester();
      
      await tester.testNetworkPolicies();
      await tester.testServiceIsolation();
      await tester.testApiGatewayIsolation();
      await tester.testTLSConfiguration();
      
      const results = (tester as any).results || [];
      
      const summary = {
        status: results.some((r: any) => r.status === 'FAIL') ? 'FAIL' : 
                results.some((r: any) => r.status === 'WARNING') ? 'WARNING' : 'PASS',
        passed: results.filter((r: any) => r.status === 'PASS').length,
        failed: results.filter((r: any) => r.status === 'FAIL').length,
        warnings: results.filter((r: any) => r.status === 'WARNING').length,
        total: results.length
      };

      this.auditSummary.components['Network Security'] = summary;

      const criticalIssues = results
        .filter((r: any) => r.status === 'FAIL')
        .map((r: any) => `Network: ${r.test} - ${r.message}`);
      
      this.auditSummary.criticalIssues.push(...criticalIssues);

      console.log(`✅ Network security audit completed: ${summary.passed} passed, ${summary.failed} failed, ${summary.warnings} warnings\n`);

    } catch (error: any) {
      console.error(`❌ Network security audit failed: ${error.message}\n`);
      this.auditSummary.components['Network Security'] = {
        status: 'FAIL',
        passed: 0,
        failed: 1,
        warnings: 0,
        total: 1
      };
      this.auditSummary.criticalIssues.push(`Network: Audit execution failed - ${error.message}`);
    }
  }

  /**
   * Run penetration testing
   */
  async runPenetrationTesting(): Promise<void> {
    console.log('🎯 PHASE 5: Penetration Testing\n');
    console.log('='.repeat(60));

    try {
      const auditor = new SecurityAuditor(this.config);
      
      // Run penetration tests
      await auditor.auditPenetrationTesting();
      
      const results = (auditor as any).results || [];
      
      const summary = {
        status: results.some((r: any) => r.status === 'FAIL') ? 'FAIL' : 
                results.some((r: any) => r.status === 'WARNING') ? 'WARNING' : 'PASS',
        passed: results.filter((r: any) => r.status === 'PASS').length,
        failed: results.filter((r: any) => r.status === 'FAIL').length,
        warnings: results.filter((r: any) => r.status === 'WARNING').length,
        total: results.length
      };

      this.auditSummary.components['Penetration Testing'] = summary;

      const criticalIssues = results
        .filter((r: any) => r.status === 'FAIL')
        .map((r: any) => `PenTest: ${r.test} - ${r.message}`);
      
      this.auditSummary.criticalIssues.push(...criticalIssues);

      console.log(`✅ Penetration testing completed: ${summary.passed} passed, ${summary.failed} failed, ${summary.warnings} warnings\n`);

    } catch (error: any) {
      console.error(`❌ Penetration testing failed: ${error.message}\n`);
      this.auditSummary.components['Penetration Testing'] = {
        status: 'FAIL',
        passed: 0,
        failed: 1,
        warnings: 0,
        total: 1
      };
      this.auditSummary.criticalIssues.push(`PenTest: Audit execution failed - ${error.message}`);
    }
  }

  /**
   * Generate comprehensive recommendations
   */
  private generateRecommendations(): void {
    const recommendations = [];

    // Authentication recommendations
    if (this.auditSummary.components['Authentication & Authorization']?.status !== 'PASS') {
      recommendations.push('Strengthen JWT token validation and implement proper session management');
      recommendations.push('Review and enhance role-based access control (RBAC) implementation');
    }

    // API Security recommendations
    if (this.auditSummary.components['API Security']?.status !== 'PASS') {
      recommendations.push('Implement comprehensive rate limiting across all API endpoints');
      recommendations.push('Enhance input validation and sanitization to prevent injection attacks');
      recommendations.push('Configure proper CORS policies for production environment');
    }

    // Secrets Management recommendations
    if (this.auditSummary.components['Secrets Management']?.status !== 'PASS') {
      recommendations.push('Eliminate all hardcoded secrets and use Kubernetes secrets or external secret management');
      recommendations.push('Implement regular secret rotation policies (90-day cycle recommended)');
      recommendations.push('Consider implementing Sealed Secrets or External Secrets Operator');
    }

    // Network Security recommendations
    if (this.auditSummary.components['Network Security']?.status !== 'PASS') {
      recommendations.push('Implement Kubernetes Network Policies to restrict inter-service communication');
      recommendations.push('Ensure only API Gateway is exposed externally');
      recommendations.push('Configure TLS/SSL for all service communications');
    }

    // Penetration Testing recommendations
    if (this.auditSummary.components['Penetration Testing']?.status !== 'PASS') {
      recommendations.push('Implement security headers (X-Content-Type-Options, X-Frame-Options, CSP)');
      recommendations.push('Disable unnecessary HTTP methods (TRACE, OPTIONS where not needed)');
      recommendations.push('Enhance error handling to prevent information disclosure');
    }

    // General recommendations
    recommendations.push('Implement continuous security monitoring and alerting');
    recommendations.push('Set up automated security scanning in CI/CD pipeline');
    recommendations.push('Conduct regular security audits and penetration testing');
    recommendations.push('Implement security incident response procedures');

    this.auditSummary.recommendations = recommendations;
  }

  /**
   * Generate final report
   */
  private generateFinalReport(): void {
    console.log('\n' + '='.repeat(80));
    console.log('📊 COMPREHENSIVE SECURITY AUDIT FINAL REPORT');
    console.log('='.repeat(80));

    // Calculate overall status
    const componentStatuses = Object.values(this.auditSummary.components).map(c => c.status);
    if (componentStatuses.includes('FAIL')) {
      this.auditSummary.overallStatus = 'FAIL';
    } else if (componentStatuses.includes('WARNING')) {
      this.auditSummary.overallStatus = 'WARNING';
    } else {
      this.auditSummary.overallStatus = 'PASS';
    }

    // Overall status
    const statusEmoji = {
      'PASS': '✅',
      'FAIL': '❌',
      'WARNING': '⚠️'
    };

    console.log(`\n${statusEmoji[this.auditSummary.overallStatus]} Overall Security Status: ${this.auditSummary.overallStatus}`);
    console.log(`📅 Audit Date: ${new Date(this.auditSummary.timestamp).toLocaleString()}`);

    // Component summary
    console.log('\n📋 Component Results:');
    console.log('-'.repeat(80));
    
    for (const [component, summary] of Object.entries(this.auditSummary.components)) {
      const status = statusEmoji[summary.status];
      console.log(`${status} ${component.padEnd(30)} | ${summary.passed} passed, ${summary.failed} failed, ${summary.warnings} warnings`);
    }

    // Overall statistics
    const totalPassed = Object.values(this.auditSummary.components).reduce((sum, c) => sum + c.passed, 0);
    const totalFailed = Object.values(this.auditSummary.components).reduce((sum, c) => sum + c.failed, 0);
    const totalWarnings = Object.values(this.auditSummary.components).reduce((sum, c) => sum + c.warnings, 0);
    const totalTests = Object.values(this.auditSummary.components).reduce((sum, c) => sum + c.total, 0);

    console.log('\n📊 Overall Statistics:');
    console.log('-'.repeat(40));
    console.log(`Total Tests: ${totalTests}`);
    console.log(`✅ Passed: ${totalPassed}`);
    console.log(`❌ Failed: ${totalFailed}`);
    console.log(`⚠️  Warnings: ${totalWarnings}`);
    
    if (totalTests > 0) {
      const successRate = ((totalPassed / totalTests) * 100).toFixed(1);
      console.log(`📈 Success Rate: ${successRate}%`);
    }

    // Critical issues
    if (this.auditSummary.criticalIssues.length > 0) {
      console.log('\n🚨 CRITICAL SECURITY ISSUES REQUIRING IMMEDIATE ATTENTION:');
      console.log('-'.repeat(80));
      this.auditSummary.criticalIssues.forEach((issue, index) => {
        console.log(`${index + 1}. ${issue}`);
      });
    }

    // Recommendations
    this.generateRecommendations();
    
    if (this.auditSummary.recommendations.length > 0) {
      console.log('\n💡 SECURITY RECOMMENDATIONS:');
      console.log('-'.repeat(80));
      this.auditSummary.recommendations.forEach((rec, index) => {
        console.log(`${index + 1}. ${rec}`);
      });
    }

    // Save detailed report
    this.saveDetailedReport();

    // Final status message
    console.log('\n' + '='.repeat(80));
    if (this.auditSummary.overallStatus === 'PASS') {
      console.log('🎉 SECURITY AUDIT COMPLETED SUCCESSFULLY');
      console.log('   All security checks passed. The microservices architecture meets security requirements.');
    } else if (this.auditSummary.overallStatus === 'WARNING') {
      console.log('⚠️  SECURITY AUDIT COMPLETED WITH WARNINGS');
      console.log('   Some security improvements are recommended but no critical issues found.');
    } else {
      console.log('🚨 SECURITY AUDIT FAILED');
      console.log('   Critical security issues found that require immediate attention.');
    }
    console.log('='.repeat(80));
  }

  /**
   * Save detailed report to file
   */
  private saveDetailedReport(): void {
    try {
      const reportsDir = path.join(__dirname, '../reports');
      if (!fs.existsSync(reportsDir)) {
        fs.mkdirSync(reportsDir, { recursive: true });
      }

      const reportPath = path.join(reportsDir, 'comprehensive-security-audit-report.json');
      fs.writeFileSync(reportPath, JSON.stringify(this.auditSummary, null, 2));
      
      console.log(`\n📄 Detailed report saved to: ${reportPath}`);
      
      // Also save a summary report in markdown format
      const markdownReport = this.generateMarkdownReport();
      const markdownPath = path.join(reportsDir, 'security-audit-summary.md');
      fs.writeFileSync(markdownPath, markdownReport);
      
      console.log(`📄 Summary report saved to: ${markdownPath}`);
      
    } catch (error: any) {
      console.error(`❌ Failed to save report: ${error.message}`);
    }
  }

  /**
   * Generate markdown report
   */
  private generateMarkdownReport(): string {
    const statusEmoji = {
      'PASS': '✅',
      'FAIL': '❌',
      'WARNING': '⚠️'
    };

    let markdown = `# Security Audit Report\n\n`;
    markdown += `**Audit Date:** ${new Date(this.auditSummary.timestamp).toLocaleString()}\n`;
    markdown += `**Overall Status:** ${statusEmoji[this.auditSummary.overallStatus]} ${this.auditSummary.overallStatus}\n\n`;

    markdown += `## Component Results\n\n`;
    markdown += `| Component | Status | Passed | Failed | Warnings | Total |\n`;
    markdown += `|-----------|--------|--------|--------|----------|-------|\n`;
    
    for (const [component, summary] of Object.entries(this.auditSummary.components)) {
      markdown += `| ${component} | ${statusEmoji[summary.status]} ${summary.status} | ${summary.passed} | ${summary.failed} | ${summary.warnings} | ${summary.total} |\n`;
    }

    if (this.auditSummary.criticalIssues.length > 0) {
      markdown += `\n## 🚨 Critical Issues\n\n`;
      this.auditSummary.criticalIssues.forEach((issue, index) => {
        markdown += `${index + 1}. ${issue}\n`;
      });
    }

    if (this.auditSummary.recommendations.length > 0) {
      markdown += `\n## 💡 Recommendations\n\n`;
      this.auditSummary.recommendations.forEach((rec, index) => {
        markdown += `${index + 1}. ${rec}\n`;
      });
    }

    return markdown;
  }

  /**
   * Run complete security audit
   */
  async runCompleteAudit(): Promise<void> {
    this.printHeader();

    console.log('🚀 Starting comprehensive security audit...\n');
    console.log('This may take several minutes to complete.\n');

    try {
      await this.runAuthenticationAudit();
      await this.runApiSecurityAudit();
      await this.runSecretsAudit();
      await this.runNetworkSecurityAudit();
      await this.runPenetrationTesting();

      this.generateFinalReport();

      // Exit with appropriate code
      if (this.auditSummary.overallStatus === 'FAIL') {
        process.exit(1);
      } else if (this.auditSummary.overallStatus === 'WARNING') {
        process.exit(0); // Warnings don't fail the build
      } else {
        process.exit(0);
      }

    } catch (error: any) {
      console.error(`\n❌ Security audit failed with error: ${error.message}`);
      console.error('Stack trace:', error.stack);
      process.exit(1);
    }
  }
}

// Main execution
async function main() {
  const audit = new ComprehensiveSecurityAudit();
  await audit.runCompleteAudit();
}

if (require.main === module) {
  main().catch(console.error);
}

export { ComprehensiveSecurityAudit };