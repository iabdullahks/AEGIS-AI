# Risk Service Quick Reference

## Service Information
- **Service Name**: Risk Service
- **Port**: 3003
- **Base URL**: `http://localhost:3003`
- **Health Check**: `GET /health`
- **Ready Check**: `GET /ready`

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Set Up Environment
```bash
cp .env.example .env
# Edit .env with your configuration
```

### 3. Run Database Migrations
```bash
npm run migrate
```

### 4. Start Development Server
```bash
npm run dev
```

### 5. Build for Production
```bash
npm run build
npm start
```

## API Endpoints

### Risk Management

#### Create Risk
```bash
POST /api/risks
Content-Type: application/json

{
  "title": "Data Privacy Risk",
  "description": "Risk of data breach",
  "category": "security",
  "severity": "high",
  "likelihood": "medium",
  "ownerId": "uuid",
  "relatedEntityType": "project",
  "relatedEntityId": "uuid"
}
```

#### Get All Risks
```bash
GET /api/risks?status=identified&severity=high
```

#### Get Risk by ID
```bash
GET /api/risks/:id
```

#### Update Risk
```bash
PUT /api/risks/:id
Content-Type: application/json

{
  "status": "mitigating",
  "severity": "medium"
}
```

#### Delete Risk
```bash
DELETE /api/risks/:id
```

#### Get High Priority Risks
```bash
GET /api/risks/high-priority?ownerId=uuid
```

#### Get Risk Statistics
```bash
GET /api/risks/statistics?ownerId=uuid
```

### Vendor Management

#### Create Vendor
```bash
POST /api/vendors
Content-Type: application/json

{
  "name": "Acme Corp",
  "description": "AI model provider",
  "contactInfo": {
    "email": "contact@acme.com",
    "phone": "+1234567890",
    "website": "https://acme.com"
  }
}
```

#### Get All Vendors
```bash
GET /api/vendors?riskLevel=high&complianceStatus=compliant
```

#### Get Vendor Risks
```bash
GET /api/vendors/:id/risks
```

#### Add Risk to Vendor
```bash
POST /api/vendors/:id/risks
Content-Type: application/json

{
  "riskId": "uuid",
  "assessmentNotes": "Vendor has inadequate security controls"
}
```

#### Update Vendor Risk Assessment
```bash
PUT /api/vendors/:id/risks/:riskId
Content-Type: application/json

{
  "assessmentNotes": "Security controls improved after audit"
}
```

### Risk Mitigation

#### Create Mitigation
```bash
POST /api/mitigations
Content-Type: application/json

{
  "riskId": "uuid",
  "strategy": "Implement encryption at rest",
  "assignedTo": "uuid",
  "notes": "Use AES-256 encryption"
}
```

#### Get All Mitigations
```bash
GET /api/mitigations?status=in_progress&assignedTo=uuid
```

#### Update Mitigation
```bash
PUT /api/mitigations/:id
Content-Type: application/json

{
  "status": "implemented",
  "effectiveness": 85
}
```

#### Measure Mitigation Effectiveness
```bash
POST /api/mitigations/:id/measure
Content-Type: application/json

{
  "effectiveness": 90
}
```

#### Get Mitigation Statistics
```bash
GET /api/mitigations/statistics?riskId=uuid
```

### External Risk Repositories

#### Fetch External Risks
```bash
# Fetch from all sources
GET /api/external-risks

# Fetch from MIT only
GET /api/external-risks?source=MIT

# Fetch from IBM only
GET /api/external-risks?source=IBM

# Filter by category and severity
GET /api/external-risks?category=security&severity=high
```

#### Search External Risks
```bash
GET /api/external-risks/search?keyword=privacy
```

#### Import External Risk
```bash
POST /api/external-risks/import
Content-Type: application/json

{
  "externalRisk": {
    "id": "MIT-001",
    "title": "Model Bias Risk",
    "description": "Risk of biased model outputs",
    "category": "ethical",
    "severity": "high",
    "source": "MIT"
  },
  "ownerId": "uuid",
  "relatedEntityType": "model",
  "relatedEntityId": "uuid"
}
```

#### Sync External Risks
```bash
POST /api/external-risks/sync
Content-Type: application/json

{
  "ownerId": "uuid",
  "relatedEntityType": "project",
  "relatedEntityId": "uuid",
  "category": "security",
  "severity": "high"
}
```

## Data Models

### Risk Categories
- `technical` - Technical risks
- `operational` - Operational risks
- `compliance` - Compliance risks
- `security` - Security risks
- `privacy` - Privacy risks
- `ethical` - Ethical risks
- `financial` - Financial risks
- `reputational` - Reputational risks

