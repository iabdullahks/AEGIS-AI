-- Migration: Create model_deployments table
-- Created: 2024-01-15

-- Create model_deployments table
CREATE TABLE model_deployments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  model_id UUID NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  version_id UUID NOT NULL REFERENCES model_versions(id) ON DELETE CASCADE,
  environment VARCHAR(50) NOT NULL CHECK (environment IN ('development', 'staging', 'production', 'testing')),
  endpoint VARCHAR(500),
  status deployment_status NOT NULL DEFAULT 'pending',
  deployed_at TIMESTAMP WITH TIME ZONE,
  undeployed_at TIMESTAMP WITH TIME ZONE,
  replicas INTEGER DEFAULT 1 CHECK (replicas >= 0 AND replicas <= 100),
  resources JSONB DEFAULT '{}',
  configuration JSONB DEFAULT '{}',
  health_check_url VARCHAR(500),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  
  -- Ensure unique deployment per model version and environment
  UNIQUE(model_id, version_id, environment)
);

-- Create indexes
CREATE INDEX idx_model_deployments_model_id ON model_deployments(model_id);
CREATE INDEX idx_model_deployments_version_id ON model_deployments(version_id);
CREATE INDEX idx_model_deployments_environment ON model_deployments(environment);
CREATE INDEX idx_model_deployments_status ON model_deployments(status);
CREATE INDEX idx_model_deployments_deployed_at ON model_deployments(deployed_at);
CREATE INDEX idx_model_deployments_created_at ON model_deployments(created_at);

-- Create trigger for updated_at
CREATE TRIGGER update_model_deployments_updated_at
  BEFORE UPDATE ON model_deployments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();