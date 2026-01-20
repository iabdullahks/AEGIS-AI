-- Create risk_assessments table
CREATE TABLE IF NOT EXISTS risk_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  risk_id UUID NOT NULL REFERENCES risks(id) ON DELETE CASCADE,
  assessed_by UUID NOT NULL,
  assessment_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  severity_rating VARCHAR(50) NOT NULL CHECK (severity_rating IN ('critical', 'high', 'medium', 'low')),
  likelihood_rating VARCHAR(50) NOT NULL CHECK (likelihood_rating IN ('very_high', 'high', 'medium', 'low', 'very_low')),
  impact_analysis TEXT NOT NULL,
  recommendations TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for risk_assessments table
CREATE INDEX IF NOT EXISTS idx_risk_assessments_risk_id ON risk_assessments(risk_id);
CREATE INDEX IF NOT EXISTS idx_risk_assessments_assessed_by ON risk_assessments(assessed_by);
CREATE INDEX IF NOT EXISTS idx_risk_assessments_assessment_date ON risk_assessments(assessment_date);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_risk_assessments_updated_at
  BEFORE UPDATE ON risk_assessments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
