import { Request, Response } from 'express';
import { ProjectService } from '../services/ProjectService';
import { MilestoneService } from '../services/MilestoneService';
import { AssessmentService } from '../services/AssessmentService';
import { ProjectStatus } from '../types/project';
import logger from '../utils/logger';

export class ProjectController {
  private projectService: ProjectService;
  private milestoneService: MilestoneService;
  private assessmentService: AssessmentService;

  constructor() {
    this.projectService = new ProjectService();
    this.milestoneService = new MilestoneService();
    this.assessmentService = new AssessmentService();
  }

  createProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const projectData = req.body;
      const project = await this.projectService.createProject(projectData);
      
      res.status(201).json(project);
    } catch (error) {
      logger.error('Error in createProject controller', { error });
      res.status(500).json({ error: 'Failed to create project' });
    }
  };

  getProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const project = await this.projectService.getProject(id);
      
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      res.status(200).json(project);
    } catch (error) {
      logger.error('Error in getProject controller', { error });
      res.status(500).json({ error: 'Failed to get project' });
    }
  };

  listProjects = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ownerId, status, page, limit } = req.query;
      
      const filters = {
        ownerId: ownerId as string | undefined,
        status: status as ProjectStatus | undefined,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      };
      
      const result = await this.projectService.listProjects(filters);
      
      res.status(200).json(result);
    } catch (error) {
      logger.error('Error in listProjects controller', { error });
      res.status(500).json({ error: 'Failed to list projects' });
    }
  };

  updateProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const updates = req.body;
      
      const project = await this.projectService.updateProject(id, updates);
      
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      res.status(200).json(project);
    } catch (error) {
      logger.error('Error in updateProject controller', { error });
      res.status(500).json({ error: 'Failed to update project' });
    }
  };

  deleteProject = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const deleted = await this.projectService.deleteProject(id);
      
      if (!deleted) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      res.status(204).send();
    } catch (error) {
      logger.error('Error in deleteProject controller', { error });
      res.status(500).json({ error: 'Failed to delete project' });
    }
  };

  addTeamMember = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { userId } = req.body;
      
      if (!userId) {
        res.status(400).json({ error: 'userId is required' });
        return;
      }
      
      const project = await this.projectService.addTeamMember(id, userId);
      
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      res.status(200).json(project);
    } catch (error) {
      logger.error('Error in addTeamMember controller', { error });
      res.status(500).json({ error: 'Failed to add team member' });
    }
  };

  removeTeamMember = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, userId } = req.params;
      
      const project = await this.projectService.removeTeamMember(id, userId);
      
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      res.status(200).json(project);
    } catch (error) {
      logger.error('Error in removeTeamMember controller', { error });
      res.status(500).json({ error: 'Failed to remove team member' });
    }
  };

  updateProjectStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { status } = req.body;
      
      if (!status) {
        res.status(400).json({ error: 'status is required' });
        return;
      }
      
      const project = await this.projectService.updateProjectStatus(id, status);
      
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      res.status(200).json(project);
    } catch (error) {
      logger.error('Error in updateProjectStatus controller', { error });
      res.status(500).json({ error: 'Failed to update project status' });
    }
  };

  getProjectsByTeamMember = async (req: Request, res: Response): Promise<void> => {
    try {
      const { userId } = req.params;
      const { status, page, limit } = req.query;
      
      const filters = {
        status: status as ProjectStatus | undefined,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
      };
      
      const result = await this.projectService.getProjectsByTeamMember(userId, filters);
      
      res.status(200).json(result);
    } catch (error) {
      logger.error('Error in getProjectsByTeamMember controller', { error });
      res.status(500).json({ error: 'Failed to get projects by team member' });
    }
  };

  updateProjectTimeline = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const { startDate, endDate } = req.body;
      
      if (!startDate) {
        res.status(400).json({ error: 'startDate is required' });
        return;
      }
      
      const project = await this.projectService.updateProjectTimeline(
        id,
        new Date(startDate),
        endDate ? new Date(endDate) : undefined
      );
      
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      res.status(200).json(project);
    } catch (error) {
      logger.error('Error in updateProjectTimeline controller', { error });
      res.status(500).json({ error: 'Failed to update project timeline' });
    }
  };

  // Milestone management endpoints
  getProjectMilestones = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      // Verify project exists
      const project = await this.projectService.getProject(id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      const milestones = await this.milestoneService.getProjectMilestones(id);
      res.status(200).json(milestones);
    } catch (error) {
      logger.error('Error in getProjectMilestones controller', { error });
      res.status(500).json({ error: 'Failed to get project milestones' });
    }
  };

  createProjectMilestone = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const milestoneData = { ...req.body, projectId: id };
      
      // Verify project exists
      const project = await this.projectService.getProject(id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      const milestone = await this.milestoneService.createMilestone(milestoneData);
      res.status(201).json(milestone);
    } catch (error) {
      logger.error('Error in createProjectMilestone controller', { error });
      res.status(500).json({ error: 'Failed to create project milestone' });
    }
  };

  getProjectProgress = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const project = await this.projectService.getProject(id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      const milestones = await this.milestoneService.getProjectMilestones(id);
      
      // Calculate overall project progress based on milestones
      const totalMilestones = milestones.length;
      const completedMilestones = milestones.filter(m => m.completionPercentage === 100).length;
      const averageProgress = totalMilestones > 0 
        ? milestones.reduce((sum, m) => sum + m.completionPercentage, 0) / totalMilestones 
        : 0;
      
      const progress = {
        projectId: id,
        projectStatus: project.status,
        totalMilestones,
        completedMilestones,
        averageProgress: Math.round(averageProgress),
        milestones: milestones.map(m => ({
          id: m.id,
          name: m.name,
          status: m.status,
          completionPercentage: m.completionPercentage,
          dueDate: m.dueDate
        }))
      };
      
      res.status(200).json(progress);
    } catch (error) {
      logger.error('Error in getProjectProgress controller', { error });
      res.status(500).json({ error: 'Failed to get project progress' });
    }
  };

  getProjectStatistics = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const statistics = await this.projectService.getProjectStatistics(id);
      
      if (!statistics) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      res.status(200).json(statistics);
    } catch (error) {
      logger.error('Error in getProjectStatistics controller', { error });
      res.status(500).json({ error: 'Failed to get project statistics' });
    }
  };

  getProjectsOverview = async (req: Request, res: Response): Promise<void> => {
    try {
      const { ownerId, status } = req.query;
      
      const filters = {
        ownerId: ownerId as string | undefined,
        status: status as ProjectStatus | undefined,
      };
      
      const overview = await this.projectService.getProjectsOverview(filters);
      
      res.status(200).json(overview);
    } catch (error) {
      logger.error('Error in getProjectsOverview controller', { error });
      res.status(500).json({ error: 'Failed to get projects overview' });
    }
  };

  bulkUpdateProjectStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const { projectIds, status } = req.body;
      
      if (!projectIds || !Array.isArray(projectIds) || projectIds.length === 0) {
        res.status(400).json({ error: 'projectIds array is required' });
        return;
      }
      
      if (!status || !Object.values(ProjectStatus).includes(status)) {
        res.status(400).json({ error: 'Valid status is required' });
        return;
      }
      
      const result = await this.projectService.bulkUpdateProjectStatus(projectIds, status);
      
      res.status(200).json(result);
    } catch (error) {
      logger.error('Error in bulkUpdateProjectStatus controller', { error });
      res.status(500).json({ error: 'Failed to bulk update project status' });
    }
  };

  // Assessment management endpoints
  getProjectAssessments = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      // Verify project exists
      const project = await this.projectService.getProject(id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      const assessments = await this.assessmentService.getProjectAssessments(id);
      res.status(200).json(assessments);
    } catch (error) {
      logger.error('Error in getProjectAssessments controller', { error });
      res.status(500).json({ error: 'Failed to get project assessments' });
    }
  };

  createProjectAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      const assessmentData = { ...req.body, projectId: id };
      
      // Verify project exists
      const project = await this.projectService.getProject(id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      const assessment = await this.assessmentService.createAssessment(assessmentData);
      res.status(201).json(assessment);
    } catch (error) {
      logger.error('Error in createProjectAssessment controller', { error });
      res.status(500).json({ error: 'Failed to create project assessment' });
    }
  };

  getProjectAssessmentByFramework = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id, framework } = req.params;
      
      // Verify project exists
      const project = await this.projectService.getProject(id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      const assessment = await this.assessmentService.getAssessmentByFramework(id, framework as any);
      
      if (!assessment) {
        res.status(404).json({ error: 'Assessment not found for the specified framework' });
        return;
      }
      
      res.status(200).json(assessment);
    } catch (error) {
      logger.error('Error in getProjectAssessmentByFramework controller', { error });
      res.status(500).json({ error: 'Failed to get project assessment by framework' });
    }
  };

  getProjectComplianceOverview = async (req: Request, res: Response): Promise<void> => {
    try {
      const { id } = req.params;
      
      const project = await this.projectService.getProject(id);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      
      const assessments = await this.assessmentService.getProjectAssessments(id);
      
      // Calculate compliance overview
      const totalAssessments = assessments.length;
      const completedAssessments = assessments.filter(a => a.status === 'completed').length;
      const inProgressAssessments = assessments.filter(a => a.status === 'in_progress').length;
      const averageCompletion = totalAssessments > 0 
        ? assessments.reduce((sum, a) => sum + a.completionPercentage, 0) / totalAssessments 
        : 0;
      
      const overview = {
        projectId: id,
        projectName: project.name,
        complianceFrameworks: project.complianceFrameworks,
        totalAssessments,
        completedAssessments,
        inProgressAssessments,
        averageCompletion: Math.round(averageCompletion),
        assessments: assessments.map(a => ({
          id: a.id,
          framework: a.framework,
          status: a.status,
          completionPercentage: a.completionPercentage,
          totalQuestions: a.questions.length,
          answeredQuestions: a.questions.filter(q => q.status === 'answered' || q.status === 'reviewed').length
        }))
      };
      
      res.status(200).json(overview);
    } catch (error) {
      logger.error('Error in getProjectComplianceOverview controller', { error });
      res.status(500).json({ error: 'Failed to get project compliance overview' });
    }
  };
}
