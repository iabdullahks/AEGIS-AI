# Requirements Document

## Introduction

This document specifies the requirements for Phase-1 Model Registry & Capability Manifest feature in VerifyWise, integrated with PHASE A architectural scaffolding for future microservices migration using the Strangler pattern.

This feature extends the existing model inventory system to support AI governance evaluation orchestration by adding structured capability declarations and LLM provider integration management.

## Implementation Sequencing

This feature will be delivered in three PRs:

1. **PR #1 - PHASE A Scaffolding**: Minimal domain structure + request context (non-blocking foundation)
2. **PR #2 - Phase-1 Step-1**: Model Registry & Capability Manifest (core feature implementation)
3. **PR #3 - Outbox Pattern**: Event-driven architecture for domain events (follow-up enhancement)

## Glossary

- **Model_Inventory**: Existing governance-focused model tracking system in VerifyWise
- **Model_Version**: Explicit versioning record for a model (version tag, created_at, status)
- **Capability_Manifest**: Structured declaration of what data inputs/outputs a model provides for evaluation
- **LLM_Provider_Integration**: Secure storage of API credentials and configuration for LLM providers (OpenAI, Anthropic, etc.)
- **Model_Type**: Classification of model as either ML (Machine Learning) or LLM (Large Language Model)
- **Evaluation_Orchestrator**: Backend system that triggers and manages evaluation runs (Phase-2)
- **Tenant**: Multi-tenant organization schema in VerifyWise database
- **EvalServer**: Python FastAPI service that executes evaluation computations
- **Domain**: Bounded context module in the modular monolith architecture (e.g., model-registry, evaluation)
- **Request_Context**: Typed object containing tenantId, actorId, roles, requestId for every request
- **Outbox_Pattern**: Database-backed event publishing pattern for reliable domain events
- **Strangler_Pattern**: Incremental migration approach that gradually replaces monolith with microservices

## Requirements

### PR #1 Requirements: PHASE A Scaffolding

### Requirement 1: Domain Structure Creation

**User Story:** As a backend developer, I want a clear domain folder structure, so that future features are organized by bounded context.

#### Acceptance Criteria

1. THE System SHALL create a new folder structure at `Servers/domains/`
2. THE System SHALL create the following domain folders:
   - `domains/model-registry/` (for Phase-1 implementation)
   - `domains/evaluation/` (placeholder for Phase-2)
   - `domains/notifications/` (placeholder for future)
3. WHEN creating domain folders, THE System SHALL include these subfolders:
   - `api/` (express routes + request validation)
   - `service/` (business logic)
   - `repository/` (database access)
   - `events/` (event definitions + publisher helpers)
   - `types/` (domain types/schemas)
4. THE System SHALL enforce no cross-domain direct imports by convention
5. THE System SHALL provide index.ts exports for each domain to control public interfaces

### Requirement 2: Request Context Implementation

**User Story:** As a backend developer, I want a typed request context available in all handlers, so that tenant isolation and actor tracking are consistent.

#### Acceptance Criteria

1. THE System SHALL create a RequestContext type with fields: tenantId, actorId, roles, requestId
2. THE System SHALL create middleware that extracts tenantId from existing authentication mechanism
3. THE System SHALL create middleware that extracts actorId (userId) from JWT token
4. THE System SHALL create middleware that generates a unique requestId for each request
5. THE System SHALL attach the context object to Express Request as req.context
6. WHEN context middleware runs, THE System SHALL ensure tenantId is never null for authenticated requests
7. THE System SHALL make context available to all new domain services and repositories
8. THE System SHALL NOT modify existing route handlers in this PR

### Requirement 3: Tenant Scoping Enforcement

**User Story:** As a security administrator, I want all new database queries to be tenant-scoped, so that data isolation is guaranteed.

#### Acceptance Criteria

1. WHEN creating new repository methods, THE System SHALL require tenantId as a parameter
2. WHEN executing database queries in new domains, THE System SHALL filter by tenant schema or tenant_id
3. THE System SHALL use the existing tenant isolation pattern (schema-per-tenant or tenant_id column)
4. THE System SHALL NOT allow repository methods that query across all tenants
5. THE System SHALL document the tenant scoping pattern in domain README files

