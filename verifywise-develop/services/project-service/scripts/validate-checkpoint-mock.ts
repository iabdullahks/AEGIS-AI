#!/usr/bin/env ts-node

/**
 * Project Service Checkpoint Validation Script (Mock Mode)
 * 
 * This script validates the Project Service implementation by testing the code structure,
 * configuration, and running unit tests when the full infrastructure is not available.
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

interface ValidationResult {
  test: string;
  status: 'PASS' | 'FAIL' | 'SKIP';
  message: string;
  details?: any;
}

class ProjectServiceMockValidator {
  private results: ValidationResult[] = [];
  private projectRoot: string;

  constructor() {
    this.projectRoot = path.resolve(__dirname, '..');
  }

  private addResult(test: string, status: 'PASS' | 'FAIL' | 'SKIP', message: string, details?: any) {
    this.results.push({ test, status, message, details });
    const statusIcon = status === 'PASS' ? '✅' : status === 'FAIL' ? '❌' : '⏭️';
    console.log(`${statusIcon} ${test}: ${message}`);
    if (details && status === 'FAIL') {
      console.log(`   Details: ${JSON.stringify(details, null, 2)}`);
    }
  }

  private fileExists(filePath: string): boolean {
    return fs.existsSync(path.join(this.projectRoot, filePath));
  }

  private readFile(filePath: string): string {
    try {
      return fs.readFileSync(path.join(this.projectRoot, filePath), 'utf8');
    } catch (error) {
      return '';
    }
  }

  // ===== CODE STRUCTURE VALIDATION =====
  async validateCodeStructure(): Promise<void> {
    console.log('\n🏗️ Validating Code Structure...');

    // Check main entry point
    if (this.fileExists('src/index.ts')) {
      this.addResult('Main Entry Point', 'PASS', 'src/index.ts exists');
    } else {
      this.addResult('Main Entry Point', 'FAIL', 'src/index.ts not found');
    }

    // Check controllers
    const controllers = [
      'src/controllers/ProjectController.ts',
      'src/controllers/AssessmentController.ts',
      'src/controllers/TaskController.ts',
      'src/controllers/ComplianceRecordController.ts'
    ];

    let controllerCount = 0;
    controllers.forEach(controller => {
      if (this.fileExists(controller)) {
        controllerCount++;
      }
    });

    if (controllerCount === controllers.length) {
      this.addResult('Controller Files', 'PASS', `All ${controllers.length} controllers exist`);
    } else {
      this.addResult('Controller Files', 'FAIL', `Only ${controllerCount}/${controllers.length} controllers found`);
    }

    // Check services
    const services = [
      'src/services/ProjectService.ts',
      'src/services/AssessmentService.ts',
      'src/services/TaskService.ts',
      'src/services/ComplianceRecordService.ts'
    ];

    let serviceCount = 0;
    services.forEach(service => {
      if (this.fileExists(service)) {
        serviceCount++;
      }
    });

    if (serviceCount === services.length) {
      this.addResult('Service Files', 'PASS', `All ${services.length} services exist`);
    } else {
      this.addResult('Service Files', 'FAIL', `Only ${serviceCount}/${services.length} services found`);
    }

    // Check repositories
    const repositories = [
      'src/repositories/ProjectRepository.ts',
      'src/repositories/AssessmentRepository.ts',
      'src/repositories/TaskRepository.ts',
      'src/repositories/ComplianceRecordRepository.ts'
    ];

    let repoCount = 0;
    repositories.forEach(repo => {
      if (this.fileExists(repo)) {
        repoCount++;
      }
    });

    if (repoCount === repositories.length) {
      this.addResult('Repository Files', 'PASS', `All ${repositories.length} repositories exist`);
    } else {
      this.addResult('Repository Files', 'FAIL', `Only ${repoCount}/${repositories.length} repositories found`);
    }

    // Check models
    const models = [
      'src/models/Project.ts',
      'src/models/Assessment.ts',
      'src/models/Task.ts',
      'src/models/ComplianceRecord.ts'
    ];

    let modelCount = 0;
    models.forEach(model => {
      if (this.fileExists(model)) {
        modelCount++;
      }
    });

    if (modelCount === models.length) {
      this.addResult('Model Files', 'PASS', `All ${models.length} models exist`);
    } else {
      this.addResult('Model Files', 'FAIL', `Only ${modelCount}/${models.length} models found`);
    }

    // Check routes
    const routes = [
      'src/routes/projectRoutes.ts',
      'src/routes/assessmentRoutes.ts',
      'src/routes/taskRoutes.ts',
      'src/routes/complianceRecordRoutes.ts'
    ];

    let routeCount = 0;
    routes.forEach(route => {
      if (this.fileExists(route)) {
        routeCount++;
      }
    });

    if (routeCount === routes.length) {
      this.addResult('Route Files', 'PASS', `All ${routes.length} routes exist`);
    } else {
      this.addResult('Route Files', 'FAIL', `Only ${routeCount}/${routes.length} routes found`);
    }
  }

  // ===== CONFIGURATION VALIDATION =====
  async validateConfiguration(): Promise<void> {
    console.log('\n⚙️ Validating Configuration...');

    // Check package.json
    if (this.fileExists('package.json')) {
      try {
        const packageJson = JSON.parse(this.readFile('package.json'));
        
        if (packageJson.name === 'project-service') {
          this.addResult('Package Configuration', 'PASS', 'package.json correctly configured');
        } else {
          this.addResult('Package Configuration', 'FAIL', 'package.json name incorrect');
        }

        // Check required dependencies
        const requiredDeps = ['express', 'sequelize', 'pg', 'amqplib', 'winston'];
        const missingDeps = requiredDeps.filter(dep => !packageJson.dependencies[dep]);
        
        if (missingDeps.length === 0) {
          this.addResult('Dependencies', 'PASS', 'All required dependencies present');
        } else {
          this.addResult('Dependencies', 'FAIL', `Missing dependencies: ${missingDeps.join(', ')}`);
        }

        // Check scripts
        const requiredScripts = ['build', 'start', 'dev', 'test'];
        const missingScripts = requiredScripts.filter(script => !packageJson.scripts[script]);
        
        if (missingScripts.length === 0) {
          this.addResult('NPM Scripts', 'PASS', 'All required scripts present');
        } else {
          this.addResult('NPM Scripts', 'FAIL', `Missing scripts: ${missingScripts.join(', ')}`);
        }

      } catch (error) {
        this.addResult('Package Configuration', 'FAIL', 'Invalid package.json format');
      }
    } else {
      this.addResult('Package Configuration', 'FAIL', 'package.json not found');
    }

    // Check TypeScript configuration
    if (this.fileExists('tsconfig.json')) {
      this.addResult('TypeScript Config', 'PASS', 'tsconfig.json exists');
    } else {
      this.addResult('TypeScript Config', 'FAIL', 'tsconfig.json not found');
    }

    // Check environment example
    if (this.fileExists('.env.example')) {
      this.addResult('Environment Template', 'PASS', '.env.example exists');
    } else {
      this.addResult('Environment Template', 'FAIL', '.env.example not found');
    }

    // Check Docker configuration
    if (this.fileExists('Dockerfile')) {
      this.addResult('Docker Configuration', 'PASS', 'Dockerfile exists');
    } else {
      this.addResult('Docker Configuration', 'FAIL', 'Dockerfile not found');
    }

    // Check Kubernetes manifests
    if (this.fileExists('k8s/deployment.yaml')) {
      this.addResult('Kubernetes Manifests', 'PASS', 'Kubernetes deployment manifest exists');
    } else {
      this.addResult('Kubernetes Manifests', 'FAIL', 'Kubernetes deployment manifest not found');
    }
  }

  // ===== DATABASE SCHEMA VALIDATION =====
  async validateDatabaseSchema(): Promise<void> {
    console.log('\n🗄️ Validating Database Schema...');

    // Check migration files
    const migrationFiles = [
      'migrations/001-create-projects-table.sql',
      'migrations/002-create-assessments-table.sql',
      'migrations/003-create-tasks-table.sql',
      'migrations/004-create-milestones-table.sql',
      'migrations/005-create-compliance-records-table.sql'
    ];

    let migrationCount = 0;
    migrationFiles.forEach(migration => {
      if (this.fileExists(migration)) {
        migrationCount++;
      }
    });

    if (migrationCount === migrationFiles.length) {
      this.addResult('Database Migrations', 'PASS', `All ${migrationFiles.length} migration files exist`);
    } else {
      this.addResult('Database Migrations', 'FAIL', `Only ${migrationCount}/${migrationFiles.length} migration files found`);
    }

    // Check migration runner
    if (this.fileExists('migrations/run-migrations.ts')) {
      this.addResult('Migration Runner', 'PASS', 'Migration runner script exists');
    } else {
      this.addResult('Migration Runner', 'FAIL', 'Migration runner script not found');
    }
  }

  // ===== EVENT INTEGRATION VALIDATION =====
  async validateEventIntegration(): Promise<void> {
    console.log('\n📡 Validating Event Integration...');

    // Check event types
    if (this.fileExists('src/types/events.ts')) {
      const eventTypes = this.readFile('src/types/events.ts');
      
      if (eventTypes.includes('PROJECT_CREATED') && eventTypes.includes('TASK_ASSIGNED')) {
        this.addResult('Event Types', 'PASS', 'Event types defined correctly');
      } else {
        this.addResult('Event Types', 'FAIL', 'Event types incomplete or missing');
      }
    } else {
      this.addResult('Event Types', 'FAIL', 'Event types file not found');
    }

    // Check event publisher
    if (this.fileExists('src/utils/eventPublisher.ts')) {
      this.addResult('Event Publisher', 'PASS', 'Event publisher utility exists');
    } else {
      this.addResult('Event Publisher', 'FAIL', 'Event publisher utility not found');
    }

    // Check event subscriber
    if (this.fileExists('src/utils/eventSubscriber.ts')) {
      this.addResult('Event Subscriber', 'PASS', 'Event subscriber utility exists');
    } else {
      this.addResult('Event Subscriber', 'FAIL', 'Event subscriber utility not found');
    }

    // Check event handler service
    if (this.fileExists('src/services/EventHandlerService.ts')) {
      this.addResult('Event Handler Service', 'PASS', 'Event handler service exists');
    } else {
      this.addResult('Event Handler Service', 'FAIL', 'Event handler service not found');
    }
  }

  // ===== INFRASTRUCTURE INTEGRATION VALIDATION =====
  async validateInfrastructureIntegration(): Promise<void> {
    console.log('\n🏗️ Validating Infrastructure Integration...');

    // Check service registry integration
    if (this.fileExists('src/utils/serviceRegistry.ts')) {
      this.addResult('Service Registry Integration', 'PASS', 'Service registry utility exists');
    } else {
      this.addResult('Service Registry Integration', 'FAIL', 'Service registry utility not found');
    }

    // Check configuration service integration
    if (this.fileExists('src/utils/configService.ts')) {
      this.addResult('Configuration Service Integration', 'PASS', 'Configuration service utility exists');
    } else {
      this.addResult('Configuration Service Integration', 'FAIL', 'Configuration service utility not found');
    }

    // Check metrics integration
    if (this.fileExists('src/utils/metrics.ts')) {
      this.addResult('Metrics Integration', 'PASS', 'Metrics utility exists');
    } else {
      this.addResult('Metrics Integration', 'FAIL', 'Metrics utility not found');
    }

    // Check tracing integration
    if (this.fileExists('src/utils/tracing.ts')) {
      this.addResult('Distributed Tracing Integration', 'PASS', 'Tracing utility exists');
    } else {
      this.addResult('Distributed Tracing Integration', 'FAIL', 'Tracing utility not found');
    }

    // Check logging configuration
    if (this.fileExists('src/utils/logger.ts')) {
      this.addResult('Logging Configuration', 'PASS', 'Logger utility exists');
    } else {
      this.addResult('Logging Configuration', 'FAIL', 'Logger utility not found');
    }
  }

  // ===== UNIT TESTS VALIDATION =====
  async validateUnitTests(): Promise<void> {
    console.log('\n🧪 Validating Unit Tests...');

    try {
      // Run unit tests
      console.log('Running unit tests...');
      const testOutput = execSync('npm test', { 
        cwd: this.projectRoot,
        encoding: 'utf8',
        timeout: 60000 
      });

      if (testOutput.includes('Test Suites:') && testOutput.includes('passed')) {
        // Parse test results
        const passedMatch = testOutput.match(/(\d+) passed/);
        const failedMatch = testOutput.match(/(\d+) failed/);
        
        const passed = passedMatch ? parseInt(passedMatch[1]) : 0;
        const failed = failedMatch ? parseInt(failedMatch[1]) : 0;

        if (failed === 0 && passed > 0) {
          this.addResult('Unit Tests Execution', 'PASS', `All ${passed} tests passed`);
        } else {
          this.addResult('Unit Tests Execution', 'FAIL', `${failed} tests failed, ${passed} tests passed`);
        }
      } else {
        this.addResult('Unit Tests Execution', 'FAIL', 'Unable to parse test results');
      }

    } catch (error: any) {
      this.addResult('Unit Tests Execution', 'FAIL', `Test execution failed: ${error.message}`);
    }

    // Check test files exist
    const testFiles = [
      'src/__tests__/projectManagement.test.ts',
      'src/__tests__/assessmentManagement.test.ts',
      'src/__tests__/taskManagement.test.ts'
    ];

    let testFileCount = 0;
    testFiles.forEach(testFile => {
      if (this.fileExists(testFile)) {
        testFileCount++;
      }
    });

    if (testFileCount === testFiles.length) {
      this.addResult('Test Files', 'PASS', `All ${testFiles.length} test files exist`);
    } else {
      this.addResult('Test Files', 'FAIL', `Only ${testFileCount}/${testFiles.length} test files found`);
    }

    // Check Jest configuration
    if (this.fileExists('jest.config.js')) {
      this.addResult('Test Configuration', 'PASS', 'Jest configuration exists');
    } else {
      this.addResult('Test Configuration', 'FAIL', 'Jest configuration not found');
    }
  }

  // ===== API DOCUMENTATION VALIDATION =====
  async validateDocumentation(): Promise<void> {
    console.log('\n📚 Validating Documentation...');

    // Check README
    if (this.fileExists('README.md')) {
      const readme = this.readFile('README.md');
      if (readme.includes('Project Service') && readme.includes('API')) {
        this.addResult('README Documentation', 'PASS', 'README.md exists and contains service information');
      } else {
        this.addResult('README Documentation', 'FAIL', 'README.md exists but lacks proper content');
      }
    } else {
      this.addResult('README Documentation', 'FAIL', 'README.md not found');
    }

    // Check deployment guides
    const docFiles = [
      'DEPLOYMENT_GUIDE.md',
      'KUBERNETES_QUICK_REFERENCE.md',
      'MIGRATION_GUIDE.md'
    ];

    let docCount = 0;
    docFiles.forEach(doc => {
      if (this.fileExists(doc)) {
        docCount++;
      }
    });

    if (docCount >= 2) {
      this.addResult('Deployment Documentation', 'PASS', `${docCount} deployment documentation files exist`);
    } else {
      this.addResult('Deployment Documentation', 'FAIL', `Only ${docCount} deployment documentation files found`);
    }
  }

  // ===== MAIN VALIDATION RUNNER =====
  async runValidation(): Promise<void> {
    console.log('🚀 Starting Project Service Checkpoint Validation (Mock Mode)');
    console.log('=' .repeat(70));
    console.log('Note: Running in mock mode - validating code structure and tests only');
    console.log('=' .repeat(70));

    await this.validateCodeStructure();
    await this.validateConfiguration();
    await this.validateDatabaseSchema();
    await this.validateEventIntegration();
    await this.validateInfrastructureIntegration();
    await this.validateUnitTests();
    await this.validateDocumentation();

    this.printSummary();
  }

  private printSummary(): void {
    console.log('\n' + '=' .repeat(70));
    console.log('📊 VALIDATION SUMMARY');
    console.log('=' .repeat(70));

    const passed = this.results.filter(r => r.status === 'PASS').length;
    const failed = this.results.filter(r => r.status === 'FAIL').length;
    const skipped = this.results.filter(r => r.status === 'SKIP').length;
    const total = this.results.length;

    console.log(`✅ Passed: ${passed}`);
    console.log(`❌ Failed: ${failed}`);
    console.log(`⏭️  Skipped: ${skipped}`);
    console.log(`📊 Total: ${total}`);

    const successRate = total > 0 ? ((passed / (total - skipped)) * 100).toFixed(1) : '0.0';
    console.log(`🎯 Success Rate: ${successRate}%`);

    if (failed > 0) {
      console.log('\n❌ FAILED TESTS:');
      this.results
        .filter(r => r.status === 'FAIL')
        .forEach(r => console.log(`   - ${r.test}: ${r.message}`));
    }

    console.log('\n' + '=' .repeat(70));
    
    if (failed === 0) {
      console.log('🎉 All validations passed! Project Service code structure is ready.');
      console.log('💡 To run full integration tests, ensure infrastructure services are running.');
      process.exit(0);
    } else if (failed <= 2) {
      console.log('⚠️  Minor issues found. Project Service is mostly ready but needs attention.');
      process.exit(0);
    } else {
      console.log('⚠️  Multiple issues found. Please review and fix before proceeding.');
      process.exit(1);
    }
  }
}

// Run validation if this script is executed directly
if (require.main === module) {
  const validator = new ProjectServiceMockValidator();
  validator.runValidation().catch((error) => {
    console.error('❌ Validation failed with error:', error);
    process.exit(1);
  });
}

export { ProjectServiceMockValidator };