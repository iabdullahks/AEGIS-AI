/**
 * Risk Data Migration Script
 * 
 * This script migrates risk and vendor data from the monolithic database
 * to the Risk Service database.
 * 
 * Usage:
 *   npm run migrate:risks -- --source-db=<connection-string> [--dry-run] [--tenant=<tenant-hash>]
 * 
 * Options:
 *   --source-db: Source database connection string (monolithic database)
 *   --dry-run: Run migration without committing changes
 *   --tenant: Specific tenant hash to migrate (optional, migrates all if not specified)
 *   --skip-vendors: Skip vendor migration
 *   --skip-risks: Skip risk migration
 */

import { Sequelize, QueryTypes } from 'sequelize';
import { sequelize as targetDb } from '../src/config/database';
import { Risk } from '../src/models/Risk';
import { Vendor } from '../src/models/Vendor';
import { VendorRisk } from '../src/models/VendorRisk';
import { RiskMitigation } from '../src/models/RiskMitigation';
import {
  RiskCategory,
  RiskSeverity,
  RiskLikelihood,
  RiskStatus,
  RiskLevel,
  ComplianceStatus,
  MitigationStatus
} from '../src/types/risk';

interface MigrationStats {
  risksProcessed: number;
  risksCreated: number;
  risksFailed: number;
  vendorsProcessed: number;
  vendorsCreated: number;
  vendorsFailed: number;
  vendorRisksCreated: number;
  mitigationsCreated: number;
  errors: Array<{ entity: string; id: any; error: string }>;
}

interface MonolithRisk {
  id: number;
  risk_name: string;
  risk_owner: number;
  ai_lifecycle_phase: string;
  risk_description: string;
  risk_category: string[];
  impact: string;
  likelihood: string;
  severity: string;
  risk_level_autocalculated: string;
  mitigation_status: string;
  current_risk_level: string;
  mitigation_plan: string;
  implementation_strategy: string;
  deadline: Date;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
}

interface MonolithVendor {
  id: number;
  vendor_name: string;
  vendor_provides: string;
  assignee: number;
  website: string;
  vendor_contact_person: string;
  review_result: string;
  review_status: string;
  reviewer: number;
  review_date: Date;
  data_sensitivity: string;
  business_criticality: string;
  past_issues: string;
  regulatory_exposure: string;
  risk_score: number;
  created_at: Date;
  updated_at: Date;
  is_deleted: boolean;
}

interface MonolithVendorRisk {
  id: number;
  vendor_id: number;
  risk_description: string;
  impact_description: string;
  impact: string;
  likelihood: string;
  risk_severity: string;
  action_plan: string;
  action_owner: number;
  risk_level: string;
  created_at: Date;
  updated_at: Date;
}

class RiskMigration {
  private sourceDb: Sequelize;
  private dryRun: boolean;
  private tenantHash: string | null;
  private skipVendors: boolean;
  private skipRisks: boolean;
  private stats: MigrationStats;
  private riskIdMapping: Map<number, string> = new Map();
  private vendorIdMapping: Map<number, string> = new Map();

  constructor(
    sourceConnectionString: string,
    dryRun: boolean = false,
    tenantHash: string | null = null,
    skipVendors: boolean = false,
    skipRisks: boolean = false
  ) {
    this.sourceDb = new Sequelize(sourceConnectionString, {
      logging: false,
      dialect: 'postgres'
    });
    this.dryRun = dryRun;
    this.tenantHash = tenantHash;
    this.skipVendors = skipVendors;
    this.skipRisks = skipRisks;
    this.stats = {
      risksProcessed: 0,
      risksCreated: 0,
      risksFailed: 0,
      vendorsProcessed: 0,
      vendorsCreated: 0,
      vendorsFailed: 0,
      vendorRisksCreated: 0,
      mitigationsCreated: 0,
      errors: []
    };
  }

  /**
   * Main migration execution
   */
  async execute(): Promise<void> {
    console.log('🚀 Starting Risk Data Migration');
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
      await targetDb.close();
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
      await targetDb.authenticate();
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
      WHERE is_deleted = false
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
    const transaction = this.dryRun ? null : await targetDb.transaction();

    try {
      // Migrate vendors first (risks may reference them)
      if (!this.skipVendors) {
        await this.migrateVendors(tenantHash, transaction);
      }

      // Migrate risks
      if (!this.skipRisks) {
        await this.migrateRisks(tenantHash, transaction);
      }

      // Migrate vendor risks (junction table)
      if (!this.skipVendors && !this.skipRisks) {
        await this.migrateVendorRisks(tenantHash, transaction);
      }

      if (transaction && !this.dryRun) {
        await transaction.commit();
        console.log('✅ Tenant migration committed');
      }

    } catch (error) {
      if (transaction && !this.dryRun) {
        await transaction.rollback();
        console.log('❌ Tenant migration rolled back');
      }
      throw error;
    }
  }

