-- Migration: Create model_metrics table
-- Created: 2024-01-15

-- Create model_metrics table
CREATE TABLE model_metrics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  model_id UUID NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  version_id UUID REFERENCES model_versions(id) ON DELETE CASCADE,
  accuracy DECIMAL(5,4) CHECK (accuracy >= 0 AND accuracy <= 1),
  precision DECIMAL(5,4) CHECK (precision >= 0 AND precision <= 1),
  recall DECIMAL(5,4) CHECK (recall >= 0 AND recall <= 1),
  f1_score DECIMAL(5,4) CHECK (f1_score >= 0 AND f1_score <= 1),
  auc DECIMAL(5,4) CHECK (auc >= 0 AND auc <= 1),
  rmse DECIMAL(10,6) CHECK (rmse >= 0),
  mae DECIMAL(10,6) CHECK (mae >= 0),
  custom_metrics JSONB DEFAULT '{}',
  evaluation_date TIMESTAMP WITH TIME ZONE NOT NULL,
  evaluation_context VARCHAR(255),
  dataset_size INTEGER CHECK (dataset_size >= 0),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Create indexes
CREATE INDEX idx_model_metrics_model_id ON model_metrics(model_id);
CREATE INDEX idx_model_metrics_version_id ON model_metrics(version_id);
CREATE INDEX idx_model_metrics_evaluation_date ON model_metrics(evaluation_date);
CREATE INDEX idx_model_metrics_evaluation_context ON model_metrics(evaluation_context);
CREATE INDEX idx_model_metrics_created_at ON model_metrics(created_at);

-- Create trigger for updated_at
CREATE TRIGGER update_model_metrics_updated_at
  BEFORE UPDATE ON model_metrics
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();