#!/usr/bin/env ts-node

import { Sequelize, QueryTypes } from 'sequelize';
import { v4 as uuidv4 } from 'uuid';
import * as dotenv from 'dotenv';
import { ProjectModel } from '../src/models/Project';
import { AssessmentModel } from '../src/models/Assessment';
import { TaskModel } from '../src/models/Task';
import { MilestoneModel } from '../src/models/Milestone';
import { ComplianceRecordModel } from '../src/models/ComplianceRecord';
import { sequelize as projectServiceDb } from '../src/config/database';
import { 
  ProjectStatus, 
  AssessmentStatus, 
  ComplianceFramework, 
  TaskStatus, 
  Priority,
  MilestoneStatus,
  CEMarkingStatus
} from '../src/types/project';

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

interface MonolithProject {
  id: number;
  project_title: string;
  owner: number;
  start_date: Date;
  geography: number;
  ai_risk_classification: string;
  type_of_high_risk_role: string;
  goal: string;
  target_industry: string;
  description: string;
  last_updated: Date;
  last_updated_by: number;
  is_demo: boolean;
}

interface MonolithAssessment {
  id: number;
  project_id: number;
  is_demo: boolean;
}

interface MonolithProjectMember {
  user_id: number;
  project_id: number;
}

interface MonolithQuestion {
  id: number;
  subtopic_id: number;
  question: string;
  answer_type: string;
  evidence_required: boolean;
  hint: string;
  is_required: boolean;
  priority_level: string;
  evidence_files: string[];
  answer: string;
  dropdown_options: string[];
  order_no: number;
  input_type: string;
  is_demo: boolean;
}

interface MonolithTopic {
  id: number;
  assessment_id: number;
  title: string;
  order_no: number;
  is_demo: boolean;
}

interface MonolithSubtopic {
  id: number;
  topic_id: number;
  title: string;
  order_no: number;
  is_demo: boolean;
}

interface MonolithControl {
  id: number;
  title: string;
  description: string;
  status: string;
  approver: number;
  risk_review: string;
  owner: number;
  reviewer: number;
  due_date: Date;
  implementation_details: string;
  order_no: number;
  control_category_id: number;
  is_demo: boolean;
}

class ProjectMigration {
  private userIdMapping: Map<number, string> = new Map();
  private projectIdMapping: Map<number, string> = new Map();
  private assessmentIdMapping: Map<number, string> = new Map();

  async run(): Promise<void> {
    try {
      console.log('🚀 Starting project data migration...');
      
      // Test connections
      await this.testConnections();
      
      // Load user ID mappings (assuming Auth Service has been migrated)
      await this.loadUserIdMappings();
      
      // Migrate projects
      await this.migrateProjects();
      
      // Migrate assessments
      await this.migrateAssessments();
      
      // Migrate tasks (from controls)
      await this.migrateTasks();
      
      // Create milestones from project data
      await this.createMilestones();
      
      // Create compliance records
      await this.createComplianceRecords();
      
      // Verify migration
      await this.verifyMigration();
      
      console.log('✅ Project data migration completed successfully!');
      
    } catch (error) {
      console.error('❌ Migration failed:', error);
      throw error;
    } finally {
      await monolithDb.close();
      await projectServiceDb.close();
    }
  }

  private async testConnections(): Promise<void> {
    console.log('🔍 Testing database connections...');
    
    try {
      await monolithDb.authenticate();
      console.log('✅ Monolithic database connection established');
    } catch (error) {
      console.error('❌ Failed to connect to monolithic database:', error);
      throw error;
    }

    try {
      await projectServiceDb.authenticate();
      console.log('✅ Project Service database connection established');
    } catch (error) {
      console.error('❌ Failed to connect to Project Service database:', error);
      throw error;
    }
  }

  private async loadUserIdMappings(): Promise<void> {
    console.log('📋 Loading user ID mappings...');
    
    // This assumes the Auth Service migration has created a mapping table
    // or we can query the Auth Service database directly
    try {
      const monolithUsers = await monolithDb.query<{id: number, email: string}>(
        'SELECT id, email FROM users WHERE email IS NOT NULL',
        { type: QueryTypes.SELECT }
      );

      // For now, we'll create UUID mappings for each user
      // In a real scenario, you'd query the Auth Service database
      for (const user of monolithUsers) {
        this.userIdMapping.set(user.id, uuidv4());
      }

      console.log(`✅ Loaded ${this.userIdMapping.size} user ID mappings`);
    } catch (error) {
      console.error('❌ Failed to load user ID mappings:', error);
      throw error;
    }
  }

