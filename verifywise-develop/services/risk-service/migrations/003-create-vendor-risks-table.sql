-- Create vendor_risks junction table
CREATE TABLE IF NOT EXISTS vendor_risks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  risk_id UUID NOT NULL REFERENCES risks(id) ON DELETE CASCADE,
  identified_date TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  assessment_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(vendor_id, risk_id)
);

-- Create indexes for vendor_risks table
CREATE INDEX IF NOT EXISTS idx_vendor_risks_vendor_id ON vendor_risks(vendor_id);
CREATE INDEX IF NOT EXISTS idx_vendor_risks_risk_id ON vendor_risks(risk_id);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_vendor_risks_updated_at
  BEFORE UPDATE ON vendor_risks
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
