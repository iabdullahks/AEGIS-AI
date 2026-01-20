# Design Document: Microservices Architecture Migration

## Overview

This design document outlines the architecture for migrating VerifyWise from a monolithic Node.js backend to a microservices-based architecture. The design follows domain-driven design principles, implements the strangler fig pattern for incremental migration, and leverages Kubernetes for container orchestration.

The migration will decompose the monolithic backend into 8 core microservices, each responsible for a specific business domain. An API Gateway will serve as the single entry point for client requests, while an event bus enables asynchronous communication between services. Each microservice will own its data and expose well-defined APIs.

### Design Goals

1. **Independent Deployability**: Each microservice can be deployed independently without affecting other services
2. **Scalability**: Services can be scaled independently based on their specific load patterns
3. **Technology Flexibility**: Services can use different technology stacks as appropriate
4. **Fault Isolation**: Failures in one service do not cascade to other services
5. **Team Autonomy**: Different teams can own and develop services independently
6. **Backward Compatibility**: Maintain existing frontend compatibility during migration
7. **Incremental Migration**: Support phased migration using the strangler fig pattern

## Architecture

### High-Level Architecture Diagram

```mermaid
graph TB
    Client[Frontend Client]
    Gateway[API Gateway<br/>Kong/NGINX]
    
    subgraph "Microservices"
        Auth[Auth Service<br/>Node.js]
        Project[Project Service<br/>Node.js]
        Risk[Risk Service<br/>Node.js]
        Model[Model Service<br/>Node.js]
        Policy[Policy Service<br/>Node.js]
        Eval[Evaluation Service<br/>Python]
        Notif[Notification Service<br/>Node.js]
        Report[Reporting Service<br/>Node.js]
    end
    
    subgraph "Infrastructure"
        EventBus[Event Bus<br/>RabbitMQ/Kafka]
        Registry[Service Registry<br/>Consul/Eureka]
        Config[Config Service<br/>Spring Cloud Config]
        Cache[Redis Cache]
    end
    
    subgraph "Data Layer"
        AuthDB[(Auth DB)]
        ProjectDB[(Project DB)]
        RiskDB[(Risk DB)]
        ModelDB[(Model DB)]
        PolicyDB[(Policy DB)]
        EvalDB[(Eval DB)]
        NotifDB[(Notif DB)]
        ReportDB[(Report DB)]
    end
    
    Client --> Gateway
    Gateway --> Auth
    Gateway --> Project
    Gateway --> Risk
    Gateway --> Model
    Gateway --> Policy
    Gateway --> Eval
    Gateway --> Notif
    Gateway --> Report
    
    Auth --> AuthDB
    Project --> ProjectDB
    Risk --> RiskDB
    Model --> ModelDB
    Policy --> PolicyDB
    Eval --> EvalDB
    Notif --> NotifDB
    Report --> ReportDB
    
    Auth -.-> EventBus
    Project -.-> EventBus
    Risk -.-> EventBus
    Model -.-> EventBus
    Policy -.-> EventBus
    Notif -.-> EventBus
    
    Auth --> Registry
    Project --> Registry
    Risk --> Registry
    Model --> Registry
    Policy --> Registry
    Eval --> Registry
    Notif --> Registry
    Report --> Registry
    
    Auth --> Config
    Project --> Config
    Risk --> Config
    Model --> Config
    Policy --> Config
    Eval --> Config
    Notif --> Config
    Report --> Config
    
    Auth --> Cache
    Project --> Cache
    Risk --> Cache
    Model --> Cache
```

### Architecture Patterns

1. **API Gateway Pattern**: Single entry point for all client requests with routing, authentication, and cross-cutting concerns
2. **Database per Service**: Each microservice owns its data schema to ensure loose coupling
3. **Event-Driven Architecture**: Asynchronous communication via event bus for eventual consistency
4. **Service Registry Pattern**: Dynamic service discovery and health monitoring
5. **Circuit Breaker Pattern**: Fault tolerance and resilience for inter-service communication
6. **Saga Pattern**: Distributed transaction management across services
7. **Strangler Fig Pattern**: Incremental migration from monolith to microservices

## Components and Interfaces

### 1. API Gateway

**Technology**: Kong or NGINX with custom plugins

**Responsibilities**:
- Route requests to appropriate microservices
- Authenticate and authorize requests
- Rate limiting and throttling
- Request/response transformation
- CORS handling
- API versioning
- Response aggregation for composite queries

**API Routes**:
```
/api/auth/*          → Auth Service
/api/users/*         → Auth Service
/api/projects/*      → Project Service
/api/assessments/*   → Project Service
/api/tasks/*         → Project Service
/api/risks/*         → Risk Service
/api/vendors/*       → Risk Service
/api/models/*        → Model Service
/api/policies/*      → Policy Service
/api/evaluations/*   → Evaluation Service
/api/notifications/* → Notification Service
/api/reports/*       → Reporting Service
/api/dashboard/*     → Reporting Service
```

**Interfaces**:
```typescript
interface GatewayConfig {
  routes: RouteConfig[];
  rateLimits: RateLimitConfig;
  corsConfig: CorsConfig;
  authConfig: AuthConfig;
}

interface RouteConfig {
  path: string;
  method: HttpMethod;
  targetService: string;
  authRequired: boolean;
  roles?: string[];
  rateLimit?: number;
}
```

### 2. Auth Service

**Technology**: Node.js + Express + TypeScript

**Responsibilities**:
- User authentication (login, registration, password reset)
- JWT token generation and validation
- OAuth2 integration (Google, Entra ID)
- User management (CRUD operations)
- Role-based access control (RBAC)
- Session management
- Password hashing and security

**Database Schema**: Users, Roles, Permissions, Sessions, OAuth tokens

**API Endpoints**:
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/logout
POST   /api/auth/refresh
POST   /api/auth/forgot-password
POST   /api/auth/reset-password
POST   /api/auth/oauth/google
POST   /api/auth/oauth/microsoft
GET    /api/users
GET    /api/users/:id
PUT    /api/users/:id
DELETE /api/users/:id
GET    /api/users/:id/roles
PUT    /api/users/:id/roles
```

**Events Published**:
- `user.registered`
- `user.logged_in`
- `user.logged_out`
- `user.updated`
- `user.deleted`
- `role.assigned`
- `role.revoked`

**Interfaces**:
```typescript
interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  createdAt: Date;
  updatedAt: Date;
}

