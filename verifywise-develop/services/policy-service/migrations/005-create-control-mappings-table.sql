-- Create control_mappings table
CREATE TABLE IF NOT EXISTS control_mappings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
  framework_id UUID NOT NULL REFERENCES compliance_frameworks(id) ON DELETE CASCADE,
  framework_code VARCHAR(50) NOT NULL,
  controls TEXT[] NOT NULL DEFAULT '{}',
  requirements TEXT[] NOT NULL DEFAULT '{}',
  mapping_details JSONB DEFAULT '{}',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(policy_id, framework_id)
);

-- Create indexes
CREATE INDEX idx_control_mappings_policy_id ON control_mappings(policy_id);
CREATE INDEX idx_control_mappings_framework_id ON control_mappings(framework_id);
CREATE INDEX idx_control_mappings_framework_code ON control_mappings(framework_code);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_control_mappings_updated_at
BEFORE UPDATE ON control_mappings
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
