-- Create compliance_records table
CREATE TABLE IF NOT EXISTS compliance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL,
  framework VARCHAR(50) NOT NULL,
  ce_marking_status VARCHAR(50),
  ce_marking_number VARCHAR(100),
  ce_marking_date TIMESTAMP,
  documentation_url VARCHAR(500),
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT compliance_records_project_id_fkey FOREIGN KEY (project_id) 
    REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT compliance_records_framework_check CHECK (framework IN ('eu_ai_act', 'iso_42001', 'nist_ai_rmf', 'iso_27001')),
  CONSTRAINT compliance_records_ce_marking_status_check CHECK (ce_marking_status IS NULL OR ce_marking_status IN ('not_started', 'in_progress', 'submitted', 'approved', 'rejected'))
);

-- Create index on project_id for faster queries
CREATE INDEX IF NOT EXISTS idx_compliance_records_project_id ON compliance_records(project_id);

-- Create index on framework for filtering
CREATE INDEX IF NOT EXISTS idx_compliance_records_framework ON compliance_records(framework);

-- Create index on ce_marking_status for filtering
CREATE INDEX IF NOT EXISTS idx_compliance_records_ce_marking_status ON compliance_records(ce_marking_status);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_compliance_records_updated_at
  BEFORE UPDATE ON compliance_records
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