interface AuthToken {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

interface LoginRequest {
  email: string;
  password: string;
}

interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}
```

### 3. Project Service

**Technology**: Node.js + Express + TypeScript

**Responsibilities**:
- AI project management (CRUD operations)
- Assessment management (EU AI Act, ISO 42001, NIST AI RMF, ISO 27001)
- Task management and assignment
- Project timeline and milestone tracking
- Compliance workflow management
- CE marking registry

**Database Schema**: Projects, Assessments, Tasks, Milestones, Compliance records

**API Endpoints**:
```
GET    /api/projects
POST   /api/projects
GET    /api/projects/:id
PUT    /api/projects/:id
DELETE /api/projects/:id
GET    /api/projects/:id/assessments
POST   /api/projects/:id/assessments
GET    /api/assessments/:id
PUT    /api/assessments/:id
DELETE /api/assessments/:id
GET    /api/projects/:id/tasks
POST   /api/projects/:id/tasks
GET    /api/tasks/:id
PUT    /api/tasks/:id
DELETE /api/tasks/:id
```

**Events Published**:
- `project.created`
- `project.updated`
- `project.deleted`
- `assessment.created`
- `assessment.completed`
- `task.created`
- `task.assigned`
- `task.completed`

**Events Consumed**:
- `user.deleted` (reassign or archive projects)
- `risk.identified` (link to project)

**Interfaces**:
```typescript
interface Project {
  id: string;
  name: string;
  description: string;
  status: ProjectStatus;
  ownerId: string;
  teamMembers: string[];
  startDate: Date;
  endDate?: Date;
  complianceFrameworks: string[];
  createdAt: Date;
  updatedAt: Date;
}

interface Assessment {
  id: string;
  projectId: string;
  framework: ComplianceFramework;
  status: AssessmentStatus;
  completionPercentage: number;
  questions: AssessmentQuestion[];
  createdAt: Date;
  updatedAt: Date;
}

interface Task {
  id: string;
  projectId: string;
  title: string;
  description: string;
  assigneeId?: string;
  status: TaskStatus;
  priority: Priority;
  dueDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}
