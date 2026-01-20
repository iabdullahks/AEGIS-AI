#!/usr/bin/env ts-node

/**
 * Model Data Migration Script
 * 
 * This script migrates model inventory data from the monolithic database
 * to the Model Service database.
 * 
 * Usage:
 *   npm run migrate:models
 *   or
 *   ts-node scripts/migrate-models.ts
 * 
 * Environment Variables:
 *   MONOLITH_DB_HOST - Monolithic database host
 *   MONOLITH_DB_PORT - Monolithic database port
 *   MONOLITH_DB_NAME - Monolithic database name
 *   MONOLITH_DB_USER - Monolithic database user
 *   MONOLITH_DB_PASSWORD - Monolithic database password
 *   
 *   MODEL_SERVICE_DB_HOST - Model Service database host
 *   MODEL_SERVICE_DB_PORT - Model Service database port
 *   MODEL_SERVICE_DB_NAME - Model Service database name
 *   MODEL_SERVICE_DB_USER - Model Service database user
 *   MODEL_SERVICE_DB_PASSWORD - Model Service database password
 *   
 *   DRY_RUN - Set to 'true' to preview migration without committing (default: false)
 *   BATCH_SIZE - Number of records to process in each batch (default: 100)
 */

import { Sequelize, QueryTypes } from 'sequelize';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

// Configuration
const config = {
  dryRun: process.env.DRY_RUN === 'true',
  batchSize: parseInt(process.env.BATCH_SIZE || '100', 10),
  monolith: {
    host: process.env.MONOLITH_DB_HOST || 'localhost',
    port: parseInt(process.env.MONOLITH_DB_PORT || '5432', 10),
    database: process.env.MONOLITH_DB_NAME || 'verifywise',
    username: process.env.MONOLITH_DB_USER || 'postgres',
    password: process.env.MONOLITH_DB_PASSWORD || 'postgres',
  },
  modelService: {
    host: process.env.MODEL_SERVICE_DB_HOST || process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.MODEL_SERVICE_DB_PORT || process.env.DB_PORT || '5432', 10),
    database: process.env.MODEL_SERVICE_DB_NAME || process.env.DB_NAME || 'model_service',
    username: process.env.MODEL_SERVICE_DB_USER || process.env.DB_USER || 'postgres',
    password: process.env.MODEL_SERVICE_DB_PASSWORD || process.env.DB_PASSWORD || 'postgres',
  },
};

// Database connections
let monolithDb: Sequelize;
let modelServiceDb: Sequelize;

// Migration statistics
interface MigrationStats {
  totalRecords: number;
  successfulMigrations: number;
  failedMigrations: number;
  skippedRecords: number;
  errors: Array<{ record: any; error: string }>;
}

const stats: MigrationStats = {
  totalRecords: 0,
  successfulMigrations: 0,
  failedMigrations: 0,
  skippedRecords: 0,
  errors: [],
};

/**
 * Initialize database connections
 */
async function initializeConnections(): Promise<void> {
  console.log('🔌 Initializing database connections...');
  
  // Connect to monolithic database
  monolithDb = new Sequelize({
    dialect: 'postgres',
    host: config.monolith.host,
    port: config.monolith.port,
    database: config.monolith.database,
    username: config.monolith.username,
    password: config.monolith.password,
    logging: false,
  });

  // Connect to Model Service database
  modelServiceDb = new Sequelize({
    dialect: 'postgres',
    host: config.modelService.host,
    port: config.modelService.port,
    database: config.modelService.database,
    username: config.modelService.username,
    password: config.modelService.password,
    logging: false,
  });

  // Test connections
  try {
    await monolithDb.authenticate();
    console.log('✅ Connected to monolithic database');
  } catch (error) {
    console.error('❌ Failed to connect to monolithic database:', error);
    throw error;
  }

  try {
    await modelServiceDb.authenticate();
    console.log('✅ Connected to Model Service database');
  } catch (error) {
    console.error('❌ Failed to connect to Model Service database:', error);
    throw error;
  }
}

/**
 * Close database connections
 */
async function closeConnections(): Promise<void> {
  console.log('🔌 Closing database connections...');
  
  if (monolithDb) {
    await monolithDb.close();
    console.log('✅ Closed monolithic database connection');
  }
  
  if (modelServiceDb) {
    await modelServiceDb.close();
    console.log('✅ Closed Model Service database connection');
  }
}

/**
 * Map model inventory status to model status
 */
function mapStatus(status: string): string {
  const statusMap: Record<string, string> = {
    'PENDING': 'draft',
    'APPROVED': 'deployed',
    'RESTRICTED': 'retired',
    'REJECTED': 'failed',
  };
  
  return statusMap[status] || 'draft';
}

/**
 * Determine model type from capabilities
 */
