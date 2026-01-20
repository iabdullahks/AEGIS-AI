export enum ModelType {
  CLASSIFICATION = 'classification',
  REGRESSION = 'regression',
  CLUSTERING = 'clustering',
  NLP = 'nlp',
  COMPUTER_VISION = 'computer_vision',
  REINFORCEMENT_LEARNING = 'reinforcement_learning',
  GENERATIVE = 'generative',
  OTHER = 'other'
}

export enum ModelStatus {
  DRAFT = 'draft',
  TRAINING = 'training',
  TRAINED = 'trained',
  DEPLOYED = 'deployed',
  RETIRED = 'retired',
  FAILED = 'failed'
}

export enum DeploymentStatus {
  PENDING = 'pending',
  DEPLOYING = 'deploying',
  DEPLOYED = 'deployed',
  FAILED = 'failed',
  STOPPED = 'stopped'
}

export interface ModelAttributes {
  id: string;
  name: string;
  description?: string;
  type: ModelType;
  framework: string;
  version: string;
  status: ModelStatus;
  ownerId: string;
  projectId?: string;
  trainingData?: string;
  parameters: Record<string, any>;
  tags?: string[];
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ModelVersionAttributes {
  id: string;
  modelId: string;
  version: string;
  changes?: string;
  performanceMetrics?: Record<string, number>;
  deploymentStatus: DeploymentStatus;
  artifactPath?: string;
  modelSize?: number;
  trainingDuration?: number;
  metadata?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface ModelMetricsAttributes {
  id: string;
  modelId: string;
  versionId?: string;
  accuracy?: number;
  precision?: number;
  recall?: number;
  f1Score?: number;
  auc?: number;
  rmse?: number;
  mae?: number;
  customMetrics?: Record<string, number>;
  evaluationDate: Date;
  evaluationContext?: string;
  datasetSize?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface ModelDeploymentAttributes {
  id: string;
  modelId: string;
  versionId: string;
  environment: string;
  endpoint?: string;
  status: DeploymentStatus;
  deployedAt?: Date;
  undeployedAt?: Date;
  replicas?: number;
  resources?: {
    cpu?: string;
    memory?: string;
    gpu?: string;
  };
  configuration?: Record<string, any>;
  healthCheckUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Creation interfaces (without auto-generated fields)
export interface ModelCreationAttributes extends Omit<ModelAttributes, 'id' | 'createdAt' | 'updatedAt'> {}
export interface ModelVersionCreationAttributes extends Omit<ModelVersionAttributes, 'id' | 'createdAt' | 'updatedAt'> {}
export interface ModelMetricsCreationAttributes extends Omit<ModelMetricsAttributes, 'id' | 'createdAt' | 'updatedAt'> {}
export interface ModelDeploymentCreationAttributes extends Omit<ModelDeploymentAttributes, 'id' | 'createdAt' | 'updatedAt'> {}

// Update interfaces (all fields optional except id)
export interface ModelUpdateAttributes extends Partial<Omit<ModelAttributes, 'id' | 'createdAt' | 'updatedAt'>> {}
export interface ModelVersionUpdateAttributes extends Partial<Omit<ModelVersionAttributes, 'id' | 'modelId' | 'createdAt' | 'updatedAt'>> {}
export interface ModelMetricsUpdateAttributes extends Partial<Omit<ModelMetricsAttributes, 'id' | 'modelId' | 'createdAt' | 'updatedAt'>> {}
export interface ModelDeploymentUpdateAttributes extends Partial<Omit<ModelDeploymentAttributes, 'id' | 'modelId' | 'versionId' | 'createdAt' | 'updatedAt'>> {}