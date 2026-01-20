-- Create risk_mitigations table
CREATE TABLE IF NOT EXISTS risk_mitigations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  risk_id UUID NOT NULL REFERENCES risks(id) ON DELETE CASCADE,
  strategy TEXT NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'in_progress', 'implemented', 'verified', 'failed')),
  implementation_date TIMESTAMP WITH TIME ZONE,
  effectiveness DECIMAL(5, 2) NOT NULL DEFAULT 0 CHECK (effectiveness >= 0 AND effectiveness <= 100),
  assigned_to UUID,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for risk_mitigations table
CREATE INDEX IF NOT EXISTS idx_risk_mitigations_risk_id ON risk_mitigations(risk_id);
CREATE INDEX IF NOT EXISTS idx_risk_mitigations_status ON risk_mitigations(status);
CREATE INDEX IF NOT EXISTS idx_risk_mitigations_assigned_to ON risk_mitigations(assigned_to);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_risk_mitigations_updated_at
  BEFORE UPDATE ON risk_mitigations
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
