import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import {
  RiskLevel,
  ComplianceStatus,
  ContactInfo,
  Vendor as VendorInterface
} from '../types/risk';

interface VendorCreationAttributes extends Optional<VendorInterface, 'id' | 'createdAt' | 'updatedAt'> {}

export class Vendor extends Model<VendorInterface, VendorCreationAttributes> implements VendorInterface {
  public id!: string;
  public name!: string;
  public description!: string;
  public contactInfo!: ContactInfo;
  public riskLevel!: RiskLevel;
  public complianceStatus!: ComplianceStatus;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

Vendor.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
      unique: true
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    contactInfo: {
      type: DataTypes.JSONB,
      allowNull: false,
      defaultValue: {}
    },
    riskLevel: {
      type: DataTypes.ENUM(...Object.values(RiskLevel)),
      allowNull: false,
      defaultValue: RiskLevel.MEDIUM
    },
    complianceStatus: {
      type: DataTypes.ENUM(...Object.values(ComplianceStatus)),
      allowNull: false,
      defaultValue: ComplianceStatus.NOT_ASSESSED
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    sequelize,
    tableName: 'vendors',
    timestamps: true,
    indexes: [
      {
        fields: ['name']
      },
      {
        fields: ['riskLevel']
      },
      {
        fields: ['complianceStatus']
      }
    ]
  }
);
