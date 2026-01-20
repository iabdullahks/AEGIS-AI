# Implementation Plan: Microservices Architecture Migration

## Overview

This implementation plan outlines the tasks for migrating VerifyWise from a monolithic architecture to a microservices-based architecture. The migration follows a phased approach using the strangler fig pattern, allowing incremental extraction of services while maintaining system stability and backward compatibility.

The plan is organized into 10 major phases, each focusing on specific infrastructure setup or service extraction. Each phase includes implementation tasks, testing tasks, and checkpoint validations.

## Tasks

### Phase 1: Infrastructure Setup

- [x] 1. Set up Kubernetes cluster and base infrastructure
  - Create Kubernetes cluster (local with Minikube/Kind or cloud with EKS/GKE/AKS)
  - Configure kubectl and cluster access
  - Set up namespaces for dev, staging, and production
  - Configure RBAC and service accounts
  - _Requirements: 9.1, 9.2, 9.3_

- [x] 2. Deploy and configure API Gateway
  - Choose API Gateway technology (Kong or NGINX)
  - Deploy API Gateway to Kubernetes
  - Configure basic routing rules
  - Set up CORS and rate limiting
  - Configure health check endpoints
  - _Requirements: 2.1, 2.3, 2.6_

- [x] 2.1 Write integration tests for API Gateway routing

  - Test path-based routing to different backends
  - Test rate limiting functionality
  - Test CORS configuration
  - _Requirements: 2.2, 2.4_

- [x] 3. Deploy Event Bus infrastructure
  - Choose event bus technology (RabbitMQ or Kafka)
  - Deploy event bus to Kubernetes
  - Configure topics/exchanges for each domain
  - Set up dead letter queues
  - Configure monitoring and management UI
  - _Requirements: 3.2, 3.4_

- [x] 3.1 Write tests for event bus reliability

  - **Property 4: Event Delivery Guarantee**
  - **Validates: Requirements 3.4**

- [x] 4. Deploy Service Registry
  - Choose service registry technology (Consul or Eureka)
  - Deploy service registry to Kubernetes
  - Configure health check intervals and timeouts
  - Set up service discovery DNS
  - Configure registry UI and monitoring
  - _Requirements: 5.1, 5.2, 5.4_

- [x] 4.1 Write tests for service discovery

  - **Property 6: Service Discovery Consistency**
  - **Validates: Requirements 5.3, 5.6**

- [x] 5. Deploy Configuration Service
  - Choose configuration service (Spring Cloud Config or Consul KV)
  - Deploy configuration service to Kubernetes
  - Set up configuration repository structure
  - Configure environment-specific configs
  - Implement secrets encryption
  - _Requirements: 6.1, 6.2, 6.5_

- [x] 5.1 Write tests for configuration management

  - **Property 7: Configuration Isolation**
  - **Validates: Requirements 6.2, 6.3**

- [x] 6. Set up monitoring and observability infrastructure
  - Deploy Prometheus for metrics collection
  - Deploy Grafana for visualization
  - Deploy Jaeger or Zipkin for distributed tracing
  - Deploy ELK stack or Loki for centralized logging
  - Configure alerting rules in Prometheus
  - Set up dashboards in Grafana
  - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8_

- [x] 6.1 Write tests for distributed tracing

  - **Property 9: Distributed Tracing Continuity**
  - **Validates: Requirements 8.1, 8.2**

- [x] 7. Set up CI/CD pipelines
  - Create GitHub Actions or GitLab CI pipelines
  - Configure Docker image building
  - Set up automated testing in pipeline
  - Configure deployment to Kubernetes
  - Implement rollback mechanisms
  - _Requirements: 9.4, 9.5_

- [x] 8. Checkpoint - Validate infrastructure setup
  - Verify all infrastructure components are running
  - Test service registration and discovery
  - Test event bus message delivery
  - Test configuration retrieval
  - Test monitoring and logging collection
  - Ask the user if questions arise

### Phase 2: Extract Auth Service

- [x] 9. Create Auth Service project structure
  - Initialize Node.js + TypeScript project
  - Set up project dependencies (Express, Sequelize, JWT, bcrypt)
  - Create directory structure (controllers, services, repositories, routes)
  - Configure TypeScript and build scripts
  - Set up environment configuration
  - _Requirements: 1.1, 1.2_