---

### PR #2 Requirements: Phase-1 Step-1 Implementation

### Requirement 4: Model Type Classification

**User Story:** As a governance administrator, I want to classify models as ML or LLM types, so that the system can determine which evaluation checks are applicable.

#### Acceptance Criteria

1. WHEN creating or updating a model inventory record, THE System SHALL allow specifying model_type as either 'ML' or 'LLM'
2. WHEN model_type is not specified, THE System SHALL default to 'ML' for backward compatibility
3. WHEN retrieving model inventory records, THE System SHALL include the model_type field in the response
4. THE System SHALL validate that model_type is one of the allowed enum values ('ML', 'LLM')

### Requirement 5: Model Versioning

**User Story:** As a governance administrator, I want to track explicit versions of models, so that evaluations can be tied to specific model versions.

#### Acceptance Criteria

1. WHEN creating a model version, THE System SHALL store it in a new table `model_versions` in tenant schema
2. THE System SHALL link each version to a model_inventory_id via foreign key
3. THE System SHALL store the following fields for each version:
   - version_tag (e.g., "v1.0.0", "2024-01-15-prod")
   - status (enum: 'active', 'deprecated', 'archived')
   - created_at timestamp
   - created_by (user_id)
   - metadata (JSONB for additional version-specific data)
4. WHEN creating a version, THE System SHALL validate that version_tag is unique per model_inventory_id
5. WHEN retrieving a model inventory, THE System SHALL optionally include associated versions
6. THE System SHALL allow multiple versions per model, ordered by created_at DESC
7. WHEN deleting a model inventory, THE System SHALL cascade delete associated versions

### Requirement 6: Capability Manifest Storage

**User Story:** As a governance administrator, I want to declare what data capabilities a model provides, so that the evaluation system knows which checks can be executed.

#### Acceptance Criteria

1. WHEN creating a capability manifest, THE System SHALL store it in a new table `model_capability_manifests` in tenant schema
2. THE System SHALL link each manifest to a model_inventory_id via foreign key
3. THE System SHALL support the following capability flags as boolean fields:
   - has_predictions (model provides prediction outputs)
   - has_labels (ground truth labels available)
   - has_sensitive_attributes (demographic/protected attributes available)
   - has_baseline_dataset (baseline comparison data available)
   - has_current_dataset (current production data available)
   - has_text_outputs (LLM text generation outputs available)
4. WHEN a capability manifest is created, THE System SHALL record created_at and updated_at timestamps
5. WHEN retrieving a model inventory, THE System SHALL optionally include the associated capability manifest
6. WHEN updating a capability manifest, THE System SHALL update the updated_at timestamp
7. THE System SHALL allow only one active capability manifest per model_inventory_id
8. WHEN deleting a model inventory, THE System SHALL cascade delete the associated capability manifest

### Requirement 7: LLM Provider Integration Registration

**User Story:** As a governance administrator, I want to securely store LLM provider API credentials, so that the evaluation system can make API calls without exposing secrets.

#### Acceptance Criteria

1. WHEN creating an LLM provider integration, THE System SHALL store it in a new table `llm_provider_integrations` in tenant schema
2. THE System SHALL link each integration to a model_inventory_id via foreign key
3. THE System SHALL store provider_name (e.g., 'openai', 'anthropic', 'azure_openai')
4. WHEN storing API credentials, THE System SHALL encrypt the api_key field before database storage
5. WHEN retrieving LLM provider integrations, THE System SHALL NOT return the decrypted api_key in API responses
6. THE System SHALL support storing optional configuration as JSONB (e.g., base_url, api_version, organization_id)
7. THE System SHALL allow multiple provider integrations per model (e.g., primary and fallback)
8. WHEN an LLM provider integration is created, THE System SHALL record created_at and updated_at timestamps
9. THE System SHALL validate that provider_name is not empty
10. THE System SHALL validate that api_key is not empty before encryption
11. WHEN deleting a model inventory, THE System SHALL cascade delete associated LLM provider integrations

### Requirement 8: Secure Secret Handling

