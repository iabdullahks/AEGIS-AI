# Design Document

## Overview

This design document describes the implementation of Phase-1 Model Registry & Capability Manifest feature, integrated with PHASE A architectural scaffolding. The implementation follows a hybrid approach (Option C) that extends the existing `model_inventories` table while adding new specialized tables for versioning, capability manifests, and LLM provider integrations.

The design is structured into three deliverable PRs:
1. **PR #1**: PHASE A Scaffolding - Domain structure and request context
2. **PR #2**: Phase-1 Step-1 - Model Registry & Capability Manifest implementation
3. **PR #3**: Outbox Pattern - Event-driven architecture

## Architecture

### High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Frontend (React/Vite)                     │
│              Model Registry UI Components                    │
└──────────────────────┬──────────────────────────────────────┘
                       │ HTTP/REST
                       ▼
┌─────────────────────────────────────────────────────────────┐
│              Backend API (Node.js/Express)                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │         domains/model-registry/                       │  │
│  │  ├── api/          (REST endpoints)                   │  │
│  │  ├── service/      (business logic)                   │  │
│  │  ├── repository/   (database access)                  │  │
│  │  ├── events/       (event definitions)                │  │
│  │  └── types/        (TypeScript types)                 │  │
│  └──────────────────────────────────────────────────────┘  │
│                                                              │
│  Request Context Middleware (tenantId, actorId, roles)      │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│           PostgreSQL (Multi-tenant schemas)                  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │  {tenant}.model_inventories (existing, extended)      │  │
│  │  {tenant}.model_versions (new)                        │  │
│  │  {tenant}.model_capability_manifests (new)            │  │
│  │  {tenant}.llm_provider_integrations (new)             │  │
│  │  {tenant}.outbox_events (PR #3)                       │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Domain Boundaries

Following the Strangler pattern, we introduce domain modules without refactoring existing code:

- **model-registry**: Owns model versioning, capability manifests, LLM integrations
- **evaluation**: Placeholder for Phase-2 evaluation orchestration
- **notifications**: Placeholder for future notification system

Domains communicate via:
- Explicit service interfaces
- Domain events (PR #3)
- No direct cross-domain imports


## Components and Interfaces

### PR #1: PHASE A Scaffolding Components

#### 1. Domain Folder Structure

```
Servers/
├── domains/
│   ├── model-registry/
│   │   ├── api/
│   │   │   ├── modelVersions.routes.ts
│   │   │   ├── capabilityManifests.routes.ts
│   │   │   └── llmProviderIntegrations.routes.ts
│   │   ├── service/
│   │   │   ├── ModelVersionService.ts
│   │   │   ├── CapabilityManifestService.ts
│   │   │   └── LLMProviderIntegrationService.ts
│   │   ├── repository/
│   │   │   ├── ModelVersionRepository.ts
│   │   │   ├── CapabilityManifestRepository.ts
│   │   │   └── LLMProviderIntegrationRepository.ts
│   │   ├── events/
│   │   │   ├── schemas.ts
│   │   │   ├── outbox.ts
│   │   │   └── publisher.ts
│   │   ├── types/
│   │   │   ├── ModelVersion.ts
│   │   │   ├── CapabilityManifest.ts
│   │   │   └── LLMProviderIntegration.ts
│   │   └── index.ts
│   ├── evaluation/
│   │   └── README.md (placeholder)
│   └── notifications/
│       └── README.md (placeholder)
```

#### 2. Request Context Type

```typescript
// Servers/types/RequestContext.ts
export interface RequestContext {
  tenantId: string;        // Tenant hash for multi-tenancy
  actorId: number;         // User ID from JWT
  roles: string[];         // User roles (e.g., ['Admin'])
  requestId: string;       // Unique request identifier
  organizationId: number;  // Organization ID
}
```

#### 3. Context Middleware

```typescript
// Servers/middleware/requestContext.middleware.ts
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { RequestContext } from '../types/RequestContext';

declare global {
  namespace Express {
    interface Request {
      context?: RequestContext;
    }
  }
}

export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Extract from existing auth middleware
  if (req.userId && req.tenantId && req.role && req.organizationId) {
    req.context = {
      tenantId: req.tenantId,
      actorId: req.userId,
      roles: [req.role],
      requestId: uuidv4(),
      organizationId: req.organizationId
    };
  }
  next();
}
```


### PR #2: Phase-1 Step-1 Components

#### 4. Database Schema

##### model_inventories (Extended)

```sql
-- Add model_type column to existing table
ALTER TABLE "{tenant}".model_inventories 
ADD COLUMN model_type VARCHAR(10) DEFAULT 'ML' CHECK (model_type IN ('ML', 'LLM'));

CREATE INDEX idx_model_inventories_model_type 
ON "{tenant}".model_inventories(model_type);
```

##### model_versions (New Table)

```sql
CREATE TABLE "{tenant}".model_versions (
  id SERIAL PRIMARY KEY,
  model_inventory_id INTEGER NOT NULL,
  version_tag VARCHAR(100) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active' 
    CHECK (status IN ('active', 'deprecated', 'archived')),
  created_by INTEGER NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_model_versions_model_inventory
    FOREIGN KEY (model_inventory_id)
    REFERENCES "{tenant}".model_inventories(id)
    ON DELETE CASCADE,
    
  CONSTRAINT fk_model_versions_created_by
    FOREIGN KEY (created_by)
    REFERENCES "{tenant}".users(id)
    ON DELETE RESTRICT,
    
  CONSTRAINT unique_version_per_model
    UNIQUE (model_inventory_id, version_tag)
);

CREATE INDEX idx_model_versions_model_inventory_id 
ON "{tenant}".model_versions(model_inventory_id);

CREATE INDEX idx_model_versions_status 
ON "{tenant}".model_versions(status);
```

##### model_capability_manifests (New Table)

```sql
CREATE TABLE "{tenant}".model_capability_manifests (
  id SERIAL PRIMARY KEY,
  model_inventory_id INTEGER NOT NULL UNIQUE,
  has_predictions BOOLEAN NOT NULL DEFAULT false,
  has_labels BOOLEAN NOT NULL DEFAULT false,
  has_sensitive_attributes BOOLEAN NOT NULL DEFAULT false,
  has_baseline_dataset BOOLEAN NOT NULL DEFAULT false,
  has_current_dataset BOOLEAN NOT NULL DEFAULT false,
  has_text_outputs BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_capability_manifests_model_inventory
    FOREIGN KEY (model_inventory_id)
    REFERENCES "{tenant}".model_inventories(id)
    ON DELETE CASCADE
);

CREATE INDEX idx_capability_manifests_model_inventory_id 
ON "{tenant}".model_capability_manifests(model_inventory_id);
```

##### llm_provider_integrations (New Table)

```sql
CREATE TABLE "{tenant}".llm_provider_integrations (
  id SERIAL PRIMARY KEY,
  model_inventory_id INTEGER NOT NULL,
  provider_name VARCHAR(50) NOT NULL,
  encrypted_api_key TEXT NOT NULL,
  config JSONB DEFAULT '{}',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_llm_integrations_model_inventory
    FOREIGN KEY (model_inventory_id)
    REFERENCES "{tenant}".model_inventories(id)
    ON DELETE CASCADE,
    
  CONSTRAINT check_provider_name_not_empty
    CHECK (provider_name <> '')
);

CREATE INDEX idx_llm_integrations_model_inventory_id 
ON "{tenant}".llm_provider_integrations(model_inventory_id);

CREATE INDEX idx_llm_integrations_provider_name 
ON "{tenant}".llm_provider_integrations(provider_name);
```


#### 5. Domain Models (TypeScript)

```typescript
// domains/model-registry/types/ModelVersion.ts
export interface ModelVersion {
  id?: number;
  model_inventory_id: number;
  version_tag: string;
  status: 'active' | 'deprecated' | 'archived';
  created_by: number;
  metadata: Record<string, any>;
  created_at?: Date;
  updated_at?: Date;
}

// domains/model-registry/types/CapabilityManifest.ts
export interface CapabilityManifest {
  id?: number;
  model_inventory_id: number;
  has_predictions: boolean;
  has_labels: boolean;
  has_sensitive_attributes: boolean;
  has_baseline_dataset: boolean;
  has_current_dataset: boolean;
  has_text_outputs: boolean;
  created_at?: Date;
  updated_at?: Date;
}

// domains/model-registry/types/LLMProviderIntegration.ts
export interface LLMProviderIntegration {
  id?: number;
  model_inventory_id: number;
  provider_name: string;
  encrypted_api_key: string;  // Never exposed in API responses
  config: Record<string, any>;
  is_primary: boolean;
  created_at?: Date;
  updated_at?: Date;
}

// API response type (without encrypted_api_key)
export interface LLMProviderIntegrationResponse {
  id: number;
  model_inventory_id: number;
  provider_name: string;
  config: Record<string, any>;
  is_primary: boolean;
  created_at: string;
  updated_at: string;
}
```

#### 6. Repository Layer

```typescript
// domains/model-registry/repository/ModelVersionRepository.ts
import { RequestContext } from '../../../types/RequestContext';
import { ModelVersion } from '../types/ModelVersion';
import { sequelize } from '../../../database/db';
import { Transaction } from 'sequelize';

export class ModelVersionRepository {
  async create(
    version: ModelVersion,
    context: RequestContext,
    transaction?: Transaction
  ): Promise<ModelVersion> {
    const result = await sequelize.query(
      `INSERT INTO "${context.tenantId}".model_versions 
       (model_inventory_id, version_tag, status, created_by, metadata, created_at, updated_at)
       VALUES (:model_inventory_id, :version_tag, :status, :created_by, :metadata, NOW(), NOW())
       RETURNING *`,
      {
        replacements: {
          model_inventory_id: version.model_inventory_id,
          version_tag: version.version_tag,
          status: version.status,
          created_by: context.actorId,
          metadata: JSON.stringify(version.metadata || {})
        },
        transaction,
        type: 'SELECT'
      }
    );
    return result[0][0] as ModelVersion;
  }

  async findById(
    id: number,
    context: RequestContext
  ): Promise<ModelVersion | null> {
    const result = await sequelize.query(
      `SELECT * FROM "${context.tenantId}".model_versions WHERE id = :id`,
      {
        replacements: { id },
        type: 'SELECT'
      }
    );
    return result[0] ? (result[0] as ModelVersion) : null;
  }

  async findByModelInventoryId(
    modelInventoryId: number,
    context: RequestContext
  ): Promise<ModelVersion[]> {
    const result = await sequelize.query(
      `SELECT * FROM "${context.tenantId}".model_versions 
       WHERE model_inventory_id = :model_inventory_id 
       ORDER BY created_at DESC`,
      {
        replacements: { model_inventory_id: modelInventoryId },
        type: 'SELECT'
      }
    );
    return result as ModelVersion[];
  }

  async update(
    id: number,
    updates: Partial<ModelVersion>,
    context: RequestContext,
    transaction?: Transaction
  ): Promise<ModelVersion> {
    const setClauses: string[] = [];
    const replacements: any = { id };

    if (updates.version_tag !== undefined) {
      setClauses.push('version_tag = :version_tag');
      replacements.version_tag = updates.version_tag;
    }
    if (updates.status !== undefined) {
      setClauses.push('status = :status');
      replacements.status = updates.status;
    }
    if (updates.metadata !== undefined) {
      setClauses.push('metadata = :metadata');
      replacements.metadata = JSON.stringify(updates.metadata);
    }
    setClauses.push('updated_at = NOW()');

    const result = await sequelize.query(
      `UPDATE "${context.tenantId}".model_versions 
       SET ${setClauses.join(', ')}
       WHERE id = :id
       RETURNING *`,
      {
        replacements,
        transaction,
        type: 'SELECT'
      }
    );
    return result[0][0] as ModelVersion;
  }

  async delete(
    id: number,
    context: RequestContext,
    transaction?: Transaction
  ): Promise<void> {
    await sequelize.query(
      `DELETE FROM "${context.tenantId}".model_versions WHERE id = :id`,
      {
        replacements: { id },
        transaction
      }
    );
  }
}
```


#### 7. Service Layer

```typescript
// domains/model-registry/service/ModelVersionService.ts
import { RequestContext } from '../../../types/RequestContext';
import { ModelVersion } from '../types/ModelVersion';
import { ModelVersionRepository } from '../repository/ModelVersionRepository';
import { sequelize } from '../../../database/db';
import { Transaction } from 'sequelize';

export class ModelVersionService {
  private repository: ModelVersionRepository;

  constructor() {
    this.repository = new ModelVersionRepository();
  }

  async createVersion(
    version: ModelVersion,
    context: RequestContext
  ): Promise<ModelVersion> {
    // Validate model_inventory exists
    const modelExists = await this.validateModelInventoryExists(
      version.model_inventory_id,
      context
    );
    if (!modelExists) {
      throw new Error('Model inventory not found');
    }

    // Validate version_tag uniqueness
    const existingVersions = await this.repository.findByModelInventoryId(
      version.model_inventory_id,
      context
    );
    if (existingVersions.some(v => v.version_tag === version.version_tag)) {
      throw new Error(`Version ${version.version_tag} already exists for this model`);
    }

    const transaction = await sequelize.transaction();
    try {
      const createdVersion = await this.repository.create(
        version,
        context,
        transaction
      );
      await transaction.commit();
      return createdVersion;
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async getVersionById(
    id: number,
    context: RequestContext
  ): Promise<ModelVersion | null> {
    return this.repository.findById(id, context);
  }

  async getVersionsByModelId(
    modelInventoryId: number,
    context: RequestContext
  ): Promise<ModelVersion[]> {
    return this.repository.findByModelInventoryId(modelInventoryId, context);
  }

  async updateVersion(
    id: number,
    updates: Partial<ModelVersion>,
    context: RequestContext
  ): Promise<ModelVersion> {
    const existing = await this.repository.findById(id, context);
    if (!existing) {
      throw new Error('Version not found');
    }

    const transaction = await sequelize.transaction();
    try {
      const updated = await this.repository.update(
        id,
        updates,
        context,
        transaction
      );
      await transaction.commit();
      return updated;
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async deleteVersion(
    id: number,
    context: RequestContext
  ): Promise<void> {
    const existing = await this.repository.findById(id, context);
    if (!existing) {
      throw new Error('Version not found');
    }

    const transaction = await sequelize.transaction();
    try {
      await this.repository.delete(id, context, transaction);
      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  private async validateModelInventoryExists(
    modelInventoryId: number,
    context: RequestContext
  ): Promise<boolean> {
    const result = await sequelize.query(
      `SELECT id FROM "${context.tenantId}".model_inventories WHERE id = :id`,
      {
        replacements: { id: modelInventoryId },
        type: 'SELECT'
      }
    );
    return result.length > 0;
  }
}
```


#### 8. API Layer

```typescript
// domains/model-registry/api/modelVersions.routes.ts
import express from 'express';
import authenticateJWT from '../../../middleware/auth.middleware';
import { requestContextMiddleware } from '../../../middleware/requestContext.middleware';
import { ModelVersionService } from '../service/ModelVersionService';
import { STATUS_CODE } from '../../../utils/statusCode.utils';
import logger from '../../../utils/logger/fileLogger';

const router = express.Router();
const service = new ModelVersionService();

// Create model version
router.post('/', authenticateJWT, requestContextMiddleware, async (req, res) => {
  try {
    if (!req.context) {
      return res.status(401).json(STATUS_CODE[401]({ message: 'Unauthorized' }));
    }

    const { model_inventory_id, version_tag, status, metadata } = req.body;

    if (!model_inventory_id || !version_tag) {
      return res.status(400).json(
        STATUS_CODE[400]({ message: 'model_inventory_id and version_tag are required' })
      );
    }

    const version = await service.createVersion(
      {
        model_inventory_id,
        version_tag,
        status: status || 'active',
        created_by: req.context.actorId,
        metadata: metadata || {}
      },
      req.context
    );

    return res.status(201).json(STATUS_CODE[201](version));
  } catch (error) {
    logger.error('Error creating model version:', error);
    return res.status(500).json(STATUS_CODE[500]((error as Error).message));
  }
});

// Get version by ID
router.get('/:id', authenticateJWT, requestContextMiddleware, async (req, res) => {
  try {
    if (!req.context) {
      return res.status(401).json(STATUS_CODE[401]({ message: 'Unauthorized' }));
    }

    const id = parseInt(req.params.id);
    const version = await service.getVersionById(id, req.context);

    if (!version) {
      return res.status(404).json(STATUS_CODE[404]('Version not found'));
    }

    return res.status(200).json(STATUS_CODE[200](version));
  } catch (error) {
    logger.error('Error fetching model version:', error);
    return res.status(500).json(STATUS_CODE[500]((error as Error).message));
  }
});

// Get versions by model inventory ID
router.get('/by-model/:modelInventoryId', authenticateJWT, requestContextMiddleware, async (req, res) => {
  try {
    if (!req.context) {
      return res.status(401).json(STATUS_CODE[401]({ message: 'Unauthorized' }));
    }

    const modelInventoryId = parseInt(req.params.modelInventoryId);
    const versions = await service.getVersionsByModelId(modelInventoryId, req.context);

    return res.status(200).json(STATUS_CODE[200](versions));
  } catch (error) {
    logger.error('Error fetching model versions:', error);
    return res.status(500).json(STATUS_CODE[500]((error as Error).message));
  }
});

// Update version
router.patch('/:id', authenticateJWT, requestContextMiddleware, async (req, res) => {
  try {
    if (!req.context) {
      return res.status(401).json(STATUS_CODE[401]({ message: 'Unauthorized' }));
    }

    const id = parseInt(req.params.id);
    const { version_tag, status, metadata } = req.body;

    const updated = await service.updateVersion(
      id,
      { version_tag, status, metadata },
      req.context
    );

    return res.status(200).json(STATUS_CODE[200](updated));
  } catch (error) {
    logger.error('Error updating model version:', error);
    return res.status(500).json(STATUS_CODE[500]((error as Error).message));
  }
});

// Delete version
router.delete('/:id', authenticateJWT, requestContextMiddleware, async (req, res) => {
  try {
    if (!req.context) {
      return res.status(401).json(STATUS_CODE[401]({ message: 'Unauthorized' }));
    }

    const id = parseInt(req.params.id);
    await service.deleteVersion(id, req.context);

    return res.status(200).json(STATUS_CODE[200]('Version deleted successfully'));
  } catch (error) {
    logger.error('Error deleting model version:', error);
    return res.status(500).json(STATUS_CODE[500]((error as Error).message));
  }
});

export default router;
```


#### 9. LLM Provider Integration with Secret Handling

```typescript
// domains/model-registry/service/LLMProviderIntegrationService.ts
import { RequestContext } from '../../../types/RequestContext';
import { LLMProviderIntegration, LLMProviderIntegrationResponse } from '../types/LLMProviderIntegration';
import { LLMProviderIntegrationRepository } from '../repository/LLMProviderIntegrationRepository';
import { encrypt, decrypt } from '../../../utils/encryption.utils';
import { sequelize } from '../../../database/db';
import logger from '../../../utils/logger/fileLogger';

export class LLMProviderIntegrationService {
  private repository: LLMProviderIntegrationRepository;

  constructor() {
    this.repository = new LLMProviderIntegrationRepository();
  }

  async createIntegration(
    integration: Omit<LLMProviderIntegration, 'encrypted_api_key'> & { api_key: string },
    context: RequestContext
  ): Promise<LLMProviderIntegrationResponse> {
    // Validate inputs
    if (!integration.provider_name || integration.provider_name.trim() === '') {
      throw new Error('provider_name is required');
    }
    if (!integration.api_key || integration.api_key.trim() === '') {
      throw new Error('api_key is required');
    }

    // Encrypt API key
    const encrypted_api_key = encrypt(integration.api_key);
    
    // Log without exposing secret
    logger.info(`Creating LLM integration for provider: ${integration.provider_name}`);

    const transaction = await sequelize.transaction();
    try {
      const created = await this.repository.create(
        {
          ...integration,
          encrypted_api_key
        },
        context,
        transaction
      );
      await transaction.commit();
      
      // Return without api_key
      return this.toResponse(created);
    } catch (error) {
      await transaction.rollback();
      // Ensure error doesn't contain api_key
      logger.error('Error creating LLM integration (api_key redacted)');
      throw new Error('Failed to create LLM provider integration');
    }
  }

  async getIntegrationById(
    id: number,
    context: RequestContext
  ): Promise<LLMProviderIntegrationResponse | null> {
    const integration = await this.repository.findById(id, context);
    return integration ? this.toResponse(integration) : null;
  }

  async getIntegrationsByModelId(
    modelInventoryId: number,
    context: RequestContext
  ): Promise<LLMProviderIntegrationResponse[]> {
    const integrations = await this.repository.findByModelInventoryId(
      modelInventoryId,
      context
    );
    return integrations.map(i => this.toResponse(i));
  }

  async updateIntegration(
    id: number,
    updates: Partial<Omit<LLMProviderIntegration, 'encrypted_api_key'> & { api_key?: string }>,
    context: RequestContext
  ): Promise<LLMProviderIntegrationResponse> {
    const existing = await this.repository.findById(id, context);
    if (!existing) {
      throw new Error('Integration not found');
    }

    // If api_key is being updated, encrypt it
    const updateData: any = { ...updates };
    if (updates.api_key) {
      updateData.encrypted_api_key = encrypt(updates.api_key);
      delete updateData.api_key;
      logger.info(`Updating LLM integration ${id} (api_key redacted)`);
    }

    const transaction = await sequelize.transaction();
    try {
      const updated = await this.repository.update(
        id,
        updateData,
        context,
        transaction
      );
      await transaction.commit();
      return this.toResponse(updated);
    } catch (error) {
      await transaction.rollback();
      logger.error('Error updating LLM integration (api_key redacted)');
      throw new Error('Failed to update LLM provider integration');
    }
  }

  async deleteIntegration(
    id: number,
    context: RequestContext
  ): Promise<void> {
    const transaction = await sequelize.transaction();
    try {
      await this.repository.delete(id, context, transaction);
      await transaction.commit();
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Get decrypted API key for EvalServer use only
   * This method should only be called by evaluation orchestration
   * Never expose this through API endpoints
   */
  async getDecryptedApiKey(
    id: number,
    context: RequestContext
  ): Promise<string> {
    const integration = await this.repository.findById(id, context);
    if (!integration) {
      throw new Error('Integration not found');
    }
    return decrypt(integration.encrypted_api_key);
  }

  private toResponse(integration: LLMProviderIntegration): LLMProviderIntegrationResponse {
    return {
      id: integration.id!,
      model_inventory_id: integration.model_inventory_id,
      provider_name: integration.provider_name,
      config: integration.config,
      is_primary: integration.is_primary,
      created_at: integration.created_at!.toISOString(),
      updated_at: integration.updated_at!.toISOString()
    };
  }
}
```


### PR #3: Outbox Pattern Components

#### 10. Outbox Table Schema

```sql
CREATE TABLE "{tenant}".outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id VARCHAR(64) NOT NULL,
  aggregate_type VARCHAR(100) NOT NULL,
  aggregate_id INTEGER NOT NULL,
  event_type VARCHAR(100) NOT NULL,
  payload JSONB NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' 
    CHECK (status IN ('pending', 'sent', 'failed')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sent_at TIMESTAMP,
  error TEXT,
  
  CONSTRAINT check_sent_at_when_sent
    CHECK (status != 'sent' OR sent_at IS NOT NULL)
);

CREATE INDEX idx_outbox_events_status_created_at 
ON "{tenant}".outbox_events(tenant_id, status, created_at);

CREATE INDEX idx_outbox_events_aggregate 
ON "{tenant}".outbox_events(aggregate_type, aggregate_id);
```

#### 11. Event Schemas

```typescript
// domains/model-registry/events/schemas.ts

export interface BaseEvent {
  schema_version: string;
  tenant_id: string;
  timestamp: string;
  actor_id: number;
}

export interface ModelVersionCreatedEvent extends BaseEvent {
  event_type: 'ModelVersionCreated';
  data: {
    version_id: number;
    model_inventory_id: number;
    version_tag: string;
    status: string;
    metadata: Record<string, any>;
  };
}

export interface ModelVersionUpdatedEvent extends BaseEvent {
  event_type: 'ModelVersionUpdated';
  data: {
    version_id: number;
    model_inventory_id: number;
    changes: {
      field: string;
      old_value: any;
      new_value: any;
    }[];
  };
}

export interface ModelVersionDeletedEvent extends BaseEvent {
  event_type: 'ModelVersionDeleted';
  data: {
    version_id: number;
    model_inventory_id: number;
    version_tag: string;
  };
}

export interface CapabilityManifestUpsertedEvent extends BaseEvent {
  event_type: 'CapabilityManifestUpserted';
  data: {
    manifest_id: number;
    model_inventory_id: number;
    capabilities: {
      has_predictions: boolean;
      has_labels: boolean;
      has_sensitive_attributes: boolean;
      has_baseline_dataset: boolean;
      has_current_dataset: boolean;
      has_text_outputs: boolean;
    };
  };
}

export interface LLMIntegrationUpsertedEvent extends BaseEvent {
  event_type: 'LLMIntegrationUpserted';
  data: {
    integration_id: number;
    model_inventory_id: number;
    provider_name: string;
    is_primary: boolean;
    // Note: api_key is NEVER included in events
  };
}

export interface LLMIntegrationDeletedEvent extends BaseEvent {
  event_type: 'LLMIntegrationDeleted';
  data: {
    integration_id: number;
    model_inventory_id: number;
    provider_name: string;
  };
}

export type ModelRegistryEvent =
  | ModelVersionCreatedEvent
  | ModelVersionUpdatedEvent
  | ModelVersionDeletedEvent
  | CapabilityManifestUpsertedEvent
  | LLMIntegrationUpsertedEvent
  | LLMIntegrationDeletedEvent;
```


#### 12. Outbox Writer

```typescript
// domains/model-registry/events/outbox.ts
import { sequelize } from '../../../database/db';
import { Transaction } from 'sequelize';
import { RequestContext } from '../../../types/RequestContext';
import { ModelRegistryEvent } from './schemas';
import { v4 as uuidv4 } from 'uuid';

export async function enqueueEvent(
  event: ModelRegistryEvent,
  aggregateType: string,
  aggregateId: number,
  context: RequestContext,
  transaction: Transaction
): Promise<void> {
  // Validate required fields
  if (!aggregateType || !aggregateId || !event.event_type) {
    throw new Error('Missing required event fields');
  }

  await sequelize.query(
    `INSERT INTO "${context.tenantId}".outbox_events 
     (id, tenant_id, aggregate_type, aggregate_id, event_type, payload, status, created_at)
     VALUES (:id, :tenant_id, :aggregate_type, :aggregate_id, :event_type, :payload, 'pending', NOW())`,
    {
      replacements: {
        id: uuidv4(),
        tenant_id: context.tenantId,
        aggregate_type: aggregateType,
        aggregate_id: aggregateId,
        event_type: event.event_type,
        payload: JSON.stringify(event)
      },
      transaction
    }
  );
}
```

#### 13. Outbox Publisher

```typescript
// jobs/outboxPublisher.ts
import { sequelize } from '../database/db';
import { Queue } from 'bullmq';
import { redisConnection } from '../database/redis';
import logger from '../utils/logger/fileLogger';

const BATCH_SIZE = 100;
const POLL_INTERVAL_MS = 5000;

// Create BullMQ queue for domain events
const domainEventsQueue = new Queue('domain-events', {
  connection: redisConnection
});

export async function startOutboxPublisher() {
  logger.info('Starting outbox publisher...');

  setInterval(async () => {
    try {
      await publishPendingEvents();
    } catch (error) {
      logger.error('Error in outbox publisher:', error);
    }
  }, POLL_INTERVAL_MS);
}

async function publishPendingEvents() {
  // Get all tenant schemas
  const tenants = await getTenantSchemas();

  for (const tenant of tenants) {
    try {
      await publishEventsForTenant(tenant);
    } catch (error) {
      logger.error(`Error publishing events for tenant ${tenant}:`, error);
    }
  }
}

async function publishEventsForTenant(tenantId: string) {
  const transaction = await sequelize.transaction();

  try {
    // Fetch pending events with row-level lock
    const events = await sequelize.query(
      `SELECT * FROM "${tenantId}".outbox_events 
       WHERE status = 'pending' 
       ORDER BY created_at ASC 
       LIMIT :limit
       FOR UPDATE SKIP LOCKED`,
      {
        replacements: { limit: BATCH_SIZE },
        transaction,
        type: 'SELECT'
      }
    );

    if (events.length === 0) {
      await transaction.commit();
      return;
    }

    // Publish each event
    for (const event of events as any[]) {
      try {
        // Publish to BullMQ
        await domainEventsQueue.add(
          event.event_type,
          {
            ...JSON.parse(event.payload),
            _outbox_id: event.id
          },
          {
            jobId: event.id, // Idempotent: same event won't be added twice
            removeOnComplete: true,
            removeOnFail: false
          }
        );

        // Mark as sent
        await sequelize.query(
          `UPDATE "${tenantId}".outbox_events 
           SET status = 'sent', sent_at = NOW() 
           WHERE id = :id`,
          {
            replacements: { id: event.id },
            transaction
          }
        );

        logger.info(`Published event ${event.event_type} (${event.id})`);
      } catch (error) {
        // Mark as failed
        await sequelize.query(
          `UPDATE "${tenantId}".outbox_events 
           SET status = 'failed', error = :error 
           WHERE id = :id`,
          {
            replacements: {
              id: event.id,
              error: (error as Error).message
            },
            transaction
          }
        );

        logger.error(`Failed to publish event ${event.id}:`, error);
      }
    }

    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

async function getTenantSchemas(): Promise<string[]> {
  const result = await sequelize.query(
    `SELECT id FROM organizations`,
    { type: 'SELECT' }
  );
  
  const { getTenantHash } = require('../tools/getTenantHash');
  return (result as any[]).map(org => getTenantHash(org.id));
}
```


## Data Models

### Entity Relationship Diagram

```
model_inventories (existing, extended)
├── id (PK)
├── model_type (NEW: 'ML' | 'LLM')
├── provider
├── model
├── version
├── ... (other existing fields)
│
├──< model_versions (NEW, 1:N)
│   ├── id (PK)
│   ├── model_inventory_id (FK)
│   ├── version_tag
│   ├── status
│   ├── created_by (FK → users)
│   └── metadata (JSONB)
│
├──< model_capability_manifests (NEW, 1:1)
│   ├── id (PK)
│   ├── model_inventory_id (FK, UNIQUE)
│   ├── has_predictions
│   ├── has_labels
│   ├── has_sensitive_attributes
│   ├── has_baseline_dataset
│   ├── has_current_dataset
│   └── has_text_outputs
│
└──< llm_provider_integrations (NEW, 1:N)
    ├── id (PK)
    ├── model_inventory_id (FK)
    ├── provider_name
    ├── encrypted_api_key (ENCRYPTED)
    ├── config (JSONB)
    └── is_primary
```

### Data Flow

#### Model Version Creation Flow
```
1. Client → POST /api/model-versions
2. API Layer validates request
3. Service Layer:
   - Validates model_inventory exists
   - Validates version_tag uniqueness
   - Creates version in transaction
4. Repository Layer:
   - Inserts into {tenant}.model_versions
   - Returns created version
5. Response → Client (version data)
```

#### LLM Integration Creation Flow (with encryption)
```
1. Client → POST /api/llm-provider-integrations { api_key: "plain" }
2. API Layer validates request
3. Service Layer:
   - Encrypts api_key using encryption.utils
   - Creates integration in transaction
4. Repository Layer:
   - Inserts with encrypted_api_key
5. Response → Client (WITHOUT api_key)
```

#### Event Publishing Flow (PR #3)
```
1. Service Layer performs state change
2. Within same transaction:
   - Insert into outbox_events (status='pending')
3. Transaction commits
4. Background Publisher (every 5s):
   - SELECT pending events FOR UPDATE SKIP LOCKED
   - Publish to BullMQ
   - UPDATE status='sent', sent_at=NOW()
5. Event consumers process from queue
```


## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Request ID Uniqueness
*For any* two concurrent requests, the generated requestId values should be unique.
**Validates: Requirements 2.4**

### Property 2: Tenant Isolation in Authenticated Requests
*For any* authenticated request, the req.context.tenantId should never be null or undefined.
**Validates: Requirements 2.6**

### Property 3: Tenant Scoping in Database Queries
*For any* database query executed by new domain repositories, the query should filter by the tenant schema or tenant_id from the request context.
**Validates: Requirements 3.2**

### Property 4: API Key Encryption Before Storage
*For any* LLM provider integration creation or update with an api_key, the api_key should be encrypted before being written to the database.
**Validates: Requirements 8.1**

### Property 5: API Key Redaction in Logs
*For any* log entry related to LLM provider integrations, the log should not contain plaintext api_key values.
**Validates: Requirements 8.2**

### Property 6: API Key Redaction in Error Messages
*For any* error thrown during api_key validation or processing, the error message should not contain the plaintext api_key value.
**Validates: Requirements 8.3**

### Property 7: Decrypted API Keys Never Persisted
*For any* operation that decrypts an api_key, the decrypted value should only exist in memory and never be written to the database or logs.
**Validates: Requirements 8.5**

### Property 8: Backward Compatibility of Existing APIs
*For any* existing model inventory API endpoint, calling it with the same parameters as before should return responses in the same format (with optional new fields).
**Validates: Requirements 11.1**

### Property 9: Outbox Event Transactionality
*For any* state change that emits an event, if the state change transaction rolls back, the event should not be persisted in the outbox.
**Validates: Requirements 14.5**

### Property 10: Outbox Event Idempotency
*For any* outbox event, publishing it multiple times should result in only one message being added to the queue (using jobId for deduplication).
**Validates: Requirements 15.6**

### Property 11: Event Emission on State Changes
*For any* model version creation, a ModelVersionCreated event should be enqueued in the outbox within the same transaction.
**Validates: Requirements 16.1**


## Error Handling

### Error Categories

#### 1. Validation Errors (400 Bad Request)
- Missing required fields (model_inventory_id, version_tag, api_key, etc.)
- Invalid enum values (model_type not in ['ML', 'LLM'])
- Empty strings where non-empty required (provider_name, api_key)
- Duplicate version_tag for same model
- Invalid tenant hash format

**Response Format:**
```json
{
  "status": 400,
  "message": "Validation error: version_tag is required"
}
```

#### 2. Authentication Errors (401 Unauthorized)
- Missing JWT token
- Invalid JWT signature
- Expired JWT token
- Missing request context

**Response Format:**
```json
{
  "status": 401,
  "message": "Unauthorized"
}
```

#### 3. Authorization Errors (403 Forbidden)
- User doesn't belong to organization
- Role mismatch
- Tenant isolation violation

**Response Format:**
```json
{
  "status": 403,
  "message": "User does not belong to this organization"
}
```

#### 4. Not Found Errors (404 Not Found)
- Model inventory not found
- Model version not found
- Capability manifest not found
- LLM provider integration not found

**Response Format:**
```json
{
  "status": 404,
  "message": "Version not found"
}
```

#### 5. Server Errors (500 Internal Server Error)
- Database connection failures
- Encryption/decryption failures
- Transaction rollback failures
- Unexpected exceptions

**Response Format:**
```json
{
  "status": 500,
  "message": "Internal server error"
}
```

**Security Note:** Never include sensitive data (api_keys, stack traces) in error responses.

### Error Handling Patterns

#### Service Layer Error Handling
```typescript
try {
  const transaction = await sequelize.transaction();
  try {
    // Perform operations
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
} catch (error) {
  logger.error('Operation failed (sensitive data redacted)');
  throw new Error('User-friendly error message');
}
```

#### API Layer Error Handling
```typescript
try {
  const result = await service.operation(data, req.context);
  return res.status(200).json(STATUS_CODE[200](result));
} catch (error) {
  logger.error('API error:', error);
  
  if (error.message.includes('not found')) {
    return res.status(404).json(STATUS_CODE[404](error.message));
  }
  
  if (error.message.includes('required') || error.message.includes('invalid')) {
    return res.status(400).json(STATUS_CODE[400](error.message));
  }
  
  return res.status(500).json(STATUS_CODE[500]('Internal server error'));
}
```

### Logging Strategy

#### What to Log
- Request IDs for tracing
- User IDs (actorId) for audit
- Tenant IDs for multi-tenancy debugging
- Operation types (create, update, delete)
- Error types and messages
- Performance metrics (query times)

#### What NOT to Log
- API keys (plaintext or encrypted)
- JWT tokens
- Passwords
- Personal identifiable information (PII)
- Full request/response bodies with sensitive data

#### Log Levels
- **INFO**: Successful operations, state changes
- **WARN**: Validation failures, retryable errors
- **ERROR**: Unrecoverable errors, transaction rollbacks
- **DEBUG**: Detailed flow for development (disabled in production)


## Testing Strategy

### Dual Testing Approach

This feature requires both **unit tests** and **property-based tests** for comprehensive coverage:

- **Unit tests**: Verify specific examples, edge cases, and error conditions
- **Property tests**: Verify universal properties across all inputs
- Both are complementary and necessary

### Unit Testing

#### Test Scope
- Specific API endpoint behaviors
- Database CRUD operations
- Encryption/decryption round-trips
- Middleware context extraction
- Error handling paths
- Edge cases (empty strings, null values, boundary conditions)

#### Example Unit Tests

```typescript
// Test: Model version creation with valid data
describe('ModelVersionService.createVersion', () => {
  it('should create a version with valid data', async () => {
    const version = await service.createVersion({
      model_inventory_id: 1,
      version_tag: 'v1.0.0',
      status: 'active',
      created_by: 1,
      metadata: {}
    }, mockContext);
    
    expect(version.id).toBeDefined();
    expect(version.version_tag).toBe('v1.0.0');
  });

  it('should reject duplicate version_tag', async () => {
    await service.createVersion({
      model_inventory_id: 1,
      version_tag: 'v1.0.0',
      status: 'active',
      created_by: 1,
      metadata: {}
    }, mockContext);
    
    await expect(
      service.createVersion({
        model_inventory_id: 1,
        version_tag: 'v1.0.0',
        status: 'active',
        created_by: 1,
        metadata: {}
      }, mockContext)
    ).rejects.toThrow('already exists');
  });
});

// Test: API key encryption
describe('LLMProviderIntegrationService', () => {
  it('should encrypt api_key before storage', async () => {
    const integration = await service.createIntegration({
      model_inventory_id: 1,
      provider_name: 'openai',
      api_key: 'sk-test-key-123',
      config: {},
      is_primary: true
    }, mockContext);
    
    // Verify encrypted_api_key is different from plaintext
    const stored = await repository.findById(integration.id, mockContext);
    expect(stored.encrypted_api_key).not.toBe('sk-test-key-123');
    expect(stored.encrypted_api_key).toContain(':'); // IV:encrypted format
  });

  it('should not return api_key in response', async () => {
    const response = await service.createIntegration({
      model_inventory_id: 1,
      provider_name: 'openai',
      api_key: 'sk-test-key-123',
      config: {},
      is_primary: true
    }, mockContext);
    
    expect(response).not.toHaveProperty('api_key');
    expect(response).not.toHaveProperty('encrypted_api_key');
  });
});
```

### Property-Based Testing

#### Property Test Configuration
- **Minimum 100 iterations** per property test
- Use **fast-check** library for TypeScript
- Tag each test with feature and property number

#### Property Test Examples

```typescript
import * as fc from 'fast-check';

/**
 * Feature: phase1-model-registry, Property 1: Request ID Uniqueness
 * For any two concurrent requests, the generated requestId values should be unique.
 */
describe('Property 1: Request ID Uniqueness', () => {
  it('should generate unique request IDs', () => {
    fc.assert(
      fc.property(fc.nat(1000), (numRequests) => {
        const requestIds = new Set<string>();
        
        for (let i = 0; i < numRequests; i++) {
          const req = createMockRequest();
          requestContextMiddleware(req, mockRes, mockNext);
          requestIds.add(req.context!.requestId);
        }
        
        // All request IDs should be unique
        return requestIds.size === numRequests;
      }),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: phase1-model-registry, Property 4: API Key Encryption Before Storage
 * For any LLM provider integration with an api_key, the api_key should be encrypted before storage.
 */
describe('Property 4: API Key Encryption Before Storage', () => {
  it('should always encrypt api_keys before database write', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 10, maxLength: 100 }), // Random API keys
        async (apiKey) => {
          const integration = await service.createIntegration({
            model_inventory_id: 1,
            provider_name: 'test-provider',
            api_key: apiKey,
            config: {},
            is_primary: false
          }, mockContext);
          
          // Fetch from database
          const stored = await repository.findById(integration.id, mockContext);
          
          // Encrypted value should be different from plaintext
          // and should contain IV separator
          return stored.encrypted_api_key !== apiKey && 
                 stored.encrypted_api_key.includes(':');
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: phase1-model-registry, Property 5: API Key Redaction in Logs
 * For any log entry related to LLM integrations, logs should not contain plaintext api_keys.
 */
describe('Property 5: API Key Redaction in Logs', () => {
  it('should never log plaintext api_keys', () => {
    const logSpy = jest.spyOn(logger, 'info');
    const errorSpy = jest.spyOn(logger, 'error');
    
    fc.assert(
      fc.property(
        fc.string({ minLength: 10, maxLength: 100 }),
        async (apiKey) => {
          try {
            await service.createIntegration({
              model_inventory_id: 1,
              provider_name: 'test',
              api_key: apiKey,
              config: {},
              is_primary: false
            }, mockContext);
          } catch (error) {
            // Even on error, api_key shouldn't be logged
          }
          
          // Check all log calls
          const allLogCalls = [
            ...logSpy.mock.calls,
            ...errorSpy.mock.calls
          ];
          
          return allLogCalls.every(call => 
            !JSON.stringify(call).includes(apiKey)
          );
        }
      ),
      { numRuns: 100 }
    );
  });
});

/**
 * Feature: phase1-model-registry, Property 9: Outbox Event Transactionality
 * For any state change, if the transaction rolls back, the event should not be persisted.
 */
describe('Property 9: Outbox Event Transactionality', () => {
  it('should not persist events when transaction rolls back', () => {
    fc.assert(
      fc.property(
        fc.record({
          version_tag: fc.string({ minLength: 1, maxLength: 50 }),
          status: fc.constantFrom('active', 'deprecated', 'archived'),
          metadata: fc.dictionary(fc.string(), fc.anything())
        }),
        async (versionData) => {
          // Force a transaction failure
          jest.spyOn(repository, 'create').mockRejectedValueOnce(
            new Error('Simulated failure')
          );
          
          const eventCountBefore = await getOutboxEventCount(mockContext);
          
          try {
            await service.createVersion({
              model_inventory_id: 1,
              ...versionData,
              created_by: 1
            }, mockContext);
          } catch (error) {
            // Expected to fail
          }
          
          const eventCountAfter = await getOutboxEventCount(mockContext);
          
          // Event count should not increase if transaction rolled back
          return eventCountAfter === eventCountBefore;
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Integration Testing

#### Test Database Setup
- Use separate test database or test tenant schemas
- Reset database state between tests
- Use transactions for test isolation

#### Test Coverage Goals
- **Unit tests**: 80%+ code coverage
- **Property tests**: All critical security and data integrity properties
- **Integration tests**: All API endpoints with authentication

### Testing Tools
- **Jest**: Unit test framework
- **fast-check**: Property-based testing library
- **Supertest**: HTTP endpoint testing
- **pg**: Direct database queries for verification