  /**
   * Migrate vendors for a tenant
   */
  private async migrateVendors(tenantHash: string, transaction: any): Promise<void> {
    console.log('\n📋 Migrating vendors...');

    const vendors = await this.sourceDb.query<MonolithVendor>(
      `SELECT * FROM "${tenantHash}".vendors WHERE is_deleted = false OR is_deleted IS NULL`,
      { type: QueryTypes.SELECT }
    );

    console.log(`   Found ${vendors.length} vendors`);

    for (const vendor of vendors) {
      this.stats.vendorsProcessed++;

      try {
        const newVendor = await this.transformAndCreateVendor(vendor, transaction);
        this.vendorIdMapping.set(vendor.id, newVendor.id);
        this.stats.vendorsCreated++;

        if (this.stats.vendorsCreated % 10 === 0) {
          console.log(`   Migrated ${this.stats.vendorsCreated}/${vendors.length} vendors`);
        }
      } catch (error) {
        this.stats.vendorsFailed++;
        this.stats.errors.push({
          entity: 'vendor',
          id: vendor.id,
          error: (error as Error).message
        });
        console.error(`   ❌ Failed to migrate vendor ${vendor.id}: ${(error as Error).message}`);
      }
    }

    console.log(`✅ Vendors migrated: ${this.stats.vendorsCreated}/${vendors.length}`);
  }

  /**
   * Transform and create vendor
   */
  private async transformAndCreateVendor(
    source: MonolithVendor,
    transaction: any
  ): Promise<Vendor> {
    // Map risk level from risk_score
    let riskLevel: RiskLevel = RiskLevel.MEDIUM;
    if (source.risk_score !== undefined && source.risk_score !== null) {
      if (source.risk_score >= 80) riskLevel = RiskLevel.CRITICAL;
      else if (source.risk_score >= 60) riskLevel = RiskLevel.HIGH;
      else if (source.risk_score >= 40) riskLevel = RiskLevel.MEDIUM;
      else if (source.risk_score >= 20) riskLevel = RiskLevel.LOW;
      else riskLevel = RiskLevel.MINIMAL;
    }

    // Map compliance status
    let complianceStatus: ComplianceStatus = ComplianceStatus.NOT_ASSESSED;
    if (source.review_status) {
      switch (source.review_status.toLowerCase()) {
        case 'reviewed':
          complianceStatus = ComplianceStatus.COMPLIANT;
          break;
        case 'requires follow-up':
          complianceStatus = ComplianceStatus.UNDER_REVIEW;
          break;
        case 'in review':
          complianceStatus = ComplianceStatus.UNDER_REVIEW;
          break;
        default:
          complianceStatus = ComplianceStatus.NOT_ASSESSED;
      }
    }

    const contactInfo = {
      contactPerson: source.vendor_contact_person || '',
      website: source.website || '',
      email: '',
      phone: ''
    };

    const vendorData = {
      name: source.vendor_name,
      description: source.vendor_provides || '',
      contactInfo,
      riskLevel,
      complianceStatus,
      createdAt: source.created_at || new Date(),
      updatedAt: source.updated_at || new Date()
    };

    if (this.dryRun) {
      console.log(`   [DRY RUN] Would create vendor: ${source.vendor_name}`);
      return { id: `dry-run-vendor-${source.id}` } as Vendor;
    }

    return await Vendor.create(vendorData, { transaction });
  }

  /**
   * Migrate risks for a tenant
   */
  private async migrateRisks(tenantHash: string, transaction: any): Promise<void> {
    console.log('\n📋 Migrating risks...');

    const risks = await this.sourceDb.query<MonolithRisk>(
      `SELECT * FROM "${tenantHash}".project_risks WHERE is_deleted = false OR is_deleted IS NULL`,
      { type: QueryTypes.SELECT }
    );

    console.log(`   Found ${risks.length} risks`);

    for (const risk of risks) {
      this.stats.risksProcessed++;

      try {
        const newRisk = await this.transformAndCreateRisk(risk, transaction);
        this.riskIdMapping.set(risk.id, newRisk.id);
        this.stats.risksCreated++;

        // Create mitigation if mitigation plan exists
        if (risk.mitigation_plan && risk.mitigation_plan.trim()) {
          await this.createMitigation(newRisk.id, risk, transaction);
          this.stats.mitigationsCreated++;
        }

        if (this.stats.risksCreated % 10 === 0) {
          console.log(`   Migrated ${this.stats.risksCreated}/${risks.length} risks`);
        }
      } catch (error) {
        this.stats.risksFailed++;
        this.stats.errors.push({
          entity: 'risk',
          id: risk.id,
          error: (error as Error).message
        });
        console.error(`   ❌ Failed to migrate risk ${risk.id}: ${(error as Error).message}`);
      }
    }

    console.log(`✅ Risks migrated: ${this.stats.risksCreated}/${risks.length}`);
  }

