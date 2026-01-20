#!/usr/bin/env ts-node

/**
 * Network Security Testing Script
 * 
 * Tests network policies, service isolation, and inter-service communication security
 * Requirements: 12.6, 12.7
 */

import { execSync } from 'child_process';
import * as fs from 'fs';

interface NetworkTestResult {
  test: string;
  status: 'PASS' | 'FAIL' | 'WARNING';
  message: string;
  details?: any;
}

class NetworkSecurityTester {
  private results: NetworkTestResult[] = [];

  private addResult(result: NetworkTestResult): void {
    this.results.push(result);
    const statusColor = {
      'PASS': '\x1b[32m',
      'FAIL': '\x1b[31m',
      'WARNING': '\x1b[33m'
    };
    const resetColor = '\x1b[0m';
    
    console.log(`${statusColor[result.status]}[${result.status}]${resetColor} ${result.test}`);
    console.log(`  ${result.message}`);
    console.log('');
  }

  /**
   * Test Kubernetes Network Policies
   */
  async testNetworkPolicies(): Promise<void> {
    console.log('🌐 Testing Network Policies...\n');

    try {
      // Check if network policies exist
      const policies = execSync('kubectl get networkpolicies -n verifywise-dev -o json', { encoding: 'utf8' });
      const policyData = JSON.parse(policies);

      if (policyData.items && policyData.items.length > 0) {
        this.addResult({
          test: 'Network Policies Existence',
          status: 'PASS',
          message: `Found ${policyData.items.length} network policies`,
          details: policyData.items.map((p: any) => p.metadata.name)
        });

        // Analyze policy rules
        for (const policy of policyData.items) {
          const policyName = policy.metadata.name;
          const spec = policy.spec;

          if (spec.ingress && spec.ingress.length > 0) {
            this.addResult({
              test: `Ingress Rules - ${policyName}`,
              status: 'PASS',
              message: `Policy ${policyName} has ${spec.ingress.length} ingress rules`,
              details: spec.ingress
            });
          }

          if (spec.egress && spec.egress.length > 0) {
            this.addResult({
              test: `Egress Rules - ${policyName}`,
              status: 'PASS',
              message: `Policy ${policyName} has ${spec.egress.length} egress rules`,
              details: spec.egress
            });
          }
        }
      } else {
        this.addResult({
          test: 'Network Policies Existence',
          status: 'FAIL',
          message: 'No network policies found - services have unrestricted network access'
        });
      }
    } catch (error: any) {
      this.addResult({
        test: 'Network Policies Check',
        status: 'WARNING',
        message: `Cannot check network policies: ${error.message}`
      });
    }
  }

  /**
   * Test Service Isolation
   */
  async testServiceIsolation(): Promise<void> {
    console.log('🔒 Testing Service Isolation...\n');

    const services = [
      'auth-service',
      'project-service',
      'risk-service',
      'model-service',
      'policy-service',
      'evaluation-service',
      'notification-service',
      'reporting-service'
    ];

    for (const service of services) {
      try {
        // Check if service is running
        const pods = execSync(`kubectl get pods -n verifywise-dev -l app=${service} -o json`, { encoding: 'utf8' });
        const podData = JSON.parse(pods);

        if (podData.items && podData.items.length > 0) {
          const runningPods = podData.items.filter((pod: any) => pod.status.phase === 'Running');
          
          if (runningPods.length > 0) {
            this.addResult({
              test: `Service Running - ${service}`,
              status: 'PASS',
              message: `${service} has ${runningPods.length} running pods`
            });

            // Test pod-to-pod communication restrictions
            const podName = runningPods[0].metadata.name;
            
            try {
              // Try to access another service directly from within the pod
              const testCommand = `kubectl exec -n verifywise-dev ${podName} -- curl -s --connect-timeout 5 http://auth-service.verifywise-dev.svc.cluster.local/health`;
              const result = execSync(testCommand, { encoding: 'utf8', timeout: 10000 });
              
              if (result.includes('healthy') || result.includes('200')) {
                this.addResult({
                  test: `Inter-Service Communication - ${service}`,
                  status: 'WARNING',
                  message: `${service} can directly access other services - consider network policies`
                });
              }
            } catch (error: any) {
              if (error.message.includes('timeout') || error.message.includes('connection refused')) {
                this.addResult({
                  test: `Inter-Service Communication - ${service}`,
                  status: 'PASS',
                  message: `${service} properly isolated from direct service access`
                });
              }
            }
          } else {
            this.addResult({
              test: `Service Running - ${service}`,
              status: 'WARNING',
              message: `${service} has no running pods`
            });
          }
        } else {
          this.addResult({
            test: `Service Running - ${service}`,
            status: 'WARNING',
            message: `${service} not found or not deployed`
          });
        }
      } catch (error: any) {
        this.addResult({
          test: `Service Check - ${service}`,
          status: 'WARNING',
          message: `Cannot check ${service}: ${error.message}`
        });
      }
    }
  }