```

### 4. Risk Service

**Technology**: Node.js + Express + TypeScript

**Responsibilities**:
- Risk identification and assessment
- Vendor risk management
- AI project risk tracking
- Risk mitigation strategies
- Risk scoring and prioritization
- Integration with MIT and IBM AI risk repositories

**Database Schema**: Risks, Vendors, VendorRisks, RiskMitigations, RiskAssessments

**API Endpoints**:
```
GET    /api/risks
POST   /api/risks
GET    /api/risks/:id
PUT    /api/risks/:id
DELETE /api/risks/:id
GET    /api/vendors
POST   /api/vendors
GET    /api/vendors/:id
PUT    /api/vendors/:id
DELETE /api/vendors/:id
GET    /api/vendors/:id/risks
POST   /api/vendors/:id/risks
GET    /api/risks/:id/mitigations
POST   /api/risks/:id/mitigations
```

**Events Published**:
- `risk.identified`
- `risk.assessed`
- `risk.mitigated`
- `risk.escalated`
- `vendor.added`
- `vendor.risk_identified`

**Events Consumed**:
- `project.created` (assess project risks)
- `model.registered` (assess model risks)
- `assessment.completed` (identify compliance risks)

**Interfaces**:
```typescript
interface Risk {
  id: string;
  title: string;
  description: string;
  category: RiskCategory;
  severity: RiskSeverity;
  likelihood: RiskLikelihood;
  riskScore: number;
  status: RiskStatus;
  ownerId: string;
  relatedEntityType: 'project' | 'model' | 'vendor';
  relatedEntityId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface Vendor {
  id: string;
  name: string;
  description: string;
  contactInfo: ContactInfo;
  riskLevel: RiskLevel;
  complianceStatus: ComplianceStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface RiskMitigation {
  id: string;
  riskId: string;
  strategy: string;
  status: MitigationStatus;
  implementationDate?: Date;
  effectiveness: number;
}
```

### 5. Model Service

**Technology**: Node.js + Express + TypeScript

**Responsibilities**:
- AI model inventory management
- Model metadata tracking (version, parameters, training data)
- Model risk assessment
- Model lifecycle management
- Model performance tracking
- Integration with MLFlow

**Database Schema**: Models, ModelVersions, ModelRisks, ModelMetrics, ModelDeployments

**API Endpoints**:
```
GET    /api/models
POST   /api/models
GET    /api/models/:id
PUT    /api/models/:id
DELETE /api/models/:id
GET    /api/models/:id/versions
POST   /api/models/:id/versions
GET    /api/models/:id/risks
POST   /api/models/:id/risks
GET    /api/models/:id/metrics
POST   /api/models/:id/metrics
GET    /api/models/:id/deployments
POST   /api/models/:id/deployments
```

**Events Published**:
- `model.registered`
- `model.updated`
- `model.deployed`
- `model.retired`
- `model.version_created`
- `model.risk_identified`

**Events Consumed**:
- `evaluation.completed` (update model metrics)
- `risk.identified` (link model risks)

**Interfaces**:
```typescript
interface Model {
  id: string;
  name: string;
  description: string;
  type: ModelType;
  framework: string;
  version: string;
  status: ModelStatus;
  ownerId: string;
  projectId?: string;
  trainingData: string;
  parameters: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

interface ModelVersion {
  id: string;
  modelId: string;
  version: string;
  changes: string;
  performanceMetrics: Record<string, number>;
  deploymentStatus: DeploymentStatus;
  createdAt: Date;
}

interface ModelMetrics {
  id: string;
  modelId: string;
  accuracy?: number;
  precision?: number;
  recall?: number;
  f1Score?: number;
  customMetrics: Record<string, number>;
  measuredAt: Date;
}
```

### 6. Policy Service

**Technology**: Node.js + Express + TypeScript

**Responsibilities**:
- AI policy management and versioning
- Policy template library
- Compliance framework mapping (EU AI Act, ISO 42001, NIST AI RMF, ISO 27001)
- Policy approval workflows
- Policy distribution and acknowledgment tracking
- Risk and control mappings

**Database Schema**: Policies, PolicyVersions, PolicyTemplates, ComplianceFrameworks, ControlMappings

**API Endpoints**:
```
GET    /api/policies
POST   /api/policies
GET    /api/policies/:id
PUT    /api/policies/:id
DELETE /api/policies/:id
GET    /api/policies/:id/versions
POST   /api/policies/:id/versions
GET    /api/policy-templates
GET    /api/policy-templates/:id
GET    /api/compliance-frameworks
GET    /api/compliance-frameworks/:id
GET    /api/policies/:id/mappings
POST   /api/policies/:id/mappings
```

**Events Published**:
- `policy.created`
- `policy.updated`
- `policy.approved`
- `policy.published`
- `policy.archived`
- `policy.acknowledged`

**Events Consumed**:
- `project.created` (suggest relevant policies)
- `assessment.completed` (identify policy gaps)

**Interfaces**:
```typescript
interface Policy {
  id: string;
  title: string;
  description: string;
  content: string;
  version: string;
  status: PolicyStatus;
  category: PolicyCategory;
  ownerId: string;
  approvedBy?: string;
  approvedAt?: Date;
  effectiveDate?: Date;
  expiryDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface PolicyTemplate {
  id: string;
  name: string;
  description: string;
  category: PolicyCategory;
  framework: ComplianceFramework;
  content: string;
  variables: string[];
}

interface ComplianceMapping {
  id: string;
  policyId: string;
  framework: ComplianceFramework;
  controls: string[];
  requirements: string[];
}
```

### 7. Evaluation Service

**Technology**: Python + FastAPI (existing EvalServer)

**Responsibilities**:
- LLM evaluation and testing
- Model performance benchmarking
- Bias and fairness testing
- Prompt testing and optimization
- Integration with evaluation frameworks
- Evaluation result storage and analysis

**Database Schema**: Evaluations, EvaluationResults, TestSuites, Benchmarks

**API Endpoints**:
```
POST   /api/evaluations
GET    /api/evaluations/:id
GET    /api/evaluations/:id/results
POST   /api/evaluations/:id/run
GET    /api/test-suites
POST   /api/test-suites
GET    /api/test-suites/:id
POST   /api/test-suites/:id/run
GET    /api/benchmarks
GET    /api/benchmarks/:id
```

**Events Published**:
- `evaluation.started`
- `evaluation.completed`
- `evaluation.failed`
- `benchmark.completed`

**Events Consumed**:
- `model.registered` (trigger initial evaluation)
- `model.version_created` (evaluate new version)

**Interfaces**:
```typescript
interface Evaluation {
  id: string;
  modelId: string;
  testSuiteId: string;
  status: EvaluationStatus;
  startedAt: Date;
  completedAt?: Date;
  results?: EvaluationResults;
}

interface EvaluationResults {
  overallScore: number;
  metrics: Record<string, number>;
  biasMetrics: BiasMetrics;
  fairnessMetrics: FairnessMetrics;
  testCases: TestCaseResult[];
}

interface TestSuite {
  id: string;
  name: string;
  description: string;
  testCases: TestCase[];
  framework: string;
}
```

### 8. Notification Service

**Technology**: Node.js + Express + TypeScript

**Responsibilities**:
- Email notifications (using existing email providers)
- Slack integration
- Webhook management
- Automation rules and triggers
- Notification templates
- Notification delivery tracking
- Integration management (Slack, email, webhooks)

**Database Schema**: Notifications, NotificationTemplates, Integrations, Webhooks, AutomationRules

**API Endpoints**:
```
POST   /api/notifications
GET    /api/notifications
GET    /api/notifications/:id
GET    /api/integrations
POST   /api/integrations
GET    /api/integrations/:id
PUT    /api/integrations/:id
DELETE /api/integrations/:id
GET    /api/webhooks
POST   /api/webhooks
GET    /api/webhooks/:id
PUT    /api/webhooks/:id
DELETE /api/webhooks/:id
GET    /api/automation-rules
POST   /api/automation-rules
GET    /api/automation-rules/:id
PUT    /api/automation-rules/:id
DELETE /api/automation-rules/:id
```

**Events Published**:
- `notification.sent`
- `notification.failed`
- `webhook.triggered`
- `integration.connected`
- `integration.disconnected`

**Events Consumed** (subscribes to all events for automation):
- `user.registered` (send welcome email)
- `project.created` (notify team members)
- `task.assigned` (notify assignee)
- `risk.escalated` (alert stakeholders)
- `assessment.completed` (notify project owner)
- `policy.published` (notify all users)
- `evaluation.completed` (notify model owner)

**Interfaces**:
```typescript
interface Notification {
  id: string;
  recipientId: string;
  type: NotificationType;
  channel: NotificationChannel;
  subject: string;
  content: string;
  status: NotificationStatus;
  sentAt?: Date;
  readAt?: Date;
  createdAt: Date;
}

interface Integration {
  id: string;
  type: IntegrationType;
  name: string;
  config: Record<string, any>;
  status: IntegrationStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface AutomationRule {
  id: string;
  name: string;
  trigger: EventTrigger;
  conditions: Condition[];
  actions: Action[];
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}
```

### 9. Reporting Service

**Technology**: Node.js + Express + TypeScript

**Responsibilities**:
- Dashboard data aggregation
- Report generation (PDF, DOCX)
- Analytics and metrics calculation
- Executive and operational views
- Custom report templates
- Data visualization preparation
- Activity history and audit logs

**Database Schema**: Reports, ReportTemplates, DashboardConfigs, ActivityLogs, Metrics

**API Endpoints**:
```
GET    /api/dashboard/executive
GET    /api/dashboard/operational
GET    /api/dashboard/custom/:id
GET    /api/reports
POST   /api/reports
GET    /api/reports/:id
GET    /api/reports/:id/download
GET    /api/report-templates
GET    /api/report-templates/:id
GET    /api/activity-logs
GET    /api/activity-logs/:entityType/:entityId
GET    /api/metrics/summary
GET    /api/metrics/:type
```

**Events Published**:
- `report.generated`
- `report.downloaded`
- `dashboard.viewed`

**Events Consumed** (for activity logging and metrics):
- All events from all services (for audit trail)
- Aggregates data from multiple services for reporting

**Interfaces**:
```typescript
interface Report {
  id: string;
  title: string;
  type: ReportType;
  format: ReportFormat;
  parameters: Record<string, any>;
  status: ReportStatus;
  generatedBy: string;
  generatedAt: Date;
  downloadUrl?: string;
}

interface DashboardData {
  executiveView: ExecutiveMetrics;
  operationalView: OperationalMetrics;
  customViews: CustomDashboard[];
}

interface ExecutiveMetrics {
  totalProjects: number;
  activeRisks: number;
  complianceScore: number;
  recentIncidents: number;
  trendData: TrendData[];
}

interface ActivityLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  userId: string;
  timestamp: Date;
  changes: Record<string, any>;
  metadata: Record<string, any>;
}
```

### 10. Event Bus

**Technology**: RabbitMQ or Apache Kafka

**Responsibilities**:
- Asynchronous message delivery between services
- Event persistence and replay
- Topic-based routing
- Message ordering guarantees
- Dead letter queue handling

**Event Schema**:
```typescript
interface DomainEvent {
  id: string;
  type: string;
  source: string;
  timestamp: Date;
  correlationId: string;
  payload: Record<string, any>;
  metadata: EventMetadata;
}

interface EventMetadata {
  userId?: string;
  tenantId?: string;
  version: string;
  retryCount: number;
}
```

**Topics/Exchanges**:
- `user.events` - User-related events
- `project.events` - Project-related events
- `risk.events` - Risk-related events
- `model.events` - Model-related events
- `policy.events` - Policy-related events
- `evaluation.events` - Evaluation-related events
- `notification.events` - Notification-related events

### 11. Service Registry

**Technology**: Consul or Eureka

**Responsibilities**:
- Service registration and deregistration
- Health check monitoring
- Service discovery
- Load balancing information
- Service metadata storage

**Configuration**:
```yaml
service_registry:
  health_check_interval: 10s
  health_check_timeout: 5s
  deregister_critical_service_after: 30s
  enable_tag_override: false
```

### 12. Configuration Service

**Technology**: Spring Cloud Config or Consul KV

**Responsibilities**:
- Centralized configuration storage
- Environment-specific configurations
- Configuration versioning
- Dynamic configuration updates
- Secrets management integration

**Configuration Structure**:
```yaml
services:
  auth-service:
    database:
      host: ${DB_HOST}
      port: ${DB_PORT}
      name: auth_db
    jwt:
      secret: ${JWT_SECRET}
      expiration: 3600
    oauth:
      google:
        client_id: ${GOOGLE_CLIENT_ID}
        client_secret: ${GOOGLE_CLIENT_SECRET}
  
  project-service:
    database:
      host: ${DB_HOST}
      port: ${DB_PORT}
      name: project_db
    features:
      ai_suggestions: true
      auto_assessment: false
```

## Data Models

### Database Per Service Pattern

Each microservice owns its database schema to ensure loose coupling and independent deployability. Services communicate through APIs and events rather than direct database access.

**Auth Service Database**:
```sql
-- Users table
CREATE TABLE users (
  id UUID PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  status VARCHAR(50),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Roles table
CREATE TABLE roles (
  id UUID PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  permissions JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User roles junction table
CREATE TABLE user_roles (
  user_id UUID REFERENCES users(id),
  role_id UUID REFERENCES roles(id),
  assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, role_id)
);

-- Sessions table
CREATE TABLE sessions (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  token_hash VARCHAR(255),
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

**Project Service Database**:
```sql
-- Projects table
CREATE TABLE projects (
  id UUID PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  status VARCHAR(50),
  owner_id UUID NOT NULL, -- Reference to user in Auth Service
  start_date DATE,
  end_date DATE,
  compliance_frameworks JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Assessments table
CREATE TABLE assessments (
  id UUID PRIMARY KEY,
  project_id UUID REFERENCES projects(id),
  framework VARCHAR(100),
  status VARCHAR(50),
  completion_percentage INTEGER,
  questions JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tasks table
CREATE TABLE tasks (
  id UUID PRIMARY KEY,
  project_id UUID REFERENCES projects(id),
  title VARCHAR(255) NOT NULL,
  description TEXT,
  assignee_id UUID, -- Reference to user in Auth Service
  status VARCHAR(50),
  priority VARCHAR(50),
  due_date DATE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Data Consistency Strategies

**1. Eventual Consistency via Events**:
When data changes in one service affect another service, use event-driven updates:

```typescript
// Example: When a user is deleted in Auth Service
async function deleteUser(userId: string) {
  // Delete user from Auth Service database
  await authRepository.deleteUser(userId);
  
  // Publish event for other services
  await eventBus.publish({
    type: 'user.deleted',
    source: 'auth-service',
    payload: { userId },
    timestamp: new Date()
  });
}

// Project Service listens and updates
eventBus.subscribe('user.deleted', async (event) => {
  // Reassign or archive projects owned by deleted user
  await projectRepository.reassignUserProjects(event.payload.userId);
});
```

**2. Saga Pattern for Distributed Transactions**:
For operations spanning multiple services, implement the Saga pattern:

```typescript
// Example: Creating a project with initial risk assessment
class CreateProjectSaga {
  async execute(projectData: ProjectData) {
    const sagaId = generateId();
    
    try {
      // Step 1: Create project
      const project = await projectService.createProject(projectData);
      
      // Step 2: Create initial risk assessment
      const risks = await riskService.createInitialAssessment(project.id);
      
      // Step 3: Assign default policies
      await policyService.assignDefaultPolicies(project.id);
      
      return { success: true, project };
    } catch (error) {
      // Compensating transactions
      await this.compensate(sagaId, error);
      throw error;
    }
  }
  
  async compensate(sagaId: string, error: Error) {
    // Rollback in reverse order
    // Implementation details...
  }
}
```

**3. API Composition for Queries**:
When the frontend needs data from multiple services, use API composition at the gateway:

```typescript
// API Gateway aggregates data from multiple services
async function getProjectDetails(projectId: string) {
  const [project, risks, models, policies] = await Promise.all([
    projectService.getProject(projectId),
    riskService.getProjectRisks(projectId),
    modelService.getProjectModels(projectId),
    policyService.getProjectPolicies(projectId)
  ]);
  
  return {
    ...project,
    risks,
    models,
    policies
  };
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Service Independence

*For any* microservice deployment or update, the operation should complete successfully without requiring simultaneous updates to other services, ensuring independent deployability.

**Validates: Requirements 1.2, 1.3**

### Property 2: API Gateway Routing Consistency

*For any* client request to a valid API endpoint, the API Gateway should route the request to exactly one microservice based on the path prefix, ensuring deterministic routing.

**Validates: Requirements 2.2, 2.4**

### Property 3: Authentication Token Propagation

*For any* authenticated request passing through the API Gateway, the JWT token should be validated once at the gateway and then forwarded to downstream services, ensuring consistent authentication.

**Validates: Requirements 7.3, 7.4**

### Property 4: Event Delivery Guarantee

*For any* event published to the Event Bus, the event should be delivered to all subscribed services at least once, ensuring reliable event propagation.

**Validates: Requirements 3.4**

### Property 5: Data Ownership Boundary

*For any* data entity, exactly one microservice should have write access to that entity's primary data store, ensuring clear data ownership.

**Validates: Requirements 4.1, 4.2**

### Property 6: Service Discovery Consistency

*For any* healthy service instance registered with the Service Registry, the registry should return that instance's location when queried, ensuring discoverable services.

**Validates: Requirements 5.3, 5.6**

### Property 7: Configuration Isolation

*For any* configuration change to one microservice, the change should not affect the configuration of other services, ensuring configuration independence.

**Validates: Requirements 6.2, 6.3**

### Property 8: Circuit Breaker State Transition

*For any* service experiencing failures, when the failure threshold is exceeded, the circuit breaker should transition to open state and prevent further requests until the timeout period expires.

**Validates: Requirements 11.1, 11.2**

### Property 9: Distributed Tracing Continuity

*For any* request flowing through multiple services, each service should propagate the correlation ID to downstream services, ensuring complete trace continuity.

**Validates: Requirements 8.1, 8.2**

### Property 10: Database Isolation

*For any* microservice, the service should only access its own database schema and should not have direct database connections to other services' databases.

**Validates: Requirements 4.1, 4.2**

### Property 11: Backward API Compatibility

*For any* existing frontend API call, the API Gateway should continue to route the request correctly after microservice extraction, ensuring zero breaking changes.

**Validates: Requirements 1.3, 10.3**

### Property 12: Service Health Check Responsiveness

*For any* registered service, the service should respond to health check requests within the configured timeout period, or be marked as unhealthy.

**Validates: Requirements 5.4, 5.5**

## Error Handling

### Service-Level Error Handling

Each microservice implements consistent error handling:

```typescript
class ServiceError extends Error {
  constructor(
    public code: string,
    public message: string,
    public statusCode: number,
    public details?: any
  ) {
    super(message);
  }
}

// Standard error codes
enum ErrorCode {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  NOT_FOUND = 'NOT_FOUND',
  UNAUTHORIZED = 'UNAUTHORIZED',
  FORBIDDEN = 'FORBIDDEN',
  CONFLICT = 'CONFLICT',
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  TIMEOUT = 'TIMEOUT'
}

// Error response format
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
    correlationId: string;
  };
}
```

### Circuit Breaker Pattern

Implement circuit breakers for inter-service communication:

```typescript
class CircuitBreaker {
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  private failureCount = 0;
  private lastFailureTime?: Date;
  
  constructor(
    private threshold: number = 5,
    private timeout: number = 60000,
    private resetTimeout: number = 30000
  ) {}
  
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime!.getTime() > this.resetTimeout) {
        this.state = 'HALF_OPEN';
      } else {
        throw new ServiceError(
          'CIRCUIT_OPEN',
          'Service circuit breaker is open',
          503
        );
      }
    }
    
    try {
      const result = await Promise.race([
        fn(),
        this.timeoutPromise()
      ]);
      
      if (this.state === 'HALF_OPEN') {
        this.reset();
      }
      
      return result;
    } catch (error) {
      this.recordFailure();
      throw error;
    }
  }
  
  private recordFailure() {
    this.failureCount++;
    this.lastFailureTime = new Date();
    
    if (this.failureCount >= this.threshold) {
      this.state = 'OPEN';
    }
  }
  
  private reset() {
    this.state = 'CLOSED';
    this.failureCount = 0;
    this.lastFailureTime = undefined;
  }
  
  private timeoutPromise(): Promise<never> {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Request timeout')), this.timeout);
    });
  }
}
```

### Retry Logic with Exponential Backoff

```typescript
async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;
      
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError!;
}
```

### Dead Letter Queue Handling

For failed event processing:

```typescript
interface DeadLetterMessage {
  originalEvent: DomainEvent;
  error: string;
  retryCount: number;
  failedAt: Date;
}

async function handleFailedEvent(event: DomainEvent, error: Error) {
  const dlqMessage: DeadLetterMessage = {
    originalEvent: event,
    error: error.message,
    retryCount: event.metadata.retryCount,
    failedAt: new Date()
  };
  
  await deadLetterQueue.publish(dlqMessage);
  
  // Alert monitoring system
  await monitoring.alert({
    severity: 'ERROR',
    message: `Event processing failed: ${event.type}`,
    details: dlqMessage
  });
}
```

## Testing Strategy

### Unit Testing

Each microservice will have comprehensive unit tests covering:
- Business logic and domain models
- API endpoint handlers
- Data access layer
- Event publishers and subscribers
- Error handling scenarios

**Testing Framework**: Jest for Node.js services, pytest for Python services

**Example Unit Test**:
```typescript
describe('ProjectService', () => {
  describe('createProject', () => {
    it('should create a project and publish event', async () => {
      const projectData = {
        name: 'Test Project',
        description: 'Test Description',
        ownerId: 'user-123'
      };
      
      const project = await projectService.createProject(projectData);
      
      expect(project.id).toBeDefined();
      expect(project.name).toBe(projectData.name);
      expect(eventBus.publish).toHaveBeenCalledWith(
        expect.objectContaining({
          type: 'project.created',
          payload: expect.objectContaining({ projectId: project.id })
        })
      );
    });
  });
});
```

### Integration Testing

Test interactions between services:
- API Gateway routing to services
- Service-to-service communication
- Event publishing and consumption
- Database operations
- External integrations

**Testing Framework**: Supertest for API testing, Testcontainers for database testing

**Example Integration Test**:
```typescript
describe('Project API Integration', () => {
  let app: Express;
  let dbContainer: PostgreSqlContainer;
  
  beforeAll(async () => {
    dbContainer = await new PostgreSqlContainer().start();
    app = createApp({ dbUrl: dbContainer.getConnectionUri() });
  });
  
  afterAll(async () => {
    await dbContainer.stop();
  });
  
  it('should create project and trigger risk assessment', async () => {
    const response = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${validToken}`)
      .send({
        name: 'Integration Test Project',
        description: 'Test'
      });
    
    expect(response.status).toBe(201);
    expect(response.body.id).toBeDefined();
    
    // Verify event was published
    await waitForEvent('project.created');
    
    // Verify risk service received event
    const risks = await request(riskServiceApp)
      .get(`/api/risks?projectId=${response.body.id}`)
      .set('Authorization', `Bearer ${validToken}`);
    
    expect(risks.body.length).toBeGreaterThan(0);
  });
});
```

### Contract Testing

Ensure API contracts between services remain compatible:

**Testing Framework**: Pact for contract testing

**Example Contract Test**:
```typescript
describe('Project Service Consumer Contract', () => {
  const provider = new Pact({
    consumer: 'risk-service',
    provider: 'project-service'
  });
  
  it('should get project details', async () => {
    await provider.addInteraction({
      state: 'project exists',
      uponReceiving: 'a request for project details',
      withRequest: {
        method: 'GET',
        path: '/api/projects/123',
        headers: {
          Authorization: 'Bearer token'
        }
      },
      willRespondWith: {
        status: 200,
        body: {
          id: '123',
          name: 'Test Project',
          ownerId: 'user-456'
        }
      }
    });
    
    const project = await projectClient.getProject('123');
    expect(project.name).toBe('Test Project');
  });
});
```

### End-to-End Testing

Test complete user workflows across multiple services:

**Testing Framework**: Playwright or Cypress for E2E testing

**Example E2E Test**:
```typescript
describe('Project Creation Workflow', () => {
  it('should create project, assess risks, and assign policies', async () => {
    // Login
    await page.goto('/login');
    await page.fill('[name="email"]', 'test@example.com');
    await page.fill('[name="password"]', 'password');
    await page.click('button[type="submit"]');
    
    // Create project
    await page.goto('/projects/new');
    await page.fill('[name="name"]', 'E2E Test Project');
    await page.fill('[name="description"]', 'Test Description');
    await page.click('button[type="submit"]');
    
    // Verify project created
    await expect(page.locator('.project-name')).toHaveText('E2E Test Project');
    
    // Verify risks assessed
    await page.click('text=Risks');
    await expect(page.locator('.risk-item')).toHaveCount.greaterThan(0);
    
    // Verify policies assigned
    await page.click('text=Policies');
    await expect(page.locator('.policy-item')).toHaveCount.greaterThan(0);
  });
});
```

### Performance Testing

Test system performance under load:

**Testing Framework**: k6 or Artillery for load testing

**Example Load Test**:
```javascript
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '2m', target: 100 }, // Ramp up to 100 users
    { duration: '5m', target: 100 }, // Stay at 100 users
    { duration: '2m', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% of requests under 500ms
    http_req_failed: ['rate<0.01'],   // Less than 1% failure rate
  },
};

