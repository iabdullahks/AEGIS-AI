import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { sequelize } from '../src/config/database';
import { logger } from '../src/utils/logger';

const runMigrations = async () => {
  try {
    logger.info('Starting database migrations...');

    // Get all SQL migration files
    const migrationsDir = __dirname;
    const files = readdirSync(migrationsDir)
      .filter(file => file.endsWith('.sql'))
      .sort();

    logger.info(`Found ${files.length} migration files`);

    // Run each migration
    for (const file of files) {
      logger.info(`Running migration: ${file}`);
      const sql = readFileSync(join(migrationsDir, file), 'utf-8');
      
      // Split by semicolon and execute each statement
      const statements = sql
        .split(';')
        .map(s => s.trim())
        .filter(s => s.length > 0 && !s.startsWith('--'));

      for (const statement of statements) {
        await sequelize.query(statement);
      }

      logger.info(`Completed migration: ${file}`);
    }

    logger.info('All migrations completed successfully');
    process.exit(0);
  } catch (error) {
    logger.error('Migration failed:', error);
    process.exit(1);
  }
};

runMigrations();
