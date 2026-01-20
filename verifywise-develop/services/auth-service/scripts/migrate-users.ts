/**
 * User Data Migration Script
 * 
 * Migrates user data from the monolithic database to the Auth Service database.
 * This script handles:
 * - Exporting users from monolithic database
 * - Transforming data to Auth Service schema
 * - Importing users to Auth Service database
 * - Verifying data integrity
 * 
 * Requirements: 10.5, 10.6
 */

import { Sequelize, QueryTypes } from 'sequelize';
import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';
import { v4 as uuidv4 } from 'uuid';

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../.env') });

// Configuration
interface MigrationConfig {
  monolith: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
  };
  authService: {
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
  };
  dryRun: boolean;
  exportPath: string;
}

// Monolith user structure
interface MonolithUser {
  id: number;
  name: string;
  surname: string;
  email: string;
  password_hash: string;
  role_id: number;
  created_at: Date;
  last_login: Date;
  is_demo: boolean;
  organization_id: number | null;
  profile_photo_id: number | null;
}

// Monolith role structure
interface MonolithRole {
  id: number;
  name: string;
  description: string;
  is_demo: boolean;
  created_at: Date;
}

// Auth Service user structure
interface AuthServiceUser {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  status: string;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Auth Service role structure
interface AuthServiceRole {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}

// Mapping between old and new IDs
interface IdMapping {
  users: Map<number, string>;
  roles: Map<number, string>;
}

class UserMigration {
  private monolithDb: Sequelize;
  private authServiceDb: Sequelize;
  private config: MigrationConfig;
  private idMapping: IdMapping;
  private exportData: {
    users: MonolithUser[];
    roles: MonolithRole[];
    timestamp: string;
  };

  constructor(config: MigrationConfig) {
    this.config = config;
    this.idMapping = {
      users: new Map(),
      roles: new Map(),
    };
    this.exportData = {
      users: [],
      roles: [],
      timestamp: new Date().toISOString(),
    };

    // Initialize database connections
    this.monolithDb = new Sequelize({
      host: config.monolith.host,
      port: config.monolith.port,
      database: config.monolith.database,
      username: config.monolith.username,
      password: config.monolith.password,
      dialect: 'postgres',
      logging: false,
    });

    this.authServiceDb = new Sequelize({
      host: config.authService.host,
      port: config.authService.port,
      database: config.authService.database,
      username: config.authService.username,
      password: config.authService.password,
      dialect: 'postgres',
      logging: false,
    });
  }

  /**
   * Step 1: Export users from monolithic database
   */
  async exportUsers(): Promise<void> {
    console.log('📤 Step 1: Exporting users from monolithic database...');

    try {
      // Export roles first (needed for user migration)
      const roles = await this.monolithDb.query<MonolithRole>(
        'SELECT * FROM roles ORDER BY id',
        { type: QueryTypes.SELECT }
      );
      this.exportData.roles = roles;
      console.log(`   ✓ Exported ${roles.length} roles`);

      // Export users
      const users = await this.monolithDb.query<MonolithUser>(
        'SELECT * FROM users ORDER BY id',
        { type: QueryTypes.SELECT }
      );
      this.exportData.users = users;
      console.log(`   ✓ Exported ${users.length} users`);

      // Save export to file
      const exportFilePath = path.join(
        this.config.exportPath,
        `user-export-${Date.now()}.json`
      );
      fs.writeFileSync(
        exportFilePath,
        JSON.stringify(this.exportData, null, 2)
      );
      console.log(`   ✓ Export saved to: ${exportFilePath}`);
    } catch (error) {
      console.error('   ✗ Export failed:', error);
      throw error;
    }
  }