export default function () {
  const token = getAuthToken();
  
  // Test project creation
  const createResponse = http.post(
    'http://api-gateway/api/projects',
    JSON.stringify({
      name: 'Load Test Project',
      description: 'Test'
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    }
  );
  
  check(createResponse, {
    'project created': (r) => r.status === 201,
    'response time OK': (r) => r.timings.duration < 500,
  });
  
  sleep(1);
}
```

### Chaos Engineering

Test system resilience by introducing failures:

**Testing Framework**: Chaos Mesh or Gremlin

**Example Chaos Test**:
```yaml
apiVersion: chaos-mesh.org/v1alpha1
kind: PodChaos
metadata:
  name: project-service-failure
spec:
  action: pod-failure
  mode: one
  duration: '30s'
  selector:
    namespaces:
      - verifywise
    labelSelectors:
      app: project-service
```

## Migration Strategy

### Phase 1: Infrastructure Setup (Weeks 1-2)

1. Set up Kubernetes cluster
2. Deploy API Gateway (Kong/NGINX)
3. Deploy Event Bus (RabbitMQ/Kafka)
4. Deploy Service Registry (Consul/Eureka)
5. Deploy Configuration Service
6. Set up monitoring and logging infrastructure
7. Configure CI/CD pipelines

### Phase 2: Extract Auth Service (Weeks 3-4)

1. Create Auth Service codebase
2. Extract authentication logic from monolith
3. Set up Auth Service database
4. Migrate user data
5. Deploy Auth Service
6. Update API Gateway routing
7. Test authentication flows
8. Monitor and validate

### Phase 3: Extract Notification Service (Weeks 5-6)

1. Create Notification Service codebase
2. Extract notification logic (email, Slack, webhooks)
3. Set up Notification Service database
4. Implement event subscriptions
5. Deploy Notification Service
6. Test notification flows
7. Monitor and validate

### Phase 4: Extract Evaluation Service (Weeks 7-8)

1. Refactor existing EvalServer as microservice
2. Implement service registration
3. Add event publishing
4. Update API Gateway routing
5. Test evaluation workflows
6. Monitor and validate

### Phase 5: Extract Model Service (Weeks 9-10)

1. Create Model Service codebase
2. Extract model inventory logic
3. Set up Model Service database
4. Migrate model data
5. Implement event publishing/consuming
6. Deploy Model Service
7. Test model management flows
8. Monitor and validate

### Phase 6: Extract Risk Service (Weeks 11-12)

1. Create Risk Service codebase
2. Extract risk management logic
3. Set up Risk Service database
4. Migrate risk data
5. Implement event publishing/consuming
6. Deploy Risk Service
7. Test risk management flows
8. Monitor and validate

### Phase 7: Extract Policy Service (Weeks 13-14)

1. Create Policy Service codebase
2. Extract policy management logic
3. Set up Policy Service database
4. Migrate policy data
5. Implement event publishing/consuming
6. Deploy Policy Service
7. Test policy management flows
8. Monitor and validate

### Phase 8: Extract Project Service (Weeks 15-16)

1. Create Project Service codebase
2. Extract project management logic
3. Set up Project Service database
4. Migrate project data
5. Implement event publishing/consuming
6. Deploy Project Service
7. Test project management flows
8. Monitor and validate

### Phase 9: Extract Reporting Service (Weeks 17-18)

1. Create Reporting Service codebase
2. Extract reporting and dashboard logic
3. Set up Reporting Service database
4. Implement event subscriptions for activity logging
5. Deploy Reporting Service
6. Test reporting and dashboard flows
7. Monitor and validate

### Phase 10: Decommission Monolith (Weeks 19-20)

1. Verify all functionality migrated
2. Run comprehensive E2E tests
3. Perform load testing
4. Conduct security audit
5. Update documentation
6. Decommission monolithic backend
7. Celebrate! 🎉

### Rollback Strategy

For each phase:
1. Maintain feature flags to toggle between monolith and microservice
2. Keep monolith running in parallel during migration
3. Monitor error rates and performance metrics
4. If issues detected, route traffic back to monolith
5. Fix issues in microservice before re-attempting migration

**Feature Flag Example**:
```typescript
const useAuthService = await featureFlags.isEnabled('auth-service-enabled');

if (useAuthService) {
  return await authServiceClient.login(credentials);
} else {
  return await monolithClient.login(credentials);
}
```

## Deployment Architecture

### Kubernetes Deployment

**Namespace Structure**:
```yaml
apiVersion: v1
kind: Namespace
metadata:
  name: verifywise-prod
---
apiVersion: v1
kind: Namespace
metadata:
  name: verifywise-staging
---
apiVersion: v1
kind: Namespace
metadata:
  name: verifywise-dev
```

**Service Deployment Example** (Auth Service):
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: auth-service
  namespace: verifywise-prod
spec:
  replicas: 3
  selector:
    matchLabels:
      app: auth-service
  template:
    metadata:
      labels:
        app: auth-service
        version: v1
    spec:
      containers:
      - name: auth-service
        image: verifywise/auth-service:latest
        ports:
        - containerPort: 3000
        env:
        - name: DB_HOST
          valueFrom:
            configMapKeyRef:
              name: auth-config
              key: db_host
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: auth-secrets
              key: jwt_secret
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /ready
            port: 3000
          initialDelaySeconds: 10
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: auth-service
  namespace: verifywise-prod
spec:
  selector:
    app: auth-service
  ports:
  - protocol: TCP
    port: 80
    targetPort: 3000
  type: ClusterIP
```

**Horizontal Pod Autoscaler**:
```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: auth-service-hpa
  namespace: verifywise-prod
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: auth-service
  minReplicas: 3
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

**Ingress Configuration**:
```yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: api-gateway-ingress
  namespace: verifywise-prod
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/rate-limit: "100"
spec:
  tls:
  - hosts:
    - api.verifywise.ai
    secretName: verifywise-tls
  rules:
  - host: api.verifywise.ai
    http:
      paths:
      - path: /
        pathType: Prefix
        backend:
          service:
            name: api-gateway
            port:
              number: 80
```

## Monitoring and Observability

### Distributed Tracing

**Technology**: Jaeger or Zipkin

**Implementation**:
```typescript
import { trace, context, SpanStatusCode } from '@opentelemetry/api';
import { JaegerExporter } from '@opentelemetry/exporter-jaeger';

const tracer = trace.getTracer('project-service');

async function createProject(projectData: ProjectData) {
  const span = tracer.startSpan('createProject');
  
  try {
    span.setAttributes({
      'project.name': projectData.name,
      'user.id': projectData.ownerId
    });
    
    const project = await projectRepository.create(projectData);
    
    // Create child span for event publishing
    const eventSpan = tracer.startSpan('publishEvent', {
      parent: span
    });
    
    await eventBus.publish({
      type: 'project.created',
      payload: { projectId: project.id }
    });
    
    eventSpan.end();
    span.setStatus({ code: SpanStatusCode.OK });
    
    return project;
  } catch (error) {
    span.setStatus({
      code: SpanStatusCode.ERROR,
      message: error.message
    });
    throw error;
  } finally {
    span.end();
  }
}
```

### Centralized Logging

**Technology**: ELK Stack (Elasticsearch, Logstash, Kibana) or Loki

**Log Format**:
```typescript
interface LogEntry {
  timestamp: string;
  level: 'DEBUG' | 'INFO' | 'WARN' | 'ERROR';
  service: string;
  correlationId: string;
  userId?: string;
  message: string;
  metadata?: Record<string, any>;
  error?: {
    message: string;
    stack: string;
  };
}

// Logger implementation
class Logger {
  constructor(private serviceName: string) {}
  
  info(message: string, metadata?: Record<string, any>) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'INFO',
      service: this.serviceName,
      correlationId: getCorrelationId(),
      userId: getCurrentUserId(),
      message,
      metadata
    };
    
    console.log(JSON.stringify(entry));
  }
  
  error(message: string, error: Error, metadata?: Record<string, any>) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level: 'ERROR',
      service: this.serviceName,
      correlationId: getCorrelationId(),
      userId: getCurrentUserId(),
      message,
      metadata,
      error: {
        message: error.message,
        stack: error.stack || ''
      }
    };
    
    console.error(JSON.stringify(entry));
  }
}
```

### Metrics Collection

**Technology**: Prometheus + Grafana

**Metrics to Collect**:
- Request rate (requests per second)
- Request duration (latency percentiles: p50, p95, p99)
- Error rate (errors per second, error percentage)
- Database connection pool metrics
- Event bus queue depth
- Circuit breaker state
- Service health status

**Prometheus Metrics Example**:
```typescript
import { Counter, Histogram, Gauge } from 'prom-client';

