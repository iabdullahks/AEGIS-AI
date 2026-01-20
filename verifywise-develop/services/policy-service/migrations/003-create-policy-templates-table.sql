-- Create policy_templates table
CREATE TABLE IF NOT EXISTS policy_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(50) NOT NULL,
  framework VARCHAR(50) NOT NULL,
  content TEXT NOT NULL,
  variables TEXT[] NOT NULL DEFAULT '{}',
  tags TEXT[],
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX idx_policy_templates_category ON policy_templates(category);
CREATE INDEX idx_policy_templates_framework ON policy_templates(framework);
CREATE INDEX idx_policy_templates_is_active ON policy_templates(is_active);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_policy_templates_updated_at
BEFORE UPDATE ON policy_templates
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
