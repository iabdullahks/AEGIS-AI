#!/usr/bin/env ts-node

/**
 * Security Audit Setup Validation Script
 * 
 * Validates that all security audit components are properly configured
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

interface ValidationResult {
  component: string;
  status: 'PASS' | 'FAIL' | 'WARNING';
  message: string;
}

class SecurityAuditValidator {
  private results: ValidationResult[] = [];

  private addResult(result: ValidationResult): void {
    this.results.push(result);
    const statusColor = {
      'PASS': '\x1b[32m',
      'FAIL': '\x1b[31m',
      'WARNING': '\x1b[33m'
    };
    const resetColor = '\x1b[0m';
    
    console.log(`${statusColor[result.status]}[${result.status}]${resetColor} ${result.component}: ${result.message}`);
  }

  /**
   * Validate file existence
   */
  validateFiles(): void {
    console.log('🔍 Validating Security Audit Files...\n');

    const requiredFiles = [
      'security-audit.ts',
      'network-security-test.ts',
      'secrets-audit.ts',
      'run-security-audit.ts',
      'run-security-audit.sh',
      'run-security-audit.bat'
    ];

    const scriptDir = __dirname;

    for (const file of requiredFiles) {
      const filePath = path.join(scriptDir, file);
      if (fs.existsSync(filePath)) {
        this.addResult({
          component: 'File Check',
          status: 'PASS',
          message: `${file} exists`
        });
      } else {
        this.addResult({
          component: 'File Check',
          status: 'FAIL',
          message: `${file} is missing`
        });
      }
    }
  }

  /**
   * Validate dependencies
   */
  validateDependencies(): void {
    console.log('\n📦 Validating Dependencies...\n');

    // Check Node.js
    try {
      const nodeVersion = execSync('node --version', { encoding: 'utf8' }).trim();
      this.addResult({
        component: 'Dependencies',
        status: 'PASS',
        message: `Node.js ${nodeVersion} is available`
      });
    } catch (error) {
      this.addResult({
        component: 'Dependencies',
        status: 'FAIL',
        message: 'Node.js is not installed'
      });
    }

    // Check TypeScript/ts-node
    try {
      const tsNodeVersion = execSync('npx ts-node --version', { encoding: 'utf8' }).trim();
      this.addResult({
        component: 'Dependencies',
        status: 'PASS',
        message: `ts-node is available`
      });
    } catch (error) {
      this.addResult({
        component: 'Dependencies',
        status: 'WARNING',
        message: 'ts-node not found - will be installed automatically'
      });
    }

    // Check kubectl
    try {
      const kubectlVersion = execSync('kubectl version --client --short', { encoding: 'utf8' }).trim();
      this.addResult({
        component: 'Dependencies',
        status: 'PASS',
        message: `kubectl is available`
      });
    } catch (error) {
      this.addResult({
        component: 'Dependencies',
        status: 'WARNING',
        message: 'kubectl not found - Kubernetes tests will be skipped'
      });
    }
  }

  /**
   * Validate TypeScript compilation
   */
  validateTypeScriptCompilation(): void {
    console.log('\n🔧 Validating TypeScript Compilation...\n');

    const tsFiles = [
      'security-audit.ts',
      'network-security-test.ts',
      'secrets-audit.ts',
      'run-security-audit.ts'
    ];

    for (const file of tsFiles) {
      try {
        // Try to compile the TypeScript file
        execSync(`npx tsc --noEmit ${file}`, { 
          cwd: __dirname,
          stdio: 'pipe'
        });
        
        this.addResult({
          component: 'TypeScript',
          status: 'PASS',
          message: `${file} compiles successfully`
        });
      } catch (error: any) {
        this.addResult({
          component: 'TypeScript',
          status: 'FAIL',
          message: `${file} has compilation errors: ${error.message}`
        });
      }
    }
  }

  /**
   * Validate environment configuration
   */
  validateEnvironment(): void {
    console.log('\n🌍 Validating Environment Configuration...\n');

    const apiGatewayUrl = process.env.API_GATEWAY_URL || 'http://localhost:8080';
    const testUserEmail = process.env.TEST_USER_EMAIL || 'test@verifywise.com';
    const testUserPassword = process.env.TEST_USER_PASSWORD || 'TestPassword123!';

    this.addResult({
      component: 'Environment',
      status: 'PASS',
      message: `API Gateway URL: ${apiGatewayUrl}`
    });

    this.addResult({
      component: 'Environment',
      status: 'PASS',
      message: `Test User Email: ${testUserEmail}`
    });

    this.addResult({
      component: 'Environment',
      status: 'PASS',
      message: 'Test User Password: [CONFIGURED]'
    });
  }

  /**
   * Validate Kubernetes connectivity
   */
  validateKubernetes(): void {
    console.log('\n☸️  Validating Kubernetes Connectivity...\n');

    try {
      // Check cluster connectivity
      execSync('kubectl cluster-info', { stdio: 'pipe' });
      this.addResult({
        component: 'Kubernetes',
        status: 'PASS',
        message: 'Kubernetes cluster is accessible'
      });

      // Check namespace
      try {
        execSync('kubectl get namespace verifywise-dev', { stdio: 'pipe' });
        this.addResult({
          component: 'Kubernetes',
          status: 'PASS',
          message: 'verifywise-dev namespace exists'
        });
      } catch (error) {
        this.addResult({
          component: 'Kubernetes',
          status: 'WARNING',
          message: 'verifywise-dev namespace not found - some tests may fail'
        });
      }

      // Check for services
      try {
        const services = execSync('kubectl get services -n verifywise-dev -o name', { encoding: 'utf8' });
        const serviceCount = services.trim().split('\n').filter(s => s.trim()).length;
        
        if (serviceCount > 0) {
          this.addResult({
            component: 'Kubernetes',
            status: 'PASS',
            message: `Found ${serviceCount} services in verifywise-dev namespace`
          });
        } else {
          this.addResult({
            component: 'Kubernetes',
            status: 'WARNING',
            message: 'No services found in verifywise-dev namespace'
          });
        }
      } catch (error) {
        this.addResult({
          component: 'Kubernetes',
          status: 'WARNING',
          message: 'Cannot list services in verifywise-dev namespace'
        });
      }

    } catch (error) {
      this.addResult({
        component: 'Kubernetes',
        status: 'WARNING',
        message: 'Kubernetes cluster not accessible - K8s tests will be skipped'
      });
    }
  }

  /**
   * Generate validation report
   */
  generateReport(): void {
    console.log('\n📊 Security Audit Setup Validation Report\n');
    console.log('='.repeat(50));

    const summary = {
      total: this.results.length,
      passed: this.results.filter(r => r.status === 'PASS').length,
      failed: this.results.filter(r => r.status === 'FAIL').length,
      warnings: this.results.filter(r => r.status === 'WARNING').length
    };

    console.log(`Total Checks: ${summary.total}`);
    console.log(`✅ Passed: ${summary.passed}`);
    console.log(`❌ Failed: ${summary.failed}`);
    console.log(`⚠️  Warnings: ${summary.warnings}`);

    const failures = this.results.filter(r => r.status === 'FAIL');
    if (failures.length > 0) {
      console.log('\n🚨 Setup Issues (Must Fix):');
      failures.forEach(failure => {
        console.log(`❌ ${failure.component}: ${failure.message}`);
      });
    }

    const warnings = this.results.filter(r => r.status === 'WARNING');
    if (warnings.length > 0) {
      console.log('\n⚠️  Warnings (May Impact Some Tests):');
      warnings.forEach(warning => {
        console.log(`⚠️  ${warning.component}: ${warning.message}`);
      });
    }

    console.log('\n' + '='.repeat(50));
    
    if (failures.length === 0) {
      console.log('✅ Security audit setup is ready!');
      console.log('\nYou can now run the security audit:');
      console.log('  ./run-security-audit.sh (Linux/macOS)');
      console.log('  run-security-audit.bat (Windows)');
      console.log('  npx ts-node run-security-audit.ts (Direct)');
    } else {
      console.log('❌ Security audit setup has issues that need to be resolved.');
      console.log('\nPlease fix the failed checks before running the security audit.');
    }
  }

  /**
   * Run complete validation
   */
  runValidation(): void {
    console.log('🔒 Security Audit Setup Validation\n');
    console.log('This will validate that all security audit components are properly configured.\n');

    this.validateFiles();
    this.validateDependencies();
    this.validateTypeScriptCompilation();
    this.validateEnvironment();
    this.validateKubernetes();

    this.generateReport();

    const failures = this.results.filter(r => r.status === 'FAIL').length;
    process.exit(failures > 0 ? 1 : 0);
  }
}

// Main execution
async function main() {
  const validator = new SecurityAuditValidator();
  validator.runValidation();
}

if (require.main === module) {
  main().catch(console.error);
}

export { SecurityAuditValidator };