// Request counter
const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status']
});

// Request duration histogram
const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route'],
  buckets: [0.1, 0.5, 1, 2, 5]
});

// Database connection pool gauge
const dbConnectionsActive = new Gauge({
  name: 'db_connections_active',
  help: 'Number of active database connections'
});

// Middleware to collect metrics
function metricsMiddleware(req, res, next) {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    
    httpRequestsTotal.inc({
      method: req.method,
      route: req.route?.path || req.path,
      status: res.statusCode
    });
    
    httpRequestDuration.observe({
      method: req.method,
      route: req.route?.path || req.path
    }, duration);
  });
  
  next();
}
```

### Alerting

**Alert Rules**:
```yaml
groups:
- name: verifywise_alerts
  interval: 30s
  rules:
  - alert: HighErrorRate
    expr: rate(http_requests_total{status=~"5.."}[5m]) > 0.05
    for: 5m
    labels:
      severity: critical
    annotations:
      summary: "High error rate detected"
      description: "Service {{ $labels.service }} has error rate above 5%"
  
  - alert: HighLatency
    expr: histogram_quantile(0.95, http_request_duration_seconds) > 1
    for: 5m
    labels:
      severity: warning
    annotations:
      summary: "High latency detected"
      description: "Service {{ $labels.service }} p95 latency above 1s"
  
  - alert: ServiceDown
    expr: up{job="verifywise-services"} == 0
    for: 2m
    labels:
      severity: critical
    annotations:
      summary: "Service is down"
      description: "Service {{ $labels.service }} is not responding"
  
  - alert: CircuitBreakerOpen
    expr: circuit_breaker_state{state="open"} == 1
    for: 1m
    labels:
      severity: warning
    annotations:
      summary: "Circuit breaker opened"
      description: "Circuit breaker for {{ $labels.target_service }} is open"
