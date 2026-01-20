# VerifyWise Microservices Architecture Overview

## Table of Contents
- [Architecture Overview](#architecture-overview)
- [Service Catalog](#service-catalog)
- [Infrastructure Components](#infrastructure-components)
- [Communication Patterns](#communication-patterns)
- [Data Management](#data-management)
- [Security Architecture](#security-architecture)
- [Deployment Architecture](#deployment-architecture)

## Architecture Overview

VerifyWise has been migrated from a monolithic architecture to a microservices-based architecture using the strangler fig pattern. The system consists of 8 core microservices, each responsible for a specific business domain, supported by infrastructure services for cross-cutting concerns.

### High-Level Architecture

```
┌─────────────────┐
│   Frontend      │
│   (React)       │
└─────────┬───────┘
          │
┌─────────▼───────┐
│   API Gateway   │
│   (Kong/NGINX)  │
└─────────┬───────┘
          │
    ┌─────┴─────┐
    │           │
┌───▼───┐   ┌───▼───┐   ┌─────────┐   ┌─────────┐
│ Auth  │   │Project│   │  Risk   │   │ Model   │
│Service│   │Service│   │ Service │   │ Service │
└───────┘   └───────┘   └─────────┘   └─────────┘

┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐
│ Policy  │   │  Eval   │   │ Notify  │   │Report   │
│ Service │   │ Service │   │ Service │   │ Service │
└─────────┘   └─────────┘   └─────────┘   └─────────┘
```

### Design Principles

1. **Domain-Driven Design**: Services are organized around business capabilities
2. **Database per Service**: Each service owns its data
3. **API-First**: Well-defined REST APIs for all services
4. **Event-Driven**: Asynchronous communication via event bus
5. **Fault Tolerance**: Circuit breakers, retries, and graceful degradation
6. **Observability**: Comprehensive monitoring, logging, and tracing

## Service Catalog

### Core Business Services

| Service | Port | Technology | Purpose | Database |
|---------|------|------------|---------|----------|
| Auth Service | 3001 | Node.js/TypeScript | Authentication, authorization, user management | PostgreSQL |
| Project Service | 3002 | Node.js/TypeScript | Project management, assessments, tasks | PostgreSQL |
| Risk Service | 3003 | Node.js/TypeScript | Risk management, vendor risks | PostgreSQL |
| Model Service | 3004 | Node.js/TypeScript | AI model inventory, MLFlow integration | PostgreSQL |
| Policy Service | 3005 | Node.js/TypeScript | Policy management, compliance frameworks | PostgreSQL |
| Evaluation Service | 8000 | Python/FastAPI | LLM evaluation, testing | PostgreSQL |
| Notification Service | 3006 | Node.js/TypeScript | Email, Slack, webhooks, automation | PostgreSQL |
| Reporting Service | 3007 | Node.js/TypeScript | Dashboards, reports, analytics | PostgreSQL |

### Infrastructure Services

| Service | Port | Technology | Purpose |
|---------|------|------------|---------|
| API Gateway | 80/443 | Kong/NGINX | Request routing, authentication, rate limiting |
| Service Registry | 8500 | Consul | Service discovery, health checks |
| Configuration Service | 8888 | Spring Cloud Config | Centralized configuration |
| Event Bus | 5672 | RabbitMQ | Asynchronous messaging |
| Monitoring | 9090 | Prometheus | Metrics collection |
| Logging | 3100 | Loki | Centralized logging |
| Tracing | 14268 | Jaeger | Distributed tracing |

## Infrastructure Components

### API Gateway
- **Technology**: Kong or NGINX
- **Purpose**: Single entry point for all client requests
- **Features**: 
  - Path-based routing
  - JWT authentication
  - Rate limiting
  - CORS handling
  - Request/response transformation

### Event Bus
- **Technology**: RabbitMQ
- **Purpose**: Asynchronous communication between services
- **Features**:
  - Topic-based routing
  - Message persistence
  - Dead letter queues
  - At-least-once delivery

### Service Registry
- **Technology**: Consul
- **Purpose**: Service discovery and health monitoring
- **Features**:
  - Automatic service registration
  - Health check monitoring
  - DNS-based service discovery
  - Load balancing information

### Configuration Service
- **Technology**: Spring Cloud Config with Consul KV
- **Purpose**: Centralized configuration management
- **Features**:
  - Environment-specific configurations
  - Dynamic configuration updates
  - Configuration versioning
  - Secrets encryption

## Communication Patterns

### Synchronous Communication
- **Protocol**: HTTP/REST
- **Use Cases**: Request-response operations, data queries
- **Authentication**: JWT tokens
- **Error Handling**: Circuit breakers, retries with exponential backoff

### Asynchronous Communication
- **Protocol**: AMQP via RabbitMQ
- **Use Cases**: Event notifications, eventual consistency
- **Patterns**: Publish-subscribe, event sourcing
- **Reliability**: Message persistence, dead letter queues

### Service-to-Service Communication
```
Client → API Gateway → Service A → Service B
                    ↓
                Event Bus ← Service C
```

## Data Management

### Database per Service Pattern
Each microservice owns its database schema:

```
Auth Service     → auth_db
Project Service  → project_db
Risk Service     → risk_db
Model Service    → model_db
Policy Service   → policy_db
Eval Service     → eval_db
Notify Service   → notify_db
Report Service   → report_db
```

### Data Consistency Strategies

1. **Eventual Consistency**: Via event-driven updates
2. **Saga Pattern**: For distributed transactions
3. **API Composition**: For cross-service queries
4. **CQRS**: Command Query Responsibility Segregation where needed

### Data Migration Strategy
- Incremental migration from monolithic database
- Data transformation scripts for each service
- Validation and rollback procedures
- Zero-downtime migration approach

## Security Architecture

### Authentication & Authorization
- **JWT Tokens**: Issued by Auth Service
- **RBAC**: Role-based access control
- **OAuth2**: Google and Microsoft integration
- **API Gateway**: Token validation and propagation

### Network Security
- **TLS**: All inter-service communication encrypted
- **Network Policies**: Kubernetes network isolation
- **Service Mesh**: Optional Istio for advanced security
- **Secrets Management**: Kubernetes secrets with encryption

### Security Layers
```
┌─────────────────────────────────────┐
│           API Gateway               │ ← Rate limiting, CORS
├─────────────────────────────────────┤
│         Service Layer               │ ← JWT validation, RBAC
├─────────────────────────────────────┤
│        Network Layer                │ ← TLS, Network policies
├─────────────────────────────────────┤
│         Data Layer                  │ ← Encryption at rest
└─────────────────────────────────────┘
```

## Deployment Architecture

### Kubernetes Architecture
```
┌─────────────────────────────────────┐
│            Ingress                  │
├─────────────────────────────────────┤
│          API Gateway                │
├─────────────────────────────────────┤
│        Microservices                │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │Auth │ │Proj │ │Risk │ │Model│   │
│  └─────┘ └─────┘ └─────┘ └─────┘   │
├─────────────────────────────────────┤
│       Infrastructure               │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │Consul│ │RMQ │ │Prom │ │Jaeger│  │
│  └─────┘ └─────┘ └─────┘ └─────┘   │
├─────────────────────────────────────┤
│          Databases                  │
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │PG-1 │ │PG-2 │ │PG-3 │ │PG-4 │   │
│  └─────┘ └─────┘ └─────┘ └─────┘   │
└─────────────────────────────────────┘
```

### Environment Strategy
- **Development**: Local Kubernetes (Kind/Minikube)
- **Staging**: Cloud Kubernetes cluster
- **Production**: Multi-zone Kubernetes cluster with HA

### Deployment Strategy
- **Rolling Updates**: Zero-downtime deployments
- **Blue-Green**: For critical services
- **Canary**: For gradual rollouts
- **Feature Flags**: For safe feature releases

## Migration Strategy

### Strangler Fig Pattern
1. **Phase 1**: Infrastructure setup
2. **Phase 2-9**: Incremental service extraction
3. **Phase 10**: Monolith decommissioning

### Migration Benefits Achieved
- **Independent Deployability**: Services can be deployed separately
- **Technology Diversity**: Different tech stacks per service
- **Team Autonomy**: Teams can own services independently
- **Scalability**: Services scale based on demand
- **Fault Isolation**: Failures don't cascade across services

## Next Steps

1. **Performance Optimization**: Based on production metrics
2. **Advanced Patterns**: Service mesh, CQRS, event sourcing
3. **Multi-tenancy**: Tenant isolation strategies
4. **Global Distribution**: Multi-region deployment
5. **AI/ML Integration**: Enhanced model management and evaluation

## References

- [Service-Specific Documentation](./services/)
- [Deployment Guides](./deployment/)
- [Monitoring and Troubleshooting](./monitoring/)
- [Runbooks](./runbooks/)
- [API Documentation](./api/)