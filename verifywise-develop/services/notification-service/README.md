# Notification Service

The Notification Service is a microservice responsible for handling all notifications, integrations, webhooks, and automation rules within the VerifyWise platform.

## Features

- **Email Notifications**: Support for multiple email providers (SMTP, AWS SES, Resend)
- **Slack Integration**: Send notifications to Slack channels
- **Webhook Management**: Register and trigger webhooks for external integrations
- **Automation Rules**: Define rules to trigger notifications based on events
- **Event-Driven Architecture**: Subscribe to events from other microservices
- **Queue Management**: Use BullMQ for reliable message processing

## Technology Stack

- **Runtime**: Node.js with TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL with Sequelize ORM
- **Queue**: BullMQ with Redis
- **Event Bus**: RabbitMQ
- **Email**: Nodemailer (SMTP, AWS SES, Resend)
- **Slack**: @slack/web-api
- **Service Registry**: Consul
- **Logging**: Winston

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- Redis 6+
- RabbitMQ 3.11+
- Consul (for service registry)

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example environment file and configure it:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:
- Database credentials
- Redis connection
- RabbitMQ connection
- Email provider settings
- Slack credentials
- Service registry settings

### 3. Set Up Database

Create the database and run migrations:

```bash
# Create database
createdb notification_db

# Run migrations
npm run migrate
```

### 4. Start Development Server

```bash
npm run dev
```

The service will start on port 3003 (or the port specified in your `.env` file).

## Project Structure

```
notification-service/
├── src/
│   ├── config/           # Configuration files
│   ├── controllers/      # Request handlers
│   ├── models/          # Database models
│   ├── services/        # Business logic
│   ├── repositories/    # Data access layer
│   ├── routes/          # API routes
│   ├── middleware/      # Custom middleware
│   ├── types/           # TypeScript types
│   ├── utils/           # Utility functions
│   ├── app.ts           # Express app setup
│   └── index.ts         # Entry point
├── migrations/          # Database migrations
├── scripts/            # Utility scripts
├── k8s/                # Kubernetes manifests
├── tests/              # Test files
└── package.json        # Dependencies and scripts
```

## API Endpoints

### Notifications
- `POST /api/notifications` - Send a notification
- `GET /api/notifications` - List notifications
- `GET /api/notifications/:id` - Get notification details

### Integrations
- `GET /api/integrations` - List integrations
- `POST /api/integrations` - Create integration
- `GET /api/integrations/:id` - Get integration details
- `PUT /api/integrations/:id` - Update integration
- `DELETE /api/integrations/:id` - Delete integration

### Webhooks
- `GET /api/webhooks` - List webhooks
- `POST /api/webhooks` - Create webhook
- `GET /api/webhooks/:id` - Get webhook details
- `PUT /api/webhooks/:id` - Update webhook
- `DELETE /api/webhooks/:id` - Delete webhook

### Automation Rules
- `GET /api/automation-rules` - List automation rules
- `POST /api/automation-rules` - Create automation rule
- `GET /api/automation-rules/:id` - Get automation rule details
- `PUT /api/automation-rules/:id` - Update automation rule
- `DELETE /api/automation-rules/:id` - Delete automation rule

### Health Checks
- `GET /health` - Health check endpoint
- `GET /ready` - Readiness check endpoint

## Event Subscriptions

The Notification Service subscribes to the following events:

- `user.registered` - Send welcome email
- `project.created` - Notify team members
- `task.assigned` - Notify assignee
- `risk.escalated` - Alert stakeholders
- `assessment.completed` - Notify project owner
- `policy.published` - Notify all users
- `evaluation.completed` - Notify model owner

## Event Publishing

The service publishes the following events:

- `notification.sent` - Notification successfully sent
- `notification.failed` - Notification failed to send
- `webhook.triggered` - Webhook triggered
- `integration.connected` - Integration connected
- `integration.disconnected` - Integration disconnected

## Development

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm test -- --coverage
```

### Linting and Formatting

```bash
# Run ESLint
npm run lint

# Format code with Prettier
npm run format
```

### Building for Production

```bash
npm run build
```

The compiled JavaScript will be in the `dist/` directory.

### Running in Production

```bash
npm start
```

## Docker

### Build Docker Image

```bash
docker build -t notification-service:latest .
```

### Run with Docker Compose

```bash
docker-compose up -d
```

## Kubernetes Deployment

Kubernetes manifests are available in the `k8s/` directory.

```bash
kubectl apply -f k8s/
```

## Configuration

### Email Providers

#### SMTP
```env
EMAIL_PROVIDER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-password
```

#### AWS SES
```env
EMAIL_PROVIDER=ses
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
SES_FROM_EMAIL=noreply@yourdomain.com
```

#### Resend
```env
EMAIL_PROVIDER=resend
RESEND_API_KEY=your-api-key
```

### Slack Integration

```env
SLACK_BOT_TOKEN=xoxb-your-bot-token
SLACK_SIGNING_SECRET=your-signing-secret
```

## Monitoring

The service exposes metrics on port 9090 (configurable via `METRICS_PORT`).

Metrics include:
- Request rate and latency
- Email delivery success/failure rates
- Webhook trigger counts
- Queue processing metrics

## Troubleshooting

### Service won't start
- Check database connection settings
- Verify Redis is running
- Verify RabbitMQ is running
- Check logs in `logs/` directory

### Emails not sending
- Verify email provider credentials
- Check email provider rate limits
- Review logs for error messages

### Events not being received
- Verify RabbitMQ connection
- Check event bus configuration
- Ensure queue bindings are correct

## Contributing

1. Create a feature branch
2. Make your changes
3. Write tests
4. Run linting and tests
5. Submit a pull request

## License

ISC
