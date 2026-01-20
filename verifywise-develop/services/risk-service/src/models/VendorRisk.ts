import { DataTypes, Model, Optional } from 'sequelize';
import { sequelize } from '../config/database';
import { VendorRisk as VendorRiskInterface } from '../types/risk';

interface VendorRiskCreationAttributes extends Optional<VendorRiskInterface, 'id' | 'createdAt' | 'updatedAt'> {}

export class VendorRisk extends Model<VendorRiskInterface, VendorRiskCreationAttributes> implements VendorRiskInterface {
  public id!: string;
  public vendorId!: string;
  public riskId!: string;
  public identifiedDate!: Date;
  public assessmentNotes?: string;
  public readonly createdAt!: Date;
  public readonly updatedAt!: Date;
}

VendorRisk.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    vendorId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'vendors',
        key: 'id'
      },
      onDelete: 'CASCADE'
    },
    riskId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'risks',
        key: 'id'
      },
      onDelete: 'CASCADE'
    },
    identifiedDate: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    assessmentNotes: {
      type: DataTypes.TEXT,
      allowNull: true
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
    tableName: 'vendor_risks',
    timestamps: true,
    indexes: [
      {
        fields: ['vendorId']
      },
      {
        fields: ['riskId']
      },
      {
        unique: true,
        fields: ['vendorId', 'riskId']
      }
    ]
  }
);
