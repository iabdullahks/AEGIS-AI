import { DataTypes, Model, Optional } from 'sequelize';
import sequelize from '../config/database';
import { MetricType } from '../types/reporting';

export interface MetricsAttributes {
  id: string;
  name: string;
  type: MetricType;
  value: number;
  unit?: string;
  dimensions?: Record<string, string>; // Additional grouping dimensions
  tags?: string[];
  source: string; // Which service generated this metric
  timestamp: Date;
  aggregationPeriod?: string; // 'hourly', 'daily', 'weekly', 'monthly'
  metadata?: Record<string, any>;
  createdAt: Date;
}

export interface MetricsCreationAttributes extends Optional<MetricsAttributes, 'id' | 'createdAt'> {}

export class Metrics extends Model<MetricsAttributes, MetricsCreationAttributes> implements MetricsAttributes {
  public id!: string;
  public name!: string;
  public type!: MetricType;
  public value!: number;
  public unit?: string;
  public dimensions?: Record<string, string>;
  public tags?: string[];
  public source!: string;
  public timestamp!: Date;
  public aggregationPeriod?: string;
  public metadata?: Record<string, any>;
  public readonly createdAt!: Date;
}

Metrics.init(
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    type: {
      type: DataTypes.ENUM(...Object.values(MetricType)),
      allowNull: false,
    },
    value: {
      type: DataTypes.DOUBLE,
      allowNull: false,
    },
    unit: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    dimensions: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    tags: {
      type: DataTypes.ARRAY(DataTypes.STRING),
      allowNull: true,
    },
    source: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    timestamp: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    aggregationPeriod: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    metadata: {
      type: DataTypes.JSONB,
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    sequelize,
    tableName: 'metrics',
    timestamps: false, // We use our own timestamp field
    indexes: [
      {
        fields: ['name'],
      },
      {
        fields: ['type'],
      },
      {
        fields: ['source'],
      },
      {
        fields: ['timestamp'],
      },
      {
        fields: ['aggregationPeriod'],
      },
      {
        fields: ['name', 'timestamp'],
      },
      {
        fields: ['type', 'timestamp'],
      },
      {
        fields: ['source', 'timestamp'],
      },
    ],
  }
);

export default Metrics;