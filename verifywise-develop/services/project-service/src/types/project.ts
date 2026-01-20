export enum ProjectStatus {
  DRAFT = 'draft',
  ACTIVE = 'active',
  ON_HOLD = 'on_hold',
  COMPLETED = 'completed',
  ARCHIVED = 'archived'
}

export enum AssessmentStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  REVIEWED = 'reviewed'
}

export enum ComplianceFramework {
  EU_AI_ACT = 'eu_ai_act',
  ISO_42001 = 'iso_42001',
  NIST_AI_RMF = 'nist_ai_rmf',
  ISO_27001 = 'iso_27001'
}

export enum TaskStatus {
  TODO = 'todo',
  IN_PROGRESS = 'in_progress',
  BLOCKED = 'blocked',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export enum Priority {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export enum MilestoneStatus {
  UPCOMING = 'upcoming',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  MISSED = 'missed'
}

export enum CEMarkingStatus {
  NOT_STARTED = 'not_started',
  IN_PROGRESS = 'in_progress',
  SUBMITTED = 'submitted',
  APPROVED = 'approved',
  REJECTED = 'rejected'
}

export interface AssessmentQuestion {
  id: string;
  question: string;
  answer?: string;
  aiSuggestedAnswer?: string;
  status: 'unanswered' | 'answered' | 'reviewed';
  category?: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  status: ProjectStatus;
  ownerId: string;
  teamMembers: string[];
  startDate: Date;
  endDate?: Date;
  complianceFrameworks: ComplianceFramework[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Assessment {
  id: string;
  projectId: string;
  framework: ComplianceFramework;
  status: AssessmentStatus;
  completionPercentage: number;
  questions: AssessmentQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Task {
  id: string;
  projectId: string;
  title: string;
  description?: string;
  assigneeId?: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface Milestone {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  dueDate: Date;
  status: MilestoneStatus;
  completionPercentage: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ComplianceRecord {
  id: string;
  projectId: string;
  framework: ComplianceFramework;
  ceMarkingStatus?: CEMarkingStatus;
  ceMarkingNumber?: string;
  ceMarkingDate?: Date;
  documentationUrl?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}
