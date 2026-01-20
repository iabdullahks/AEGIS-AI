// Jest setup file for backward compatibility tests

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.API_GATEWAY_URL = process.env.API_GATEWAY_URL || 'http://localhost:8080';
process.env.NAMESPACE = process.env.NAMESPACE || 'verifywise-dev';

// Increase timeout for integration tests
jest.setTimeout(60000);

// Global test setup
beforeAll(async () => {
  console.log('🧪 Setting up backward compatibility tests...');
  console.log(`API Gateway URL: ${process.env.API_GATEWAY_URL}`);
  console.log(`Namespace: ${process.env.NAMESPACE}`);
});

afterAll(async () => {
  console.log('🧹 Cleaning up backward compatibility tests...');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});