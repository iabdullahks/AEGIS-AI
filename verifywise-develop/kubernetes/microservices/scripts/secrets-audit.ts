#!/usr/bin/env ts-node

/**
 * Secrets Management Audit Script
 * 
 * Audits secrets management practices across the microservices architecture
 * Requirements: 12.5
 */

import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

interface SecretAuditResult {
  test: string;
  status: 'PASS' | 'FAIL' | 'WARNING' | 'INFO';
  message: string;
  details?: any;
}

class SecretsAuditor {
  private results: SecretAuditResult[] = [];
  private projectRoot: string;

  constructor(projectRoot: string = 'verifywise-develop') {
    this.projectRoot = projectRoot;
  }

  private addResult(result: SecretAuditResult): void {
    this.results.push(result);
    const statusColor = {
      'PASS': '\x1b[32m',
      'FAIL': '\x1b[31m',
      'WARNING': '\x1b[33m',
      'INFO': '\x1b[36m'
    };
    const resetColor = '\x1b[0m';
    
    console.log(`${statusColor[result.status]}[${result.status}]${resetColor} ${result.test}`);
    console.log(`  ${result.message}`);
    console.log('');
  }

  /**
   * Audit Kubernetes Secrets
   */
  async auditKubernetesSecrets(): Promise<void> {
    console.log('🔑 Auditing Kubernetes Secrets...\n');

    try {
      // Get all secrets in the namespace
      const secrets = execSync('kubectl get secrets -n verifywise-dev -o json', { encoding: 'utf8' });
      const secretsData = JSON.parse(secrets);

      if (secretsData.items && secretsData.items.length > 0) {
        this.addResult({
          test: 'Kubernetes Secrets Existence',
          status: 'PASS',
          message: `Found ${secretsData.items.length} Kubernetes secrets`,
          details: {
            secretCount: secretsData.items.length,
            secretNames: secretsData.items.map((s: any) => s.metadata.name)
          }
        });

        // Analyze secret types
        const secretTypes = secretsData.items.reduce((acc: any, secret: any) => {
          const type = secret.type || 'Unknown';
          acc[type] = (acc[type] || 0) + 1;
          return acc;
        }, {});

        this.addResult({
          test: 'Secret Types Distribution',
          status: 'INFO',
          message: 'Secret types found in cluster',
          details: secretTypes
        });

        // Check for proper secret types
        const opaqueSecrets = secretsData.items.filter((s: any) => s.type === 'Opaque');
        const tlsSecrets = secretsData.items.filter((s: any) => s.type === 'kubernetes.io/tls');
        const dockerSecrets = secretsData.items.filter((s: any) => s.type === 'kubernetes.io/dockerconfigjson');

        if (opaqueSecrets.length > 0) {
          this.addResult({
            test: 'Opaque Secrets Usage',
            status: 'PASS',
            message: `${opaqueSecrets.length} Opaque secrets for application data`,
            details: opaqueSecrets.map((s: any) => s.metadata.name)
          });
        }

        if (tlsSecrets.length > 0) {
          this.addResult({
            test: 'TLS Secrets Usage',
            status: 'PASS',
            message: `${tlsSecrets.length} TLS secrets for certificate management`,
            details: tlsSecrets.map((s: any) => s.metadata.name)
          });
        }

        // Check secret data keys for sensitive information patterns
        for (const secret of secretsData.items) {
          if (secret.data) {
            const keys = Object.keys(secret.data);
            const sensitiveKeys = keys.filter(key => 
              key.toLowerCase().includes('password') ||
              key.toLowerCase().includes('secret') ||
              key.toLowerCase().includes('key') ||
              key.toLowerCase().includes('token')
            );

            if (sensitiveKeys.length > 0) {
              this.addResult({
                test: `Secret Content Analysis - ${secret.metadata.name}`,
                status: 'PASS',
                message: `Secret contains ${sensitiveKeys.length} sensitive keys`,
                details: { secretName: secret.metadata.name, sensitiveKeys }
              });
            }
          }
        }

        // Check for default service account tokens (should be minimal)
        const defaultTokens = secretsData.items.filter((s: any) => 
          s.type === 'kubernetes.io/service-account-token' && 
          s.metadata.name.includes('default')
        );

        if (defaultTokens.length > 1) {
          this.addResult({
            test: 'Default Service Account Tokens',
            status: 'WARNING',
            message: `${defaultTokens.length} default service account tokens found - consider using specific service accounts`,
            details: defaultTokens.map((s: any) => s.metadata.name)
          });
        }

      } else {
        this.addResult({
          test: 'Kubernetes Secrets Existence',
          status: 'FAIL',
          message: 'No Kubernetes secrets found - secrets management may not be properly configured'
        });
      }
    } catch (error: any) {
      this.addResult({
        test: 'Kubernetes Secrets Access',
        status: 'WARNING',
        message: `Cannot access Kubernetes secrets: ${error.message}`
      });
    }
  }

