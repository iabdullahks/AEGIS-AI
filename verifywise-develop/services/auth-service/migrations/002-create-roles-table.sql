-- Migration: Create roles table
-- Created: 2026-01-15

CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE UNIQUE INDEX idx_roles_name ON roles(name);

-- Create trigger to update updated_at timestamp
CREATE TRIGGER update_roles_updated_at BEFORE UPDATE ON roles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default roles
INSERT INTO roles (name, description, permissions) VALUES
  ('admin', 'Administrator with full access', '["*"]'::jsonb),
  ('user', 'Standard user with basic access', '["read:own", "write:own"]'::jsonb),
  ('editor', 'Editor with content management access', '["read:all", "write:all"]'::jsonb),
  ('viewer', 'Viewer with read-only access', '["read:all"]'::jsonb),
  ('auditor', 'Auditor with audit and compliance access', '["read:all", "audit:all"]'::jsonb)
ON CONFLICT (name) DO NOTHING;