  /**
   * Test API Gateway as Single Entry Point
   */
  async testApiGatewayIsolation(): Promise<void> {
    console.log('🚪 Testing API Gateway Isolation...\n');

    try {
      // Check API Gateway service
      const gatewayService = execSync('kubectl get service api-gateway -n verifywise-dev -o json', { encoding: 'utf8' });
      const serviceData = JSON.parse(gatewayService);

      if (serviceData.spec.type === 'LoadBalancer' || serviceData.spec.type === 'NodePort') {
        this.addResult({
          test: 'API Gateway External Access',
          status: 'PASS',
          message: `API Gateway exposed as ${serviceData.spec.type} for external access`
        });
      } else {
        this.addResult({
          test: 'API Gateway External Access',
          status: 'WARNING',
          message: `API Gateway service type is ${serviceData.spec.type} - may not be externally accessible`
        });
      }

      // Check if other services are exposed externally
      const allServices = execSync('kubectl get services -n verifywise-dev -o json', { encoding: 'utf8' });
      const servicesData = JSON.parse(allServices);

      const externalServices = servicesData.items.filter((svc: any) => 
        svc.spec.type === 'LoadBalancer' || svc.spec.type === 'NodePort'
      );

      const nonGatewayExternalServices = externalServices.filter((svc: any) => 
        !svc.metadata.name.includes('gateway') && !svc.metadata.name.includes('ingress')
      );

      if (nonGatewayExternalServices.length === 0) {
        this.addResult({
          test: 'Service External Exposure',
          status: 'PASS',
          message: 'Only API Gateway is exposed externally - proper isolation'
        });
      } else {
        this.addResult({
          test: 'Service External Exposure',
          status: 'FAIL',
          message: `${nonGatewayExternalServices.length} services exposed externally besides gateway`,
          details: nonGatewayExternalServices.map((svc: any) => svc.metadata.name)
        });
      }
    } catch (error: any) {
      this.addResult({
        test: 'API Gateway Check',
        status: 'WARNING',
        message: `Cannot check API Gateway: ${error.message}`
      });
    }
  }

  /**
   * Test TLS/SSL Configuration
   */
  async testTLSConfiguration(): Promise<void> {
    console.log('🔐 Testing TLS Configuration...\n');

    try {
      // Check for TLS secrets
      const secrets = execSync('kubectl get secrets -n verifywise-dev -o json', { encoding: 'utf8' });
      const secretsData = JSON.parse(secrets);

      const tlsSecrets = secretsData.items.filter((secret: any) => 
        secret.type === 'kubernetes.io/tls'
      );

      if (tlsSecrets.length > 0) {
        this.addResult({
          test: 'TLS Secrets',
          status: 'PASS',
          message: `Found ${tlsSecrets.length} TLS secrets`,
          details: tlsSecrets.map((secret: any) => secret.metadata.name)
        });
      } else {
        this.addResult({
          test: 'TLS Secrets',
          status: 'WARNING',
          message: 'No TLS secrets found - services may not use HTTPS'
        });
      }

      // Check ingress for TLS configuration
      try {
        const ingress = execSync('kubectl get ingress -n verifywise-dev -o json', { encoding: 'utf8' });
        const ingressData = JSON.parse(ingress);

        if (ingressData.items && ingressData.items.length > 0) {
          const tlsIngress = ingressData.items.filter((ing: any) => 
            ing.spec.tls && ing.spec.tls.length > 0
          );

          if (tlsIngress.length > 0) {
            this.addResult({
              test: 'Ingress TLS Configuration',
              status: 'PASS',
              message: `${tlsIngress.length} ingress resources configured with TLS`
            });
          } else {
            this.addResult({
              test: 'Ingress TLS Configuration',
              status: 'WARNING',
              message: 'Ingress resources not configured with TLS'
            });
          }
        }
      } catch (error: any) {
        this.addResult({
          test: 'Ingress TLS Check',
          status: 'WARNING',
          message: 'No ingress resources found or cannot check TLS configuration'
        });
      }
    } catch (error: any) {
      this.addResult({
        test: 'TLS Configuration Check',
        status: 'WARNING',
        message: `Cannot check TLS configuration: ${error.message}`
      });
    }
  }

  /**
   * Generate Network Security Report
   */
  generateReport(): void {
    console.log('\n📊 Network Security Test Report\n');
    console.log('='.repeat(40));

    const summary = {
      total: this.results.length,
      passed: this.results.filter(r => r.status === 'PASS').length,
      failed: this.results.filter(r => r.status === 'FAIL').length,
      warnings: this.results.filter(r => r.status === 'WARNING').length
    };

    console.log(`Total Tests: ${summary.total}`);
    console.log(`✅ Passed: ${summary.passed}`);
    console.log(`❌ Failed: ${summary.failed}`);
    console.log(`⚠️  Warnings: ${summary.warnings}`);

    const failures = this.results.filter(r => r.status === 'FAIL');
    if (failures.length > 0) {
      console.log('\n🚨 Critical Network Security Issues:\n');
      failures.forEach(failure => {
        console.log(`❌ ${failure.test}: ${failure.message}`);
      });
    }

    const warnings = this.results.filter(r => r.status === 'WARNING');
    if (warnings.length > 0) {
      console.log('\n⚠️  Network Security Warnings:\n');
      warnings.forEach(warning => {
        console.log(`⚠️  ${warning.test}: ${warning.message}`);
      });
    }

    // Save report
    const reportPath = '../reports/network-security-report.json';
    const report = {
      timestamp: new Date().toISOString(),
      summary,
      results: this.results
    };

    try {
      fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(`\n📄 Report saved to: ${reportPath}`);
    } catch (error) {
      console.log('\n📄 Report could not be saved to file');
    }
  }

  /**
   * Run complete network security test
   */
  async runCompleteTest(): Promise<void> {
    console.log('🌐 Starting Network Security Testing\n');

    await this.testNetworkPolicies();
    await this.testServiceIsolation();
    await this.testApiGatewayIsolation();
    await this.testTLSConfiguration();

    this.generateReport();

    const failures = this.results.filter(r => r.status === 'FAIL').length;
    if (failures > 0) {
      console.log(`\n⚠️  Network security test completed with ${failures} critical issues.`);
      process.exit(1);
    } else {
      console.log('\n✅ Network security test completed successfully.');
    }
  }
}

// Main execution
async function main() {
  const tester = new NetworkSecurityTester();
  await tester.runCompleteTest();
}

if (require.main === module) {
  main().catch(console.error);
}

export { NetworkSecurityTester };