function determineModelType(capabilities: string): string {
  const capabilitiesLower = capabilities.toLowerCase();
  
  if (capabilitiesLower.includes('nlp') || capabilitiesLower.includes('language') || capabilitiesLower.includes('text')) {
    return 'nlp';
  }
  if (capabilitiesLower.includes('vision') || capabilitiesLower.includes('image') || capabilitiesLower.includes('video')) {
    return 'computer_vision';
  }
  if (capabilitiesLower.includes('generative') || capabilitiesLower.includes('generation') || capabilitiesLower.includes('gpt')) {
    return 'generative';
  }
  if (capabilitiesLower.includes('classification') || capabilitiesLower.includes('classifier')) {
    return 'classification';
  }
  if (capabilitiesLower.includes('regression')) {
    return 'regression';
  }
  if (capabilitiesLower.includes('clustering')) {
    return 'clustering';
  }
  if (capabilitiesLower.includes('reinforcement')) {
    return 'reinforcement_learning';
  }
  
  return 'other';
}

/**
 * Export model inventories from monolithic database
 */
async function exportModelInventories(): Promise<any[]> {
  console.log('📤 Exporting model inventories from monolithic database...');
  
  const query = `
    SELECT 
      id,
      provider_model,
      provider,
      model,
      version,
      approver,
      capabilities,
      security_assessment,
      status,
      status_date,
      reference_link,
      biases,
      limitations,
      hosting_provider,
      security_assessment_data,
      is_demo,
      created_at,
      updated_at
    FROM model_inventories
    WHERE is_demo = false OR is_demo IS NULL
    ORDER BY created_at ASC
  `;
  
  const modelInventories = await monolithDb.query(query, {
    type: QueryTypes.SELECT,
  });
  
  console.log(`✅ Exported ${modelInventories.length} model inventories`);
  stats.totalRecords = modelInventories.length;
  
  return modelInventories;
}

/**
 * Transform model inventory data to Model Service schema
 */
function transformModelData(modelInventory: any): any {
  const capabilities = typeof modelInventory.capabilities === 'string'
    ? modelInventory.capabilities
    : Array.isArray(modelInventory.capabilities)
    ? modelInventory.capabilities.join(', ')
    : '';
  
  const modelType = determineModelType(capabilities);
  const modelStatus = mapStatus(modelInventory.status);
  
  // Parse capabilities into tags
  const tags = capabilities
    .split(',')
    .map((cap: string) => cap.trim())
    .filter((cap: string) => cap.length > 0);
  
  // Build metadata object
  const metadata = {
    original_id: modelInventory.id,
    provider_model: modelInventory.provider_model,
    approver: modelInventory.approver,
    security_assessment: modelInventory.security_assessment,
    security_assessment_data: modelInventory.security_assessment_data || [],
    reference_link: modelInventory.reference_link,
    biases: modelInventory.biases,
    limitations: modelInventory.limitations,
    hosting_provider: modelInventory.hosting_provider,
    status_date: modelInventory.status_date,
    migrated_at: new Date().toISOString(),
  };
  
  return {
    name: `${modelInventory.provider} ${modelInventory.model}`.trim(),
    description: `Model: ${modelInventory.model}\nCapabilities: ${capabilities}\nBiases: ${modelInventory.biases}\nLimitations: ${modelInventory.limitations}`,
    type: modelType,
    framework: modelInventory.provider || 'unknown',
    version: modelInventory.version || '1.0.0',
    status: modelStatus,
    owner_id: '00000000-0000-0000-0000-000000000000', // Placeholder - should be mapped to actual user
    project_id: null, // Will be linked later if needed
    training_data: modelInventory.reference_link || null,
    parameters: {},
    tags: tags,
    metadata: metadata,
    created_at: modelInventory.created_at || new Date(),
    updated_at: modelInventory.updated_at || new Date(),
  };
}

/**
 * Check if model already exists in Model Service
 */
async function modelExists(name: string, version: string): Promise<boolean> {
  const query = `
    SELECT id FROM models
    WHERE name = :name AND version = :version
    LIMIT 1
  `;
  
  const result = await modelServiceDb.query(query, {
    type: QueryTypes.SELECT,
    replacements: { name, version },
  });
  
  return result.length > 0;
}

/**
 * Import model into Model Service database
 */
async function importModel(modelData: any): Promise<void> {
  // Check if model already exists
  const exists = await modelExists(modelData.name, modelData.version);
  
  if (exists) {
    console.log(`⏭️  Skipping existing model: ${modelData.name} v${modelData.version}`);
    stats.skippedRecords++;
    return;
  }
  
  if (config.dryRun) {
    console.log(`🔍 [DRY RUN] Would import model: ${modelData.name} v${modelData.version}`);
    stats.successfulMigrations++;
    return;
  }
  
  const query = `
    INSERT INTO models (
      name,
      description,
      type,
      framework,
      version,
      status,
      owner_id,
      project_id,
      training_data,
      parameters,
      tags,
      metadata,
      created_at,
      updated_at
    ) VALUES (
      :name,
      :description,
      :type::model_type,
      :framework,
      :version,
      :status::model_status,
      :owner_id::uuid,
      :project_id::uuid,
      :training_data,
      :parameters::jsonb,
      :tags,
      :metadata::jsonb,
      :created_at,
      :updated_at
    )
    RETURNING id
  `;
  
  try {
    const result = await modelServiceDb.query(query, {
      type: QueryTypes.INSERT,
      replacements: {
        ...modelData,
        parameters: JSON.stringify(modelData.parameters),
        metadata: JSON.stringify(modelData.metadata),
      },
    });
    
    console.log(`✅ Imported model: ${modelData.name} v${modelData.version}`);
    stats.successfulMigrations++;
  } catch (error) {
    console.error(`❌ Failed to import model: ${modelData.name} v${modelData.version}`, error);
    stats.failedMigrations++;
    stats.errors.push({
      record: modelData,
      error: (error as Error).message,
    });
  }
}

