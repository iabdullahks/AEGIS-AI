#!/usr/bin/env ts-node

/**
 * Migration Verification Script
 * 
 * This script verifies the integrity of the model data migration
 * by comparing data between monolithic and Model Service databases.
 * 
 * Usage:
 *   npm run verify:migration
 *   or
 *   ts-node scripts/verify-migration.ts
 */

import { Sequelize, QueryTypes } from 'sequelize';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

// Configuration
const config = {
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

let monolithDb: Sequelize;
let modelServiceDb: Sequelize;

interface VerificationResult {
  passed: boolean;
  message: string;
  details?: any;
}

const results: VerificationResult[] = [];

/**
 * Initialize database connections
 */
async function initializeConnections(): Promise<void> {
  console.log('🔌 Initializing database connections...\n');
  
  monolithDb = new Sequelize({
    dialect: 'postgres',
    host: config.monolith.host,
    port: config.monolith.port,
    database: config.monolith.database,
    username: config.monolith.username,
    password: config.monolith.password,
    logging: false,
  });

  modelServiceDb = new Sequelize({
    dialect: 'postgres',
    host: config.modelService.host,
    port: config.modelService.port,
    database: config.modelService.database,
    username: config.modelService.username,
    password: config.modelService.password,
    logging: false,
  });

  try {
    await monolithDb.authenticate();
    console.log('✅ Connected to monolithic database');
  } catch (error) {
    console.error('❌ Failed to connect to monolithic database:', error);
    throw error;
  }

  try {
    await modelServiceDb.authenticate();
    console.log('✅ Connected to Model Service database\n');
  } catch (error) {
    console.error('❌ Failed to connect to Model Service database:', error);
    throw error;
  }
}

/**
 * Close database connections
 */
async function closeConnections(): Promise<void> {
  if (monolithDb) await monolithDb.close();
  if (modelServiceDb) await modelServiceDb.close();
}

/**
 * Verify record counts match
 */
async function verifyRecordCounts(): Promise<void> {
  console.log('📊 Verifying record counts...');
  
  const monolithCount = await monolithDb.query(
    'SELECT COUNT(*) as count FROM model_inventories WHERE is_demo = false OR is_demo IS NULL',
    { type: QueryTypes.SELECT }
  ) as any[];
  
  const modelServiceCount = await modelServiceDb.query(
    'SELECT COUNT(*) as count FROM models',
    { type: QueryTypes.SELECT }
  ) as any[];
  
  const monolithTotal = parseInt(monolithCount[0].count, 10);
  const modelServiceTotal = parseInt(modelServiceCount[0].count, 10);
  
  const passed = modelServiceTotal >= monolithTotal;
  
  results.push({
    passed,
    message: 'Record count verification',
    details: {
      monolithic: monolithTotal,
      modelService: modelServiceTotal,
      difference: modelServiceTotal - monolithTotal,
    },
  });
  
  if (passed) {
    console.log(`✅ Record counts match or exceed expectations`);
    console.log(`   Monolithic: ${monolithTotal}`);
    console.log(`   Model Service: ${modelServiceTotal}\n`);
  } else {
    console.log(`❌ Record count mismatch`);
    console.log(`   Monolithic: ${monolithTotal}`);
    console.log(`   Model Service: ${modelServiceTotal}`);
    console.log(`   Missing: ${monolithTotal - modelServiceTotal}\n`);
  }
}

/**
 * Verify all original IDs are preserved
 */
async function verifyOriginalIds(): Promise<void> {
  console.log('🔍 Verifying original IDs are preserved...');
  
  const monolithIds = await monolithDb.query(
    'SELECT id FROM model_inventories WHERE is_demo = false OR is_demo IS NULL ORDER BY id',
    { type: QueryTypes.SELECT }
  ) as any[];
  
  const modelServiceIds = await modelServiceDb.query(
    "SELECT metadata->>'original_id' as original_id FROM models WHERE metadata->>'original_id' IS NOT NULL ORDER BY (metadata->>'original_id')::integer",
    { type: QueryTypes.SELECT }
  ) as any[];
  
  const monolithIdSet = new Set(monolithIds.map(r => r.id.toString()));
  const modelServiceIdSet = new Set(modelServiceIds.map(r => r.original_id));
  
  const missingIds = monolithIds
    .filter(r => !modelServiceIdSet.has(r.id.toString()))
    .map(r => r.id);
  
  const passed = missingIds.length === 0;
  
  results.push({
    passed,
    message: 'Original ID preservation',
    details: {
      totalMonolithIds: monolithIds.length,
      totalMigratedIds: modelServiceIds.length,
      missingIds: missingIds.slice(0, 10), // Show first 10
    },
  });
  
  if (passed) {
    console.log(`✅ All original IDs preserved`);
    console.log(`   Total IDs: ${monolithIds.length}\n`);
  } else {
    console.log(`❌ Some original IDs missing`);
    console.log(`   Missing count: ${missingIds.length}`);
    console.log(`   Sample missing IDs: ${missingIds.slice(0, 5).join(', ')}\n`);
  }
}

/**
 * Verify data integrity for sample records
 */
async function verifySampleData(): Promise<void> {
  console.log('🔬 Verifying sample data integrity...');
  
  // Get 5 random records from monolith
  const sampleRecords = await monolithDb.query(
    'SELECT * FROM model_inventories WHERE is_demo = false OR is_demo IS NULL ORDER BY RANDOM() LIMIT 5',
    { type: QueryTypes.SELECT }
  ) as any[];
  
  let matchCount = 0;
  let mismatchCount = 0;
  
  for (const record of sampleRecords) {
    const migratedRecord = await modelServiceDb.query(
      "SELECT * FROM models WHERE metadata->>'original_id' = :originalId",
      {
        type: QueryTypes.SELECT,
        replacements: { originalId: record.id.toString() },
      }
    ) as any[];
    
    if (migratedRecord.length === 0) {
      console.log(`   ❌ Record ${record.id} not found in Model Service`);
      mismatchCount++;
      continue;
    }
    
    const migrated = migratedRecord[0];
    
    // Verify key fields
    const versionMatch = migrated.version === record.version;
    const frameworkMatch = migrated.framework === record.provider;
    
    if (versionMatch && frameworkMatch) {
      matchCount++;
    } else {
      console.log(`   ⚠️  Record ${record.id} has mismatched data`);
      mismatchCount++;
    }
  }
  
  const passed = mismatchCount === 0;
  
  results.push({
    passed,
    message: 'Sample data integrity',
    details: {
      sampleSize: sampleRecords.length,
      matches: matchCount,
      mismatches: mismatchCount,
    },
  });
  
  if (passed) {
    console.log(`✅ All sample records verified`);
    console.log(`   Sample size: ${sampleRecords.length}\n`);
  } else {
    console.log(`❌ Some sample records have issues`);
    console.log(`   Matches: ${matchCount}`);
    console.log(`   Mismatches: ${mismatchCount}\n`);
  }
}

/**
 * Verify metadata preservation
 */
async function verifyMetadata(): Promise<void> {
  console.log('📋 Verifying metadata preservation...');
  
  const metadataCheck = await modelServiceDb.query(
    `SELECT 
      COUNT(*) as total,
      COUNT(metadata->>'approver') as has_approver,
      COUNT(metadata->>'biases') as has_biases,
      COUNT(metadata->>'limitations') as has_limitations,
      COUNT(metadata->>'hosting_provider') as has_hosting_provider
    FROM models`,
    { type: QueryTypes.SELECT }
  ) as any[];
  
  const stats = metadataCheck[0];
  const total = parseInt(stats.total, 10);
  
  const passed = 
    stats.has_approver > 0 &&
    stats.has_biases > 0 &&
    stats.has_limitations > 0 &&
    stats.has_hosting_provider > 0;
  
  results.push({
    passed,
    message: 'Metadata preservation',
    details: {
      total,
      hasApprover: stats.has_approver,
      hasBiases: stats.has_biases,
      hasLimitations: stats.has_limitations,
      hasHostingProvider: stats.has_hosting_provider,
    },
  });
  
  if (passed) {
    console.log(`✅ Metadata preserved in migrated records`);
    console.log(`   Records with approver: ${stats.has_approver}/${total}`);
    console.log(`   Records with biases: ${stats.has_biases}/${total}`);
    console.log(`   Records with limitations: ${stats.has_limitations}/${total}`);
    console.log(`   Records with hosting_provider: ${stats.has_hosting_provider}/${total}\n`);
  } else {
    console.log(`❌ Metadata missing in some records\n`);
  }
}

/**
 * Verify tags extraction
 */
async function verifyTags(): Promise<void> {
  console.log('🏷️  Verifying tags extraction...');
  
  const tagsCheck = await modelServiceDb.query(
    `SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN array_length(tags, 1) > 0 THEN 1 END) as has_tags
    FROM models`,
    { type: QueryTypes.SELECT }
  ) as any[];
  
  const stats = tagsCheck[0];
  const total = parseInt(stats.total, 10);
  const hasTags = parseInt(stats.has_tags, 10);
  const percentage = ((hasTags / total) * 100).toFixed(1);
  
  const passed = hasTags > 0;
  
  results.push({
    passed,
    message: 'Tags extraction',
    details: {
      total,
      hasTags,
      percentage: `${percentage}%`,
    },
  });
  
  if (passed) {
    console.log(`✅ Tags extracted from capabilities`);
    console.log(`   Records with tags: ${hasTags}/${total} (${percentage}%)\n`);
  } else {
    console.log(`❌ No tags found in migrated records\n`);
  }
}

/**
 * Print verification summary
 */
function printSummary(): void {
  console.log('='.repeat(60));
  console.log('📊 VERIFICATION SUMMARY');
  console.log('='.repeat(60));
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const total = results.length;
  
  results.forEach((result, index) => {
    const icon = result.passed ? '✅' : '❌';
    console.log(`${icon} ${index + 1}. ${result.message}`);
    if (result.details) {
      Object.entries(result.details).forEach(([key, value]) => {
        console.log(`   ${key}: ${JSON.stringify(value)}`);
      });
    }
  });
  
  console.log('='.repeat(60));
  console.log(`Total Checks: ${total}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log('='.repeat(60));
  
  if (failed === 0) {
    console.log('\n✅ All verification checks passed!');
    console.log('   Migration appears to be successful.\n');
  } else {
    console.log('\n⚠️  Some verification checks failed.');
    console.log('   Please review the issues above.\n');
  }
}

/**
 * Main verification function
 */
async function main(): Promise<void> {
  console.log('🔍 Model Data Migration Verification');
  console.log('='.repeat(60));
  console.log(`Monolithic DB: ${config.monolith.host}:${config.monolith.port}/${config.monolith.database}`);
  console.log(`Model Service DB: ${config.modelService.host}:${config.modelService.port}/${config.modelService.database}`);
  console.log('='.repeat(60));
  console.log();
  
  try {
    await initializeConnections();
    
    await verifyRecordCounts();
    await verifyOriginalIds();
    await verifySampleData();
    await verifyMetadata();
    await verifyTags();
    
    printSummary();
    
  } catch (error) {
    console.error('\n❌ Verification failed:', error);
    process.exit(1);
  } finally {
    await closeConnections();
  }
}

// Run verification
if (require.main === module) {
  main()
    .then(() => {
      const failed = results.filter(r => !r.passed).length;
      process.exit(failed > 0 ? 1 : 0);
    })
    .catch((error) => {
      console.error('Fatal error:', error);
      process.exit(1);
    });
}

export { main as verifyMigration };
