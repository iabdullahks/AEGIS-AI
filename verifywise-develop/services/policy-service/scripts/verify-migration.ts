/**
 * Policy Migration Verification Script
 * 
 * This script verifies the integrity of migrated policy data.
 * 
 * Usage:
 *   npm run verify:migration
 *   or
 *   ts-node scripts/verify-migration.ts
 */

import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

interface VerificationResult {
  check: string;
  status: 'PASS' | 'FAIL' | 'WARNING';
  message: string;
  details?: any;
}

class MigrationVerification {
  private pool: Pool;
  private results: VerificationResult[] = [];

  constructor() {
    this.pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'policy_service_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
    });
  }

  /**
   * Run all verification checks
   */
  async verify(): Promise<void> {
    console.log('🔍 Policy Migration Verification');
    console.log('================================\n');

    try {
      // Test connection
      await this.testConnection();

      // Run verification checks
      await this.checkPolicyCount();
      await this.checkPolicyVersions();
      await this.checkPolicyTemplates();
      await this.checkOrphanedRecords();
      await this.checkDataIntegrity();
      await this.checkRequiredFields();
      await this.checkStatusDistribution();
      await this.checkCategoryDistribution();

      // Print results
      this.printResults();

    } catch (error) {
      console.error('❌ Verification failed:', error);
      throw error;
    } finally {
      await this.pool.end();
    }
  }

  /**
   * Test database connection
   */
  private async testConnection(): Promise<void> {
    try {
      await this.pool.query('SELECT 1');
      console.log('✅ Database connection successful\n');
    } catch (error) {
      console.error('❌ Failed to connect to database');
      throw error;
    }
  }

  /**
   * Check policy count
   */
  private async checkPolicyCount(): Promise<void> {
    const result = await this.pool.query('SELECT COUNT(*) as count FROM policies');
    const count = parseInt(result.rows[0].count, 10);

    if (count === 0) {
      this.results.push({
        check: 'Policy Count',
        status: 'WARNING',
        message: 'No policies found in database',
        details: { count }
      });
    } else {
      this.results.push({
        check: 'Policy Count',
        status: 'PASS',
        message: `Found ${count} policies`,
        details: { count }
      });
    }
  }

  /**
   * Check policy versions
   */
  private async checkPolicyVersions(): Promise<void> {
    const versionResult = await this.pool.query('SELECT COUNT(*) as count FROM policy_versions');
    const versionCount = parseInt(versionResult.rows[0].count, 10);

    const policyResult = await this.pool.query('SELECT COUNT(*) as count FROM policies');
    const policyCount = parseInt(policyResult.rows[0].count, 10);

    if (versionCount < policyCount) {
      this.results.push({
        check: 'Policy Versions',
        status: 'FAIL',
        message: `Some policies are missing versions (${versionCount} versions for ${policyCount} policies)`,
        details: { versionCount, policyCount }
      });
    } else {
      this.results.push({
        check: 'Policy Versions',
        status: 'PASS',
        message: `All policies have versions (${versionCount} versions for ${policyCount} policies)`,
        details: { versionCount, policyCount }
      });
    }
  }

  /**
   * Check policy templates
   */
  private async checkPolicyTemplates(): Promise<void> {
    const result = await this.pool.query('SELECT COUNT(*) as count FROM policy_templates');
    const count = parseInt(result.rows[0].count, 10);

    this.results.push({
      check: 'Policy Templates',
      status: 'PASS',
      message: `Found ${count} policy templates`,
      details: { count }
    });
  }

  /**
   * Check for orphaned records
   */
  private async checkOrphanedRecords(): Promise<void> {
    // Check for orphaned policy versions
    const orphanedVersionsResult = await this.pool.query(
      `SELECT COUNT(*) as count FROM policy_versions pv 
       WHERE NOT EXISTS (SELECT 1 FROM policies p WHERE p.id = pv.policy_id)`
    );
    const orphanedVersions = parseInt(orphanedVersionsResult.rows[0].count, 10);

    if (orphanedVersions > 0) {
      this.results.push({
        check: 'Orphaned Policy Versions',
        status: 'FAIL',
        message: `Found ${orphanedVersions} orphaned policy versions`,
        details: { orphanedVersions }
      });
    } else {
      this.results.push({
        check: 'Orphaned Policy Versions',
        status: 'PASS',
        message: 'No orphaned policy versions found',
        details: { orphanedVersions: 0 }
      });
    }

    // Check for policies without versions
    const policiesWithoutVersionsResult = await this.pool.query(
      `SELECT COUNT(*) as count FROM policies p 
       WHERE NOT EXISTS (SELECT 1 FROM policy_versions pv WHERE pv.policy_id = p.id)`
    );
    const policiesWithoutVersions = parseInt(policiesWithoutVersionsResult.rows[0].count, 10);

    if (policiesWithoutVersions > 0) {
      this.results.push({
        check: 'Policies Without Versions',
        status: 'FAIL',
        message: `Found ${policiesWithoutVersions} policies without versions`,
        details: { policiesWithoutVersions }
      });
    } else {
      this.results.push({
        check: 'Policies Without Versions',
        status: 'PASS',
        message: 'All policies have at least one version',
        details: { policiesWithoutVersions: 0 }
      });
    }
  }

  /**
   * Check data integrity
   */
  private async checkDataIntegrity(): Promise<void> {
    // Check for NULL required fields
    const nullTitlesResult = await this.pool.query(
      'SELECT COUNT(*) as count FROM policies WHERE title IS NULL OR title = \'\''
    );
    const nullTitles = parseInt(nullTitlesResult.rows[0].count, 10);

    const nullContentResult = await this.pool.query(
      'SELECT COUNT(*) as count FROM policies WHERE content IS NULL OR content = \'\''
    );
    const nullContent = parseInt(nullContentResult.rows[0].count, 10);

    const nullStatusResult = await this.pool.query(
      'SELECT COUNT(*) as count FROM policies WHERE status IS NULL OR status = \'\''
    );
    const nullStatus = parseInt(nullStatusResult.rows[0].count, 10);

    const totalIssues = nullTitles + nullContent + nullStatus;

    if (totalIssues > 0) {
      this.results.push({
        check: 'Data Integrity',
        status: 'FAIL',
        message: `Found ${totalIssues} policies with NULL required fields`,
        details: { nullTitles, nullContent, nullStatus }
      });
    } else {
      this.results.push({
        check: 'Data Integrity',
        status: 'PASS',
        message: 'All policies have required fields populated',
        details: { nullTitles: 0, nullContent: 0, nullStatus: 0 }
      });
    }
  }

  /**
   * Check required fields
   */
  private async checkRequiredFields(): Promise<void> {
    const result = await this.pool.query(`
      SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN owner_id IS NULL THEN 1 END) as missing_owner,
        COUNT(CASE WHEN category IS NULL THEN 1 END) as missing_category,
        COUNT(CASE WHEN version IS NULL THEN 1 END) as missing_version
      FROM policies
    `);

    const { total, missing_owner, missing_category, missing_version } = result.rows[0];
    const totalMissing = parseInt(missing_owner) + parseInt(missing_category) + parseInt(missing_version);

    if (totalMissing > 0) {
      this.results.push({
        check: 'Required Fields',
        status: 'WARNING',
        message: `Some policies have missing required fields`,
        details: {
          total: parseInt(total),
          missing_owner: parseInt(missing_owner),
          missing_category: parseInt(missing_category),
          missing_version: parseInt(missing_version)
        }
      });
    } else {
      this.results.push({
        check: 'Required Fields',
        status: 'PASS',
        message: 'All policies have required fields',
        details: { total: parseInt(total) }
      });
    }
  }

  /**
   * Check status distribution
   */
  private async checkStatusDistribution(): Promise<void> {
    const result = await this.pool.query(`
      SELECT status, COUNT(*) as count
      FROM policies
      GROUP BY status
      ORDER BY count DESC
    `);

    const distribution = result.rows.reduce((acc, row) => {
      acc[row.status] = parseInt(row.count);
      return acc;
    }, {} as Record<string, number>);

    this.results.push({
      check: 'Status Distribution',
      status: 'PASS',
      message: 'Policy status distribution',
      details: distribution
    });
  }

  /**
   * Check category distribution
   */
  private async checkCategoryDistribution(): Promise<void> {
    const result = await this.pool.query(`
      SELECT category, COUNT(*) as count
      FROM policies
      GROUP BY category
      ORDER BY count DESC
    `);

    const distribution = result.rows.reduce((acc, row) => {
      acc[row.category] = parseInt(row.count);
      return acc;
    }, {} as Record<string, number>);

    this.results.push({
      check: 'Category Distribution',
      status: 'PASS',
      message: 'Policy category distribution',
      details: distribution
    });
  }

  /**
   * Print verification results
   */
  private printResults(): void {
    console.log('\n📊 Verification Results');
    console.log('======================\n');

    let passCount = 0;
    let failCount = 0;
    let warningCount = 0;

    for (const result of this.results) {
      const icon = result.status === 'PASS' ? '✅' : result.status === 'FAIL' ? '❌' : '⚠️';
      console.log(`${icon} ${result.check}: ${result.message}`);
      
      if (result.details && Object.keys(result.details).length > 0) {
        console.log(`   Details: ${JSON.stringify(result.details, null, 2).replace(/\n/g, '\n   ')}`);
      }
      console.log('');

      if (result.status === 'PASS') passCount++;
      else if (result.status === 'FAIL') failCount++;
      else warningCount++;
    }

    console.log('Summary');
    console.log('-------');
    console.log(`✅ Passed: ${passCount}`);
    console.log(`⚠️  Warnings: ${warningCount}`);
    console.log(`❌ Failed: ${failCount}`);
    console.log('');

    if (failCount > 0) {
      console.log('❌ Verification FAILED - Please review the failed checks above');
      process.exit(1);
    } else if (warningCount > 0) {
      console.log('⚠️  Verification completed with warnings');
    } else {
      console.log('✅ Verification PASSED - All checks successful');
    }
  }
}

/**
 * Main execution
 */
async function main() {
  const verification = new MigrationVerification();

  try {
    await verification.verify();
  } catch (error) {
    console.error('❌ Verification failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

export { MigrationVerification };
