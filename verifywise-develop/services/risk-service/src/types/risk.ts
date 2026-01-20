export enum RiskCategory {
  TECHNICAL = 'technical',
  OPERATIONAL = 'operational',
  COMPLIANCE = 'compliance',
  SECURITY = 'security',
  PRIVACY = 'privacy',
  ETHICAL = 'ethical',
  FINANCIAL = 'financial',
  REPUTATIONAL = 'reputational'
}

export enum RiskSeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low'
}

export enum RiskLikelihood {
  VERY_HIGH = 'very_high',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  VERY_LOW = 'very_low'
}

export enum RiskStatus {
  IDENTIFIED = 'identified',
  ASSESSED = 'assessed',
  MITIGATING = 'mitigating',
  MITIGATED = 'mitigated',
  ACCEPTED = 'accepted',
  CLOSED = 'closed'
}

export enum MitigationStatus {
  PLANNED = 'planned',
  IN_PROGRESS = 'in_progress',
  IMPLEMENTED = 'implemented',
  VERIFIED = 'verified',
  FAILED = 'failed'
}

export enum RiskLevel {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  MINIMAL = 'minimal'
}

export enum ComplianceStatus {
  COMPLIANT = 'compliant',
  NON_COMPLIANT = 'non_compliant',
  PARTIALLY_COMPLIANT = 'partially_compliant',
  UNDER_REVIEW = 'under_review',
  NOT_ASSESSED = 'not_assessed'
}

export interface ContactInfo {
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  primaryContact?: string;
}

export interface Risk {
  id: string;
  title: string;
  description: string;
  category: RiskCategory;
  severity: RiskSeverity;
  likelihood: RiskLikelihood;
  riskScore: number;
  status: RiskStatus;
  ownerId: string;
  relatedEntityType: 'project' | 'model' | 'vendor';
  relatedEntityId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Vendor {
  id: string;
  name: string;
  description: string;
  contactInfo: ContactInfo;
  riskLevel: RiskLevel;
  complianceStatus: ComplianceStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface VendorRisk {
  id: string;
  vendorId: string;
  riskId: string;
  identifiedDate: Date;
  assessmentNotes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RiskMitigation {
  id: string;
  riskId: string;
  strategy: string;
  status: MitigationStatus;
  implementationDate?: Date;
  effectiveness: number;
  assignedTo?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RiskAssessment {
  id: string;
  riskId: string;
  assessedBy: string;
  assessmentDate: Date;
  severityRating: RiskSeverity;
  likelihoodRating: RiskLikelihood;
  impactAnalysis: string;
  recommendations?: string;
  createdAt: Date;
  updatedAt: Date;
}
