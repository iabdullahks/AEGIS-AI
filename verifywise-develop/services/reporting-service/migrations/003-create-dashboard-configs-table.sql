-- Create dashboard_configs table
CREATE TABLE IF NOT EXISTS dashboard_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    description TEXT,
    type VARCHAR(20) NOT NULL CHECK (type IN ('executive', 'operational', 'custom')),
    user_id UUID,
    role_id UUID,
    widgets JSONB NOT NULL DEFAULT '[]',
    layout JSONB NOT NULL DEFAULT '{"columns": 12, "rows": 10, "gridSize": 20}',
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    refresh_interval INTEGER NOT NULL DEFAULT 300,
    permissions TEXT[] NOT NULL DEFAULT '{}',
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_dashboard_configs_type ON dashboard_configs(type);
CREATE INDEX IF NOT EXISTS idx_dashboard_configs_user_id ON dashboard_configs(user_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_configs_role_id ON dashboard_configs(role_id);
CREATE INDEX IF NOT EXISTS idx_dashboard_configs_is_default ON dashboard_configs(is_default);
CREATE INDEX IF NOT EXISTS idx_dashboard_configs_is_active ON dashboard_configs(is_active);

-- Create updated_at trigger
CREATE TRIGGER update_dashboard_configs_updated_at BEFORE UPDATE ON dashboard_configs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();