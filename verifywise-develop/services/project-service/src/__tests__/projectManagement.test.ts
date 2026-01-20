import { ProjectService } from '../services/ProjectService';
import { MilestoneService } from '../services/MilestoneService';
import { ProjectStatus, MilestoneStatus, ComplianceFramework } from '../types/project';
import { ProjectRepository } from '../repositories/ProjectRepository';
import { MilestoneRepository } from '../repositories/MilestoneRepository';

// Mock the repositories
jest.mock('../repositories/ProjectRepository');
jest.mock('../repositories/MilestoneRepository');

describe('Project Management Unit Tests', () => {
  let projectService: ProjectService;
  let milestoneService: MilestoneService;
  let mockProjectRepository: jest.Mocked<ProjectRepository>;
  let mockMilestoneRepository: jest.Mocked<MilestoneRepository>;

  beforeEach(() => {
    jest.clearAllMocks();
    projectService = new ProjectService();
    milestoneService = new MilestoneService();
    
    // Get the mocked instances
    mockProjectRepository = (projectService as any).projectRepository;
    mockMilestoneRepository = (projectService as any).milestoneRepository;
  });

  // ===== PROJECT CRUD OPERATIONS TESTS =====
  describe('Project CRUD Operations', () => {
    const mockProject = {
      id: '1',
      name: 'Test Project',
      description: 'Test Description',
      ownerId: 'user1',
      teamMembers: ['user2', 'user3'],
      status: ProjectStatus.ACTIVE,
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      complianceFrameworks: [ComplianceFramework.EU_AI_ACT],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    describe('createProject', () => {
      it('should create a project with default values', async () => {
        const projectData = {
          name: 'New Project',
          ownerId: 'user1'
        };

        const expectedProject = {
          ...projectData,
          id: '1',
          status: ProjectStatus.DRAFT,
          teamMembers: [],
          complianceFrameworks: [],
          startDate: expect.any(Date),
          createdAt: expect.any(Date),
          updatedAt: expect.any(Date)
        };

        mockProjectRepository.create.mockResolvedValue(expectedProject as any);

        const result = await projectService.createProject(projectData);

        expect(mockProjectRepository.create).toHaveBeenCalledWith({
          ...projectData,
          status: ProjectStatus.DRAFT,
          teamMembers: [],
          complianceFrameworks: [],
          startDate: expect.any(Date)
        });
        expect(result).toEqual(expectedProject);
      });

      it('should create a project with provided values', async () => {
        const projectData = {
          name: 'Custom Project',
          ownerId: 'user1',
          status: ProjectStatus.ACTIVE,
          teamMembers: ['user2'],
          complianceFrameworks: [ComplianceFramework.ISO_42001],
          startDate: new Date('2024-01-01')
        };

        mockProjectRepository.create.mockResolvedValue({ ...projectData, id: '1' } as any);

        const result = await projectService.createProject(projectData);

        expect(mockProjectRepository.create).toHaveBeenCalledWith(projectData);
        expect(result.status).toBe(ProjectStatus.ACTIVE);
        expect(result.teamMembers).toEqual(['user2']);
      });

      it('should handle creation errors', async () => {
        const projectData = { name: 'Test Project', ownerId: 'user1' };
        const error = new Error('Database error');

        mockProjectRepository.create.mockRejectedValue(error);

        await expect(projectService.createProject(projectData)).rejects.toThrow('Database error');
      });
    });

    describe('getProject', () => {
      it('should return a project when found', async () => {
        mockProjectRepository.findById.mockResolvedValue(mockProject);

        const result = await projectService.getProject('1');

        expect(mockProjectRepository.findById).toHaveBeenCalledWith('1');
        expect(result).toEqual(mockProject);
      });

      it('should return null when project not found', async () => {
        mockProjectRepository.findById.mockResolvedValue(null);

        const result = await projectService.getProject('nonexistent');

        expect(result).toBeNull();
      });

      it('should handle retrieval errors', async () => {
        const error = new Error('Database error');
        mockProjectRepository.findById.mockRejectedValue(error);

        await expect(projectService.getProject('1')).rejects.toThrow('Database error');
      });
    });

    describe('listProjects', () => {
      it('should return paginated projects with default pagination', async () => {
        const mockProjects = [mockProject];
        mockProjectRepository.findAll.mockResolvedValue({
          projects: mockProjects,
          total: 1
        });

        const result = await projectService.listProjects();

        expect(mockProjectRepository.findAll).toHaveBeenCalledWith({
          ownerId: undefined,
          status: undefined,
          limit: 50,
          offset: 0
        });
        expect(result).toEqual({
          projects: mockProjects,
          total: 1,
          page: 1,
          totalPages: 1
        });
      });

      it('should return paginated projects with custom filters', async () => {
        const mockProjects = [mockProject];
        const filters = {
          ownerId: 'user1',
          status: ProjectStatus.ACTIVE,
          page: 2,
          limit: 10
        };

        mockProjectRepository.findAll.mockResolvedValue({
          projects: mockProjects,
          total: 15
        });

        const result = await projectService.listProjects(filters);

        expect(mockProjectRepository.findAll).toHaveBeenCalledWith({
          ownerId: 'user1',
          status: ProjectStatus.ACTIVE,
          limit: 10,
          offset: 10
        });
        expect(result).toEqual({
          projects: mockProjects,
          total: 15,
          page: 2,
          totalPages: 2
        });
      });
    });

    describe('updateProject', () => {
      it('should update a project successfully', async () => {
        const updates = { name: 'Updated Project', description: 'Updated Description' };
        const updatedProject = { ...mockProject, ...updates };

        // Mock findById for getting original project for event publishing
        mockProjectRepository.findById.mockResolvedValue(mockProject);
        mockProjectRepository.update.mockResolvedValue(updatedProject);

        const result = await projectService.updateProject('1', updates);

        expect(mockProjectRepository.findById).toHaveBeenCalledWith('1');
        expect(mockProjectRepository.update).toHaveBeenCalledWith('1', updates);
        expect(result).toEqual(updatedProject);
      });

      it('should return null when project not found', async () => {
        mockProjectRepository.findById.mockResolvedValue(null);

        const result = await projectService.updateProject('nonexistent', { name: 'Updated' });

        expect(result).toBeNull();
      });
    });

    describe('deleteProject', () => {
      it('should delete a project successfully', async () => {
        // Mock findById for getting project info for event publishing
        mockProjectRepository.findById.mockResolvedValue(mockProject);
        mockProjectRepository.delete.mockResolvedValue(true);

        const result = await projectService.deleteProject('1');

        expect(mockProjectRepository.findById).toHaveBeenCalledWith('1');
        expect(mockProjectRepository.delete).toHaveBeenCalledWith('1');
        expect(result).toBe(true);
      });

      it('should return false when project not found', async () => {
        mockProjectRepository.findById.mockResolvedValue(null);

        const result = await projectService.deleteProject('nonexistent');

        expect(result).toBe(false);
      });
    });
  });

  // ===== TEAM MEMBER MANAGEMENT TESTS =====
  describe('Team Member Management', () => {
    const mockProject = {
      id: '1',
      name: 'Test Project',
      ownerId: 'user1',
      teamMembers: ['user2', 'user3'],
      status: ProjectStatus.ACTIVE,
      startDate: new Date(),
      complianceFrameworks: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    describe('addTeamMember', () => {
      it('should add a team member successfully', async () => {
        const updatedProject = {
          ...mockProject,
          teamMembers: [...mockProject.teamMembers, 'user4']
        };

        mockProjectRepository.addTeamMember.mockResolvedValue(updatedProject);

        const result = await projectService.addTeamMember('1', 'user4');

        expect(mockProjectRepository.addTeamMember).toHaveBeenCalledWith('1', 'user4');
        expect(result).toEqual(updatedProject);
        expect(result?.teamMembers).toContain('user4');
      });

      it('should return null when project not found', async () => {
        mockProjectRepository.addTeamMember.mockResolvedValue(null);

        const result = await projectService.addTeamMember('nonexistent', 'user4');

        expect(result).toBeNull();
      });

      it('should handle errors when adding team member', async () => {
        const error = new Error('Database error');
        mockProjectRepository.addTeamMember.mockRejectedValue(error);

        await expect(projectService.addTeamMember('1', 'user4')).rejects.toThrow('Database error');
      });
    });

    describe('removeTeamMember', () => {
      it('should remove a team member successfully', async () => {
        const updatedProject = {
          ...mockProject,
          teamMembers: ['user3'] // user2 removed
        };

        mockProjectRepository.removeTeamMember.mockResolvedValue(updatedProject);

        const result = await projectService.removeTeamMember('1', 'user2');

        expect(mockProjectRepository.removeTeamMember).toHaveBeenCalledWith('1', 'user2');
        expect(result).toEqual(updatedProject);
        expect(result?.teamMembers).not.toContain('user2');
      });

      it('should return null when project not found', async () => {
        mockProjectRepository.removeTeamMember.mockResolvedValue(null);

        const result = await projectService.removeTeamMember('nonexistent', 'user2');

        expect(result).toBeNull();
      });
    });

    describe('validateTeamMemberAccess', () => {
      beforeEach(() => {
        mockProjectRepository.findById.mockResolvedValue(mockProject);
      });

      it('should grant access to project owner', async () => {
        const hasAccess = await projectService.validateTeamMemberAccess('1', 'user1');
        expect(hasAccess).toBe(true);
      });

      it('should grant access to team members', async () => {
        const hasAccess = await projectService.validateTeamMemberAccess('1', 'user2');
        expect(hasAccess).toBe(true);
      });

      it('should deny access to non-members', async () => {
        const hasAccess = await projectService.validateTeamMemberAccess('1', 'user4');
        expect(hasAccess).toBe(false);
      });

      it('should deny access when project not found', async () => {
        mockProjectRepository.findById.mockResolvedValue(null);

        const hasAccess = await projectService.validateTeamMemberAccess('nonexistent', 'user1');
        expect(hasAccess).toBe(false);
      });
    });

    describe('getProjectsByTeamMember', () => {
      it('should return projects for a team member', async () => {
        const mockProjects = [mockProject];
        mockProjectRepository.findByTeamMember.mockResolvedValue({
          projects: mockProjects,
          total: 1
        });

        const result = await projectService.getProjectsByTeamMember('user2');

        expect(mockProjectRepository.findByTeamMember).toHaveBeenCalledWith('user2', {
          status: undefined,
          limit: 50,
          offset: 0
        });
        expect(result).toEqual({
          projects: mockProjects,
          total: 1,
          page: 1,
          totalPages: 1
        });
      });

      it('should apply filters when getting projects by team member', async () => {
        const filters = {
          status: ProjectStatus.ACTIVE,
          page: 2,
          limit: 10
        };

        mockProjectRepository.findByTeamMember.mockResolvedValue({
          projects: [],
          total: 0
        });

        await projectService.getProjectsByTeamMember('user2', filters);

        expect(mockProjectRepository.findByTeamMember).toHaveBeenCalledWith('user2', {
          status: ProjectStatus.ACTIVE,
          limit: 10,
          offset: 10
        });
      });
    });
  });

  // ===== MILESTONE TRACKING TESTS =====
  describe('Milestone Tracking', () => {
    const mockMilestone = {
      id: '1',
      projectId: 'project1',
      name: 'Test Milestone',
      description: 'Test milestone description',
      status: MilestoneStatus.UPCOMING,
      completionPercentage: 0,
      dueDate: new Date('2024-12-31'),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const mockProject = {
      id: 'project1',
      name: 'Test Project',
      ownerId: 'user1',
      teamMembers: [],
      status: ProjectStatus.ACTIVE,
      startDate: new Date(),
      complianceFrameworks: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    // Get the mocked milestone repository from milestone service
    let mockMilestoneServiceRepository: jest.Mocked<MilestoneRepository>;
    let mockProjectServiceRepository: jest.Mocked<ProjectRepository>;

    beforeEach(() => {
      mockMilestoneServiceRepository = (milestoneService as any).milestoneRepository;
      mockProjectServiceRepository = (milestoneService as any).projectRepository;
    });

    describe('createMilestone', () => {
      it('should create a milestone with default values', async () => {
        const milestoneData = {
          projectId: 'project1',
          name: 'New Milestone',
          dueDate: new Date('2024-12-31')
        };

        const expectedMilestone = {
          ...milestoneData,
          id: '1',
          status: MilestoneStatus.UPCOMING,
          completionPercentage: 0,
          createdAt: expect.any(Date),
          updatedAt: expect.any(Date)
        };

        mockProjectServiceRepository.findById.mockResolvedValue(mockProject);
        mockMilestoneServiceRepository.create.mockResolvedValue(expectedMilestone as any);

        const result = await milestoneService.createMilestone(milestoneData);

        expect(mockProjectServiceRepository.findById).toHaveBeenCalledWith('project1');
        expect(mockMilestoneServiceRepository.create).toHaveBeenCalledWith({
          ...milestoneData,
          status: MilestoneStatus.UPCOMING,
          completionPercentage: 0
        });
        expect(result).toEqual(expectedMilestone);
      });

      it('should throw error when project not found', async () => {
        const milestoneData = {
          projectId: 'nonexistent',
          name: 'New Milestone',
          dueDate: new Date()
        };

        mockProjectServiceRepository.findById.mockResolvedValue(null);

        await expect(milestoneService.createMilestone(milestoneData)).rejects.toThrow('Project not found');
      });
    });

    describe('getMilestone', () => {
      it('should return a milestone when found', async () => {
        mockMilestoneServiceRepository.findById.mockResolvedValue(mockMilestone);

        const result = await milestoneService.getMilestone('1');

        expect(mockMilestoneServiceRepository.findById).toHaveBeenCalledWith('1');
        expect(result).toEqual(mockMilestone);
      });

      it('should return null when milestone not found', async () => {
        mockMilestoneServiceRepository.findById.mockResolvedValue(null);

        const result = await milestoneService.getMilestone('nonexistent');

        expect(result).toBeNull();
      });
    });

    describe('getProjectMilestones', () => {
      it('should return all milestones for a project', async () => {
        const mockMilestones = [mockMilestone];
        mockMilestoneServiceRepository.findByProjectId.mockResolvedValue(mockMilestones);

        const result = await milestoneService.getProjectMilestones('project1');

        expect(mockMilestoneServiceRepository.findByProjectId).toHaveBeenCalledWith('project1');
        expect(result).toEqual(mockMilestones);
      });
    });

    describe('updateMilestone', () => {
      it('should update a milestone successfully', async () => {
        const updates = { name: 'Updated Milestone', description: 'Updated description' };
        const updatedMilestone = { ...mockMilestone, ...updates };

        mockMilestoneServiceRepository.update.mockResolvedValue(updatedMilestone);

        const result = await milestoneService.updateMilestone('1', updates);

        expect(mockMilestoneServiceRepository.update).toHaveBeenCalledWith('1', updates);
        expect(result).toEqual(updatedMilestone);
      });

      it('should return null when milestone not found', async () => {
        mockMilestoneServiceRepository.update.mockResolvedValue(null);

        const result = await milestoneService.updateMilestone('nonexistent', { name: 'Updated' });

        expect(result).toBeNull();
      });
    });

    describe('deleteMilestone', () => {
      it('should delete a milestone successfully', async () => {
        mockMilestoneServiceRepository.delete.mockResolvedValue(true);

        const result = await milestoneService.deleteMilestone('1');

        expect(mockMilestoneServiceRepository.delete).toHaveBeenCalledWith('1');
        expect(result).toBe(true);
      });

      it('should return false when milestone not found', async () => {
        mockMilestoneServiceRepository.delete.mockResolvedValue(false);

        const result = await milestoneService.deleteMilestone('nonexistent');

        expect(result).toBe(false);
      });
    });

    describe('updateMilestoneStatus', () => {
      it('should update milestone status successfully', async () => {
        const updatedMilestone = { ...mockMilestone, status: MilestoneStatus.IN_PROGRESS };
        mockMilestoneServiceRepository.updateStatus.mockResolvedValue(updatedMilestone);

        const result = await milestoneService.updateMilestoneStatus('1', MilestoneStatus.IN_PROGRESS);

        expect(mockMilestoneServiceRepository.updateStatus).toHaveBeenCalledWith('1', MilestoneStatus.IN_PROGRESS);
        expect(result?.status).toBe(MilestoneStatus.IN_PROGRESS);
      });
    });

    describe('updateMilestoneProgress', () => {
      it('should update progress and auto-update status to COMPLETED when 100%', async () => {
        const progressMilestone = { ...mockMilestone, completionPercentage: 100 };
        const completedMilestone = { ...progressMilestone, status: MilestoneStatus.COMPLETED };

        mockMilestoneServiceRepository.updateCompletionPercentage.mockResolvedValue(progressMilestone);
        mockMilestoneServiceRepository.updateStatus.mockResolvedValue(completedMilestone);
        mockMilestoneServiceRepository.findById.mockResolvedValue(completedMilestone);

        const result = await milestoneService.updateMilestoneProgress('1', 100);

        expect(mockMilestoneServiceRepository.updateCompletionPercentage).toHaveBeenCalledWith('1', 100);
        expect(mockMilestoneServiceRepository.updateStatus).toHaveBeenCalledWith('1', MilestoneStatus.COMPLETED);
        expect(result?.completionPercentage).toBe(100);
        expect(result?.status).toBe(MilestoneStatus.COMPLETED);
      });

      it('should update status to IN_PROGRESS when progress > 0 and status is UPCOMING', async () => {
        const progressMilestone = { ...mockMilestone, completionPercentage: 50 };
        const inProgressMilestone = { ...progressMilestone, status: MilestoneStatus.IN_PROGRESS };

        mockMilestoneServiceRepository.updateCompletionPercentage.mockResolvedValue(progressMilestone);
        mockMilestoneServiceRepository.updateStatus.mockResolvedValue(inProgressMilestone);
        mockMilestoneServiceRepository.findById.mockResolvedValue(inProgressMilestone);

        const result = await milestoneService.updateMilestoneProgress('1', 50);

        expect(mockMilestoneServiceRepository.updateStatus).toHaveBeenCalledWith('1', MilestoneStatus.IN_PROGRESS);
        expect(result?.status).toBe(MilestoneStatus.IN_PROGRESS);
      });

      it('should validate completion percentage range', async () => {
        await expect(milestoneService.updateMilestoneProgress('1', -10))
          .rejects.toThrow('Completion percentage must be between 0 and 100');
        
        await expect(milestoneService.updateMilestoneProgress('1', 150))
          .rejects.toThrow('Completion percentage must be between 0 and 100');
      });

      it('should return null when milestone not found', async () => {
        mockMilestoneServiceRepository.updateCompletionPercentage.mockResolvedValue(null);

        const result = await milestoneService.updateMilestoneProgress('nonexistent', 50);

        expect(result).toBeNull();
      });
    });
  });

  // ===== ADDITIONAL PROJECT MANAGEMENT TESTS =====
  describe('Additional Project Management Features', () => {
    const mockProject = {
      id: '1',
      name: 'Test Project',
      ownerId: 'user1',
      teamMembers: ['user2', 'user3'],
      status: ProjectStatus.ACTIVE,
      startDate: new Date(),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      complianceFrameworks: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    describe('updateProjectStatus', () => {
      it('should update project status successfully', async () => {
        const updatedProject = { ...mockProject, status: ProjectStatus.COMPLETED };
        mockProjectRepository.updateStatus.mockResolvedValue(updatedProject);

        const result = await projectService.updateProjectStatus('1', ProjectStatus.COMPLETED);

        expect(mockProjectRepository.updateStatus).toHaveBeenCalledWith('1', ProjectStatus.COMPLETED);
        expect(result?.status).toBe(ProjectStatus.COMPLETED);
      });

      it('should return null when project not found', async () => {
        mockProjectRepository.updateStatus.mockResolvedValue(null);

        const result = await projectService.updateProjectStatus('nonexistent', ProjectStatus.COMPLETED);

        expect(result).toBeNull();
      });
    });

    describe('updateProjectTimeline', () => {
      it('should update project timeline successfully', async () => {
        const newStartDate = new Date('2024-01-01');
        const newEndDate = new Date('2024-12-31');
        const updatedProject = { ...mockProject, startDate: newStartDate, endDate: newEndDate };

        mockProjectRepository.updateTimeline.mockResolvedValue(updatedProject);

        const result = await projectService.updateProjectTimeline('1', newStartDate, newEndDate);

        expect(mockProjectRepository.updateTimeline).toHaveBeenCalledWith('1', newStartDate, newEndDate);
        expect(result?.startDate).toEqual(newStartDate);
        expect(result?.endDate).toEqual(newEndDate);
      });
    });

    describe('getProjectStatistics', () => {
      it('should calculate project statistics correctly', async () => {
        const mockMilestones = [
          {
            id: '1',
            projectId: '1',
            name: 'Milestone 1',
            status: MilestoneStatus.COMPLETED,
            completionPercentage: 100,
            dueDate: new Date(),
            createdAt: new Date(),
            updatedAt: new Date()
          },
          {
            id: '2',
            projectId: '1',
            name: 'Milestone 2',
            status: MilestoneStatus.IN_PROGRESS,
            completionPercentage: 50,
            dueDate: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago (overdue)
            createdAt: new Date(),
            updatedAt: new Date()
          }
        ];

        mockProjectRepository.findById.mockResolvedValue(mockProject);
        mockMilestoneRepository.findByProjectId.mockResolvedValue(mockMilestones);

        const statistics = await projectService.getProjectStatistics('1');
        
        expect(statistics).toBeDefined();
        expect(statistics?.totalTeamMembers).toBe(2);
        expect(statistics?.totalMilestones).toBe(2);
        expect(statistics?.completedMilestones).toBe(1);
        expect(statistics?.overdueMilestones).toBe(1);
        expect(statistics?.projectProgress).toBe(75); // (100 + 50) / 2
        expect(statistics?.daysRemaining).toBeGreaterThan(25);
      });

      it('should return null when project not found', async () => {
        mockProjectRepository.findById.mockResolvedValue(null);

        const result = await projectService.getProjectStatistics('nonexistent');

        expect(result).toBeNull();
      });

      it('should handle projects with no milestones', async () => {
        mockProjectRepository.findById.mockResolvedValue(mockProject);
        mockMilestoneRepository.findByProjectId.mockResolvedValue([]);

        const statistics = await projectService.getProjectStatistics('1');
        
        expect(statistics?.totalMilestones).toBe(0);
        expect(statistics?.completedMilestones).toBe(0);
        expect(statistics?.overdueMilestones).toBe(0);
        expect(statistics?.projectProgress).toBe(0);
      });
    });

    describe('getProjectsOverview', () => {
      it('should calculate projects overview correctly', async () => {
        const mockProjects = [
          { ...mockProject, status: ProjectStatus.ACTIVE },
          { ...mockProject, id: '2', status: ProjectStatus.COMPLETED },
          { ...mockProject, id: '3', status: ProjectStatus.DRAFT },
          { 
            ...mockProject, 
            id: '4', 
            status: ProjectStatus.ACTIVE,
            endDate: new Date(Date.now() - 24 * 60 * 60 * 1000) // overdue
          }
        ];

        mockProjectRepository.findAll.mockResolvedValue({
          projects: mockProjects,
          total: mockProjects.length
        });

        const overview = await projectService.getProjectsOverview();

        expect(overview.totalProjects).toBe(4);
        expect(overview.activeProjects).toBe(2);
        expect(overview.completedProjects).toBe(1);
        expect(overview.overdueProjects).toBe(1);
        expect(overview.projectsByStatus[ProjectStatus.ACTIVE]).toBe(2);
        expect(overview.projectsByStatus[ProjectStatus.COMPLETED]).toBe(1);
        expect(overview.projectsByStatus[ProjectStatus.DRAFT]).toBe(1);
      });
    });

    describe('bulkUpdateProjectStatus', () => {
      it('should update multiple projects successfully', async () => {
        const projectIds = ['1', '2', '3'];
        const updatedProject = { ...mockProject, status: ProjectStatus.COMPLETED };

        mockProjectRepository.updateStatus
          .mockResolvedValueOnce(updatedProject)
          .mockResolvedValueOnce(updatedProject)
          .mockResolvedValueOnce(null); // Third project not found

        const result = await projectService.bulkUpdateProjectStatus(projectIds, ProjectStatus.COMPLETED);

        expect(result.updated).toEqual(['1', '2']);
        expect(result.failed).toEqual(['3']);
        expect(mockProjectRepository.updateStatus).toHaveBeenCalledTimes(3);
      });

      it('should handle errors during bulk update', async () => {
        const projectIds = ['1', '2'];
        const updatedProject = { ...mockProject, status: ProjectStatus.COMPLETED };

        mockProjectRepository.updateStatus
          .mockResolvedValueOnce(updatedProject)
          .mockRejectedValueOnce(new Error('Database error'));

        const result = await projectService.bulkUpdateProjectStatus(projectIds, ProjectStatus.COMPLETED);

        expect(result.updated).toEqual(['1']);
        expect(result.failed).toEqual(['2']);
      });
    });
  });
});