/**
 * Migrate models in batches
 */
async function migrateModels(modelInventories: any[]): Promise<void> {
  console.log(`\n🚀 Starting migration of ${modelInventories.length} models...`);
  console.log(`📦 Batch size: ${config.batchSize}`);
  console.log(`🔍 Dry run: ${config.dryRun ? 'YES' : 'NO'}\n`);
  
  const batches = Math.ceil(modelInventories.length / config.batchSize);
  
  for (let i = 0; i < batches; i++) {
    const start = i * config.batchSize;
    const end = Math.min(start + config.batchSize, modelInventories.length);
    const batch = modelInventories.slice(start, end);
    
    console.log(`\n📦 Processing batch ${i + 1}/${batches} (records ${start + 1}-${end})...`);
    
    for (const modelInventory of batch) {
      try {
        const transformedData = transformModelData(modelInventory);
        await importModel(transformedData);
      } catch (error) {
        console.error(`❌ Error processing model inventory ${modelInventory.id}:`, error);
        stats.failedMigrations++;
        stats.errors.push({
          record: modelInventory,
          error: (error as Error).message,
        });
      }
    }
    
    // Progress update
    const progress = ((end / modelInventories.length) * 100).toFixed(1);
    console.log(`📊 Progress: ${progress}% (${end}/${modelInventories.length})`);
  }
}

/**
 * Verify data integrity after migration
 */
async function verifyDataIntegrity(): Promise<void> {
  console.log('\n🔍 Verifying data integrity...');
  
  // Count records in Model Service
  const countQuery = 'SELECT COUNT(*) as count FROM models';
  const result = await modelServiceDb.query(countQuery, {
    type: QueryTypes.SELECT,
  }) as any[];
  
  const modelServiceCount = parseInt(result[0].count, 10);
  
  console.log(`\n📊 Verification Results:`);
  console.log(`   Model Service records: ${modelServiceCount}`);
  console.log(`   Expected migrations: ${stats.successfulMigrations}`);
  
  if (modelServiceCount >= stats.successfulMigrations) {
    console.log('✅ Data integrity check passed');
  } else {
    console.log('⚠️  Warning: Record count mismatch detected');
  }
}

/**
 * Print migration summary
 */
function printSummary(): void {
  console.log('\n' + '='.repeat(60));
  console.log('📊 MIGRATION SUMMARY');
  console.log('='.repeat(60));
  console.log(`Total records:          ${stats.totalRecords}`);
  console.log(`Successful migrations:  ${stats.successfulMigrations}`);
  console.log(`Failed migrations:      ${stats.failedMigrations}`);
  console.log(`Skipped records:        ${stats.skippedRecords}`);
  console.log('='.repeat(60));
  
  if (stats.errors.length > 0) {
    console.log('\n❌ ERRORS:');
    stats.errors.forEach((error, index) => {
      console.log(`\n${index + 1}. Record ID: ${error.record.id || 'unknown'}`);
      console.log(`   Error: ${error.error}`);
    });
  }
  
  if (config.dryRun) {
    console.log('\n🔍 DRY RUN MODE - No data was actually migrated');
    console.log('   Set DRY_RUN=false to perform actual migration');
  }
  
  console.log('\n✅ Migration completed!');
}

/**
 * Main migration function
 */
async function main(): Promise<void> {
  console.log('🚀 Model Data Migration Script');
  console.log('='.repeat(60));
  console.log(`Monolithic DB: ${config.monolith.host}:${config.monolith.port}/${config.monolith.database}`);
  console.log(`Model Service DB: ${config.modelService.host}:${config.modelService.port}/${config.modelService.database}`);
  console.log('='.repeat(60));
  
  try {
    // Initialize connections
    await initializeConnections();
    
    // Export data from monolith
    const modelInventories = await exportModelInventories();
    
    if (modelInventories.length === 0) {
      console.log('\n⚠️  No model inventories found to migrate');
      return;
    }
    
    // Migrate models
    await migrateModels(modelInventories);
    
    // Verify data integrity
    if (!config.dryRun) {
      await verifyDataIntegrity();
    }
    
    // Print summary
    printSummary();
    
  } catch (error) {
    console.error('\n❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await closeConnections();
  }
}

// Run migration
if (require.main === module) {
  main()
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

export { main as migrateModels };