  /**
   * Step 2: Transform data to Auth Service schema
   */
  async transformData(): Promise<{
    roles: AuthServiceRole[];
    users: AuthServiceUser[];
  }> {
    console.log('🔄 Step 2: Transforming data to Auth Service schema...');

    try {
      // Transform roles
      const transformedRoles: AuthServiceRole[] = this.exportData.roles.map(
        (role) => {
          const newId = uuidv4();
          this.idMapping.roles.set(role.id, newId);

          // Map role permissions based on role name
          const permissions = this.mapRolePermissions(role.name);

          return {
            id: newId,
            name: role.name,
            description: role.description || `${role.name} role`,
            permissions,
            createdAt: role.created_at || new Date(),
            updatedAt: new Date(),
          };
        }
      );
      console.log(`   ✓ Transformed ${transformedRoles.length} roles`);

      // Transform users
      const transformedUsers: AuthServiceUser[] = this.exportData.users.map(
        (user) => {
          const newId = uuidv4();
          this.idMapping.users.set(user.id, newId);

          // Determine user status
          const status = user.is_demo ? 'inactive' : 'active';

          return {
            id: newId,
            email: user.email,
            passwordHash: user.password_hash,
            firstName: user.name,
            lastName: user.surname,
            status,
            lastLoginAt: user.last_login || null,
            createdAt: user.created_at || new Date(),
            updatedAt: new Date(),
          };
        }
      );
      console.log(`   ✓ Transformed ${transformedUsers.length} users`);

      return { roles: transformedRoles, users: transformedUsers };
    } catch (error) {
      console.error('   ✗ Transformation failed:', error);
      throw error;
    }
  }

  /**
   * Step 3: Import users to Auth Service database
   */
  async importUsers(
    roles: AuthServiceRole[],
    users: AuthServiceUser[]
  ): Promise<void> {
    console.log('📥 Step 3: Importing users to Auth Service database...');

    if (this.config.dryRun) {
      console.log('   ⚠ DRY RUN MODE - No data will be written');
      console.log(`   Would import ${roles.length} roles`);
      console.log(`   Would import ${users.length} users`);
      return;
    }

    const transaction = await this.authServiceDb.transaction();

    try {
      // Import roles
      for (const role of roles) {
        await this.authServiceDb.query(
          `INSERT INTO roles (id, name, description, permissions, "createdAt", "updatedAt")
           VALUES (:id, :name, :description, :permissions, :createdAt, :updatedAt)
           ON CONFLICT (name) DO UPDATE SET
             description = EXCLUDED.description,
             permissions = EXCLUDED.permissions,
             "updatedAt" = EXCLUDED."updatedAt"`,
          {
            replacements: {
              id: role.id,
              name: role.name,
              description: role.description,
              permissions: JSON.stringify(role.permissions),
              createdAt: role.createdAt,
              updatedAt: role.updatedAt,
            },
            transaction,
          }
        );
      }
      console.log(`   ✓ Imported ${roles.length} roles`);

      // Import users
      for (const user of users) {
        await this.authServiceDb.query(
          `INSERT INTO users (id, email, "passwordHash", "firstName", "lastName", status, "lastLoginAt", "createdAt", "updatedAt")
           VALUES (:id, :email, :passwordHash, :firstName, :lastName, :status, :lastLoginAt, :createdAt, :updatedAt)
           ON CONFLICT (email) DO UPDATE SET
             "passwordHash" = EXCLUDED."passwordHash",
             "firstName" = EXCLUDED."firstName",
             "lastName" = EXCLUDED."lastName",
             status = EXCLUDED.status,
             "lastLoginAt" = EXCLUDED."lastLoginAt",
             "updatedAt" = EXCLUDED."updatedAt"`,
          {
            replacements: {
              id: user.id,
              email: user.email,
              passwordHash: user.passwordHash,
              firstName: user.firstName,
              lastName: user.lastName,
              status: user.status,
              lastLoginAt: user.lastLoginAt,
              createdAt: user.createdAt,
              updatedAt: user.updatedAt,
            },
            transaction,
          }
        );
      }
      console.log(`   ✓ Imported ${users.length} users`);

      // Import user-role mappings
      let userRoleCount = 0;
      for (const monolithUser of this.exportData.users) {
        const newUserId = this.idMapping.users.get(monolithUser.id);
        const newRoleId = this.idMapping.roles.get(monolithUser.role_id);

        if (newUserId && newRoleId) {
          await this.authServiceDb.query(
            `INSERT INTO user_roles ("userId", "roleId", "assignedAt")
             VALUES (:userId, :roleId, :assignedAt)
             ON CONFLICT ("userId", "roleId") DO NOTHING`,
            {
              replacements: {
                userId: newUserId,
                roleId: newRoleId,
                assignedAt: new Date(),
              },
              transaction,
            }
          );
          userRoleCount++;
        }
      }
      console.log(`   ✓ Imported ${userRoleCount} user-role mappings`);

      await transaction.commit();
      console.log('   ✓ Transaction committed successfully');
    } catch (error) {
      await transaction.rollback();
      console.error('   ✗ Import failed, transaction rolled back:', error);
      throw error;
    }
  }

