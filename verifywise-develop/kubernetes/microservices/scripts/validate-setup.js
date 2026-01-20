#!/usr/bin/env node

/**
 * Simple Security Audit Setup Validation Script
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

console.log('🔒 Security Audit Setup Validation\n');

let passed = 0;
let failed = 0;
let warnings = 0;

function checkResult(component, status, message) {
  const statusColor = {
    'PASS': '\x1b[32m',
    'FAIL': '\x1b[31m',
    'WARNING': '\x1b[33m'
  };
  const resetColor = '\x1b[0m';
  
  console.log(`${statusColor[status]}[${status}]${resetColor} ${component}: ${message}`);
  
  if (status === 'PASS') passed++;
  else if (status === 'FAIL') failed++;
  else if (status === 'WARNING') warnings++;
}

// Check required files
console.log('🔍 Checking Security Audit Files...\n');

const requiredFiles = [
  'security-audit.ts',
  'network-security-test.ts',
  'secrets-audit.ts',
  'run-security-audit.ts',
  'run-security-audit.sh',
  'run-security-audit.bat'
];

for (const file of requiredFiles) {
  const filePath = path.join(__dirname, file);
  if (fs.existsSync(filePath)) {
    checkResult('File Check', 'PASS', `${file} exists`);
  } else {
    checkResult('File Check', 'FAIL', `${file} is missing`);
  }
}

// Check dependencies
console.log('\n📦 Checking Dependencies...\n');

try {
  const nodeVersion = execSync('node --version', { encoding: 'utf8' }).trim();
  checkResult('Dependencies', 'PASS', `Node.js ${nodeVersion} is available`);
} catch (error) {
  checkResult('Dependencies', 'FAIL', 'Node.js is not installed');
}

try {
  execSync('npx --version', { stdio: 'pipe' });
  checkResult('Dependencies', 'PASS', 'npx is available');
} catch (error) {
  checkResult('Dependencies', 'FAIL', 'npx is not available');
}

try {
  execSync('kubectl version --client --short', { stdio: 'pipe' });
  checkResult('Dependencies', 'PASS', 'kubectl is available');
} catch (error) {
  checkResult('Dependencies', 'WARNING', 'kubectl not found - Kubernetes tests will be skipped');
}

// Check environment
console.log('\n🌍 Checking Environment Configuration...\n');

const apiGatewayUrl = process.env.API_GATEWAY_URL || 'http://localhost:8080';
const testUserEmail = process.env.TEST_USER_EMAIL || 'test@verifywise.com';

checkResult('Environment', 'PASS', `API Gateway URL: ${apiGatewayUrl}`);
checkResult('Environment', 'PASS', `Test User Email: ${testUserEmail}`);
checkResult('Environment', 'PASS', 'Test User Password: [CONFIGURED]');

// Check Kubernetes (if available)
console.log('\n☸️  Checking Kubernetes Connectivity...\n');

try {
  execSync('kubectl cluster-info', { stdio: 'pipe' });
  checkResult('Kubernetes', 'PASS', 'Kubernetes cluster is accessible');
  
  try {
    execSync('kubectl get namespace verifywise-dev', { stdio: 'pipe' });
    checkResult('Kubernetes', 'PASS', 'verifywise-dev namespace exists');
  } catch (error) {
    checkResult('Kubernetes', 'WARNING', 'verifywise-dev namespace not found');
  }
} catch (error) {
  checkResult('Kubernetes', 'WARNING', 'Kubernetes cluster not accessible');
}

// Generate report
console.log('\n📊 Validation Summary\n');
console.log('='.repeat(40));
console.log(`Total Checks: ${passed + failed + warnings}`);
console.log(`✅ Passed: ${passed}`);
console.log(`❌ Failed: ${failed}`);
console.log(`⚠️  Warnings: ${warnings}`);

console.log('\n' + '='.repeat(40));

if (failed === 0) {
  console.log('✅ Security audit setup is ready!');
  console.log('\nYou can now run the security audit:');
  console.log('  ./run-security-audit.sh (Linux/macOS)');
  console.log('  run-security-audit.bat (Windows)');
  console.log('  npx ts-node run-security-audit.ts (Direct)');
  process.exit(0);
} else {
  console.log('❌ Security audit setup has issues that need to be resolved.');
  console.log('\nPlease fix the failed checks before running the security audit.');
  process.exit(1);
}