  /**
   * Transform and create risk
   */
  private async transformAndCreateRisk(
    source: MonolithRisk,
    transaction: any
  ): Promise<Risk> {
    // Map category
    const category = this.mapRiskCategory(source.ai_lifecycle_phase);

    // Map severity
    const severity = this.mapSeverity(source.severity);

    // Map likelihood
    const likelihood = this.mapLikelihood(source.likelihood);

    // Calculate risk score (1-100)
    const riskScore = this.calculateRiskScore(severity, likelihood);

    // Map status
    const status = this.mapRiskStatus(source.mitigation_status);

    // Determine related entity (default to project for now)
    // In a real migration, you'd need to determine the actual project ID
    const relatedEntityType = 'project';
    const relatedEntityId = '00000000-0000-0000-0000-000000000000'; // Placeholder

    const riskData = {
      title: source.risk_name,
      description: source.risk_description || '',
      category,
      severity,
      likelihood,
      riskScore,
      status,
      ownerId: source.risk_owner.toString(), // Convert to string UUID format
      relatedEntityType,
      relatedEntityId,
      createdAt: source.created_at || new Date(),
      updatedAt: source.updated_at || new Date()
    };

    if (this.dryRun) {
      console.log(`   [DRY RUN] Would create risk: ${source.risk_name}`);
      return { id: `dry-run-risk-${source.id}` } as Risk;
    }

    return await Risk.create(riskData, { transaction });
  }

  /**
   * Create mitigation for a risk
   */
  private async createMitigation(
    riskId: string,
    source: MonolithRisk,
    transaction: any
  ): Promise<void> {
    const status = this.mapMitigationStatus(source.mitigation_status);

    const mitigationData = {
      riskId,
      strategy: source.mitigation_plan,
      status,
      implementationDate: source.deadline || null,
      effectiveness: 0,
      assignedTo: source.risk_owner?.toString() || null,
      notes: source.implementation_strategy || '',
      createdAt: source.created_at || new Date(),
      updatedAt: source.updated_at || new Date()
    };

    if (this.dryRun) {
      console.log(`   [DRY RUN] Would create mitigation for risk: ${riskId}`);
      return;
    }

    await RiskMitigation.create(mitigationData, { transaction });
  }

  /**
   * Migrate vendor risks (junction table)
   */
  private async migrateVendorRisks(tenantHash: string, transaction: any): Promise<void> {
    console.log('\n📋 Migrating vendor risks...');

    const vendorRisks = await this.sourceDb.query<MonolithVendorRisk>(
      `SELECT * FROM "${tenantHash}".vendor_risks WHERE is_deleted = false OR is_deleted IS NULL`,
      { type: QueryTypes.SELECT }
    );

    console.log(`   Found ${vendorRisks.length} vendor risks`);

    for (const vendorRisk of vendorRisks) {
      try {
        // Get mapped vendor ID
        const vendorId = this.vendorIdMapping.get(vendorRisk.vendor_id);
        if (!vendorId) {
          console.warn(`   ⚠️  Vendor ${vendorRisk.vendor_id} not found in mapping, skipping vendor risk ${vendorRisk.id}`);
          continue;
        }

        // Create a new risk for this vendor risk
        const severity = this.mapSeverity(vendorRisk.risk_severity);
        const likelihood = this.mapLikelihood(vendorRisk.likelihood);
        const riskScore = this.calculateRiskScore(severity, likelihood);

        const riskData = {
          title: `Vendor Risk: ${vendorRisk.risk_description.substring(0, 100)}`,
          description: vendorRisk.risk_description,
          category: RiskCategory.VENDOR,
          severity,
          likelihood,
          riskScore,
          status: RiskStatus.IDENTIFIED,
          ownerId: vendorRisk.action_owner?.toString() || '00000000-0000-0000-0000-000000000000',
          relatedEntityType: 'vendor' as const,
          relatedEntityId: vendorId,
          createdAt: vendorRisk.created_at || new Date(),
          updatedAt: vendorRisk.updated_at || new Date()
        };

        if (this.dryRun) {
          console.log(`   [DRY RUN] Would create vendor risk for vendor: ${vendorId}`);
        } else {
          const newRisk = await Risk.create(riskData, { transaction });

          // Create mitigation if action plan exists
          if (vendorRisk.action_plan && vendorRisk.action_plan.trim()) {
            await RiskMitigation.create({
              riskId: newRisk.id,
              strategy: vendorRisk.action_plan,
              status: MitigationStatus.PLANNED,
              effectiveness: 0,
              assignedTo: vendorRisk.action_owner?.toString() || null,
              notes: vendorRisk.impact_description || '',
              createdAt: vendorRisk.created_at || new Date(),
              updatedAt: vendorRisk.updated_at || new Date()
            }, { transaction });
          }

          this.stats.vendorRisksCreated++;
        }

      } catch (error) {
        console.error(`   ❌ Failed to migrate vendor risk ${vendorRisk.id}: ${(error as Error).message}`);
        this.stats.errors.push({
          entity: 'vendor_risk',
          id: vendorRisk.id,
          error: (error as Error).message
        });
      }
    }

    console.log(`✅ Vendor risks migrated: ${this.stats.vendorRisksCreated}/${vendorRisks.length}`);
  }