- [x] 10. Implement Auth Service core functionality
  - [x] 10.1 Create database models (User, Role, Session)
    - Define User model with Sequelize
    - Define Role model with permissions
    - Define Session model for token management
    - Create database migrations
    - _Requirements: 7.1, 7.5_

  - [x] 10.2 Implement authentication logic
    - Implement user registration endpoint
    - Implement login with JWT token generation
    - Implement password hashing with bcrypt
    - Implement token refresh mechanism
    - Implement logout functionality
    - _Requirements: 7.1, 7.2, 7.8_

  - [ ]* 10.3 Write unit tests for authentication
    - Test user registration validation
    - Test login with valid/invalid credentials
    - Test JWT token generation and validation
    - Test password hashing
    - _Requirements: 7.1, 7.2_

  - [x] 10.4 Implement authorization and RBAC
    - Implement role-based access control middleware
    - Create role assignment endpoints
    - Implement permission checking logic
    - _Requirements: 7.5, 7.6_

  - [ ]* 10.5 Write unit tests for authorization
    - Test role assignment
    - Test permission checking
    - Test RBAC middleware
    - _Requirements: 7.5, 7.6_

  - [x] 10.6 Implement OAuth2 integration
    - Implement Google OAuth2 flow
    - Implement Microsoft Entra ID integration
    - Handle OAuth2 token exchange
    - _Requirements: 7.7_

  - [ ]* 10.7 Write integration tests for OAuth2
    - Test Google OAuth2 flow
    - Test Microsoft OAuth2 flow
    - _Requirements: 7.7_

- [x] 11. Implement service infrastructure integration
  - Integrate with Service Registry for registration
  - Integrate with Configuration Service for config
  - Implement health check endpoints
  - Add distributed tracing instrumentation
  - Add structured logging
  - Add Prometheus metrics collection
  - _Requirements: 5.2, 6.2, 8.1, 8.3, 8.5_

- [ ]* 11.1 Write tests for service infrastructure
  - **Property 12: Service Health Check Responsiveness**
  - **Validates: Requirements 5.4, 5.5**

- [x] 12. Implement event publishing
  - Create event publisher utility
  - Publish user.registered event
  - Publish user.logged_in event
  - Publish user.updated event
  - Publish user.deleted event
  - Publish role.assigned event
  - _Requirements: 3.3_

- [ ]* 12.1 Write tests for event publishing
  - Test event schema validation
  - Test event delivery to event bus
  - _Requirements: 3.3_

- [x] 13. Create Auth Service database
  - Set up PostgreSQL database for Auth Service
  - Run database migrations
  - Seed initial roles and permissions
  - _Requirements: 4.1, 4.3_

- [ ]* 13.1 Write tests for database isolation
  - **Property 10: Database Isolation**
  - **Validates: Requirements 4.1, 4.2**

- [x] 14. Migrate user data from monolith
  - Create data migration script
  - Export users from monolithic database
  - Transform data to Auth Service schema
  - Import users to Auth Service database
  - Verify data integrity
  - _Requirements: 10.5, 10.6_

- [x] 15. Deploy Auth Service to Kubernetes
  - Create Dockerfile for Auth Service
  - Build and push Docker image
  - Create Kubernetes deployment manifest
  - Create Kubernetes service manifest
  - Deploy to development environment
  - Configure horizontal pod autoscaler
  - _Requirements: 9.1, 9.2, 9.6_