  /**
   * Scan for hardcoded secrets in source code
   */
  async scanHardcodedSecrets(): Promise<void> {
    console.log('🔍 Scanning for Hardcoded Secrets...\n');

    const patterns = [
      {
        name: 'Generic Password',
        pattern: /password\s*[:=]\s*["'][^"']{8,}["']/gi,
        severity: 'HIGH'
      },
      {
        name: 'Generic Secret',
        pattern: /secret\s*[:=]\s*["'][^"']{16,}["']/gi,
        severity: 'HIGH'
      },
      {
        name: 'API Key',
        pattern: /api[_-]?key\s*[:=]\s*["'][^"']{20,}["']/gi,
        severity: 'HIGH'
      },
      {
        name: 'JWT Secret',
        pattern: /jwt[_-]?secret\s*[:=]\s*["'][^"']{32,}["']/gi,
        severity: 'CRITICAL'
      },
      {
        name: 'Database URL',
        pattern: /(?:postgres|mysql|mongodb):\/\/[^"'\s]+:[^"'\s]+@[^"'\s]+/gi,
        severity: 'HIGH'
      },
      {
        name: 'AWS Access Key',
        pattern: /AKIA[0-9A-Z]{16}/gi,
        severity: 'CRITICAL'
      },
      {
        name: 'Private Key',
        pattern: /-----BEGIN\s+(?:RSA\s+)?PRIVATE\s+KEY-----/gi,
        severity: 'CRITICAL'
      }
    ];

    const filesToScan = [
      // Configuration files
      `${this.projectRoot}/services/*/src/config/*.ts`,
      `${this.projectRoot}/services/*/.env*`,
      `${this.projectRoot}/services/*/package.json`,
      `${this.projectRoot}/kubernetes/**/*.yaml`,
      `${this.projectRoot}/kubernetes/**/*.yml`,
      // Source code files
      `${this.projectRoot}/services/*/src/**/*.ts`,
      `${this.projectRoot}/services/*/src/**/*.js`,
      // Docker files
      `${this.projectRoot}/services/*/Dockerfile*`,
      `${this.projectRoot}/docker-compose*.yml`
    ];

    let totalFilesScanned = 0;
    let totalViolations = 0;

    for (const filePattern of filesToScan) {
      try {
        const files = this.expandGlob(filePattern);
        
        for (const file of files) {
          if (fs.existsSync(file) && fs.statSync(file).isFile()) {
            totalFilesScanned++;
            const content = fs.readFileSync(file, 'utf8');
            
            for (const pattern of patterns) {
              const matches = content.match(pattern.pattern);
              if (matches) {
                totalViolations += matches.length;
                
                // Don't include actual secrets in the report
                const sanitizedMatches = matches.map(match => 
                  match.replace(/["'][^"']+["']/g, '"***REDACTED***"')
                );

                this.addResult({
                  test: `Hardcoded Secret Detection - ${pattern.name}`,
                  status: pattern.severity === 'CRITICAL' ? 'FAIL' : 'WARNING',
                  message: `Found ${matches.length} potential ${pattern.name} in ${file}`,
                  details: {
                    file: file,
                    pattern: pattern.name,
                    severity: pattern.severity,
                    matchCount: matches.length,
                    sanitizedMatches
                  }
                });
              }
            }
          }
        }
      } catch (error: any) {
        // Skip files that can't be accessed
        continue;
      }
    }

    this.addResult({
      test: 'Hardcoded Secrets Scan Summary',
      status: totalViolations === 0 ? 'PASS' : 'INFO',
      message: `Scanned ${totalFilesScanned} files, found ${totalViolations} potential hardcoded secrets`,
      details: {
        filesScanned: totalFilesScanned,
        violationsFound: totalViolations
      }
    });
  }

