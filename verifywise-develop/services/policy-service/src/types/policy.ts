export enum PolicyStatus {
  DRAFT = 'draft',
  PENDING_APPROVAL = 'pending_approval',
  APPROVED = 'approved',
  PUBLISHED = 'published',
  ARCHIVED = 'archived',
  REJECTED = 'rejected',
}

export enum PolicyCategory {
  DATA_GOVERNANCE = 'data_governance',
  AI_ETHICS = 'ai_ethics',
  SECURITY = 'security',
  PRIVACY = 'privacy',
  COMPLIANCE = 'compliance',
  RISK_MANAGEMENT = 'risk_management',
  OPERATIONAL = 'operational',
  OTHER = 'other',
}

export enum ComplianceFramework {
  EU_AI_ACT = 'eu_ai_act',
  ISO_42001 = 'iso_42001',
  NIST_AI_RMF = 'nist_ai_rmf',
  ISO_27001 = 'iso_27001',
  GDPR = 'gdpr',
  SOC2 = 'soc2',
  HIPAA = 'hipaa',
  OTHER = 'other',
}

export interface PolicyAttributes {
  id: string;
  title: string;
  description: string;
  content: string;
  version: string;
  status: PolicyStatus;
  category: PolicyCategory;
  ownerId: string;
  approvedBy?: string;
  approvedAt?: Date;
  effectiveDate?: Date;
  expiryDate?: Date;
  tags?: string[];
  metadata?: Record<string, any>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PolicyVersionAttributes {
  id: string;
  policyId: string;
  version: string;
  content: string;
  changes: string;
  createdBy: string;
  createdAt?: Date;
}

export interface PolicyTemplateAttributes {
  id: string;
  name: string;
  description: string;
  category: PolicyCategory;
  framework: ComplianceFramework;
  content: string;
  variables: string[];
  tags?: string[];
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ComplianceFrameworkAttributes {
  id: string;
  name: string;
  code: ComplianceFramework;
  description: string;
  version: string;
  requirements: Record<string, any>;
  controls: Record<string, any>;
  isActive: boolean;
  metadata?: Record<string, any>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ControlMappingAttributes {
  id: string;
  policyId: string;
  frameworkId: string;
  frameworkCode: ComplianceFramework;
  controls: string[];
  requirements: string[];
  mappingDetails?: Record<string, any>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PolicyAcknowledgmentAttributes {
  id: string;
  policyId: string;
  userId: string;
  acknowledgedAt: Date;
  version: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt?: Date;
}

export interface CreatePolicyDTO {
  title: string;
  description: string;
  content: string;
  category: PolicyCategory;
  ownerId: string;
  effectiveDate?: Date;
  expiryDate?: Date;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface UpdatePolicyDTO {
  title?: string;
  description?: string;
  content?: string;
  category?: PolicyCategory;
  status?: PolicyStatus;
  effectiveDate?: Date;
  expiryDate?: Date;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface CreatePolicyTemplateDTO {
  name: string;
  description: string;
  category: PolicyCategory;
  framework: ComplianceFramework;
  content: string;
  variables: string[];
  tags?: string[];
}

export interface UpdatePolicyTemplateDTO {
  name?: string;
  description?: string;
  category?: PolicyCategory;
  framework?: ComplianceFramework;
  content?: string;
  variables?: string[];
  tags?: string[];
  isActive?: boolean;
}

export interface CreateControlMappingDTO {
  policyId: string;
  frameworkId: string;
  frameworkCode: ComplianceFramework;
  controls: string[];
  requirements: string[];
  mappingDetails?: Record<string, any>;
}

export interface PolicyFilter {
  status?: PolicyStatus;
  category?: PolicyCategory;
  ownerId?: string;
  tags?: string[];
  search?: string;
}

export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
