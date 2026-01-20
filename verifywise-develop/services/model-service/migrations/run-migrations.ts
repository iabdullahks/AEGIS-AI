import { sequelize } from '../src/config/database';
import { logger } from '../src/utils/logger';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Migration runner
 * Executes SQL migration files in order
 */
async function runMigrations() {
  try {
    logger.info('Starting database migrations...');

    // Connect to database
    await sequelize.authenticate();
    logger.info('Database connection established');

    // Get all migration files
    const migrationsDir = __dirname;
    const files = fs
      .readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    if (files.length === 0) {
      logger.info('No migration files found');
      return;
    }

    // Execute each migration
    for (const file of files) {
      logger.info(`Running migration: ${file}`);
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');

      await sequelize.query(sql);
      logger.info(`Migration completed: ${file}`);
    }

    logger.info('All migrations completed successfully');
  } catch (error) {
    logger.error('Migration failed:', error);
    throw error;
  } finally {
    await sequelize.close();
  }
}

// Run migrations
runMigrations()
  .then(() => {
    logger.info('Migration process finished');
    process.exit(0);
  })
  .catch((error) => {
    logger.error('Migration process failed:', error);
    process.exit(1);
  });
