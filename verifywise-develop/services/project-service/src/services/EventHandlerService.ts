/**
 * Event Handler Service for Project Service
 * Handles business logic for consumed events
 */

import { ProjectRepository } from '../repositories/ProjectRepository';
import { TaskRepository } from '../repositories/TaskRepository';
import { UserDeletedPayload, RiskIdentifiedPayload } from '../types/events';
import { TaskStatus } from '../types/project';
import logger from '../utils/logger';

export class EventHandlerService {
  private projectRepository: ProjectRepository;
  private taskRepository: TaskRepository;

  constructor() {
    this.projectRepository = new ProjectRepository();
    this.taskRepository = new TaskRepository();
  }

  /**
   * Handle user deleted event
   * - Remove user from project teams
   * - Reassign tasks assigned to deleted user
   * - Update project ownership if user was owner
   */
  async handleUserDeleted(payload: UserDeletedPayload): Promise<void> {
    try {
      const { userId } = payload;
      
      logger.info(`Processing user deletion for user: ${userId}`);

      // Find all projects where user is owner
      const { projects: ownedProjects } = await this.projectRepository.findAll({ ownerId: userId });
      
      // Find all projects where user is team member
      const { projects: allProjects } = await this.projectRepository.findAll();
      const memberProjects = allProjects.filter(p => p.teamMembers.includes(userId));

      // Remove user from team members
      for (const project of memberProjects) {
        await this.projectRepository.removeTeamMember(project.id, userId);
        logger.info(`Removed user ${userId} from project team: ${project.id}`);
      }

      // Handle owned projects - transfer ownership to first team member or mark as orphaned
      for (const project of ownedProjects) {
        if (project.teamMembers.length > 0) {
          // Transfer ownership to first team member
          const newOwnerId = project.teamMembers[0];
          await this.projectRepository.update(project.id, { ownerId: newOwnerId });
          logger.info(`Transferred project ownership from ${userId} to ${newOwnerId} for project: ${project.id}`);
        } else {
          // Mark project as orphaned or assign to system admin
          await this.projectRepository.update(project.id, { 
            ownerId: 'system-admin', // In real implementation, use actual admin user ID
            description: `${project.description || ''}\n\n[SYSTEM] Original owner deleted: ${userId}`
          });
          logger.info(`Marked project as orphaned: ${project.id}`);
        }
      }

      // Find and reassign tasks assigned to deleted user
      const assignedTasks = await this.taskRepository.findByAssigneeId(userId);
      
      for (const task of assignedTasks) {
        // Get project to find potential reassignee
        const project = await this.projectRepository.findById(task.projectId);
        
        if (project && project.teamMembers.length > 0) {
          // Reassign to project owner or first team member
          const newAssigneeId = project.ownerId !== userId ? project.ownerId : project.teamMembers[0];
          await this.taskRepository.assignTask(task.id, newAssigneeId);
          logger.info(`Reassigned task ${task.id} from ${userId} to ${newAssigneeId}`);
        } else {
          // Unassign task if no team members available
          await this.taskRepository.update(task.id, { 
            assigneeId: undefined,
            status: TaskStatus.TODO,
            description: `${task.description || ''}\n\n[SYSTEM] Original assignee deleted: ${userId}`
          });
          logger.info(`Unassigned task ${task.id} due to no available team members`);
        }
      }

      logger.info(`Successfully processed user deletion for user: ${userId}`);
    } catch (error) {
      logger.error(`Error handling user deleted event for user: ${payload.userId}`, error);
      throw error;
    }
  }

  /**
   * Handle risk identified event
   * - Create risk mitigation tasks if project is specified
   * - Notify project stakeholders
   * - Update project risk assessment
   */
  async handleRiskIdentified(payload: RiskIdentifiedPayload): Promise<void> {
    try {
      const { riskId, projectId, severity, category, description } = payload;
      
      logger.info(`Processing risk identification: ${riskId}`, {
        projectId,
        severity,
        category,
      });

      if (!projectId) {
        logger.info(`Risk ${riskId} not associated with a specific project, skipping task creation`);
        return;
      }

      // Verify project exists
      const project = await this.projectRepository.findById(projectId);
      if (!project) {
        logger.warn(`Project ${projectId} not found for risk ${riskId}`);
        return;
      }

      // Create risk mitigation task based on severity
      const taskTitle = `Mitigate ${severity.toLowerCase()} risk: ${category}`;
      const taskDescription = `Risk ID: ${riskId}\n\nDescription: ${description}\n\nThis task was automatically created to address the identified risk. Please review and implement appropriate mitigation measures.`;
      
      // Determine priority based on risk severity
      let priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
      switch (severity.toUpperCase()) {
        case 'CRITICAL':
          priority = 'CRITICAL';
          break;
        case 'HIGH':
          priority = 'HIGH';
          break;
        case 'MEDIUM':
          priority = 'MEDIUM';
          break;
        default:
          priority = 'LOW';
      }

      // Create mitigation task
      const mitigationTask = await this.taskRepository.create({
        projectId,
        title: taskTitle,
        description: taskDescription,
        priority,
        status: TaskStatus.TODO,
        // Assign to project owner by default
        assigneeId: project.ownerId,
        // Set due date based on severity (critical: 1 day, high: 3 days, medium: 7 days, low: 14 days)
        dueDate: this.calculateRiskMitigationDueDate(severity),
      });

      logger.info(`Created risk mitigation task ${mitigationTask.id} for risk ${riskId}`);

      // TODO: In a real implementation, you might also:
      // - Create compliance records if needed
      // - Update project risk score
      // - Send notifications to stakeholders
      // - Create audit trail entries

      logger.info(`Successfully processed risk identification: ${riskId}`);
    } catch (error) {
      logger.error(`Error handling risk identified event: ${payload.riskId}`, error);
      throw error;
    }
  }

  /**
   * Calculate due date for risk mitigation based on severity
   */
  private calculateRiskMitigationDueDate(severity: string): Date {
    const now = new Date();
    const daysToAdd = (() => {
      switch (severity.toUpperCase()) {
        case 'CRITICAL':
          return 1;
        case 'HIGH':
          return 3;
        case 'MEDIUM':
          return 7;
        default:
          return 14;
      }
    })();

    const dueDate = new Date(now);
    dueDate.setDate(now.getDate() + daysToAdd);
    return dueDate;
  }
}