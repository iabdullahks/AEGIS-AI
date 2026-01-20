-- Create compliance_frameworks table
CREATE TABLE IF NOT EXISTS compliance_frameworks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  version VARCHAR(50) NOT NULL,
  requirements JSONB NOT NULL DEFAULT '{}',
  controls JSONB NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE UNIQUE INDEX idx_compliance_frameworks_code ON compliance_frameworks(code);
CREATE INDEX idx_compliance_frameworks_is_active ON compliance_frameworks(is_active);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_compliance_frameworks_updated_at
BEFORE UPDATE ON compliance_frameworks
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
