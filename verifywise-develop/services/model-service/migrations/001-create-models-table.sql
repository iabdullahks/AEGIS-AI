-- Migration: Create models table
-- Created: 2024-01-15

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create enum types
CREATE TYPE model_type AS ENUM (
  'classification',
  'regression',
  'clustering',
  'nlp',
  'computer_vision',
  'reinforcement_learning',
  'generative',
  'other'
);

CREATE TYPE model_status AS ENUM (
  'draft',
  'training',
  'trained',
  'deployed',
  'retired',
  'failed'
);

-- Create models table
CREATE TABLE models (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL CHECK (length(name) > 0),
  description TEXT,
  type model_type NOT NULL,
  framework VARCHAR(100) NOT NULL CHECK (length(framework) > 0),
  version VARCHAR(50) NOT NULL CHECK (length(version) > 0),
  status model_status NOT NULL DEFAULT 'draft',
  owner_id UUID NOT NULL,
  project_id UUID,
  training_data TEXT,
  parameters JSONB NOT NULL DEFAULT '{}',
  tags TEXT[],
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_models_owner_id ON models(owner_id);
CREATE INDEX idx_models_project_id ON models(project_id);
CREATE INDEX idx_models_status ON models(status);
CREATE INDEX idx_models_type ON models(type);
CREATE INDEX idx_models_name ON models(name);
CREATE INDEX idx_models_created_at ON models(created_at);

-- Create trigger for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_models_updated_at
  BEFORE UPDATE ON models
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();