export enum ReportType {
  EXECUTIVE_SUMMARY = 'executive_summary',
  OPERATIONAL_REPORT = 'operational_report',
  COMPLIANCE_REPORT = 'compliance_report',
  RISK_ASSESSMENT = 'risk_assessment',
  MODEL_PERFORMANCE = 'model_performance',
  AUDIT_REPORT = 'audit_report',
  CUSTOM = 'custom',
}

export enum ReportFormat {
  PDF = 'pdf',
  DOCX = 'docx',
  JSON = 'json',
  CSV = 'csv',
}

export enum ReportStatus {
  PENDING = 'pending',
  GENERATING = 'generating',
  COMPLETED = 'completed',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

export enum DashboardType {
  EXECUTIVE = 'executive',
  OPERATIONAL = 'operational',
  CUSTOM = 'custom',
}

export enum MetricType {
  PROJECT_COUNT = 'project_count',
  RISK_COUNT = 'risk_count',
  MODEL_COUNT = 'model_count',
  COMPLIANCE_SCORE = 'compliance_score',
  ASSESSMENT_COMPLETION = 'assessment_completion',
  USER_ACTIVITY = 'user_activity',
  SYSTEM_PERFORMANCE = 'system_performance',
  COUNTER = 'counter',
  CUSTOM = 'custom',
}

export enum ActivityAction {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  VIEW = 'view',
  APPROVE = 'approve',
  REJECT = 'reject',
  ASSIGN = 'assign',
  COMPLETE = 'complete',
  ARCHIVE = 'archive',
  RESTORE = 'restore',
}

export interface ExecutiveMetrics {
  totalProjects: number;
  activeRisks: number;
  complianceScore: number;
  recentIncidents: number;
  trendData: TrendData[];
}

export interface OperationalMetrics {
  projectsInProgress: number;
  tasksOverdue: number;
  assessmentsCompleted: number;
  modelsRegistered: number;
  policiesPublished: number;
  notificationsSent: number;
}

export interface TrendData {
  date: string;
  value: number;
  label: string;
}

export interface CustomDashboard {
  id: string;
  name: string;
  widgets: DashboardWidget[];
  layout: DashboardLayout;
}

export interface DashboardWidget {
  id: string;
  type: string;
  title: string;
  config: Record<string, any>;
  position: WidgetPosition;
}

export interface WidgetPosition {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DashboardLayout {
  columns: number;
  rows: number;
  gridSize: number;
}

export interface ReportParameters {
  dateRange?: {
    startDate: string;
    endDate: string;
  };
  filters?: Record<string, any>;
  includeCharts?: boolean;
  includeDetails?: boolean;
  customFields?: string[];
}

export interface ActivityLogFilter {
  entityType?: string;
  entityId?: string;
  userId?: string;
  action?: ActivityAction;
  dateRange?: {
    startDate: string;
    endDate: string;
  };
  limit?: number;
  offset?: number;
}

export interface MetricsFilter {
  type?: MetricType;
  dateRange?: {
    startDate: string;
    endDate: string;
  };
  aggregation?: 'daily' | 'weekly' | 'monthly';
  groupBy?: string[];
}