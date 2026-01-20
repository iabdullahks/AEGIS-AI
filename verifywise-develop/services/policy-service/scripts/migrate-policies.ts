/**
 * Policy Data Migration Script
 * 
 * This script migrates policy data from the monolithic database
 * to the Policy Service database.
 * 
 * Usage:
 *   npm run migrate:policies -- --source-db=<connection-string> [--dry-run] [--tenant=<tenant-hash>]
 * 
 * Options:
 *   --source-db: Source database connection string (monolithic database)
 *   --dry-run: Run migration without committing changes
 *   --tenant: Specific tenant hash to migrate (optional, migrates all if not specified)
 *   --skip-templates: Skip policy template migration
 *   --skip-policies: Skip policy migration
 */

import { Sequelize, QueryTypes } from 'sequelize';
import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

interface MigrationStats {
  policiesProcessed: number;
  policiesCreated: number;
  policiesFailed: number;
  versionsCreated: number;
  templatesProcessed: number;
  templatesCreated: number;
  templatesFailed: number;
  errors: Array<{ entity: string; id: any; error: string }>;
}

interface MonolithPolicy {
  id: number;
  title: string;
  content_html: string;
  status: string;
  tags: string[];
  next_review_date: Date;
  author_id: number;
  last_updated_by: number;
  last_updated_at: Date;
  created_at: Date;
}

interface PolicyServicePolicy {
  id: string;
  title: string;
  description: string;
  content: string;
  version: string;
  status: string;
  category: string;
  owner_id: string;
  approved_by: string | null;
  approved_at: Date | null;
  effective_date: Date | null;
  expiry_date: Date | null;
  tags: string[];
  metadata: any;
  created_at: Date;
  updated_at: Date;
}

class PolicyMigration {
  private sourceDb: Sequelize;
  private targetPool: Pool;
  private dryRun: boolean;
  private tenantHash: string | null;
  private skipTemplates: boolean;
  private skipPolicies: boolean;
  private stats: MigrationStats;
  private policyIdMapping: Map<number, string> = new Map();