**User Story:** As a security administrator, I want API keys to be encrypted at rest and never logged, so that credentials remain secure.

#### Acceptance Criteria

1. WHEN an api_key is provided, THE System SHALL encrypt it using the existing encryption utility before storage
2. WHEN logging operations involving LLM provider integrations, THE System SHALL NOT log api_key values
3. WHEN an error occurs with api_key validation, THE System SHALL NOT include the api_key value in error messages
4. THE System SHALL use the existing ENCRYPTION_KEY environment variable for encryption operations
5. WHEN decrypting api_keys for EvalServer, THE System SHALL only decrypt in-memory and never persist decrypted values

### Requirement 9: Model Registry API Endpoints

**User Story:** As a frontend developer, I want REST API endpoints under the model-registry domain, so that I can build UI forms for model management.

#### Acceptance Criteria

1. THE System SHALL implement all endpoints under `domains/model-registry/api/`
2. THE System SHALL provide the following endpoints for model versions:
   - POST /api/model-versions (create version)
   - GET /api/model-versions/:id (get version by ID)
   - GET /api/model-versions/by-model/:modelInventoryId (get versions by model)
   - PATCH /api/model-versions/:id (update version)
   - DELETE /api/model-versions/:id (delete version)
3. THE System SHALL provide the following endpoints for capability manifests:
   - POST /api/model-capability-manifests (create manifest)
   - GET /api/model-capability-manifests/:id (get manifest by ID)
   - GET /api/model-capability-manifests/by-model/:modelInventoryId (get manifest by model)
   - PATCH /api/model-capability-manifests/:id (update manifest)
   - DELETE /api/model-capability-manifests/:id (delete manifest)
4. THE System SHALL provide the following endpoints for LLM provider integrations:
   - POST /api/llm-provider-integrations (create integration)
   - GET /api/llm-provider-integrations/:id (get integration by ID, without api_key)
   - GET /api/llm-provider-integrations/by-model/:modelInventoryId (get integrations by model)
   - PATCH /api/llm-provider-integrations/:id (update integration)
   - DELETE /api/llm-provider-integrations/:id (delete integration)
5. WHEN creating or updating resources, THE System SHALL validate that model_inventory_id exists
6. WHEN accessing endpoints, THE System SHALL require authentication via JWT
7. WHEN accessing endpoints, THE System SHALL enforce tenant isolation via req.context.tenantId
8. WHEN retrieving LLM provider integrations, THE System SHALL return provider_name, config, and metadata but NOT api_key

### Requirement 10: Database Migration Safety

**User Story:** As a database administrator, I want migrations to be safe and reversible, so that production deployments can be rolled back if needed.

#### Acceptance Criteria

1. WHEN creating new tables, THE System SHALL place them in tenant schemas (e.g., "{tenant}".model_versions)
2. WHEN adding foreign keys, THE System SHALL use ON DELETE CASCADE for dependent records
3. WHEN creating indexes, THE System SHALL create indexes on foreign key columns for query performance
4. WHEN adding model_type to model_inventories, THE System SHALL use ALTER TABLE with DEFAULT value
5. WHEN migration fails, THE System SHALL rollback all changes within the transaction
6. THE System SHALL create separate migration files for each new table

### Requirement 11: Backward Compatibility

**User Story:** As a product manager, I want existing model inventory features to continue working unchanged, so that current users are not disrupted.

#### Acceptance Criteria

1. WHEN existing model inventory APIs are called, THE System SHALL return responses in the same format as before
2. WHEN capability_manifest, model_versions, or llm_provider_integrations are not present, THE System SHALL return null or empty arrays
3. THE System SHALL NOT require capability manifests for existing model inventory records
4. THE System SHALL NOT break existing frontend components that use model inventory data
5. WHEN model_type is not set, THE System SHALL treat the model as type 'ML'
6. THE System SHALL NOT modify existing model inventory controller logic except to add optional includes

---

### PR #3 Requirements: Outbox Pattern (Follow-up)

### Requirement 12: Outbox Table Creation

**User Story:** As a backend developer, I want a database-backed outbox for domain events, so that events are reliably published even if the message broker is temporarily unavailable.

