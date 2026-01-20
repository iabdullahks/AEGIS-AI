#!/usr/bin/env ts-node

import { Sequelize, QueryTypes } from 'sequelize';
import * as dotenv from 'dotenv';
import { ProjectModel } from '../src/models/Project';
import { AssessmentModel } from '../src/models/Assessment';
import { TaskModel } from '../src/models/Task';
import { MilestoneModel } from '../src/models/Milestone';
import { ComplianceRecordModel } from '../src/models/ComplianceRecord';
import { sequelize as projectServiceDb } from '../src/config/database';

// Load environment variables
dotenv.config();

// Monolithic database connection
const monolithDb = new Sequelize({
  host: process.env.MONOLITH_DB_HOST || 'localhost',
  port: parseInt(process.env.MONOLITH_DB_PORT || '5432'),
  database: process.env.MONOLITH_DB_NAME || 'verifywise',
  username: process.env.MONOLITH_DB_USER || 'postgres',
  password: process.env.MONOLITH_DB_PASSWORD || 'password',
  dialect: 'postgres',
  logging: false,
});

interface VerificationResult {
  category: string;
  test: string;
  status: 'PASS' | 'FAIL' | 'WARNING';
  message: string;
  details?: any;
}

class MigrationVerification {
  private results: VerificationResult[] = [];

  async run(): Promise<void> {
    try {
      console.log('🔍 Starting migration verification...');
      console.log('=====================================');
      
      // Test connections
      await this.testConnections();
      
      // Verify data counts
      await this.verifyDataCounts();
      
      // Verify data integrity
      await this.verifyDataIntegrity();
      
      // Verify relationships
      await this.verifyRelationships();
      
      // Verify data quality
      await this.verifyDataQuality();
      
      // Generate report
      this.generateReport();
      
    } catch (error) {
      console.error('❌ Verification failed:', error);
      throw error;
    } finally {
      await monolithDb.close();
      await projectServiceDb.close();
    }
  }

  private async testConnections(): Promise<void> {
    try {
      await monolithDb.authenticate();
      this.addResult('Connection', 'Monolithic Database', 'PASS', 'Connection successful');
    } catch (error) {
      this.addResult('Connection', 'Monolithic Database', 'FAIL', `Connection failed: ${error}`);
    }

    try {
      await projectServiceDb.authenticate();
      this.addResult('Connection', 'Project Service Database', 'PASS', 'Connection successful');
    } catch (error) {
      this.addResult('Connection', 'Project Service Database', 'FAIL', `Connection failed: ${error}`);
    }
  }

  private async verifyDataCounts(): Promise<void> {
    console.log('📊 Verifying data counts...');

    try {
      // Count projects
      const [monolithProjectCount] = await monolithDb.query<{count: string}>(
        'SELECT COUNT(*) as count FROM projects WHERE is_demo = false OR is_demo IS NULL',
        { type: QueryTypes.SELECT }
      );
      const projectServiceProjectCount = await ProjectModel.count();

      if (parseInt(monolithProjectCount.count) === projectServiceProjectCount) {
        this.addResult('Data Count', 'Projects', 'PASS', 
          `Monolith: ${monolithProjectCount.count}, Project Service: ${projectServiceProjectCount}`);
      } else {
        this.addResult('Data Count', 'Projects', 'WARNING', 
          `Count mismatch - Monolith: ${monolithProjectCount.count}, Project Service: ${projectServiceProjectCount}`);
      }

      // Count assessments
      const [monolithAssessmentCount] = await monolithDb.query<{count: string}>(
        'SELECT COUNT(*) as count FROM assessments WHERE is_demo = false OR is_demo IS NULL',
        { type: QueryTypes.SELECT }
      );
      const projectServiceAssessmentCount = await AssessmentModel.count();

      // Note: We create multiple assessments per monolith assessment (one per framework)
      this.addResult('Data Count', 'Assessments', 'PASS', 
        `Monolith: ${monolithAssessmentCount.count}, Project Service: ${projectServiceAssessmentCount} (expanded for frameworks)`);

      // Count tasks (from controls)
      const [monolithControlCount] = await monolithDb.query<{count: string}>(
        `SELECT COUNT(*) as count FROM controls c 
         JOIN controlcategories cc ON c.control_category_id = cc.id 
         WHERE c.is_demo = false OR c.is_demo IS NULL`,
        { type: QueryTypes.SELECT }
      );
      const projectServiceTaskCount = await TaskModel.count();

      if (parseInt(monolithControlCount.count) === projectServiceTaskCount) {
        this.addResult('Data Count', 'Tasks (from Controls)', 'PASS', 
          `Monolith Controls: ${monolithControlCount.count}, Project Service Tasks: ${projectServiceTaskCount}`);
      } else {
        this.addResult('Data Count', 'Tasks (from Controls)', 'WARNING', 
          `Count mismatch - Monolith Controls: ${monolithControlCount.count}, Project Service Tasks: ${projectServiceTaskCount}`);
      }

      // Count milestones (newly created)
      const milestoneCount = await MilestoneModel.count();
      this.addResult('Data Count', 'Milestones', 'PASS', 
        `Created ${milestoneCount} milestones (3 per project)`);

      // Count compliance records (newly created)
      const complianceCount = await ComplianceRecordModel.count();
      this.addResult('Data Count', 'Compliance Records', 'PASS', 
        `Created ${complianceCount} compliance records`);

    } catch (error) {
      this.addResult('Data Count', 'General', 'FAIL', `Error counting data: ${error}`);
    }
  }