### Risk Severity
- `critical` - Critical severity
- `high` - High severity
- `medium` - Medium severity
- `low` - Low severity

### Risk Likelihood
- `very_high` - Very high likelihood
- `high` - High likelihood
- `medium` - Medium likelihood
- `low` - Low likelihood
- `very_low` - Very low likelihood

### Risk Status
- `identified` - Risk identified
- `assessed` - Risk assessed
- `mitigating` - Mitigation in progress
- `mitigated` - Risk mitigated
- `accepted` - Risk accepted
- `closed` - Risk closed

### Mitigation Status
- `planned` - Mitigation planned
- `in_progress` - Implementation in progress
- `implemented` - Mitigation implemented
- `verified` - Effectiveness verified
- `failed` - Mitigation failed

### Vendor Risk Level
- `critical` - Critical risk level
- `high` - High risk level
- `medium` - Medium risk level
- `low` - Low risk level
- `minimal` - Minimal risk level

### Compliance Status
- `compliant` - Fully compliant
- `non_compliant` - Non-compliant
- `partially_compliant` - Partially compliant
- `under_review` - Under review
- `not_assessed` - Not assessed

## Environment Variables

```env
# Server
PORT=3003
NODE_ENV=development

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=risk_service_db
DB_USER=postgres
DB_PASSWORD=postgres
DB_POOL_MAX=20
DB_POOL_MIN=5

# Service Registry
SERVICE_REGISTRY_HOST=localhost
SERVICE_REGISTRY_PORT=8500
SERVICE_NAME=risk-service
SERVICE_ID=risk-service-1

# Event Bus (RabbitMQ)
RABBITMQ_HOST=localhost
RABBITMQ_PORT=5672
RABBITMQ_USER=guest
RABBITMQ_PASSWORD=guest
RABBITMQ_EXCHANGE=verifywise.events

# External Risk Repositories
MIT_RISK_REPO_URL=https://api.mit.edu/risks
IBM_RISK_REPO_URL=https://api.ibm.com/ai-risks
RISK_REPO_API_KEY=your-api-key

# Logging
LOG_LEVEL=info
LOG_FORMAT=json
```

## Common Commands

```bash
# Development
npm run dev              # Start development server with hot reload

# Build
npm run build            # Compile TypeScript to JavaScript

# Production
npm start                # Start production server

# Database
npm run migrate          # Run database migrations

# Testing
npm test                 # Run tests
npm run test:watch       # Run tests in watch mode

# Code Quality
npm run lint             # Run ESLint
npm run format           # Format code with Prettier
```

## Error Responses

All errors follow this format:
```json
{
  "error": "Error type",
  "message": "Detailed error message"
}
```

Common HTTP status codes:
- `200` - Success
- `201` - Created
- `204` - No Content (successful deletion)
- `400` - Bad Request (validation error)
- `404` - Not Found
- `500` - Internal Server Error

## Logging

Logs are structured JSON with the following fields:
```json
{
  "timestamp": "2024-01-16T10:30:00.000Z",
  "level": "info",
  "message": "Risk created",
  "riskId": "uuid",
  "title": "Risk title",
  "severity": "high"
}
```

## Database Schema

### Tables
- `risks` - Core risk information
- `vendors` - Vendor information
- `vendor_risks` - Vendor-risk associations
- `risk_mitigations` - Mitigation strategies
- `risk_assessments` - Risk assessment history

### Key Indexes
- `risks(owner_id)`
- `risks(related_entity_type, related_entity_id)`
- `risks(status)`
- `risks(severity)`
- `vendors(name)`
- `vendors(risk_level)`
- `risk_mitigations(risk_id)`
- `risk_mitigations(assigned_to)`

## Tips

1. **Risk Scoring**: Risk scores are automatically calculated based on severity and likelihood
2. **Vendor Risk Assessment**: Vendor risk levels are automatically updated when risks are added/removed
3. **Mitigation Effectiveness**: Effectiveness is measured on a scale of 0-100
4. **External Risks**: External risk integration gracefully handles API failures
5. **Filtering**: Most GET endpoints support query parameter filtering
6. **Validation**: All requests are validated before processing

## Support

For issues or questions:
1. Check the logs: `npm run dev` shows detailed logs
2. Verify database connection: `GET /ready`
3. Check environment variables are set correctly
4. Review the implementation summary: `TASK_41_IMPLEMENTATION_SUMMARY.md`
