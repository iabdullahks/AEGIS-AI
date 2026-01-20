-- Migration: Create model_versions table
-- Created: 2024-01-15

-- Create enum type for deployment status
CREATE TYPE deployment_status AS ENUM (
  'pending',
  'deploying',
  'deployed',
  'failed',
  'stopped'
);

-- Create model_versions table
CREATE TABLE model_versions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  model_id UUID NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  version VARCHAR(50) NOT NULL CHECK (length(version) > 0),
  changes TEXT,
  performance_metrics JSONB DEFAULT '{}',
  deployment_status deployment_status NOT NULL DEFAULT 'pending',
  artifact_path VARCHAR(500),
  model_size BIGINT CHECK (model_size >= 0),
  training_duration INTEGER CHECK (training_duration >= 0),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Ensure unique version per model
  UNIQUE(model_id, version)
);

-- Create indexes
CREATE INDEX idx_model_versions_model_id ON model_versions(model_id);
CREATE INDEX idx_model_versions_version ON model_versions(version);
CREATE INDEX idx_model_versions_deployment_status ON model_versions(deployment_status);
CREATE INDEX idx_model_versions_created_at ON model_versions(created_at);

-- Create trigger for updated_at
CREATE TRIGGER update_model_versions_updated_at
  BEFORE UPDATE ON model_versions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();