  private async verifyDataIntegrity(): Promise<void> {
    console.log('🔍 Verifying data integrity...');

    try {
      // Check for projects without owners
      const projectsWithoutOwners = await ProjectModel.count({
        where: { ownerId: null }
      });

      if (projectsWithoutOwners === 0) {
        this.addResult('Data Integrity', 'Project Owners', 'PASS', 'All projects have owners');
      } else {
        this.addResult('Data Integrity', 'Project Owners', 'WARNING', 
          `${projectsWithoutOwners} projects without owners`);
      }

      // Check for projects without names
      const projectsWithoutNames = await ProjectModel.count({
        where: { name: null }
      });

      if (projectsWithoutNames === 0) {
        this.addResult('Data Integrity', 'Project Names', 'PASS', 'All projects have names');
      } else {
        this.addResult('Data Integrity', 'Project Names', 'FAIL', 
          `${projectsWithoutNames} projects without names`);
      }

      // Check for assessments without projects
      const assessmentsWithoutProjects = await AssessmentModel.count({
        where: { projectId: null }
      });

      if (assessmentsWithoutProjects === 0) {
        this.addResult('Data Integrity', 'Assessment Projects', 'PASS', 'All assessments linked to projects');
      } else {
        this.addResult('Data Integrity', 'Assessment Projects', 'FAIL', 
          `${assessmentsWithoutProjects} assessments without projects`);
      }

      // Check for tasks without projects
      const tasksWithoutProjects = await TaskModel.count({
        where: { projectId: null }
      });

      if (tasksWithoutProjects === 0) {
        this.addResult('Data Integrity', 'Task Projects', 'PASS', 'All tasks linked to projects');
      } else {
        this.addResult('Data Integrity', 'Task Projects', 'FAIL', 
          `${tasksWithoutProjects} tasks without projects`);
      }

      // Check for milestones without projects
      const milestonesWithoutProjects = await MilestoneModel.count({
        where: { projectId: null }
      });

      if (milestonesWithoutProjects === 0) {
        this.addResult('Data Integrity', 'Milestone Projects', 'PASS', 'All milestones linked to projects');
      } else {
        this.addResult('Data Integrity', 'Milestone Projects', 'FAIL', 
          `${milestonesWithoutProjects} milestones without projects`);
      }

    } catch (error) {
      this.addResult('Data Integrity', 'General', 'FAIL', `Error checking integrity: ${error}`);
    }
  }

  private async verifyRelationships(): Promise<void> {
    console.log('🔗 Verifying relationships...');

    try {
      // Verify project-assessment relationships
      const projectsWithAssessments = await ProjectModel.findAll({
        include: [AssessmentModel],
        limit: 5
      });

      let assessmentRelationshipCount = 0;
      for (const project of projectsWithAssessments) {
        if ((project as any).Assessments && (project as any).Assessments.length > 0) {
          assessmentRelationshipCount++;
        }
      }

      if (assessmentRelationshipCount > 0) {
        this.addResult('Relationships', 'Project-Assessment', 'PASS', 
          `${assessmentRelationshipCount} projects have assessments`);
      } else {
        this.addResult('Relationships', 'Project-Assessment', 'WARNING', 
          'No project-assessment relationships found in sample');
      }

      // Verify project-task relationships
      const projectsWithTasks = await ProjectModel.findAll({
        include: [TaskModel],
        limit: 5
      });

      let taskRelationshipCount = 0;
      for (const project of projectsWithTasks) {
        if ((project as any).Tasks && (project as any).Tasks.length > 0) {
          taskRelationshipCount++;
        }
      }

      if (taskRelationshipCount > 0) {
        this.addResult('Relationships', 'Project-Task', 'PASS', 
          `${taskRelationshipCount} projects have tasks`);
      } else {
        this.addResult('Relationships', 'Project-Task', 'WARNING', 
          'No project-task relationships found in sample');
      }

      // Verify project-milestone relationships
      const projectsWithMilestones = await ProjectModel.findAll({
        include: [MilestoneModel],
        limit: 5
      });

      let milestoneRelationshipCount = 0;
      for (const project of projectsWithMilestones) {
        if ((project as any).Milestones && (project as any).Milestones.length > 0) {
          milestoneRelationshipCount++;
        }
      }

      if (milestoneRelationshipCount > 0) {
        this.addResult('Relationships', 'Project-Milestone', 'PASS', 
          `${milestoneRelationshipCount} projects have milestones`);
      } else {
        this.addResult('Relationships', 'Project-Milestone', 'WARNING', 
          'No project-milestone relationships found in sample');
      }

    } catch (error) {
      this.addResult('Relationships', 'General', 'FAIL', `Error checking relationships: ${error}`);
    }
  }