#### Acceptance Criteria

1. THE System SHALL create a new table `outbox_events` in tenant schemas
2. THE System SHALL store the following fields:
   - id (UUID primary key)
   - tenant_id (string, indexed)
   - aggregate_type (string, e.g., 'model_inventory', 'model_version')
   - aggregate_id (integer, the entity ID)
   - event_type (string, e.g., 'ModelVersionCreated')
   - payload (JSONB, the full event data)
   - status (enum: 'pending', 'sent', 'failed')
   - created_at (timestamp)
   - sent_at (timestamp, nullable)
   - error (text, nullable, for failed events)
3. WHEN creating the table, THE System SHALL add indexes on (tenant_id, status, created_at)
4. THE System SHALL provide a migration that creates this table for all existing tenants

### Requirement 13: Event Schema Definitions

**User Story:** As a backend developer, I want typed event schemas, so that event producers and consumers have a contract.

#### Acceptance Criteria

1. THE System SHALL define event schemas in `domains/model-registry/events/schemas.ts`
2. THE System SHALL include the following events:
   - ModelInventoryCreated
   - ModelVersionCreated
   - ModelVersionUpdated
   - ModelVersionDeleted
   - CapabilityManifestUpserted
   - LLMIntegrationUpserted
   - LLMIntegrationDeleted
3. WHEN defining events, THE System SHALL include schema_version and tenant_id in every payload
4. THE System SHALL provide TypeScript types for all event payloads
5. THE System SHALL include example payloads in JSDoc comments

### Requirement 14: Outbox Writer Utility

**User Story:** As a backend developer, I want a utility to enqueue events within database transactions, so that events are only published if the state change succeeds.

#### Acceptance Criteria

1. THE System SHALL provide an `enqueueEvent()` function in `domains/model-registry/events/outbox.ts`
2. WHEN enqueuing an event, THE System SHALL accept a database transaction parameter
3. WHEN enqueuing an event, THE System SHALL insert into outbox_events with status='pending'
4. WHEN the transaction commits, THE System SHALL ensure the event is persisted
5. WHEN the transaction rolls back, THE System SHALL ensure the event is NOT persisted
6. THE System SHALL validate that required event fields (aggregate_type, aggregate_id, event_type, payload) are present

### Requirement 15: Outbox Publisher Process

**User Story:** As a backend developer, I want a background process that publishes pending events, so that domain events reach subscribers reliably.

#### Acceptance Criteria

1. THE System SHALL create an outbox publisher in `jobs/outboxPublisher.ts`
2. WHEN the publisher runs, THE System SHALL poll for events with status='pending' ordered by created_at ASC
3. WHEN publishing an event, THE System SHALL publish to Redis pub/sub or BullMQ queue
4. WHEN an event is successfully published, THE System SHALL update status='sent' and set sent_at timestamp
5. WHEN publishing fails, THE System SHALL update status='failed' and record the error message
6. THE System SHALL implement idempotent publishing (safe to retry)
7. THE System SHALL process events in batches (e.g., 100 at a time)
8. THE System SHALL run the publisher on a configurable interval (e.g., every 5 seconds)
9. THE System SHALL use the existing Redis connection from the worker process

### Requirement 16: Event Emission in Domain Services

**User Story:** As a backend developer, I want domain services to emit events when state changes, so that other domains can react to model registry changes.

#### Acceptance Criteria

1. WHEN a model version is created, THE System SHALL enqueue a ModelVersionCreated event
2. WHEN a model version is updated, THE System SHALL enqueue a ModelVersionUpdated event
3. WHEN a model version is deleted, THE System SHALL enqueue a ModelVersionDeleted event
4. WHEN a capability manifest is created or updated, THE System SHALL enqueue a CapabilityManifestUpserted event
5. WHEN an LLM provider integration is created or updated, THE System SHALL enqueue an LLMIntegrationUpserted event
6. WHEN an LLM provider integration is deleted, THE System SHALL enqueue an LLMIntegrationDeleted event
7. WHEN emitting events, THE System SHALL include all relevant entity data in the payload
8. WHEN emitting events, THE System SHALL use the same database transaction as the state change