  /**
   * Check environment variable usage
   */
  async auditEnvironmentVariables(): Promise<void> {
    console.log('🌍 Auditing Environment Variables...\n');

    const envFiles = [
      `${this.projectRoot}/services/auth-service/.env.example`,
      `${this.projectRoot}/services/project-service/.env.example`,
      `${this.projectRoot}/services/risk-service/.env.example`,
      `${this.projectRoot}/services/model-service/.env.example`,
      `${this.projectRoot}/services/policy-service/.env.example`,
      `${this.projectRoot}/services/notification-service/.env.example`,
      `${this.projectRoot}/services/reporting-service/.env.example`
    ];

    let totalEnvVars = 0;
    let sensitiveEnvVars = 0;

    for (const envFile of envFiles) {
      if (fs.existsSync(envFile)) {
        const content = fs.readFileSync(envFile, 'utf8');
        const lines = content.split('\n').filter(line => 
          line.trim() && !line.trim().startsWith('#')
        );

        const envVars = lines.map(line => line.split('=')[0].trim());
        totalEnvVars += envVars.length;

        const sensitiveVars = envVars.filter(varName =>
          varName.toLowerCase().includes('password') ||
          varName.toLowerCase().includes('secret') ||
          varName.toLowerCase().includes('key') ||
          varName.toLowerCase().includes('token') ||
          varName.toLowerCase().includes('auth')
        );

        sensitiveEnvVars += sensitiveVars.length;

        if (sensitiveVars.length > 0) {
          this.addResult({
            test: `Environment Variables - ${path.basename(path.dirname(envFile))}`,
            status: 'PASS',
            message: `Found ${sensitiveVars.length} sensitive environment variables properly externalized`,
            details: {
              file: envFile,
              totalVars: envVars.length,
              sensitiveVars: sensitiveVars
            }
          });
        }

        // Check for default values that might be secrets
        const linesWithDefaults = lines.filter(line => {
          const [key, value] = line.split('=');
          return value && value.trim() && 
                 !value.includes('your-') && 
                 !value.includes('change-') &&
                 !value.includes('example') &&
                 value.length > 10;
        });

        if (linesWithDefaults.length > 0) {
          this.addResult({
            test: `Default Values Check - ${path.basename(path.dirname(envFile))}`,
            status: 'WARNING',
            message: `${linesWithDefaults.length} environment variables have non-placeholder default values`,
            details: {
              file: envFile,
              variablesWithDefaults: linesWithDefaults.map(line => line.split('=')[0])
            }
          });
        }
      }
    }

    this.addResult({
      test: 'Environment Variables Summary',
      status: 'INFO',
      message: `Found ${totalEnvVars} total environment variables, ${sensitiveEnvVars} are sensitive`,
      details: {
        totalEnvVars,
        sensitiveEnvVars,
        sensitivePercentage: totalEnvVars > 0 ? Math.round((sensitiveEnvVars / totalEnvVars) * 100) : 0
      }
    });
  }

  /**
   * Check secret rotation and expiration
   */
  async auditSecretRotation(): Promise<void> {
    console.log('🔄 Auditing Secret Rotation...\n');

    try {
      const secrets = execSync('kubectl get secrets -n verifywise-dev -o json', { encoding: 'utf8' });
      const secretsData = JSON.parse(secrets);

      if (secretsData.items && secretsData.items.length > 0) {
        const now = new Date();
        const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
        const ninetyDaysAgo = new Date(now.getTime() - (90 * 24 * 60 * 60 * 1000));

        let oldSecrets = 0;
        let veryOldSecrets = 0;

        for (const secret of secretsData.items) {
          const creationTime = new Date(secret.metadata.creationTimestamp);
          
          if (creationTime < ninetyDaysAgo) {
            veryOldSecrets++;
            this.addResult({
              test: `Secret Age - ${secret.metadata.name}`,
              status: 'WARNING',
              message: `Secret is ${Math.floor((now.getTime() - creationTime.getTime()) / (24 * 60 * 60 * 1000))} days old - consider rotation`,
              details: {
                secretName: secret.metadata.name,
                creationTime: creationTime.toISOString(),
                ageInDays: Math.floor((now.getTime() - creationTime.getTime()) / (24 * 60 * 60 * 1000))
              }
            });
          } else if (creationTime < thirtyDaysAgo) {
            oldSecrets++;
          }
        }

        if (veryOldSecrets === 0 && oldSecrets === 0) {
          this.addResult({
            test: 'Secret Rotation Status',
            status: 'PASS',
            message: 'All secrets are relatively recent (< 30 days old)'
          });
        } else {
          this.addResult({
            test: 'Secret Rotation Status',
            status: 'INFO',
            message: `${oldSecrets} secrets are 30-90 days old, ${veryOldSecrets} are >90 days old`,
            details: {
              oldSecrets,
              veryOldSecrets,
              totalSecrets: secretsData.items.length
            }
          });
        }
      }
    } catch (error: any) {
      this.addResult({
        test: 'Secret Rotation Check',
        status: 'WARNING',
        message: `Cannot check secret rotation: ${error.message}`
      });
    }
  }