  /**
   * Step 4: Verify data integrity
   */
  async verifyDataIntegrity(): Promise<boolean> {
    console.log('✅ Step 4: Verifying data integrity...');

    try {
      // Count users in monolith
      const [monolithUserCount] = await this.monolithDb.query<{ count: string }>(
        'SELECT COUNT(*) as count FROM users',
        { type: QueryTypes.SELECT }
      );

      // Count users in auth service
      const [authServiceUserCount] = await this.authServiceDb.query<{ count: string }>(
        'SELECT COUNT(*) as count FROM users',
        { type: QueryTypes.SELECT }
      );

      const monolithCount = parseInt(monolithUserCount.count);
      const authServiceCount = parseInt(authServiceUserCount.count);

      console.log(`   Monolith users: ${monolithCount}`);
      console.log(`   Auth Service users: ${authServiceCount}`);

      if (monolithCount !== authServiceCount) {
        console.error(
          `   ✗ User count mismatch! Expected ${monolithCount}, got ${authServiceCount}`
        );
        return false;
      }

      // Verify email uniqueness
      const [duplicateEmails] = await this.authServiceDb.query<{ count: string }>(
        'SELECT COUNT(*) as count FROM (SELECT email FROM users GROUP BY email HAVING COUNT(*) > 1) as duplicates',
        { type: QueryTypes.SELECT }
      );

      if (parseInt(duplicateEmails.count) > 0) {
        console.error(`   ✗ Found duplicate emails in Auth Service database`);
        return false;
      }

      // Verify all users have roles
      const [usersWithoutRoles] = await this.authServiceDb.query<{ count: string }>(
        'SELECT COUNT(*) as count FROM users u WHERE NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur."userId" = u.id)',
        { type: QueryTypes.SELECT }
      );

      if (parseInt(usersWithoutRoles.count) > 0) {
        console.error(
          `   ✗ Found ${usersWithoutRoles.count} users without roles`
        );
        return false;
      }

      // Sample verification - check a few random users
      const sampleUsers = this.exportData.users.slice(0, Math.min(5, this.exportData.users.length));
      for (const monolithUser of sampleUsers) {
        const newUserId = this.idMapping.users.get(monolithUser.id);
        if (!newUserId) continue;

        const [authUser] = await this.authServiceDb.query<AuthServiceUser>(
          'SELECT * FROM users WHERE id = :id',
          {
            replacements: { id: newUserId },
            type: QueryTypes.SELECT,
          }
        );

        if (!authUser) {
          console.error(`   ✗ User ${monolithUser.email} not found in Auth Service`);
          return false;
        }

        if (authUser.email !== monolithUser.email) {
          console.error(`   ✗ Email mismatch for user ${monolithUser.id}`);
          return false;
        }

        if (authUser.passwordHash !== monolithUser.password_hash) {
          console.error(`   ✗ Password hash mismatch for user ${monolithUser.email}`);
          return false;
        }
      }

      console.log('   ✓ All integrity checks passed');
      return true;
    } catch (error) {
      console.error('   ✗ Verification failed:', error);
      return false;
    }
  }

