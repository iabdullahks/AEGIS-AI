import Report from './Report';
import ReportTemplate from './ReportTemplate';
import DashboardConfig from './DashboardConfig';
import ActivityLog from './ActivityLog';
import Metrics from './Metrics';

// Define associations
Report.belongsTo(ReportTemplate, {
  foreignKey: 'templateId',
  as: 'template',
});

ReportTemplate.hasMany(Report, {
  foreignKey: 'templateId',
  as: 'reports',
});

export {
  Report,
  ReportTemplate,
  DashboardConfig,
  ActivityLog,
  Metrics,
};

export default {
  Report,
  ReportTemplate,
  DashboardConfig,
  ActivityLog,
  Metrics,
};