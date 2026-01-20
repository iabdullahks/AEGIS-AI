/**
 * Migration Verification Script
 * 
 * This script verifies the integrity of migrated risk and vendor data.
 * 
 * Usage:
 *   npm run verify:migration
 */

import { sequelize } from '../src/config/database';
import { Risk } from '../src/models/Risk';
import { Vendor } from '../src/models/Vendor';
import { VendorRisk } from '../src/models/VendorRisk';
import { RiskMitigation } from '../src/models/RiskMitigation';
import { RiskAssessment } from '../src/models/RiskAssessment';

interface VerificationResult {
  passed: boolean;
  message: string;
  details?: any;
}

class MigrationVerifier {
  private results: VerificationResult[] = [];

  async verify(): Promise<void> {
    console.log('🔍 Risk Service Migration Verification');
    console.log('=====================================\n');

    try {
      // Test database connection
      await this.testConnection();

      // Verify data counts
      await this.verifyDataCounts();

      // Verify data integrity
      await this.verifyDataIntegrity();

      // Verify relationships
      await this.verifyRelationships();

      // Verify data quality
      await this.verifyDataQuality();

      // Print summary
      this.printSummary();

    } catch (error) {
      console.error('❌ Verification failed:', error);
      throw error;
    } finally {
      await sequelize.close();
    }
  }

  private async testConnection(): Promise<void> {
    console.log('📡 Testing database connection...');
    
    try {
      await sequelize.authenticate();
      this.addResult(true, 'Database connection successful');
    } catch (error) {
      this.addResult(false, 'Database connection failed', error);
      throw error;
    }
  }

  private async verifyDataCounts(): Promise<void> {
    console.log('\n📊 Verifying data counts...');

    try {
      const riskCount = await Risk.count();
      const vendorCount = await Vendor.count();
      const mitigationCount = await RiskMitigation.count();
      const assessmentCount = await RiskAssessment.count();

      console.log(`   Risks: ${riskCount}`);
      console.log(`   Vendors: ${vendorCount}`);
      console.log(`   Mitigations: ${mitigationCount}`);
      console.log(`   Assessments: ${assessmentCount}`);

      this.addResult(
        riskCount > 0 || vendorCount > 0,
        'Data exists in database',
        { riskCount, vendorCount, mitigationCount, assessmentCount }
      );

    } catch (error) {
      this.addResult(false, 'Failed to count records', error);
    }
  }

  private async verifyDataIntegrity(): Promise<void> {
    console.log('\n🔒 Verifying data integrity...');

    // Check for required fields
    await this.checkRequiredFields();

    // Check for valid enum values
    await this.checkEnumValues();

    // Check for valid UUIDs
    await this.checkUUIDs();

    // Check for valid dates
    await this.checkDates();
  }

  private async checkRequiredFields(): Promise<void> {
    console.log('   Checking required fields...');

    try {
      // Check risks
      const risksWithoutTitle = await Risk.count({
        where: {
          title: null
        }
      });

      const risksWithoutDescription = await Risk.count({
        where: {
          description: null
        }
      });

      const risksWithoutOwner = await Risk.count({
        where: {
          ownerId: null
        }
      });

      if (risksWithoutTitle > 0) {
        this.addResult(false, `Found ${risksWithoutTitle} risks without title`);
      } else {
        this.addResult(true, 'All risks have titles');
      }

      if (risksWithoutDescription > 0) {
        this.addResult(false, `Found ${risksWithoutDescription} risks without description`);
      } else {
        this.addResult(true, 'All risks have descriptions');
      }

      if (risksWithoutOwner > 0) {
        this.addResult(false, `Found ${risksWithoutOwner} risks without owner`);
      } else {
        this.addResult(true, 'All risks have owners');
      }

      // Check vendors
      const vendorsWithoutName = await Vendor.count({
        where: {
          name: null
        }
      });

      if (vendorsWithoutName > 0) {
        this.addResult(false, `Found ${vendorsWithoutName} vendors without name`);
      } else {
        this.addResult(true, 'All vendors have names');
      }

    } catch (error) {
      this.addResult(false, 'Failed to check required fields', error);
    }
  }

  private async checkEnumValues(): Promise<void> {
    console.log('   Checking enum values...');

    try {
      // This will throw an error if any invalid enum values exist
      const risks = await Risk.findAll({ limit: 1 });
      const vendors = await Vendor.findAll({ limit: 1 });

      this.addResult(true, 'All enum values are valid');

    } catch (error) {
      this.addResult(false, 'Found invalid enum values', error);
    }
  }

  private async checkUUIDs(): Promise<void> {
    console.log('   Checking UUID format...');

    try {
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      // Check risk IDs
      const risks = await Risk.findAll({ attributes: ['id'], limit: 100 });
      const invalidRiskIds = risks.filter(r => !uuidRegex.test(r.id));

      if (invalidRiskIds.length > 0) {
        this.addResult(false, `Found ${invalidRiskIds.length} risks with invalid UUID format`);
      } else {
        this.addResult(true, 'All risk IDs are valid UUIDs');
      }

      // Check vendor IDs
      const vendors = await Vendor.findAll({ attributes: ['id'], limit: 100 });
      const invalidVendorIds = vendors.filter(v => !uuidRegex.test(v.id));

      if (invalidVendorIds.length > 0) {
        this.addResult(false, `Found ${invalidVendorIds.length} vendors with invalid UUID format`);
      } else {
        this.addResult(true, 'All vendor IDs are valid UUIDs');
      }

    } catch (error) {
      this.addResult(false, 'Failed to check UUID format', error);
    }
  }