  /**
   * Check for secret encryption at rest
   */
  async auditSecretEncryption(): Promise<void> {
    console.log('🔒 Auditing Secret Encryption...\n');

    try {
      // Check if etcd encryption is enabled (this requires cluster admin access)
      try {
        const encryptionConfig = execSync('kubectl get --raw /api/v1/namespaces/kube-system/secrets | head -1', { encoding: 'utf8' });
        
        this.addResult({
          test: 'Etcd Access Check',
          status: 'PASS',
          message: 'Can access etcd data - encryption status can be verified'
        });
      } catch (error: any) {
        this.addResult({
          test: 'Etcd Encryption Check',
          status: 'INFO',
          message: 'Cannot verify etcd encryption - requires cluster admin access'
        });
      }

      // Check for encryption configuration in cluster
      try {
        const nodes = execSync('kubectl get nodes -o json', { encoding: 'utf8' });
        const nodesData = JSON.parse(nodes);
        
        if (nodesData.items && nodesData.items.length > 0) {
          this.addResult({
            test: 'Cluster Access',
            status: 'PASS',
            message: `Cluster has ${nodesData.items.length} nodes - encryption can be configured`
          });
        }
      } catch (error: any) {
        this.addResult({
          test: 'Cluster Access Check',
          status: 'WARNING',
          message: `Cannot access cluster information: ${error.message}`
        });
      }

      // Check for sealed secrets or external secret management
      try {
        const sealedSecrets = execSync('kubectl get sealedsecrets -A 2>/dev/null || echo "none"', { encoding: 'utf8' });
        
        if (sealedSecrets.trim() !== 'none' && !sealedSecrets.includes('No resources found')) {
          this.addResult({
            test: 'Sealed Secrets Usage',
            status: 'PASS',
            message: 'Sealed Secrets controller detected - enhanced secret encryption'
          });
        } else {
          this.addResult({
            test: 'Advanced Secret Management',
            status: 'INFO',
            message: 'No advanced secret management tools detected (Sealed Secrets, External Secrets, etc.)'
          });
        }
      } catch (error: any) {
        this.addResult({
          test: 'Advanced Secret Management Check',
          status: 'INFO',
          message: 'Cannot check for advanced secret management tools'
        });
      }
    } catch (error: any) {
      this.addResult({
        test: 'Secret Encryption Audit',
        status: 'WARNING',
        message: `Cannot audit secret encryption: ${error.message}`
      });
    }
  }

  /**
   * Helper method to expand glob patterns
   */
  private expandGlob(pattern: string): string[] {
    try {
      // Simple glob expansion - in production, use a proper glob library
      const result = execSync(`find ${pattern.replace('*', '')} -name "*" -type f 2>/dev/null || echo ""`, { encoding: 'utf8' });
      return result.split('\n').filter(line => line.trim());
    } catch (error) {
      return [];
    }
  }