  /**
   * Map risk category from AI lifecycle phase
   */
  private mapRiskCategory(phase: string): RiskCategory {
    if (!phase) return RiskCategory.OPERATIONAL;

    const phaseMap: Record<string, RiskCategory> = {
      'Problem definition & planning': RiskCategory.STRATEGIC,
      'Data collection & processing': RiskCategory.DATA,
      'Model development & training': RiskCategory.MODEL,
      'Model validation & testing': RiskCategory.MODEL,
      'Deployment & integration': RiskCategory.OPERATIONAL,
      'Monitoring & maintenance': RiskCategory.OPERATIONAL,
      'Decommissioning & retirement': RiskCategory.OPERATIONAL
    };

    return phaseMap[phase] || RiskCategory.OPERATIONAL;
  }

  /**
   * Map severity
   */
  private mapSeverity(severity: string): RiskSeverity {
    if (!severity) return RiskSeverity.MEDIUM;

    const severityMap: Record<string, RiskSeverity> = {
      'Negligible': RiskSeverity.LOW,
      'Minor': RiskSeverity.LOW,
      'Moderate': RiskSeverity.MEDIUM,
      'Major': RiskSeverity.HIGH,
      'Critical': RiskSeverity.CRITICAL,
      'Catastrophic': RiskSeverity.CRITICAL
    };

    return severityMap[severity] || RiskSeverity.MEDIUM;
  }

  /**
   * Map likelihood
   */
  private mapLikelihood(likelihood: string): RiskLikelihood {
    if (!likelihood) return RiskLikelihood.POSSIBLE;

    const likelihoodMap: Record<string, RiskLikelihood> = {
      'Rare': RiskLikelihood.RARE,
      'Unlikely': RiskLikelihood.UNLIKELY,
      'Possible': RiskLikelihood.POSSIBLE,
      'Likely': RiskLikelihood.LIKELY,
      'Almost Certain': RiskLikelihood.ALMOST_CERTAIN,
      'Almost certain': RiskLikelihood.ALMOST_CERTAIN
    };

    return likelihoodMap[likelihood] || RiskLikelihood.POSSIBLE;
  }

  /**
   * Map risk status
   */
  private mapRiskStatus(mitigationStatus: string): RiskStatus {
    if (!mitigationStatus) return RiskStatus.IDENTIFIED;

    const statusMap: Record<string, RiskStatus> = {
      'Not Started': RiskStatus.IDENTIFIED,
      'In Progress': RiskStatus.MITIGATING,
      'Completed': RiskStatus.MITIGATED,
      'On Hold': RiskStatus.ACCEPTED,
      'Deferred': RiskStatus.ACCEPTED,
      'Canceled': RiskStatus.CLOSED,
      'Requires review': RiskStatus.IDENTIFIED
    };

    return statusMap[mitigationStatus] || RiskStatus.IDENTIFIED;
  }

