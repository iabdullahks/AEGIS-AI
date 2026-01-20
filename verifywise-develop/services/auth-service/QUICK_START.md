# Auth Service Quick Start Guide

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+
- Git

## Installation

1. **Navigate to the auth-service directory:**
   ```bash
   cd verifywise-develop/services/auth-service
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up environment variables:**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Create database:**
   ```bash
   createdb auth_db
   ```

5. **Run migrations:**
   ```bash
   npm run migrate
   ```

## Running the Service

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm run build
npm start
```

## Quick API Test

### 1. Register a User
```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "Admin123!@#",
    "firstName": "Admin",
    "lastName": "User"
  }'
```

### 2. Login
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@example.com",
    "password": "Admin123!@#"
  }'
```

Save the `accessToken` from the response.

### 3. Get Profile
```bash
curl -X GET http://localhost:3001/api/auth/profile \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

### 4. Assign Admin Role
First, get the admin role ID:
```bash
curl -X GET http://localhost:3001/api/roles \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"
```

Then assign it to your user:
```bash
curl -X POST http://localhost:3001/api/users/YOUR_USER_ID/roles \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "roleId": "ADMIN_ROLE_ID"
  }'
```

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm start` - Start production server
- `npm run migrate` - Run database migrations
- `npm test` - Run tests
- `npm run lint` - Lint code
- `npm run format` - Format code with Prettier

## Health Check

```bash
curl http://localhost:3001/health
```

Expected response:
```json
{
  "status": "healthy",
  "service": "auth-service",
  "timestamp": "2026-01-15T..."
}
```

## OAuth2 Setup

### Google OAuth2

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add authorized redirect URI: `http://localhost:3001/api/oauth/google/callback`
6. Update `.env`:
   ```env
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_CALLBACK_URL=http://localhost:3001/api/oauth/google/callback
   ```

### Microsoft OAuth2

1. Go to [Azure Portal](https://portal.azure.com/)
2. Navigate to Azure Active Directory > App registrations
3. Create new registration
4. Add redirect URI: `http://localhost:3001/api/oauth/microsoft/callback`
5. Create client secret
6. Update `.env`:
   ```env
   MICROSOFT_CLIENT_ID=your-client-id
   MICROSOFT_CLIENT_SECRET=your-client-secret
   MICROSOFT_TENANT_ID=your-tenant-id
   MICROSOFT_CALLBACK_URL=http://localhost:3001/api/oauth/microsoft/callback
   ```

## Testing OAuth2

### Google
```bash
# Get authorization URL
curl http://localhost:3001/api/oauth/google

# Visit the URL in browser, authorize, and you'll be redirected to callback
```

### Microsoft
```bash
# Get authorization URL
curl http://localhost:3001/api/oauth/microsoft

# Visit the URL in browser, authorize, and you'll be redirected to callback
```

## Common Issues

### Database Connection Error
- Ensure PostgreSQL is running
- Check database credentials in `.env`
- Verify database exists: `psql -l`

### Port Already in Use
- Change `PORT` in `.env`
- Or kill process using port 3001: `lsof -ti:3001 | xargs kill`

### JWT Token Invalid
- Check `JWT_SECRET` is set in `.env`
- Ensure token hasn't expired
- Verify Authorization header format: `Bearer <token>`

## Project Structure

```
auth-service/
├── src/
│   ├── config/          # Configuration files
│   ├── controllers/     # Request handlers
│   ├── middleware/      # Express middleware
│   ├── models/          # Sequelize models
│   ├── routes/          # API routes
│   ├── services/        # Business logic
│   ├── types/           # TypeScript types
│   ├── utils/           # Utility functions
│   ├── app.ts           # Express app setup
│   └── index.ts         # Entry point
├── migrations/          # Database migrations
├── .env.example         # Environment template
├── package.json         # Dependencies
└── tsconfig.json        # TypeScript config
```

## Next Steps

1. Review [IMPLEMENTATION_SUMMARY.md](./IMPLEMENTATION_SUMMARY.md) for detailed documentation
2. Implement optional unit tests (tasks 10.3, 10.5, 10.7)
3. Integrate with API Gateway
4. Set up service registry integration
5. Configure event bus for publishing auth events

## Support

For issues or questions:
1. Check [IMPLEMENTATION_SUMMARY.md](./IMPLEMENTATION_SUMMARY.md)
2. Review the [main README](./README.md)
3. Check the microservices architecture documentation in `kubernetes/microservices/`