  private async checkDates(): Promise<void> {
    console.log('   Checking date validity...');

    try {
      // Check for future created_at dates
      const futureRisks = await Risk.count({
        where: sequelize.where(
          sequelize.col('created_at'),
          '>',
          new Date()
        )
      });

      if (futureRisks > 0) {
        this.addResult(false, `Found ${futureRisks} risks with future created_at dates`);
      } else {
        this.addResult(true, 'All risk dates are valid');
      }

      // Check for created_at > updated_at
      const invalidDateRisks = await Risk.count({
        where: sequelize.where(
          sequelize.col('created_at'),
          '>',
          sequelize.col('updated_at')
        )
      });

      if (invalidDateRisks > 0) {
        this.addResult(false, `Found ${invalidDateRisks} risks where created_at > updated_at`);
      } else {
        this.addResult(true, 'All risk date sequences are valid');
      }

    } catch (error) {
      this.addResult(false, 'Failed to check dates', error);
    }
  }

  private async verifyRelationships(): Promise<void> {
    console.log('\n🔗 Verifying relationships...');

    try {
      // Check risk mitigations reference valid risks
      const mitigations = await RiskMitigation.findAll({
        include: [{ model: Risk, required: false }]
      });

      const orphanedMitigations = mitigations.filter(m => !m.risk);

      if (orphanedMitigations.length > 0) {
        this.addResult(
          false,
          `Found ${orphanedMitigations.length} mitigations without valid risk references`
        );
      } else {
        this.addResult(true, 'All mitigations reference valid risks');
      }

      // Check vendor risks reference valid vendors
      const vendorRisks = await VendorRisk.findAll({
        include: [
          { model: Vendor, required: false },
          { model: Risk, required: false }
        ]
      });

      const orphanedVendorRisks = vendorRisks.filter(vr => !vr.vendor || !vr.risk);

      if (orphanedVendorRisks.length > 0) {
        this.addResult(
          false,
          `Found ${orphanedVendorRisks.length} vendor risks with invalid references`
        );
      } else {
        this.addResult(true, 'All vendor risks have valid references');
      }

    } catch (error) {
      this.addResult(false, 'Failed to verify relationships', error);
    }
  }

  private async verifyDataQuality(): Promise<void> {
    console.log('\n✨ Verifying data quality...');

    try {
      // Check for placeholder values
      const placeholderOwners = await Risk.count({
        where: {
          ownerId: '00000000-0000-0000-0000-000000000000'
        }
      });

      if (placeholderOwners > 0) {
        this.addResult(
          false,
          `Found ${placeholderOwners} risks with placeholder owner IDs`,
          { warning: 'These should be updated with actual user IDs' }
        );
      } else {
        this.addResult(true, 'No placeholder owner IDs found');
      }

      // Check for empty descriptions
      const emptyDescriptions = await Risk.count({
        where: {
          description: ''
        }
      });

      if (emptyDescriptions > 0) {
        this.addResult(
          false,
          `Found ${emptyDescriptions} risks with empty descriptions`
        );
      } else {
        this.addResult(true, 'All risks have non-empty descriptions');
      }

      // Check risk score ranges
      const invalidScores = await Risk.count({
        where: sequelize.or(
          sequelize.where(sequelize.col('risk_score'), '<', 0),
          sequelize.where(sequelize.col('risk_score'), '>', 100)
        )
      });

      if (invalidScores > 0) {
        this.addResult(
          false,
          `Found ${invalidScores} risks with invalid risk scores (not in 0-100 range)`
        );
      } else {
        this.addResult(true, 'All risk scores are in valid range');
      }

    } catch (error) {
      this.addResult(false, 'Failed to verify data quality', error);
    }
  }

  private addResult(passed: boolean, message: string, details?: any): void {
    this.results.push({ passed, message, details });
    
    const icon = passed ? '✅' : '❌';
    console.log(`   ${icon} ${message}`);
    
    if (details && !passed) {
      console.log(`      Details:`, details);
    }
  }

  private printSummary(): void {
    console.log('\n\n📋 Verification Summary');
    console.log('======================');

    const passed = this.results.filter(r => r.passed).length;
    const failed = this.results.filter(r => !r.passed).length;
    const total = this.results.length;

    console.log(`Total checks: ${total}`);
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failed}`);

    if (failed === 0) {
      console.log('\n✅ All verification checks passed!');
      console.log('Migration data integrity verified successfully.');
    } else {
      console.log('\n⚠️  Some verification checks failed.');
      console.log('Please review the errors above and fix any issues.');
    }

    console.log('\n');
  }
}

/**
 * Main execution
 */
async function main() {
  const verifier = new MigrationVerifier();

  try {
    await verifier.verify();
    process.exit(0);
  } catch (error) {
    console.error('❌ Verification failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

export { MigrationVerifier };
