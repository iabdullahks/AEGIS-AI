import { ProjectModel } from './Project';
import { AssessmentModel } from './Assessment';
import { TaskModel } from './Task';
import { MilestoneModel } from './Milestone';
import { ComplianceRecordModel } from './ComplianceRecord';

// Define associations
ProjectModel.hasMany(AssessmentModel, {
  foreignKey: 'projectId',
  as: 'assessments',
});

AssessmentModel.belongsTo(ProjectModel, {
  foreignKey: 'projectId',
  as: 'project',
});

ProjectModel.hasMany(TaskModel, {
  foreignKey: 'projectId',
  as: 'tasks',
});

TaskModel.belongsTo(ProjectModel, {
  foreignKey: 'projectId',
  as: 'project',
});

ProjectModel.hasMany(MilestoneModel, {
  foreignKey: 'projectId',
  as: 'milestones',
});

MilestoneModel.belongsTo(ProjectModel, {
  foreignKey: 'projectId',
  as: 'project',
});

ProjectModel.hasMany(ComplianceRecordModel, {
  foreignKey: 'projectId',
  as: 'complianceRecords',
});

ComplianceRecordModel.belongsTo(ProjectModel, {
  foreignKey: 'projectId',
  as: 'project',
});

export {
  ProjectModel,
  AssessmentModel,
  TaskModel,
  MilestoneModel,
  ComplianceRecordModel,
};