  /**
   * Map mitigation status
   */
  private mapMitigationStatus(mitigationStatus: string): MitigationStatus {
    if (!mitigationStatus) return MitigationStatus.PLANNED;

    const statusMap: Record<string, MitigationStatus> = {
      'Not Started': MitigationStatus.PLANNED,
      'In Progress': MitigationStatus.IN_PROGRESS,
      'Completed': MitigationStatus.IMPLEMENTED,
      'On Hold': MitigationStatus.PLANNED,
      'Deferred': MitigationStatus.PLANNED,
      'Canceled': MitigationStatus.FAILED,
      'Requires review': MitigationStatus.PLANNED
    };

    return statusMap[mitigationStatus] || MitigationStatus.PLANNED;
  }

  /**
   * Calculate risk score from severity and likelihood
   */
  private calculateRiskScore(severity: RiskSeverity, likelihood: RiskLikelihood): number {
    const severityScores = {
      [RiskSeverity.LOW]: 1,
      [RiskSeverity.MEDIUM]: 2,
      [RiskSeverity.HIGH]: 3,
      [RiskSeverity.CRITICAL]: 4
    };

    const likelihoodScores = {
      [RiskLikelihood.RARE]: 1,
      [RiskLikelihood.UNLIKELY]: 2,
      [RiskLikelihood.POSSIBLE]: 3,
      [RiskLikelihood.LIKELY]: 4,
      [RiskLikelihood.ALMOST_CERTAIN]: 5
    };

    const score = severityScores[severity] * likelihoodScores[likelihood];
    // Normalize to 0-100 scale (max is 4 * 5 = 20)
    return Math.round((score / 20) * 100);
  }

  /**
   * Print migration summary
   */
  private printSummary(): void {
    console.log('\n\n📊 Migration Summary');
    console.log('===================');
    console.log(`Mode: ${this.dryRun ? 'DRY RUN' : 'LIVE'}`);
    console.log('\nVendors:');
    console.log(`  Processed: ${this.stats.vendorsProcessed}`);
    console.log(`  Created: ${this.stats.vendorsCreated}`);
    console.log(`  Failed: ${this.stats.vendorsFailed}`);
    console.log('\nRisks:');
    console.log(`  Processed: ${this.stats.risksProcessed}`);
    console.log(`  Created: ${this.stats.risksCreated}`);
    console.log(`  Failed: ${this.stats.risksFailed}`);
    console.log('\nRelated:');
    console.log(`  Vendor Risks: ${this.stats.vendorRisksCreated}`);
    console.log(`  Mitigations: ${this.stats.mitigationsCreated}`);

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
      const riskCount = await Risk.count();
      const vendorCount = await Vendor.count();
      const mitigationCount = await RiskMitigation.count();

      console.log(`✅ Verification Results:`);
      console.log(`   Risks in target DB: ${riskCount}`);
      console.log(`   Vendors in target DB: ${vendorCount}`);
      console.log(`   Mitigations in target DB: ${mitigationCount}`);

      // Check for orphaned records
      const risksWithoutOwners = await Risk.count({
        where: {
          ownerId: '00000000-0000-0000-0000-000000000000'
        }
      });

      if (risksWithoutOwners > 0) {
        console.log(`\n⚠️  Warning: ${risksWithoutOwners} risks have placeholder owner IDs`);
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
  skipVendors: boolean;
  skipRisks: boolean;
} {
  const args = process.argv.slice(2);
  let sourceDb = '';
  let dryRun = false;
  let tenant: string | null = null;
  let skipVendors = false;
  let skipRisks = false;

  for (const arg of args) {
    if (arg.startsWith('--source-db=')) {
      sourceDb = arg.split('=')[1];
    } else if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg.startsWith('--tenant=')) {
      tenant = arg.split('=')[1];
    } else if (arg === '--skip-vendors') {
      skipVendors = true;
    } else if (arg === '--skip-risks') {
      skipRisks = true;
    }
  }

  if (!sourceDb) {
    console.error('❌ Error: --source-db parameter is required');
    console.log('\nUsage:');
    console.log('  npm run migrate:risks -- --source-db=<connection-string> [options]');
    console.log('\nOptions:');
    console.log('  --source-db=<string>  Source database connection string (required)');
    console.log('  --dry-run             Run without committing changes');
    console.log('  --tenant=<string>     Migrate specific tenant only');
    console.log('  --skip-vendors        Skip vendor migration');
    console.log('  --skip-risks          Skip risk migration');
    process.exit(1);
  }

  return { sourceDb, dryRun, tenant, skipVendors, skipRisks };
}

/**
 * Main execution
 */
async function main() {
  const { sourceDb, dryRun, tenant, skipVendors, skipRisks } = parseArgs();

  const migration = new RiskMigration(sourceDb, dryRun, tenant, skipVendors, skipRisks);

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

export { RiskMigration };
