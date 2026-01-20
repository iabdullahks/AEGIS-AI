import fs from 'fs';
import path from 'path';
import sequelize from '../src/config/database';
import logger from '../src/utils/logger';

const MIGRATIONS_DIR = __dirname;

interface Migration {
  filename: string;
  sql: string;
}

async function runMigrations(): Promise<void> {
  try {
    // Test database connection
    await sequelize.authenticate();
    logger.info('Database connection established successfully');

    // Get all migration files
    const migrationFiles = fs
      .readdirSync(MIGRATIONS_DIR)
      .filter(file => file.endsWith('.sql'))
      .sort();

    if (migrationFiles.length === 0) {
      logger.info('No migration files found');
      return;
    }

    logger.info(`Found ${migrationFiles.length} migration files`);

    // Create migrations tracking table if it doesn't exist
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS migrations (
        id SERIAL PRIMARY KEY,
        filename VARCHAR(255) NOT NULL UNIQUE,
        executed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    // Get already executed migrations
    const [executedMigrations] = await sequelize.query(
      'SELECT filename FROM migrations ORDER BY filename'
    ) as [{ filename: string }[], unknown];

    const executedFilenames = new Set(executedMigrations.map(m => m.filename));

    // Run pending migrations
    for (const filename of migrationFiles) {
      if (executedFilenames.has(filename)) {
        logger.info(`Skipping already executed migration: ${filename}`);
        continue;
      }

      logger.info(`Running migration: ${filename}`);
      
      const filePath = path.join(MIGRATIONS_DIR, filename);
      const sql = fs.readFileSync(filePath, 'utf8');

      try {
        // Execute migration in a transaction
        await sequelize.transaction(async (transaction) => {
          await sequelize.query(sql, { transaction });
          await sequelize.query(
            'INSERT INTO migrations (filename) VALUES (?)',
            {
              replacements: [filename],
              transaction,
            }
          );
        });

        logger.info(`Successfully executed migration: ${filename}`);
      } catch (error) {
        logger.error(`Failed to execute migration ${filename}:`, error);
        throw error;
      }
    }

    logger.info('All migrations completed successfully');
  } catch (error) {
    logger.error('Migration failed:', error);
    throw error;
  }
}

// Run migrations if this file is executed directly
if (require.main === module) {
  runMigrations()
    .then(() => {
      logger.info('Migration process completed');
      process.exit(0);
    })
    .catch((error) => {
      logger.error('Migration process failed:', error);
      process.exit(1);
    });
}

export default runMigrations;