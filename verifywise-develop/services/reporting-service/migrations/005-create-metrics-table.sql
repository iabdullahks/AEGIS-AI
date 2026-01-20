-- Create metrics table
CREATE TABLE IF NOT EXISTS metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('project_count', 'risk_count', 'model_count', 'compliance_score', 'assessment_completion', 'user_activity', 'system_performance', 'custom')),
    value DOUBLE PRECISION NOT NULL,
    unit VARCHAR(50),
    dimensions JSONB,
    tags TEXT[],
    source VARCHAR(100) NOT NULL,
    timestamp TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    aggregation_period VARCHAR(20),
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_metrics_name ON metrics(name);
CREATE INDEX IF NOT EXISTS idx_metrics_type ON metrics(type);
CREATE INDEX IF NOT EXISTS idx_metrics_source ON metrics(source);
CREATE INDEX IF NOT EXISTS idx_metrics_timestamp ON metrics(timestamp);
CREATE INDEX IF NOT EXISTS idx_metrics_aggregation_period ON metrics(aggregation_period);

-- Composite indexes for common queries
CREATE INDEX IF NOT EXISTS idx_metrics_name_timestamp ON metrics(name, timestamp);
CREATE INDEX IF NOT EXISTS idx_metrics_type_timestamp ON metrics(type, timestamp);
CREATE INDEX IF NOT EXISTS idx_metrics_source_timestamp ON metrics(source, timestamp);

-- Partial indexes for recent metrics (last 7 days)
CREATE INDEX IF NOT EXISTS idx_metrics_recent ON metrics(timestamp, name, type) 
WHERE timestamp > CURRENT_TIMESTAMP - INTERVAL '7 days';

-- Index for aggregation queries
CREATE INDEX IF NOT EXISTS idx_metrics_aggregation ON metrics(name, aggregation_period, timestamp);

-- GIN index for JSONB dimensions
CREATE INDEX IF NOT EXISTS idx_metrics_dimensions ON metrics USING GIN (dimensions);

-- GIN index for tags array
CREATE INDEX IF NOT EXISTS idx_metrics_tags ON metrics USING GIN (tags);