```

## Security Considerations

### Service-to-Service Authentication

**Mutual TLS (mTLS)**:
```yaml
apiVersion: security.istio.io/v1beta1
kind: PeerAuthentication
metadata:
  name: default
  namespace: verifywise-prod
spec:
  mtls:
    mode: STRICT
```

### API Gateway Security

**Rate Limiting**:
```typescript
import rateLimit from 'express-rate-limit';

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});

app.use('/api/', apiLimiter);
```

**Input Validation**:
```typescript
import { body, validationResult } from 'express-validator';

app.post('/api/projects',
  body('name').isString().trim().isLength({ min: 1, max: 255 }),
  body('description').optional().isString().trim(),
  body('ownerId').isUUID(),
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    
    // Process request
  }
);
```

### Secrets Management

**Kubernetes Secrets with External Secrets Operator**:
```yaml
apiVersion: external-secrets.io/v1beta1
kind: ExternalSecret
metadata:
  name: auth-service-secrets
  namespace: verifywise-prod
spec:
  refreshInterval: 1h
  secretStoreRef:
    name: vault-backend
    kind: SecretStore
  target:
    name: auth-secrets
    creationPolicy: Owner
  data:
  - secretKey: jwt_secret
    remoteRef:
      key: verifywise/auth/jwt_secret
  - secretKey: db_password
    remoteRef:
      key: verifywise/auth/db_password
  - secretKey: google_client_secret
    remoteRef:
      key: verifywise/auth/google_client_secret
