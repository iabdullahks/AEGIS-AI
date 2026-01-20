-- Create policy_acknowledgments table
CREATE TABLE IF NOT EXISTS policy_acknowledgments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_id UUID NOT NULL REFERENCES policies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  acknowledged_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  version VARCHAR(50) NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(policy_id, user_id, version)
);

-- Create indexes
CREATE INDEX idx_policy_acknowledgments_policy_id ON policy_acknowledgments(policy_id);
CREATE INDEX idx_policy_acknowledgments_user_id ON policy_acknowledgments(user_id);
CREATE INDEX idx_policy_acknowledgments_acknowledged_at ON policy_acknowledgments(acknowledged_at);