  constructor(
    sourceConnectionString: string,
    dryRun: boolean = false,
    tenantHash: string | null = null,
    skipTemplates: boolean = false,
    skipPolicies: boolean = false
  ) {
    this.sourceDb = new Sequelize(sourceConnectionString, {
      logging: false,
      dialect: 'postgres'
    });
    
    this.targetPool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      database: process.env.DB_NAME || 'policy_service_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
    });
    
    this.dryRun = dryRun;
    this.tenantHash = tenantHash;
    this.skipTemplates = skipTemplates;
    this.skipPolicies = skipPolicies;
    this.stats = {
      policiesProcessed: 0,
      policiesCreated: 0,
      policiesFailed: 0,
      versionsCreated: 0,
      templatesProcessed: 0,
      templatesCreated: 0,
      templatesFailed: 0,
      errors: []
    };
  }

  /**
   * Main migration execution
   */
  async execute(): Promise<void> {
    console.log('🚀 Starting Policy Data Migration');
    console.log(`Mode: ${this.dryRun ? 'DRY RUN' : 'LIVE'}`);
    console.log(`Tenant: ${this.tenantHash || 'ALL'}`);
    console.log('-----------------------------------\n');

    try {
      // Test connections
      await this.testConnections();

      // Get tenant hashes to migrate
      const tenants = await this.getTenants();
      console.log(`Found ${tenants.length} tenant(s) to migrate\n`);

      // Migrate each tenant
      for (const tenant of tenants) {
        console.log(`\n📦 Migrating tenant: ${tenant.hash}`);
        console.log(`   Organization: ${tenant.name}`);
        console.log('-----------------------------------');

        await this.migrateTenant(tenant.hash);
      }

      // Print summary
      this.printSummary();

      // Verify data integrity
      if (!this.dryRun) {
        await this.verifyMigration();
      }

    } catch (error) {
      console.error('❌ Migration failed:', error);
      throw error;
    } finally {
      await this.sourceDb.close();
      await this.targetPool.end();
    }
  }

  /**
   * Test database connections
   */
  private async testConnections(): Promise<void> {
    console.log('🔌 Testing database connections...');
    
    try {
      await this.sourceDb.authenticate();
      console.log('✅ Source database connected');
    } catch (error) {
      console.error('❌ Failed to connect to source database');
      throw error;
    }

    try {
      await this.targetPool.query('SELECT 1');
      console.log('✅ Target database connected\n');
    } catch (error) {
      console.error('❌ Failed to connect to target database');
      throw error;
    }
  }

  /**
   * Get list of tenants to migrate
   */
  private async getTenants(): Promise<Array<{ hash: string; name: string }>> {
    let query = `
      SELECT id, name
      FROM public.organizations
      WHERE is_deleted = false OR is_deleted IS NULL
    `;

    if (this.tenantHash) {
      // If specific tenant requested, verify it exists
      const tenantId = await this.getTenantIdFromHash(this.tenantHash);
      query += ` AND id = ${tenantId}`;
    }

    const organizations = await this.sourceDb.query<{ id: number; name: string }>(
      query,
      { type: QueryTypes.SELECT }
    );

    return organizations.map(org => ({
      hash: this.getTenantHash(org.id),
      name: org.name
    }));
  }

  /**
   * Get tenant hash from organization ID
   */
  private getTenantHash(orgId: number): string {
    // This matches the logic in the monolithic backend
    return `tenant_${orgId}`;
  }

  /**
   * Get tenant ID from hash
   */
  private async getTenantIdFromHash(hash: string): Promise<number> {
    const match = hash.match(/tenant_(\d+)/);
    if (!match) {
      throw new Error(`Invalid tenant hash format: ${hash}`);
    }
    return parseInt(match[1], 10);
  }

  /**
   * Migrate a single tenant's data
   */
  private async migrateTenant(tenantHash: string): Promise<void> {
    const client = this.dryRun ? null : await this.targetPool.connect();

    try {
      if (client && !this.dryRun) {
        await client.query('BEGIN');
      }

      // Migrate policies
      if (!this.skipPolicies) {
        await this.migratePolicies(tenantHash, client);
      }

      // Migrate policy templates (if they exist in the monolith)
      if (!this.skipTemplates) {
        await this.migratePolicyTemplates(tenantHash, client);
      }

      if (client && !this.dryRun) {
        await client.query('COMMIT');
        console.log('✅ Tenant migration committed');
      }

    } catch (error) {
      if (client && !this.dryRun) {
        await client.query('ROLLBACK');
        console.log('❌ Tenant migration rolled back');
      }
      throw error;
    } finally {
      if (client) {
        client.release();
      }
    }
  }

  /**
   * Migrate policies for a tenant
   */
  private async migratePolicies(tenantHash: string, client: any): Promise<void> {
    console.log('\n📋 Migrating policies...');

    const policies = await this.sourceDb.query<MonolithPolicy>(
      `SELECT * FROM "${tenantHash}".policy_manager ORDER BY created_at`,
      { type: QueryTypes.SELECT }
    );

    console.log(`   Found ${policies.length} policies`);

    for (const policy of policies) {
      this.stats.policiesProcessed++;

      try {
        const newPolicy = await this.transformAndCreatePolicy(policy, client);
        if (newPolicy) {
          this.policyIdMapping.set(policy.id, newPolicy.id);
          this.stats.policiesCreated++;

          // Create initial version
          await this.createPolicyVersion(newPolicy, policy, client);
          this.stats.versionsCreated++;
        }

        if (this.stats.policiesCreated % 10 === 0) {
          console.log(`   Migrated ${this.stats.policiesCreated}/${policies.length} policies`);
        }
      } catch (error) {
        this.stats.policiesFailed++;
        this.stats.errors.push({
          entity: 'policy',
          id: policy.id,
          error: (error as Error).message
        });
        console.error(`   ❌ Failed to migrate policy ${policy.id}: ${(error as Error).message}`);
      }
    }

    console.log(`✅ Policies migrated: ${this.stats.policiesCreated}/${policies.length}`);
  }

  /**
   * Transform and create policy
   */
  private async transformAndCreatePolicy(
    source: MonolithPolicy,
    client: any
  ): Promise<{ id: string } | null> {
    // Map status
    const status = this.mapPolicyStatus(source.status);

    // Determine category from tags
    const category = this.determinePolicyCategory(source.tags || []);

    // Extract description from content (first 200 chars of text)
    const description = this.extractDescription(source.content_html);

    // Determine effective date and expiry date
    const effectiveDate = source.status === 'Published' || source.status === 'Approved' 
      ? source.created_at 
      : null;
    const expiryDate = source.next_review_date || null;

    // Build metadata
    const metadata = {
      original_id: source.id,
      migrated_at: new Date().toISOString(),
      original_status: source.status,
      last_updated_by: source.last_updated_by,
      author_id: source.author_id
    };

    const policyData: Partial<PolicyServicePolicy> = {
      title: source.title,
      description,
      content: source.content_html,
      version: '1.0.0',
      status,
      category,
      owner_id: this.convertUserId(source.author_id),
      approved_by: status === 'approved' || status === 'published' 
        ? this.convertUserId(source.last_updated_by) 
        : null,
      approved_at: status === 'approved' || status === 'published' 
        ? source.last_updated_at 
        : null,
      effective_date: effectiveDate,
      expiry_date: expiryDate,
      tags: source.tags || [],
      metadata,
      created_at: source.created_at || new Date(),
      updated_at: source.last_updated_at || new Date()
    };

    if (this.dryRun) {
      console.log(`   [DRY RUN] Would create policy: ${source.title}`);
      return { id: `dry-run-policy-${source.id}` };
    }

    const result = await client.query(
      `INSERT INTO policies (
        title, description, content, version, status, category,
        owner_id, approved_by, approved_at, effective_date, expiry_date,
        tags, metadata, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING id`,
      [
        policyData.title,
        policyData.description,
        policyData.content,
        policyData.version,
        policyData.status,
        policyData.category,
        policyData.owner_id,
        policyData.approved_by,
        policyData.approved_at,
        policyData.effective_date,
        policyData.expiry_date,
        policyData.tags,
        JSON.stringify(policyData.metadata),
        policyData.created_at,
        policyData.updated_at
      ]
    );

    return { id: result.rows[0].id };
  }

  /**
   * Create policy version
   */
  private async createPolicyVersion(
    policy: { id: string },
    source: MonolithPolicy,
    client: any
  ): Promise<void> {
    if (this.dryRun) {
      console.log(`   [DRY RUN] Would create version for policy: ${policy.id}`);
      return;
    }

    await client.query(
      `INSERT INTO policy_versions (
        policy_id, version, content, changes, created_by, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        policy.id,
        '1.0.0',
        source.content_html,
        'Initial version migrated from monolithic database',
        this.convertUserId(source.author_id),
        source.created_at || new Date()
      ]
    );
  }

  /**
   * Migrate policy templates (if they exist)
   */
  private async migratePolicyTemplates(tenantHash: string, client: any): Promise<void> {
    console.log('\n📋 Checking for policy templates...');

    try {
      // Check if policy_templates table exists in tenant schema
      const tableExists = await this.sourceDb.query<{ exists: boolean }>(
        `SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = '${tenantHash}' 
          AND table_name = 'policy_templates'
        )`,
        { type: QueryTypes.SELECT }
      );

      if (!tableExists[0]?.exists) {
        console.log('   ℹ️  No policy_templates table found in tenant schema');
        return;
      }

      const templates = await this.sourceDb.query(
        `SELECT * FROM "${tenantHash}".policy_templates ORDER BY created_at`,
        { type: QueryTypes.SELECT }
      );

      console.log(`   Found ${templates.length} policy templates`);

      for (const template of templates as any[]) {
        this.stats.templatesProcessed++;

        try {
          await this.createPolicyTemplate(template, client);
          this.stats.templatesCreated++;
        } catch (error) {
          this.stats.templatesFailed++;
          this.stats.errors.push({
            entity: 'policy_template',
            id: template.id,
            error: (error as Error).message
          });
          console.error(`   ❌ Failed to migrate template ${template.id}: ${(error as Error).message}`);
        }
      }

      console.log(`✅ Templates migrated: ${this.stats.templatesCreated}/${templates.length}`);
    } catch (error) {
      console.log('   ℹ️  Could not migrate policy templates:', (error as Error).message);
    }
  }

  /**
   * Create policy template
   */
  private async createPolicyTemplate(template: any, client: any): Promise<void> {
    if (this.dryRun) {
      console.log(`   [DRY RUN] Would create template: ${template.name}`);
      return;
    }

    const category = this.determinePolicyCategory(template.tags || []);
    const framework = this.determineFramework(template.tags || []);

    await client.query(
      `INSERT INTO policy_templates (
        name, description, category, framework, content, variables, metadata, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (name) DO NOTHING`,
      [
        template.name,
        template.description || '',
        category,
        framework,
        template.content || template.content_html || '',
        template.variables || [],
        JSON.stringify({ original_id: template.id, migrated_at: new Date().toISOString() }),
        template.created_at || new Date(),
        template.updated_at || new Date()
      ]
    );
  }

  /**
   * Map policy status from monolith to Policy Service
   */
  private mapPolicyStatus(status: string): string {
    const statusMap: Record<string, string> = {
      'Draft': 'draft',
      'Under Review': 'under_review',
      'Approved': 'approved',
      'Published': 'published',
      'Archived': 'archived',
      'Deprecated': 'archived'
    };

    return statusMap[status] || 'draft';
  }

  /**
   * Determine policy category from tags
   */
  private determinePolicyCategory(tags: string[]): string {
    // Priority order for category determination
    if (tags.some(t => t.toLowerCase().includes('ai ethics') || t.toLowerCase().includes('fairness'))) {
      return 'ai_ethics';
    }
    if (tags.some(t => t.toLowerCase().includes('privacy') || t.toLowerCase().includes('data'))) {
      return 'data_privacy';
    }
    if (tags.some(t => t.toLowerCase().includes('security'))) {
      return 'security';
    }
    if (tags.some(t => t.toLowerCase().includes('model') || t.toLowerCase().includes('llm'))) {
      return 'model_governance';
    }
    if (tags.some(t => t.toLowerCase().includes('compliance') || t.toLowerCase().includes('eu ai act') || t.toLowerCase().includes('iso'))) {
      return 'compliance';
    }
    if (tags.some(t => t.toLowerCase().includes('vendor'))) {
      return 'vendor_management';
    }
    if (tags.some(t => t.toLowerCase().includes('risk'))) {
      return 'risk_management';
    }

    return 'general';
  }

  /**
   * Determine framework from tags
   */
  private determineFramework(tags: string[]): string {
    if (tags.some(t => t.toLowerCase().includes('eu ai act'))) {
      return 'EU_AI_ACT';
    }
    if (tags.some(t => t.toLowerCase().includes('iso 42001') || t.toLowerCase().includes('iso42001'))) {
      return 'ISO_42001';
    }
    if (tags.some(t => t.toLowerCase().includes('nist'))) {
      return 'NIST_AI_RMF';
    }
    if (tags.some(t => t.toLowerCase().includes('iso 27001') || t.toLowerCase().includes('iso27001'))) {
      return 'ISO_27001';
    }

    return 'GENERAL';
  }

  /**
   * Extract description from HTML content
   */
  private extractDescription(html: string): string {
    // Remove HTML tags
    const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    
    // Return first 200 characters
    return text.length > 200 ? text.substring(0, 197) + '...' : text;
  }

  /**
   * Convert user ID from number to UUID string
   * In a real migration, you'd look up the actual UUID from the Auth Service
   */
  private convertUserId(userId: number): string {
    // Placeholder UUID - in production, you'd map this to actual Auth Service user IDs
    // This could be done by querying the Auth Service or using a mapping file
    return `00000000-0000-0000-0000-${userId.toString().padStart(12, '0')}`;
  }

  /**
   * Print migration summary
   */
  private printSummary(): void {
    console.log('\n\n📊 Migration Summary');
    console.log('===================');
    console.log(`Mode: ${this.dryRun ? 'DRY RUN' : 'LIVE'}`);
    console.log('\nPolicies:');
    console.log(`  Processed: ${this.stats.policiesProcessed}`);
    console.log(`  Created: ${this.stats.policiesCreated}`);
    console.log(`  Failed: ${this.stats.policiesFailed}`);
    console.log(`  Versions Created: ${this.stats.versionsCreated}`);
    console.log('\nTemplates:');
    console.log(`  Processed: ${this.stats.templatesProcessed}`);
    console.log(`  Created: ${this.stats.templatesCreated}`);
    console.log(`  Failed: ${this.stats.templatesFailed}`);

    if (this.stats.errors.length > 0) {
      console.log('\n❌ Errors:');
      this.stats.errors.slice(0, 10).forEach(err => {
        console.log(`  ${err.entity} ${err.id}: ${err.error}`);
      });
      if (this.stats.errors.length > 10) {
        console.log(`  ... and ${this.stats.errors.length - 10} more errors`);
      }
    }

    console.log('\n');
  }

  /**
   * Verify migration data integrity
   */
  private async verifyMigration(): Promise<void> {
    console.log('🔍 Verifying migration data integrity...\n');

    try {
      const policyCountResult = await this.targetPool.query('SELECT COUNT(*) as count FROM policies');
      const policyCount = parseInt(policyCountResult.rows[0].count, 10);

      const versionCountResult = await this.targetPool.query('SELECT COUNT(*) as count FROM policy_versions');
      const versionCount = parseInt(versionCountResult.rows[0].count, 10);

      const templateCountResult = await this.targetPool.query('SELECT COUNT(*) as count FROM policy_templates');
      const templateCount = parseInt(templateCountResult.rows[0].count, 10);

      console.log(`✅ Verification Results:`);
      console.log(`   Policies in target DB: ${policyCount}`);
      console.log(`   Policy versions in target DB: ${versionCount}`);
      console.log(`   Policy templates in target DB: ${templateCount}`);

      // Check for orphaned versions
      const orphanedVersionsResult = await this.targetPool.query(
        `SELECT COUNT(*) as count FROM policy_versions pv 
         WHERE NOT EXISTS (SELECT 1 FROM policies p WHERE p.id = pv.policy_id)`
      );
      const orphanedVersions = parseInt(orphanedVersionsResult.rows[0].count, 10);

      if (orphanedVersions > 0) {
        console.log(`\n⚠️  Warning: ${orphanedVersions} orphaned policy versions found`);
      }

      // Check for policies without versions
      const policiesWithoutVersionsResult = await this.targetPool.query(
        `SELECT COUNT(*) as count FROM policies p 
         WHERE NOT EXISTS (SELECT 1 FROM policy_versions pv WHERE pv.policy_id = p.id)`
      );
      const policiesWithoutVersions = parseInt(policiesWithoutVersionsResult.rows[0].count, 10);

      if (policiesWithoutVersions > 0) {
        console.log(`\n⚠️  Warning: ${policiesWithoutVersions} policies without versions found`);
      }

      console.log('\n✅ Migration verification complete');

    } catch (error) {
      console.error('❌ Verification failed:', error);
      throw error;
    }
  }
}

/**
 * Parse command line arguments
 */
function parseArgs(): {
  sourceDb: string;
  dryRun: boolean;
  tenant: string | null;
  skipTemplates: boolean;
  skipPolicies: boolean;
} {
  const args = process.argv.slice(2);
  let sourceDb = '';
  let dryRun = false;
  let tenant: string | null = null;
  let skipTemplates = false;
  let skipPolicies = false;

  for (const arg of args) {
    if (arg.startsWith('--source-db=')) {
      sourceDb = arg.split('=')[1];
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--tenant=')) {
      tenant = arg.split('=')[1];
    } else if (arg === '--skip-templates') {
      skipTemplates = true;
    } else if (arg === '--skip-policies') {
      skipPolicies = true;
    }
  }

  if (!sourceDb) {
    console.error('❌ Error: --source-db parameter is required');
    console.log('\nUsage:');
    console.log('  npm run migrate:policies -- --source-db=<connection-string> [options]');
    console.log('\nOptions:');
    console.log('  --source-db=<string>  Source database connection string (required)');
    console.log('  --dry-run             Run without committing changes');
    console.log('  --tenant=<string>     Migrate specific tenant only');
    console.log('  --skip-templates      Skip policy template migration');
    console.log('  --skip-policies       Skip policy migration');
    process.exit(1);
  }

  return { sourceDb, dryRun, tenant, skipTemplates, skipPolicies };
}

/**
 * Main execution
 */
async function main() {
  const { sourceDb, dryRun, tenant, skipTemplates, skipPolicies } = parseArgs();

  const migration = new PolicyMigration(sourceDb, dryRun, tenant, skipTemplates, skipPolicies);

  try {
    await migration.execute();
    console.log('✅ Migration completed successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

export { PolicyMigration };