  /**
   * Map role names to permissions
   */
  private mapRolePermissions(roleName: string): string[] {
    const permissionMap: Record<string, string[]> = {
      Admin: [
        'users:read',
        'users:write',
        'users:delete',
        'roles:read',
        'roles:write',
        'roles:assign',
        'system:admin',
      ],
      Reviewer: [
        'users:read',
        'projects:read',
        'projects:review',
        'assessments:read',
        'assessments:review',
      ],
      Editor: [
        'users:read',
        'projects:read',
        'projects:write',
        'assessments:read',
        'assessments:write',
      ],
      Auditor: [
        'users:read',
        'projects:read',
        'assessments:read',
        'risks:read',
        'audit:read',
      ],
    };

    return permissionMap[roleName] || ['users:read'];
  }

  /**
   * Run the complete migration
   */
  async run(): Promise<void> {
    console.log('🚀 Starting User Data Migration');
    console.log('================================\n');

    try {
      // Test database connections
      console.log('🔌 Testing database connections...');
      await this.monolithDb.authenticate();
      console.log('   ✓ Connected to monolith database');
      await this.authServiceDb.authenticate();
      console.log('   ✓ Connected to Auth Service database\n');

      // Step 1: Export
      await this.exportUsers();
      console.log('');

      // Step 2: Transform
      const { roles, users } = await this.transformData();
      console.log('');

      // Step 3: Import
      await this.importUsers(roles, users);
      console.log('');

      // Step 4: Verify
      const isValid = await this.verifyDataIntegrity();
      console.log('');

      if (isValid) {
        console.log('✅ Migration completed successfully!');
        console.log(`   Migrated ${users.length} users and ${roles.length} roles`);
        
        // Save ID mapping
        const mappingPath = path.join(
          this.config.exportPath,
          `id-mapping-${Date.now()}.json`
        );
        fs.writeFileSync(
          mappingPath,
          JSON.stringify({
            users: Array.from(this.idMapping.users.entries()),
            roles: Array.from(this.idMapping.roles.entries()),
          }, null, 2)
        );
        console.log(`   ID mapping saved to: ${mappingPath}`);
      } else {
        console.error('❌ Migration completed with errors');
        process.exit(1);
      }
    } catch (error) {
      console.error('❌ Migration failed:', error);
      process.exit(1);
    } finally {
      await this.monolithDb.close();
      await this.authServiceDb.close();
    }
  }
}

// Main execution
async function main() {
  const config: MigrationConfig = {
    monolith: {
      host: process.env.MONOLITH_DB_HOST || process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.MONOLITH_DB_PORT || process.env.DB_PORT || '5432'),
      database: process.env.MONOLITH_DB_NAME || process.env.DB_NAME || 'verifywise',
      username: process.env.MONOLITH_DB_USER || process.env.DB_USER || 'postgres',
      password: process.env.MONOLITH_DB_PASSWORD || process.env.DB_PASSWORD || 'postgres',
    },
    authService: {
      host: process.env.AUTH_DB_HOST || 'localhost',
      port: parseInt(process.env.AUTH_DB_PORT || '5433'),
      database: process.env.AUTH_DB_NAME || 'auth_service',
      username: process.env.AUTH_DB_USER || 'auth_user',
      password: process.env.AUTH_DB_PASSWORD || 'auth_password',
    },
    dryRun: process.env.DRY_RUN === 'true',
    exportPath: process.env.EXPORT_PATH || path.join(__dirname, '../exports'),
  };

  // Ensure export directory exists
  if (!fs.existsSync(config.exportPath)) {
    fs.mkdirSync(config.exportPath, { recursive: true });
  }

  const migration = new UserMigration(config);
  await migration.run();
}

// Run if called directly
if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

export { UserMigration, MigrationConfig };
