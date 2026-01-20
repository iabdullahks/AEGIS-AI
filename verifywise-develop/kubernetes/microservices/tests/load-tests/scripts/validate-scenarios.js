#!/usr/bin/env node

/**
 * Load Test Scenario Validation Script
 * Validates load test scenarios for syntax and configuration correctness
 */

const fs = require('fs');
const path = require('path');

class ScenarioValidator {
  constructor() {
    this.results = {
      totalScenarios: 0,
      validScenarios: 0,
      invalidScenarios: 0,
      issues: [],
      recommendations: []
    };
  }

  async validate() {
    console.log('🔍 Validating load test scenarios...');
    
    try {
      await this.validateScenarios();
      await this.validateConfiguration();
      await this.validateScripts();
      
      this.generateReport();
      return this.results;
    } catch (error) {
      console.error('❌ Validation failed:', error.message);
      throw error;
    }
  }

  async validateScenarios() {
    const scenariosDir = 'scenarios';
    
    if (!fs.existsSync(scenariosDir)) {
      throw new Error('Scenarios directory not found');
    }

    const scenarioFiles = fs.readdirSync(scenariosDir)
      .filter(file => file.endsWith('.js'));

    console.log(`📁 Found ${scenarioFiles.length} scenario files`);
    this.results.totalScenarios = scenarioFiles.length;

    for (const file of scenarioFiles) {
      const filePath = path.join(scenariosDir, file);
      await this.validateScenarioFile(filePath, file);
    }
  }

  async validateScenarioFile(filePath, fileName) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      
      // Basic syntax validation
      this.validateJavaScriptSyntax(content, fileName);
      
      // k6 specific validation
      this.validateK6Structure(content, fileName);
      
      // Performance threshold validation
      this.validateThresholds(content, fileName);
      
      // Import validation
      this.validateImports(content, fileName);
      