```

### Network Policies

**Restrict Service Communication**:
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: auth-service-policy
  namespace: verifywise-prod
spec:
  podSelector:
    matchLabels:
      app: auth-service
  policyTypes:
  - Ingress
  - Egress
  ingress:
  - from:
    - podSelector:
        matchLabels:
          app: api-gateway
    ports:
    - protocol: TCP
      port: 3000
  egress:
  - to:
    - podSelector:
        matchLabels:
          app: postgres
    ports:
    - protocol: TCP
      port: 5432
  - to:
    - podSelector:
        matchLabels:
          app: redis
    ports:
    - protocol: TCP
      port: 6379
  - to:
    - podSelector:
        matchLabels:
          app: event-bus
    ports:
    - protocol: TCP
      port: 5672
```

## Performance Optimization

### Caching Strategy

**Redis Caching**:
```typescript
class CacheService {
  constructor(private redis: Redis) {}
  
  async get<T>(key: string): Promise<T | null> {
    const cached = await this.redis.get(key);
    return cached ? JSON.parse(cached) : null;
  }
  
  async set(key: string, value: any, ttl: number = 3600): Promise<void> {
    await this.redis.setex(key, ttl, JSON.stringify(value));
  }
  
  async invalidate(pattern: string): Promise<void> {
    const keys = await this.redis.keys(pattern);
    if (keys.length > 0) {
      await this.redis.del(...keys);
    }
  }
}

// Usage in service
async function getProject(projectId: string): Promise<Project> {
  const cacheKey = `project:${projectId}`;
  
  // Try cache first
  const cached = await cacheService.get<Project>(cacheKey);
  if (cached) {
    return cached;
  }
  
  // Fetch from database
  const project = await projectRepository.findById(projectId);
  
  // Cache for 1 hour
  await cacheService.set(cacheKey, project, 3600);
  
  return project;
}

// Invalidate cache on update
eventBus.subscribe('project.updated', async (event) => {
  await cacheService.invalidate(`project:${event.payload.projectId}`);
});
```