- [x] 16. Update API Gateway routing for Auth Service
  - Configure routing rules for /api/auth/* to Auth Service
  - Configure routing rules for /api/users/* to Auth Service
  - Implement JWT validation at gateway
  - Test routing with feature flags
  - _Requirements: 2.2, 2.4, 7.3_

- [ ]* 16.1 Write integration tests for Auth Service routing
  - **Property 2: API Gateway Routing Consistency**
  - **Property 3: Authentication Token Propagation**
  - **Validates: Requirements 2.2, 2.4, 7.3, 7.4**

- [x] 17. Implement feature flags for Auth Service
  - Add feature flag for toggling between monolith and Auth Service
  - Implement routing logic based on feature flag
  - Test both code paths
  - _Requirements: 10.4_

- [x] 18. Checkpoint - Validate Auth Service
  - Test user registration flow
  - Test login flow with JWT tokens
  - Test OAuth2 flows
  - Test role assignment and permissions
  - Verify events are published correctly
  - Monitor service health and metrics
  - Ask the user if questions arise

### Phase 3: Extract Notification Service

 - [x] 19. Create Notification Service project structure
  - Initialize Node.js + TypeScript project
  - Set up project dependencies (Nodemailer, Slack SDK, BullMQ)
  - Create directory structure
  - Configure TypeScript and build scripts
  - _Requirements: 1.1, 1.2_

- [-] 20. Implement Notification Service core functionality
  - [x] 20.1 Create database models (Notification, Integration, Webhook, AutomationRule)
    - Define Notification model
    - Define Integration model
    - Define Webhook model
    - Define AutomationRule model
    - Create database migrations
    - _Requirements: 4.1_

  - [x] 20.2 Implement email notification functionality
    - Integrate existing email providers (Exchange, SES, Resend, SMTP)
    - Implement email template rendering
    - Implement email sending logic
    - Handle email delivery failures
    - _Requirements: 1.1_

  - [ ]* 20.3 Write unit tests for email notifications
    - Test email template rendering
    - Test email sending with different providers
    - Test error handling
    - _Requirements: 1.1_

  - [x] 20.4 Implement Slack integration
    - Integrate Slack Web API
    - Implement Slack message sending
    - Handle Slack webhook events
    - _Requirements: 1.1_

  - [ ]* 20.5 Write unit tests for Slack integration
    - Test Slack message formatting
    - Test Slack API calls
    - _Requirements: 1.1_

  - [x] 20.6 Implement webhook management
    - Create webhook registration endpoints
    - Implement webhook triggering logic
    - Add webhook retry mechanism
    - _Requirements: 1.1_

  - [x] 20.7 Implement automation rules engine
    - Create automation rule parser
    - Implement condition evaluation
    - Implement action execution
    - Support multiple trigger types
    - _Requirements: 1.1_

  - [ ]* 20.8 Write unit tests for automation rules
    - Test rule parsing
    - Test condition evaluation
    - Test action execution
    - _Requirements: 1.1_

- [x] 21. Implement event subscriptions
  - Subscribe to user.registered event
  - Subscribe to project.created event
  - Subscribe to task.assigned event
  - Subscribe to risk.escalated event
  - Subscribe to assessment.completed event
  - Subscribe to policy.published event
  - Subscribe to evaluation.completed event
  - Implement event handlers for each subscription
  - _Requirements: 3.3, 3.4_

- [ ]* 21.1 Write tests for event consumption
  - Test event handler execution
  - Test notification triggering from events
  - _Requirements: 3.3, 3.4_

- [x] 22. Integrate with infrastructure services
  - Register with Service Registry
  - Retrieve configuration from Configuration Service
  - Implement health checks
  - Add distributed tracing
  - Add structured logging
  - Add metrics collection
  - _Requirements: 5.2, 6.2, 8.1, 8.3, 8.5_

- [x] 23. Deploy Notification Service
  - Create Dockerfile
  - Build and push Docker image
  - Create Kubernetes manifests
  - Deploy to development environment
  - Configure autoscaling
  - _Requirements: 9.1, 9.2, 9.6_

- [x] 24. Update API Gateway routing
  - Configure routing for /api/notifications/*
  - Configure routing for /api/integrations/*
  - Configure routing for /api/webhooks/*
  - Configure routing for /api/automation-rules/*
  - _Requirements: 2.2, 2.4_

- [x] 25. Checkpoint - Validate Notification Service
  - Test email notifications
  - Test Slack notifications
  - Test webhook triggering
  - Test automation rules
  - Verify event consumption
  - Monitor service health
  - Ask the user if questions arise

### Phase 4: Extract Evaluation Service

- [x] 26. Refactor existing EvalServer as microservice
  - Review existing EvalServer codebase
  - Add service registration logic
  - Add configuration service integration
  - Add health check endpoints
  - Add distributed tracing instrumentation
  - Add structured logging
  - _Requirements: 1.1, 1.2, 5.2, 6.2, 8.1, 8.3_

- [x] 27. Implement event publishing for Evaluation Service
  - Publish evaluation.started event
  - Publish evaluation.completed event
  - Publish evaluation.failed event
  - Publish benchmark.completed event
  - _Requirements: 3.3_

- [x] 28. Implement event subscriptions for Evaluation Service
  - Subscribe to model.registered event
  - Subscribe to model.version_created event
  - Implement automatic evaluation triggering
  - _Requirements: 3.3, 3.4_

- [x] 29. Deploy Evaluation Service
  - Update Dockerfile if needed
  - Build and push Docker image
  - Create Kubernetes manifests
  - Deploy to development environment
  - Configure autoscaling
  - _Requirements: 9.1, 9.2, 9.6_

- [x] 30. Update API Gateway routing for Evaluation Service
  - Configure routing for /api/evaluations/*
  - Configure routing for /api/test-suites/*
  - Configure routing for /api/benchmarks/*
  - _Requirements: 2.2, 2.4_

- [x] 31. Checkpoint - Validate Evaluation Service
  - Test evaluation execution
  - Test event publishing
  - Test automatic evaluation triggering
  - Monitor service health
  - Ask the user if questions arise

### Phase 5: Extract Model Service

- [x] 32. Create Model Service project structure
  - Initialize Node.js + TypeScript project
  - Set up project dependencies
  - Create directory structure
  - Configure TypeScript and build scripts
  - _Requirements: 1.1, 1.2_

- [x] 33. Implement Model Service core functionality
  - [x] 33.1 Create database models (Model, ModelVersion, ModelMetrics, ModelDeployment)
    - Define Model model
    - Define ModelVersion model
    - Define ModelMetrics model
    - Define ModelDeployment model
    - Create database migrations
    - _Requirements: 4.1_

  - [x] 33.2 Implement model inventory management
    - Create model registration endpoint
    - Implement model CRUD operations
    - Implement model version management
    - Implement model metadata tracking
    - _Requirements: 1.1_

  - [ ]* 33.3 Write unit tests for model management
    - Test model registration
    - Test model updates
    - Test version management
    - _Requirements: 1.1_

  - [x] 33.4 Implement model metrics tracking
    - Create metrics recording endpoint
    - Implement metrics aggregation
    - Implement metrics history
    - _Requirements: 1.1_

  - [x] 33.5 Implement MLFlow integration
    - Integrate with MLFlow API
    - Sync model metadata from MLFlow
    - Track model experiments
    - _Requirements: 1.1_

- [x] 34. Implement event publishing and consumption
  - Publish model.registered event
  - Publish model.updated event
  - Publish model.deployed event
  - Publish model.retired event
  - Publish model.version_created event
  - Subscribe to evaluation.completed event
  - Subscribe to risk.identified event
  - _Requirements: 3.3, 3.4_

- [x] 35. Integrate with infrastructure services
  - Register with Service Registry
  - Retrieve configuration
  - Implement health checks
  - Add tracing, logging, metrics
  - _Requirements: 5.2, 6.2, 8.1, 8.3, 8.5_

- [x] 36. Migrate model data from monolith
  - Create data migration script
  - Export models from monolithic database
  - Transform data to Model Service schema
  - Import models to Model Service database
  - Verify data integrity
  - _Requirements: 10.5, 10.6_

- [x] 37. Deploy Model Service
  - Create Dockerfile
  - Build and push Docker image
  - Create Kubernetes manifests
  - Deploy to development environment
  - Configure autoscaling
  - _Requirements: 9.1, 9.2, 9.6_

- [x] 38. Update API Gateway routing
  - Configure routing for /api/models/*
  - _Requirements: 2.2, 2.4_

- [x] 39. Checkpoint - Validate Model Service
  - Test model registration and management
  - Test version management
  - Test metrics tracking
  - Test MLFlow integration
  - Verify event publishing and consumption
  - Monitor service health
  - Ask the user if questions arise

### Phase 6: Extract Risk Service

- [x] 40. Create Risk Service project structure
  - Initialize Node.js + TypeScript project
  - Set up project dependencies
  - Create directory structure
  - Configure TypeScript and build scripts
  - _Requirements: 1.1, 1.2_

- [x] 41. Implement Risk Service core functionality
  - [x] 41.1 Create database models (Risk, Vendor, VendorRisk, RiskMitigation, RiskAssessment)
    - Define Risk model
    - Define Vendor model
    - Define VendorRisk model
    - Define RiskMitigation model
    - Define RiskAssessment model
    - Create database migrations
    - _Requirements: 4.1_

  - [x] 41.2 Implement risk management
    - Create risk identification endpoint
    - Implement risk CRUD operations
    - Implement risk scoring logic
    - Implement risk prioritization
    - _Requirements: 1.1_

  - [ ]* 41.3 Write unit tests for risk management
    - Test risk scoring algorithm
    - Test risk prioritization
    - Test risk CRUD operations
    - _Requirements: 1.1_

  - [x] 41.4 Implement vendor risk management
    - Create vendor CRUD endpoints
    - Implement vendor risk assessment
    - Track vendor compliance status
    - _Requirements: 1.1_

  - [x] 41.5 Implement risk mitigation tracking
    - Create mitigation strategy endpoints
    - Track mitigation implementation
    - Measure mitigation effectiveness
    - _Requirements: 1.1_

  - [x] 41.6 Integrate with MIT and IBM AI risk repositories
    - Implement API integration with risk repositories
    - Sync risk data from external sources
    - Map external risks to internal risk model
    - _Requirements: 1.1_

- [x] 42. Implement event publishing and consumption
  - Publish risk.identified event
  - Publish risk.assessed event
  - Publish risk.mitigated event
  - Publish risk.escalated event
  - Publish vendor.added event
  - Publish vendor.risk_identified event
  - Subscribe to project.created event
  - Subscribe to model.registered event
  - Subscribe to assessment.completed event
  - _Requirements: 3.3, 3.4_

- [x] 43. Integrate with infrastructure services
  - Register with Service Registry
  - Retrieve configuration
  - Implement health checks
  - Add tracing, logging, metrics
  - _Requirements: 5.2, 6.2, 8.1, 8.3, 8.5_

- [x] 44. Migrate risk data from monolith
  - Create data migration script
  - Export risks and vendors from monolithic database
  - Transform data to Risk Service schema
  - Import data to Risk Service database
  - Verify data integrity
  - _Requirements: 10.5, 10.6_

- [x] 45. Deploy Risk Service
  - Create Dockerfile
  - Build and push Docker image
  - Create Kubernetes manifests
  - Deploy to development environment
  - Configure autoscaling
  - _Requirements: 9.1, 9.2, 9.6_

- [x] 46. Update API Gateway routing
  - Configure routing for /api/risks/*
  - Configure routing for /api/vendors/*
  - _Requirements: 2.2, 2.4_

- [x] 47. Checkpoint - Validate Risk Service
  - Test risk management workflows
  - Test vendor risk assessment
  - Test risk mitigation tracking
  - Test external repository integration
  - Verify event publishing and consumption
  - Monitor service health
  - Ask the user if questions arise

### Phase 7: Extract Policy Service

- [x] 48. Create Policy Service project structure
  - Initialize Node.js + TypeScript project
  - Set up project dependencies
  - Create directory structure
  - Configure TypeScript and build scripts
  - _Requirements: 1.1, 1.2_

- [x] 49. Implement Policy Service core functionality
  - [x] 49.1 Create database models (Policy, PolicyVersion, PolicyTemplate, ComplianceFramework, ControlMapping)
    - Define Policy model
    - Define PolicyVersion model
    - Define PolicyTemplate model
    - Define ComplianceFramework model
    - Define ControlMapping model
    - Create database migrations
    - _Requirements: 4.1_

  - [x] 49.2 Implement policy management
    - Create policy CRUD endpoints
    - Implement policy versioning
    - Implement policy approval workflow
    - Track policy acknowledgments
    - _Requirements: 1.1_

  - [ ]* 49.3 Write unit tests for policy management
    - Test policy versioning
    - Test approval workflow
    - Test acknowledgment tracking
    - _Requirements: 1.1_

  - [x] 49.4 Implement policy template library
    - Create policy template CRUD endpoints
    - Implement template variable substitution
    - Categorize templates by framework
    - _Requirements: 1.1_

  - [x] 49.5 Implement compliance framework mapping
    - Create compliance framework endpoints
    - Implement risk and control mappings
    - Support EU AI Act, ISO 42001, NIST AI RMF, ISO 27001
    - _Requirements: 1.1_

  - [x] 49.6 Implement policy distribution
    - Create policy publishing mechanism
    - Track policy distribution to users
    - Implement acknowledgment collection
    - _Requirements: 1.1_

- [x] 50. Implement event publishing and consumption
  - Publish policy.created event
  - Publish policy.updated event
  - Publish policy.approved ev ent
  - Publish policy.published event
  - Publish policy.archived event
  - Publish policy.acknowledged event
  - Subscribe to project.created event
  - Subscribe to assessment.completed event
  - _Requirements: 3.3, 3.4_

- [x] 51. Integrate with infrastructure services
  - Register with Service Registry
  - Retrieve configuration
  - Implement health checks
  - Add tracing, logging, metrics
  - _Requirements: 5.2, 6.2, 8.1, 8.3, 8.5_

- [x] 52. Migrate policy data from monolith
  - Create data migration script
  - Export policies from monolithic database
  - Transform data to Policy Service schema
  - Import data to Policy Service database
  - Verify data integrity
  - _Requirements: 10.5, 10.6_

- [x] 53. Deploy Policy Service
  - Create Dockerfile
  - Build and push Docker image
  - Create Kubernetes manifests
  - Deploy to development environment
  - Configure autoscaling
  - _Requirements: 9.1, 9.2, 9.6_

- [x] 54. Update API Gateway routing
  - Configure routing for /api/policies/*
  - Configure routing for /api/policy-templates/*
  - Configure routing for /api/compliance-frameworks/*
  - _Requirements: 2.2, 2.4_

- [x] 55. Checkpoint - Validate Policy Service
  - Test policy management workflows
  - Test policy versioning
  - Test approval workflows
  - Test template library
  - Test compliance framework mappings
  - Verify event publishing and consumption
  - Monitor service health
  - Ask the user if questions arise

### Phase 8: Extract Project Service

- [x] 56. Create Project Service project structure
  - Initialize Node.js + TypeScript project
  - Set up project dependencies
  - Create directory structure
  - Configure TypeScript and build scripts
  - _Requirements: 1.1, 1.2_

- [-] 57. Implement Project Service core functionality
  - [x] 57.1 Create database models (Project, Assessment, Task, Milestone, ComplianceRecord)
    - Define Project model
    - Define Assessment model
    - Define Task model
    - Define Milestone model
    - Define ComplianceRecord model
    - Create database migrations
    - _Requirements: 4.1_

  - [x] 57.2 Implement project management
    - Create project CRUD endpoints
    - Implement project team management
    - Track project timeline and milestones
    - Implement project status tracking
    - _Requirements: 1.1_

  - [x] 57.3 Write unit tests for project management

    - Test project CRUD operations
    - Test team member management
    - Test milestone tracking
    - _Requirements: 1.1_

  - [x] 57.4 Implement assessment management
    - Create assessment CRUD endpoints
    - Support multiple compliance frameworks
    - Track assessment completion
    - Generate AI-assisted answers
    - _Requirements: 1.1_

  - [ ]* 57.5 Write unit tests for assessment management
    - Test assessment creation
    - Test completion tracking
    - Test framework support
    - _Requirements: 1.1_

  - [x] 57.6 Implement task management
    - Create task CRUD endpoints
    - Implement task assignment
    - Track task status and priority
    - Implement task due date tracking
    - _Requirements: 1.1_

  - [x] 57.7 Implement CE marking registry
    - Create CE marking endpoints
    - Track CE marking status
    - Manage CE marking documentation
    - _Requirements: 1.1_

- [x] 58. Implement event publishing and consumption
  - Publish project.created event
  - Publish project.updated event
  - Publish project.deleted event
  - Publish assessment.created event
  - Publish assessment.completed event
  - Publish task.created event
  - Publish task.assigned event
  - Publish task.completed event
  - Subscribe to user.deleted event
  - Subscribe to risk.identified event
  - _Requirements: 3.3, 3.4_

- [x] 59. Integrate with infrastructure services
  - Register with Service Registry
  - Retrieve configuration
  - Implement health checks
  - Add tracing, logging, metrics
  - _Requirements: 5.2, 6.2, 8.1, 8.3, 8.5_

- [x] 60. Migrate project data from monolith
  - Create data migration script
  - Export projects, assessments, tasks from monolithic database
  - Transform data to Project Service schema
  - Import data to Project Service database
  - Verify data integrity
  - _Requirements: 10.5, 10.6_

- [x] 61. Deploy Project Service
  - Create Dockerfile
  - Build and push Docker image
  - Create Kubernetes manifests
  - Deploy to development environment
  - Configure autoscaling
  - _Requirements: 9.1, 9.2, 9.6_

- [x] 62. Update API Gateway routing
  - Configure routing for /api/projects/*
  - Configure routing for /api/assessments/*
  - Configure routing for /api/tasks/*
  - _Requirements: 2.2, 2.4_

- [x] 63. Checkpoint - Validate Project Service
  - Test project management workflows
  - Test assessment workflows
  - Test task management
  - Test CE marking registry
  - Verify event publishing and consumption
  - Monitor service health
  - Ask the user if questions arise

### Phase 9: Extract Reporting Service

- [x] 64. Create Reporting Service project structure
  - Initialize Node.js + TypeScript project
  - Set up project dependencies (docx, PDF generation libraries)
  - Create directory structure
  - Configure TypeScript and build scripts
  - _Requirements: 1.1, 1.2_

- [x] 65. Implement Reporting Service core functionality
  - [x] 65.1 Create database models (Report, ReportTemplate, DashboardConfig, ActivityLog, Metrics)
    - Define Report model
    - Define ReportTemplate model
    - Define DashboardConfig model
    - Define ActivityLog model
    - Define Metrics model
    - Create database migrations
    - _Requirements: 4.1_

  - [x] 65.2 Implement dashboard data aggregation
    - Create executive dashboard endpoint
    - Create operational dashboard endpoint
    - Implement custom dashboard support
    - Aggregate data from multiple services
    - _Requirements: 1.1_

  - [ ]* 65.3 Write unit tests for dashboard aggregation
    - Test data aggregation logic
    - Test dashboard calculations
    - _Requirements: 1.1_

  - [x] 65.4 Implement report generation
    - Create report generation endpoint
    - Implement PDF export
    - Implement DOCX export
    - Support custom report templates
    - _Requirements: 1.1_

  - [ ]* 65.5 Write unit tests for report generation
    - Test PDF generation
    - Test DOCX generation
    - Test template rendering
    - _Requirements: 1.1_

  - [x] 65.6 Implement activity logging
    - Create activity log endpoints
    - Track entity changes across all services
    - Implement audit trail
    - Support filtering and search
    - _Requirements: 1.1_

  - [x] 65.7 Implement metrics and analytics
    - Create metrics calculation endpoints
    - Aggregate metrics from all services
    - Calculate trend data
    - Support custom metrics
    - _Requirements: 1.1_

- [x] 66. Implement event subscriptions
  - Subscribe to all events from all services
  - Store events for activity logging
  - Update metrics based on events
  - Invalidate cached dashboard data
  - _Requirements: 3.3, 3.4_

- [x] 67. Implement service-to-service communication
  - Create clients for calling other services
  - Implement circuit breakers for service calls
  - Implement caching for frequently accessed data
  - Handle service unavailability gracefully
  - _Requirements: 3.1, 11.1, 11.2_

- [ ]* 67.1 Write tests for circuit breaker
  - **Property 8: Circuit Breaker State Transition**
  - **Validates: Requirements 11.1, 11.2**

- [x] 68. Integrate with infrastructure services
  - Register with Service Registry
  - Retrieve configuration
  - Implement health checks
  - Add tracing, logging, metrics
  - _Requirements: 5.2, 6.2, 8.1, 8.3, 8.5_

- [x] 69. Deploy Reporting Service
  - Create Dockerfile
  - Build and push Docker image
  - Create Kubernetes manifests
  - Deploy to development environment
  - Configure autoscaling
  - _Requirements: 9.1, 9.2, 9.6_

- [x] 70. Update API Gateway routing
  - Configure routing for /api/reports/*
  - Configure routing for /api/dashboard/*
  - Configure routing for /api/activity-logs/*
  - Configure routing for /api/metrics/*
  - _Requirements: 2.2, 2.4_

- [x] 71. Checkpoint - Validate Reporting Service
  - Test dashboard data aggregation
  - Test report generation (PDF and DOCX)
  - Test activity logging
  - Test metrics calculation
  - Verify event consumption
  - Monitor service health
  - Ask the user if questions arise

### Phase 10: Finalization and Decommissioning

- [x] 72. Implement comprehensive end-to-end tests
  - [x] 72.1 Write E2E tests for user workflows
    - Test complete user registration and login flow
    - Test project creation with risk assessment
    - Test assessment completion workflow
    - Test policy assignment and acknowledgment
    - Test model registration and evaluation
    - Test notification delivery
    - Test report generation
    - _Requirements: 10.3_

  - [ ]* 72.2 Write contract tests between services
    - Test Auth Service contracts
    - Test Project Service contracts
    - Test Risk Service contracts
    - Test Model Service contracts
    - Test Policy Service contracts
    - Test Evaluation Service contracts
    - Test Notification Service contracts
    - Test Reporting Service contracts
    - _Requirements: 1.3_

- [-] 73. Perform load and performance testing
  - [x] 73.1 Create load test scenarios
    - Test concurrent user logins
    - Test concurrent project creation
    - Test dashboard load with many users
    - Test report generation under load
    - _Requirements: 9.6_

  - [x] 73.2 Run load tests and analyze results
    - Execute load tests
    - Analyze response times and throughput
    - Identify bottlenecks
    - Optimize performance issues
    - _Requirements: 9.6_

- [x] 74. Conduct security audit
  - Review authentication and authorization
  - Test API security (rate limiting, input validation)
  - Review secrets management
  - Test network policies
  - Review service-to-service authentication
  - Perform penetration testing
  - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8_

- [x] 75. Verify backward compatibility
  - Test all existing frontend API calls
  - Verify no breaking changes
  - Test feature flag toggling
  - Validate data consistency
  - _Requirements: 1.3, 10.3_

- [ ]* 75.1 Write tests for backward compatibility
  - **Property 11: Backward API Compatibility**
  - **Validates: Requirements 1.3, 10.3**

- [x] 76. Update documentation
  - Update architecture documentation
  - Document API endpoints for each service
  - Create deployment guides
  - Document monitoring and troubleshooting
  - Create runbooks for common operations
  - Document rollback procedures
  - _Requirements: 1.5_

- [x] 77. Prepare production deployment
  - Create production Kubernetes manifests
  - Configure production databases
  - Set up production monitoring and alerting
  - Configure production secrets
  - Set up backup and disaster recovery
  - _Requirements: 9.1, 9.2, 9.3, 9.7_

- [x] 78. Deploy to staging environment
  - Deploy all services to staging
  - Run full test suite in staging
  - Perform smoke tests
  - Validate monitoring and alerting
  - Test rollback procedures
  - _Requirements: 9.8_

- [x] 79. Deploy to production
  - Deploy services to production incrementally
  - Monitor error rates and performance
  - Gradually shift traffic from monolith to microservices
  - Keep monolith running as fallback
  - _Requirements: 9.4, 10.7_

- [x] 80. Monitor production deployment
  - Monitor service health and metrics
  - Monitor error rates and latency
  - Monitor event bus throughput
  - Monitor database performance
  - Set up alerts for anomalies
  - _Requirements: 8.7, 8.8_

- [x] 81. Decommission monolithic backend
  - Verify all traffic routed to microservices
  - Verify all functionality working correctly
  - Remove feature flags
  - Stop monolithic backend
  - Archive monolithic codebase
  - Update documentation
  - _Requirements: 10.7_

- [x] 82. Final checkpoint - Celebrate success! 🎉
  - Review migration metrics
  - Document lessons learned
  - Share success with team
  - Plan for continuous improvement

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at each phase
- Property tests validate universal correctness properties
- Unit tests validate specific examples and edge cases
- The migration follows the strangler fig pattern for safety
- Feature flags allow rollback at any point during migration