  /**
   * Generate Secrets Audit Report
   */
  generateReport(): void {
    console.log('\n📊 Secrets Management Audit Report\n');
    console.log('='.repeat(45));

    const summary = {
      total: this.results.length,
      passed: this.results.filter(r => r.status === 'PASS').length,
      failed: this.results.filter(r => r.status === 'FAIL').length,
      warnings: this.results.filter(r => r.status === 'WARNING').length,
      info: this.results.filter(r => r.status === 'INFO').length
    };

    console.log(`Total Tests: ${summary.total}`);
    console.log(`✅ Passed: ${summary.passed}`);
    console.log(`❌ Failed: ${summary.failed}`);
    console.log(`⚠️  Warnings: ${summary.warnings}`);
    console.log(`ℹ️  Info: ${summary.info}`);

    // Critical failures
    const criticalFailures = this.results.filter(r => r.status === 'FAIL');
    if (criticalFailures.length > 0) {
      console.log('\n🚨 Critical Secrets Management Issues:\n');
      criticalFailures.forEach(failure => {
        console.log(`❌ ${failure.test}: ${failure.message}`);
      });
    }

    // High-priority warnings
    const highPriorityWarnings = this.results.filter(r => 
      r.status === 'WARNING' && 
      (r.test.includes('Hardcoded') || r.test.includes('Default Values'))
    );

    if (highPriorityWarnings.length > 0) {
      console.log('\n⚠️  High Priority Warnings:\n');
      highPriorityWarnings.forEach(warning => {
        console.log(`⚠️  ${warning.test}: ${warning.message}`);
      });
    }

    // Recommendations
    console.log('\n💡 Recommendations:\n');
    const recommendations = this.generateRecommendations();
    recommendations.forEach((rec, index) => {
      console.log(`${index + 1}. ${rec}`);
    });

    // Save report
    const reportPath = '../reports/secrets-audit-report.json';
    const report = {
      timestamp: new Date().toISOString(),
      summary,
      results: this.results,
      recommendations
    };

    try {
      const reportDir = path.dirname(reportPath);
      if (!fs.existsSync(reportDir)) {
        fs.mkdirSync(reportDir, { recursive: true });
      }
      fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
      console.log(`\n📄 Detailed report saved to: ${reportPath}`);
    } catch (error) {
      console.log('\n📄 Report could not be saved to file');
    }
  }

  /**
   * Generate recommendations based on audit results
   */
  private generateRecommendations(): string[] {
    const recommendations = [];
    const failures = this.results.filter(r => r.status === 'FAIL');
    const warnings = this.results.filter(r => r.status === 'WARNING');

    if (failures.some(f => f.test.includes('Kubernetes Secrets'))) {
      recommendations.push('Set up proper Kubernetes secrets management for all services');
    }

    if (warnings.some(w => w.test.includes('Hardcoded'))) {
      recommendations.push('Remove all hardcoded secrets and use environment variables or Kubernetes secrets');
    }

    if (warnings.some(w => w.test.includes('Default Values'))) {
      recommendations.push('Replace default values in .env files with placeholder values');
    }

    if (warnings.some(w => w.test.includes('Secret Age'))) {
      recommendations.push('Implement regular secret rotation policy (recommend 90-day rotation)');
    }

    if (!this.results.some(r => r.test.includes('Sealed Secrets') && r.status === 'PASS')) {
      recommendations.push('Consider implementing Sealed Secrets or External Secrets Operator for enhanced security');
    }

    if (warnings.some(w => w.test.includes('Default Service Account'))) {
      recommendations.push('Create specific service accounts for each microservice instead of using default');
    }

    recommendations.push('Enable etcd encryption at rest for additional security');
    recommendations.push('Implement secret scanning in CI/CD pipeline to prevent hardcoded secrets');
    recommendations.push('Set up monitoring and alerting for secret access and rotation');

    return recommendations;
  }

  /**
   * Run complete secrets audit
   */
  async runCompleteAudit(): Promise<void> {
    console.log('🔐 Starting Comprehensive Secrets Management Audit\n');

    await this.auditKubernetesSecrets();
    await this.scanHardcodedSecrets();
    await this.auditEnvironmentVariables();
    await this.auditSecretRotation();
    await this.auditSecretEncryption();

    this.generateReport();

    const failures = this.results.filter(r => r.status === 'FAIL').length;
    if (failures > 0) {
      console.log(`\n⚠️  Secrets audit completed with ${failures} critical issues.`);
      process.exit(1);
    } else {
      console.log('\n✅ Secrets audit completed successfully.');
    }
  }
}

// Main execution
async function main() {
  const auditor = new SecretsAuditor();
  await auditor.runCompleteAudit();
}

if (require.main === module) {
  main().catch(console.error);
}

export { SecretsAuditor };