### Database Connection Pooling

```typescript
import { Pool } from 'pg';

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  max: 20, // Maximum pool size
  min: 5,  // Minimum pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Monitor pool metrics
pool.on('connect', () => {
  dbConnectionsActive.inc();
});

pool.on('remove', () => {
  dbConnectionsActive.dec();
});
```

### API Response Pagination

```typescript
interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

async function getProjects(
  params: PaginationParams
): Promise<PaginatedResponse<Project>> {
  const offset = (params.page - 1) * params.limit;
  
  const [projects, total] = await Promise.all([
    projectRepository.findMany({
      limit: params.limit,
      offset,
      sortBy: params.sortBy,
      sortOrder: params.sortOrder
    }),
    projectRepository.count()
  ]);
  
  return {
    data: projects,
    pagination: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.ceil(total / params.limit)
    }
  };
}
```

## Documentation

### API Documentation

Each microservice will have OpenAPI/Swagger documentation:

```typescript
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';

const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Auth Service API',
      version: '1.0.0',
      description: 'Authentication and user management service'
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Development server'
      }
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT'
        }
      }
    }
  },
  apis: ['./src/routes/*.ts']
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
```

### Architecture Decision Records (ADRs)

Document key architectural decisions:

**Example ADR**:
```markdown
# ADR-001: Use RabbitMQ for Event Bus

## Status
Accepted

## Context
We need an event bus for asynchronous communication between microservices.
Options considered: RabbitMQ, Apache Kafka, AWS SNS/SQS

## Decision
Use RabbitMQ as the event bus

## Rationale
- Simpler to operate than Kafka for our scale
- Excellent support for topic-based routing
- Strong delivery guarantees
- Good monitoring and management tools
- Team has existing experience

## Consequences
- Need to implement event schema versioning
- Need to handle message ordering carefully
- Will need to scale RabbitMQ cluster as system grows
```

This completes the design document for the microservices architecture migration.