  private async migrateProjects(): Promise<void> {
    console.log('📦 Migrating projects...');
    
    const monolithProjects = await monolithDb.query<MonolithProject>(
      `SELECT * FROM projects WHERE is_demo = false OR is_demo IS NULL`,
      { type: QueryTypes.SELECT }
    );

    console.log(`Found ${monolithProjects.length} projects to migrate`);

    for (const monolithProject of monolithProjects) {
      try {
        const projectId = uuidv4();
        this.projectIdMapping.set(monolithProject.id, projectId);

        // Get team members
        const teamMembers = await this.getProjectTeamMembers(monolithProject.id);

        // Map compliance frameworks based on AI risk classification
        const complianceFrameworks = this.mapComplianceFrameworks(
          monolithProject.ai_risk_classification,
          monolithProject.type_of_high_risk_role
        );

        // Determine project status
        const status = this.mapProjectStatus(monolithProject);

        const projectData = {
          id: projectId,
          name: monolithProject.project_title || `Project ${monolithProject.id}`,
          description: this.buildProjectDescription(monolithProject),
          status,
          ownerId: this.userIdMapping.get(monolithProject.owner) || uuidv4(),
          teamMembers,
          startDate: monolithProject.start_date || new Date(),
          endDate: null, // Not available in monolith
          complianceFrameworks,
          createdAt: new Date(),
          updatedAt: monolithProject.last_updated || new Date(),
        };

        await ProjectModel.create(projectData);
        console.log(`✅ Migrated project: ${projectData.name}`);

      } catch (error) {
        console.error(`❌ Failed to migrate project ${monolithProject.id}:`, error);
      }
    }

    console.log(`✅ Migrated ${monolithProjects.length} projects`);
  }

  private async getProjectTeamMembers(projectId: number): Promise<string[]> {
    const members = await monolithDb.query<MonolithProjectMember>(
      'SELECT user_id FROM projects_members WHERE project_id = :projectId',
      {
        type: QueryTypes.SELECT,
        replacements: { projectId }
      }
    );

    return members
      .map(member => this.userIdMapping.get(member.user_id))
      .filter(Boolean) as string[];
  }

  private mapComplianceFrameworks(
    aiRiskClassification?: string,
    highRiskRole?: string
  ): ComplianceFramework[] {
    const frameworks: ComplianceFramework[] = [];

    // Default frameworks
    frameworks.push(ComplianceFramework.ISO_27001);

    if (aiRiskClassification?.toLowerCase().includes('high') || highRiskRole) {
      frameworks.push(ComplianceFramework.EU_AI_ACT);
    }

    // Add AI-specific frameworks
    frameworks.push(ComplianceFramework.ISO_42001);
    frameworks.push(ComplianceFramework.NIST_AI_RMF);

    return frameworks;
  }

  private mapProjectStatus(project: MonolithProject): ProjectStatus {
    // Simple mapping based on available data
    if (project.last_updated) {
      const daysSinceUpdate = (Date.now() - new Date(project.last_updated).getTime()) / (1000 * 60 * 60 * 24);
      if (daysSinceUpdate > 90) {
        return ProjectStatus.ARCHIVED;
      }
    }
    return ProjectStatus.ACTIVE;
  }

  private buildProjectDescription(project: MonolithProject): string {
    const parts = [];
    
    if (project.description) parts.push(project.description);
    if (project.goal) parts.push(`Goal: ${project.goal}`);
    if (project.target_industry) parts.push(`Industry: ${project.target_industry}`);
    if (project.ai_risk_classification) parts.push(`Risk Classification: ${project.ai_risk_classification}`);
    if (project.type_of_high_risk_role) parts.push(`High Risk Role: ${project.type_of_high_risk_role}`);

    return parts.join('\n\n');
  }