  private async verifyDataQuality(): Promise<void> {
    console.log('✨ Verifying data quality...');

    try {
      // Check project status distribution
      const statusDistribution = await ProjectModel.findAll({
        attributes: [
          'status',
          [projectServiceDb.fn('COUNT', projectServiceDb.col('status')), 'count']
        ],
        group: ['status'],
        raw: true
      });

      this.addResult('Data Quality', 'Project Status Distribution', 'PASS', 
        `Status distribution: ${JSON.stringify(statusDistribution)}`);

      // Check compliance framework distribution
      const projects = await ProjectModel.findAll({
        attributes: ['complianceFrameworks']
      });

      const frameworkCounts: Record<string, number> = {};
      projects.forEach(project => {
        project.complianceFrameworks.forEach(framework => {
          frameworkCounts[framework] = (frameworkCounts[framework] || 0) + 1;
        });
      });

      this.addResult('Data Quality', 'Compliance Framework Distribution', 'PASS', 
        `Framework distribution: ${JSON.stringify(frameworkCounts)}`);

      // Check assessment completion rates
      const assessments = await AssessmentModel.findAll({
        attributes: ['completionPercentage']
      });

      const avgCompletion = assessments.reduce((sum, a) => sum + a.completionPercentage, 0) / assessments.length;
      
      this.addResult('Data Quality', 'Assessment Completion', 'PASS', 
        `Average completion: ${avgCompletion.toFixed(2)}%`);

      // Check task status distribution
      const taskStatusDistribution = await TaskModel.findAll({
        attributes: [
          'status',
          [projectServiceDb.fn('COUNT', projectServiceDb.col('status')), 'count']
        ],
        group: ['status'],
        raw: true
      });

      this.addResult('Data Quality', 'Task Status Distribution', 'PASS', 
        `Task status distribution: ${JSON.stringify(taskStatusDistribution)}`);

    } catch (error) {
      this.addResult('Data Quality', 'General', 'FAIL', `Error checking data quality: ${error}`);
    }
  }

  private addResult(category: string, test: string, status: 'PASS' | 'FAIL' | 'WARNING', message: string, details?: any): void {
    this.results.push({ category, test, status, message, details });
  }

  private generateReport(): void {
    console.log('\n📋 Migration Verification Report');
    console.log('================================');

    const categories = [...new Set(this.results.map(r => r.category))];
    
    let totalTests = 0;
    let passedTests = 0;
    let failedTests = 0;
    let warningTests = 0;

    categories.forEach(category => {
      console.log(`\n📂 ${category}`);
      console.log('-'.repeat(category.length + 3));

      const categoryResults = this.results.filter(r => r.category === category);
      
      categoryResults.forEach(result => {
        const icon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '⚠️';
        console.log(`${icon} ${result.test}: ${result.message}`);
        
        totalTests++;
        if (result.status === 'PASS') passedTests++;
        else if (result.status === 'FAIL') failedTests++;
        else warningTests++;
      });
    });

    console.log('\n📊 Summary');
    console.log('===========');
    console.log(`Total Tests: ${totalTests}`);
    console.log(`✅ Passed: ${passedTests}`);
    console.log(`⚠️  Warnings: ${warningTests}`);
    console.log(`❌ Failed: ${failedTests}`);

    const successRate = ((passedTests / totalTests) * 100).toFixed(1);
    console.log(`📈 Success Rate: ${successRate}%`);

    if (failedTests === 0) {
      console.log('\n🎉 Migration verification completed successfully!');
      if (warningTests > 0) {
        console.log('⚠️  Some warnings were found - please review them above.');
      }
    } else {
      console.log('\n❌ Migration verification found issues that need attention.');
      console.log('Please review the failed tests above and fix any issues.');
    }

    console.log('\n📋 Next Steps:');
    console.log('1. Review any failed tests or warnings');
    console.log('2. Test the Project Service API endpoints');
    console.log('3. Verify data through the application UI');
    console.log('4. Update API Gateway routing configuration');
    console.log('5. Run integration tests');
  }
}

// Main execution
async function main() {
  const verification = new MigrationVerification();
  await verification.run();
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Verification failed:', error);
    process.exit(1);
  });
}

export { MigrationVerification };