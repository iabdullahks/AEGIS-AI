-- Create milestones table
CREATE TABLE IF NOT EXISTS milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  due_date TIMESTAMP NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'upcoming',
  completion_percentage INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT milestones_project_id_fkey FOREIGN KEY (project_id) 
    REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT milestones_status_check CHECK (status IN ('upcoming', 'in_progress', 'completed', 'missed')),
  CONSTRAINT milestones_completion_percentage_check CHECK (completion_percentage >= 0 AND completion_percentage <= 100)
);

-- Create index on project_id for faster queries
CREATE INDEX IF NOT EXISTS idx_milestones_project_id ON milestones(project_id);

-- Create index on status for filtering
CREATE INDEX IF NOT EXISTS idx_milestones_status ON milestones(status);

-- Create index on due_date for sorting
CREATE INDEX IF NOT EXISTS idx_milestones_due_date ON milestones(due_date);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_milestones_updated_at
  BEFORE UPDATE ON milestones
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