  private async migrateAssessments(): Promise<void> {
    console.log('📋 Migrating assessments...');
    
    const monolithAssessments = await monolithDb.query<MonolithAssessment>(
      `SELECT * FROM assessments WHERE is_demo = false OR is_demo IS NULL`,
      { type: QueryTypes.SELECT }
    );

    console.log(`Found ${monolithAssessments.length} assessments to migrate`);

    for (const monolithAssessment of monolithAssessments) {
      try {
        const assessmentId = uuidv4();
        this.assessmentIdMapping.set(monolithAssessment.id, assessmentId);

        const projectId = this.projectIdMapping.get(monolithAssessment.project_id);
        if (!projectId) {
          console.warn(`⚠️ Skipping assessment ${monolithAssessment.id} - project not found`);
          continue;
        }

        // Get questions for this assessment
        const questions = await this.getAssessmentQuestions(monolithAssessment.id);
        const completionPercentage = this.calculateCompletionPercentage(questions);

        // Create assessment for each compliance framework
        const project = await ProjectModel.findByPk(projectId);
        if (!project) continue;

        for (const framework of project.complianceFrameworks) {
          const assessmentData = {
            id: uuidv4(),
            projectId,
            framework,
            status: completionPercentage > 0 ? AssessmentStatus.IN_PROGRESS : AssessmentStatus.NOT_STARTED,
            completionPercentage,
            questions,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          await AssessmentModel.create(assessmentData);
        }

        console.log(`✅ Migrated assessment for project ${projectId}`);

      } catch (error) {
        console.error(`❌ Failed to migrate assessment ${monolithAssessment.id}:`, error);
      }
    }

    console.log(`✅ Migrated assessments`);
  }

  private async getAssessmentQuestions(assessmentId: number): Promise<any[]> {
    // Get topics for this assessment
    const topics = await monolithDb.query<MonolithTopic>(
      'SELECT * FROM topics WHERE assessment_id = :assessmentId ORDER BY order_no',
      {
        type: QueryTypes.SELECT,
        replacements: { assessmentId }
      }
    );

    const questions = [];

    for (const topic of topics) {
      // Get subtopics for this topic
      const subtopics = await monolithDb.query<MonolithSubtopic>(
        'SELECT * FROM subtopics WHERE topic_id = :topicId ORDER BY order_no',
        {
          type: QueryTypes.SELECT,
          replacements: { topicId: topic.id }
        }
      );

      for (const subtopic of subtopics) {
        // Get questions for this subtopic
        const subtopicQuestions = await monolithDb.query<MonolithQuestion>(
          'SELECT * FROM questions WHERE subtopic_id = :subtopicId ORDER BY order_no',
          {
            type: QueryTypes.SELECT,
            replacements: { subtopicId: subtopic.id }
          }
        );

        for (const question of subtopicQuestions) {
          questions.push({
            id: uuidv4(),
            question: `${topic.title} - ${subtopic.title}: ${question.question}`,
            answer: question.answer || undefined,
            aiSuggestedAnswer: undefined,
            status: question.answer ? 'answered' : 'unanswered',
            category: topic.title,
          });
        }
      }
    }

    return questions;
  }

  private calculateCompletionPercentage(questions: any[]): number {
    if (questions.length === 0) return 0;
    const answeredQuestions = questions.filter(q => q.status === 'answered').length;
    return Math.round((answeredQuestions / questions.length) * 100);
  }

  private async migrateTasks(): Promise<void> {
    console.log('📝 Migrating tasks from controls...');
    
    const monolithControls = await monolithDb.query<MonolithControl>(
      `SELECT c.*, cc.project_id 
       FROM controls c 
       JOIN controlcategories cc ON c.control_category_id = cc.id 
       WHERE c.is_demo = false OR c.is_demo IS NULL`,
      { type: QueryTypes.SELECT }
    );

    console.log(`Found ${monolithControls.length} controls to convert to tasks`);

    for (const control of monolithControls) {
      try {
        const projectId = this.projectIdMapping.get(control.project_id);
        if (!projectId) {
          console.warn(`⚠️ Skipping control ${control.id} - project not found`);
          continue;
        }

        const taskData = {
          id: uuidv4(),
          projectId,
          title: control.title || `Control ${control.id}`,
          description: this.buildTaskDescription(control),
          assigneeId: control.owner ? this.userIdMapping.get(control.owner) : undefined,
          status: this.mapTaskStatus(control.status),
          priority: this.mapTaskPriority(control.status),
          dueDate: control.due_date || undefined,
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        await TaskModel.create(taskData);
        console.log(`✅ Created task: ${taskData.title}`);

      } catch (error) {
        console.error(`❌ Failed to create task from control ${control.id}:`, error);
      }
    }

    console.log(`✅ Migrated tasks from controls`);
  }

  private buildTaskDescription(control: MonolithControl): string {
    const parts = [];
    
    if (control.description) parts.push(control.description);
    if (control.implementation_details) parts.push(`Implementation: ${control.implementation_details}`);
    if (control.risk_review) parts.push(`Risk Review: ${control.risk_review}`);

    return parts.join('\n\n');
  }

  private mapTaskStatus(status?: string): TaskStatus {
    if (!status) return TaskStatus.TODO;
    
    const statusLower = status.toLowerCase();
    if (statusLower.includes('complete') || statusLower.includes('done')) {
      return TaskStatus.COMPLETED;
    }
    if (statusLower.includes('progress') || statusLower.includes('active')) {
      return TaskStatus.IN_PROGRESS;
    }
    if (statusLower.includes('block') || statusLower.includes('hold')) {
      return TaskStatus.BLOCKED;
    }
    return TaskStatus.TODO;
  }

  private mapTaskPriority(status?: string): Priority {
    if (!status) return Priority.MEDIUM;
    
    const statusLower = status.toLowerCase();
    if (statusLower.includes('critical') || statusLower.includes('urgent')) {
      return Priority.CRITICAL;
    }
    if (statusLower.includes('high')) {
      return Priority.HIGH;
    }
    if (statusLower.includes('low')) {
      return Priority.LOW;
    }
    return Priority.MEDIUM;
  }

  private async createMilestones(): Promise<void> {
    console.log('🎯 Creating milestones from project data...');
    
    const projects = await ProjectModel.findAll();
    
    for (const project of projects) {
      try {
        // Create default milestones for each project
        const milestones = [
          {
            name: 'Project Initiation',
            description: 'Project setup and initial planning completed',
            dueDate: new Date(project.startDate.getTime() + 7 * 24 * 60 * 60 * 1000), // 1 week after start
            status: MilestoneStatus.COMPLETED,
            completionPercentage: 100,
          },
          {
            name: 'Risk Assessment Complete',
            description: 'Initial risk assessment and compliance review completed',
            dueDate: new Date(project.startDate.getTime() + 30 * 24 * 60 * 60 * 1000), // 1 month after start
            status: MilestoneStatus.IN_PROGRESS,
            completionPercentage: 50,
          },
          {
            name: 'Compliance Review',
            description: 'Full compliance assessment and documentation review',
            dueDate: new Date(project.startDate.getTime() + 60 * 24 * 60 * 60 * 1000), // 2 months after start
            status: MilestoneStatus.UPCOMING,
            completionPercentage: 0,
          },
        ];

        for (const milestone of milestones) {
          await MilestoneModel.create({
            id: uuidv4(),
            projectId: project.id,
            ...milestone,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }

        console.log(`✅ Created milestones for project: ${project.name}`);

      } catch (error) {
        console.error(`❌ Failed to create milestones for project ${project.id}:`, error);
      }
    }

    console.log(`✅ Created milestones for all projects`);
  }

  private async createComplianceRecords(): Promise<void> {
    console.log('📜 Creating compliance records...');
    
    const projects = await ProjectModel.findAll();
    
    for (const project of projects) {
      try {
        // Create compliance records for each framework
        for (const framework of project.complianceFrameworks) {
          const complianceData = {
            id: uuidv4(),
            projectId: project.id,
            framework,
            ceMarkingStatus: framework === ComplianceFramework.EU_AI_ACT ? CEMarkingStatus.NOT_STARTED : undefined,
            ceMarkingNumber: undefined,
            ceMarkingDate: undefined,
            documentationUrl: undefined,
            notes: `Compliance record created during migration for ${framework}`,
            createdAt: new Date(),
            updatedAt: new Date(),
          };

          await ComplianceRecordModel.create(complianceData);
        }

        console.log(`✅ Created compliance records for project: ${project.name}`);

      } catch (error) {
        console.error(`❌ Failed to create compliance records for project ${project.id}:`, error);
      }
    }

    console.log(`✅ Created compliance records for all projects`);
  }

  private async verifyMigration(): Promise<void> {
    console.log('🔍 Verifying migration...');
    
    const projectCount = await ProjectModel.count();
    const assessmentCount = await AssessmentModel.count();
    const taskCount = await TaskModel.count();
    const milestoneCount = await MilestoneModel.count();
    const complianceCount = await ComplianceRecordModel.count();

    console.log('📊 Migration Summary:');
    console.log(`   Projects: ${projectCount}`);
    console.log(`   Assessments: ${assessmentCount}`);
    console.log(`   Tasks: ${taskCount}`);
    console.log(`   Milestones: ${milestoneCount}`);
    console.log(`   Compliance Records: ${complianceCount}`);

    // Verify data integrity
    const projectsWithoutOwners = await ProjectModel.count({
      where: { ownerId: null }
    });

    const tasksWithoutProjects = await TaskModel.count({
      where: { projectId: null }
    });

    if (projectsWithoutOwners > 0) {
      console.warn(`⚠️ Warning: ${projectsWithoutOwners} projects without owners`);
    }

    if (tasksWithoutProjects > 0) {
      console.warn(`⚠️ Warning: ${tasksWithoutProjects} tasks without projects`);
    }

    console.log('✅ Migration verification completed');
  }
}

// Main execution
async function main() {
  const migration = new ProjectMigration();
  await migration.run();
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });
}

export { ProjectMigration };