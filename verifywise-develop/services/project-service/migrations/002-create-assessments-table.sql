-- Create assessments table
CREATE TABLE IF NOT EXISTS assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL,
  framework VARCHAR(50) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'not_started',
  completion_percentage INTEGER NOT NULL DEFAULT 0,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT assessments_project_id_fkey FOREIGN KEY (project_id) 
    REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT assessments_framework_check CHECK (framework IN ('eu_ai_act', 'iso_42001', 'nist_ai_rmf', 'iso_27001')),
  CONSTRAINT assessments_status_check CHECK (status IN ('not_started', 'in_progress', 'completed', 'reviewed')),
  CONSTRAINT assessments_completion_percentage_check CHECK (completion_percentage >= 0 AND completion_percentage <= 100)
);

-- Create index on project_id for faster queries
CREATE INDEX IF NOT EXISTS idx_assessments_project_id ON assessments(project_id);

-- Create index on framework for filtering
CREATE INDEX IF NOT EXISTS idx_assessments_framework ON assessments(framework);

-- Create index on status for filtering
CREATE INDEX IF NOT EXISTS idx_assessments_status ON assessments(status);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_assessments_updated_at
  BEFORE UPDATE ON assessments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