      console.log(`✅ ${fileName}: Valid`);
      this.results.validScenarios++;
      
    } catch (error) {
      console.log(`❌ ${fileName}: ${error.message}`);
      this.results.invalidScenarios++;
      this.results.issues.push({
        file: fileName,
        type: 'syntax_error',
        message: error.message
      });
    }
  }

  validateJavaScriptSyntax(content, fileName) {
    // Basic syntax checks
    const requiredPatterns = [
      { pattern: /export\s+const\s+options\s*=/, message: 'Missing export const options' },
      { pattern: /export\s+default\s+function/, message: 'Missing export default function' }
    ];

    requiredPatterns.forEach(({ pattern, message }) => {
      if (!pattern.test(content)) {
        throw new Error(`${message} in ${fileName}`);
      }
    });

    // Check for common syntax issues
    const syntaxIssues = [
      { pattern: /console\.log\(/g, message: 'Consider using k6 logging instead of console.log' },
      { pattern: /setTimeout\(/g, message: 'Use k6 sleep() instead of setTimeout' },
      { pattern: /setInterval\(/g, message: 'Use k6 sleep() in loops instead of setInterval' }
    ];

    syntaxIssues.forEach(({ pattern, message }) => {
      if (pattern.test(content)) {
        this.results.issues.push({
          file: fileName,
          type: 'best_practice',
          message: message
        });
      }
    });
  }

  validateK6Structure(content, fileName) {
    // Check for required k6 imports
    const requiredImports = [
      'http',
      'check',
      'sleep'
    ];

    requiredImports.forEach(importName => {
      const importPattern = new RegExp(`import.*${importName}.*from\\s+['"]k6`, 'i');
      if (!importPattern.test(content)) {
        this.results.issues.push({
          file: fileName,
          type: 'missing_import',
          message: `Missing k6 import: ${importName}`
        });
      }
    });

    // Check for proper options structure
    if (content.includes('export const options')) {
      // Validate stages or VUs configuration
      if (!content.includes('stages') && !content.includes('vus')) {
        this.results.issues.push({
          file: fileName,
          type: 'configuration',
          message: 'Missing load configuration (stages or vus)'
        });
      }

      // Check for thresholds
      if (!content.includes('thresholds')) {
        this.results.issues.push({
          file: fileName,
          type: 'configuration',
          message: 'Missing performance thresholds'
        });
      }
    }

    // Check for proper default function structure
    if (content.includes('export default function')) {
      if (!content.includes('sleep(')) {
        this.results.issues.push({
          file: fileName,
          type: 'performance',
          message: 'Missing sleep() calls - may cause excessive load'
        });
      }
    }
  }

  validateThresholds(content, fileName) {
    if (!content.includes('thresholds')) return;

    // Extract thresholds section
    const thresholdsMatch = content.match(/thresholds:\s*{([^}]+)}/s);
    if (!thresholdsMatch) return;

    const thresholdsContent = thresholdsMatch[1];

    // Check for essential thresholds
    const essentialThresholds = [
      'http_req_duration',
      'http_req_failed'
    ];

    essentialThresholds.forEach(threshold => {
      if (!thresholdsContent.includes(threshold)) {
        this.results.issues.push({
          file: fileName,
          type: 'threshold',
          message: `Missing essential threshold: ${threshold}`
        });
      }
    });

    // Validate threshold values
    const durationThresholds = thresholdsContent.match(/http_req_duration.*?p\(95\)<(\d+)/);
    if (durationThresholds) {
      const p95Threshold = parseInt(durationThresholds[1]);
      if (p95Threshold > 10000) {
        this.results.issues.push({
          file: fileName,
          type: 'threshold',
          message: 'P95 response time threshold too high (>10s)'
        });
      }
    }

    const errorThresholds = thresholdsContent.match(/http_req_failed.*?rate<([\d.]+)/);
    if (errorThresholds) {
      const errorRate = parseFloat(errorThresholds[1]);
      if (errorRate > 0.2) {
        this.results.issues.push({
          file: fileName,
          type: 'threshold',
          message: 'Error rate threshold too high (>20%)'
        });
      }
    }
  }

  validateImports(content, fileName) {
    // Check for config import
    if (!content.includes('from \'../config/test-config.js\'')) {
      this.results.issues.push({
        file: fileName,
        type: 'import',
        message: 'Missing import from test-config.js'
      });
    }

    // Check for proper config usage
    const configUsagePatterns = [
      'getBaseUrl()',
      'createAuthHeaders(',
      'generateTestData()'
    ];

    configUsagePatterns.forEach(pattern => {
      if (content.includes('test-config.js') && !content.includes(pattern)) {
        this.results.recommendations.push({
          file: fileName,
          type: 'optimization',
          message: `Consider using ${pattern} from config`
        });
      }
    });
  }

  async validateConfiguration() {
    console.log('🔧 Validating configuration files...');
    
    const configFile = 'config/test-config.js';
    
    if (!fs.existsSync(configFile)) {
      this.results.issues.push({
        file: 'config',
        type: 'missing_file',
        message: 'test-config.js not found'
      });
      return;
    }

    const configContent = fs.readFileSync(configFile, 'utf8');
    
    // Validate configuration structure
    const requiredConfigSections = [
      'baseUrls',
      'testUsers',
      'thresholds'
    ];

    requiredConfigSections.forEach(section => {
      if (!configContent.includes(section)) {
        this.results.issues.push({
          file: 'config',
          type: 'configuration',
          message: `Missing configuration section: ${section}`
        });
      }
    });

    // Validate environment configurations
    const environments = ['development', 'staging', 'production'];
    environments.forEach(env => {
      if (!configContent.includes(env)) {
        this.results.issues.push({
          file: 'config',
          type: 'configuration',
          message: `Missing environment configuration: ${env}`
        });
      }
    });

    console.log('✅ Configuration validation completed');
  }

  async validateScripts() {
    console.log('📜 Validating utility scripts...');
    
    const scriptFiles = [
      'scripts/run-load-tests.sh',
      'scripts/run-load-tests.bat',
      'scripts/analyze-results.js',
      'scripts/performance-analysis.js'
    ];

    scriptFiles.forEach(scriptFile => {
      if (fs.existsSync(scriptFile)) {
        console.log(`✅ ${scriptFile}: Found`);
        
        // Basic validation for shell scripts
        if (scriptFile.endsWith('.sh')) {
          const content = fs.readFileSync(scriptFile, 'utf8');
          if (!content.includes('#!/bin/bash')) {
            this.results.issues.push({
              file: scriptFile,
              type: 'script',
              message: 'Missing shebang line'
            });
          }
        }
        
        // Basic validation for Node.js scripts
        if (scriptFile.endsWith('.js')) {
          const content = fs.readFileSync(scriptFile, 'utf8');
          if (content.includes('require.main === module')) {
            console.log(`  ✅ ${scriptFile}: CLI support detected`);
          }
        }
      } else {
        this.results.issues.push({
          file: scriptFile,
          type: 'missing_file',
          message: 'Script file not found'
        });
      }
    });

    console.log('✅ Script validation completed');
  }

  generateReport() {
    console.log('\n📋 LOAD TEST VALIDATION REPORT');
    console.log('===============================');
    
    // Summary
    console.log(`\n📊 SUMMARY:`);
    console.log(`Total Scenarios: ${this.results.totalScenarios}`);
    console.log(`Valid Scenarios: ${this.results.validScenarios}`);
    console.log(`Invalid Scenarios: ${this.results.invalidScenarios}`);
    console.log(`Issues Found: ${this.results.issues.length}`);
    console.log(`Recommendations: ${this.results.recommendations.length}`);
    
    // Issues
    if (this.results.issues.length > 0) {
      console.log(`\n🚨 ISSUES FOUND:`);
      
      const issuesByType = this.groupBy(this.results.issues, 'type');
      
      Object.entries(issuesByType).forEach(([type, issues]) => {
        console.log(`\n${type.toUpperCase()}:`);
        issues.forEach((issue, index) => {
          console.log(`  ${index + 1}. ${issue.file}: ${issue.message}`);
        });
      });
    }
    
    // Recommendations
    if (this.results.recommendations.length > 0) {
      console.log(`\n💡 RECOMMENDATIONS:`);
      this.results.recommendations.forEach((rec, index) => {
        console.log(`  ${index + 1}. ${rec.file}: ${rec.message}`);
      });
    }
    
    // Overall status
    const overallStatus = this.results.invalidScenarios === 0 && 
                         this.results.issues.filter(i => i.type !== 'best_practice').length === 0;
    
    if (overallStatus) {
      console.log(`\n✅ VALIDATION PASSED`);
      console.log('All load test scenarios are valid and ready for execution.');
    } else {
      console.log(`\n❌ VALIDATION FAILED`);
      console.log('Please fix the issues above before running load tests.');
    }
    
    // Next steps
    console.log(`\n📋 NEXT STEPS:`);
    if (overallStatus) {
      console.log('1. Install k6: https://k6.io/docs/getting-started/installation/');
      console.log('2. Ensure target system is running');
      console.log('3. Run quick test: ./scripts/quick-test.sh');
      console.log('4. Run full load tests: ./scripts/run-load-tests.sh');
    } else {
      console.log('1. Fix validation issues listed above');
      console.log('2. Re-run validation: node scripts/validate-scenarios.js');
      console.log('3. Proceed with load testing once validation passes');
    }
  }

  groupBy(array, key) {
    return array.reduce((result, item) => {
      const group = item[key];
      if (!result[group]) {
        result[group] = [];
      }
      result[group].push(item);
      return result;
    }, {});
  }

  saveValidationReport(outputFile) {
    const reportData = {
      timestamp: new Date().toISOString(),
      summary: {
        totalScenarios: this.results.totalScenarios,
        validScenarios: this.results.validScenarios,
        invalidScenarios: this.results.invalidScenarios,
        totalIssues: this.results.issues.length,
        totalRecommendations: this.results.recommendations.length
      },
      issues: this.results.issues,
      recommendations: this.results.recommendations,
      status: this.results.invalidScenarios === 0 ? 'passed' : 'failed'
    };

    fs.writeFileSync(outputFile, JSON.stringify(reportData, null, 2));
    console.log(`💾 Validation report saved to: ${outputFile}`);
  }
}

// CLI usage
if (require.main === module) {
  const outputFile = process.argv[2] || 'validation_report.json';
  
  const validator = new ScenarioValidator();
  validator.validate()
    .then(() => {
      validator.saveValidationReport(outputFile);
      
      const passed = validator.results.invalidScenarios === 0;
      process.exit(passed ? 0 : 1);
    })
    .catch(error => {
      console.error('❌ Validation failed:', error);
      process.exit(1);
    });
}

module.exports = ScenarioValidator;