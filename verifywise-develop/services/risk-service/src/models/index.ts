import { Risk } from './Risk';
import { Vendor } from './Vendor';
import { VendorRisk } from './VendorRisk';
import { RiskMitigation } from './RiskMitigation';
import { RiskAssessment } from './RiskAssessment';

// Define relationships
Risk.hasMany(RiskMitigation, {
  foreignKey: 'riskId',
  as: 'mitigations'
});

RiskMitigation.belongsTo(Risk, {
  foreignKey: 'riskId',
  as: 'risk'
});

Risk.hasMany(RiskAssessment, {
  foreignKey: 'riskId',
  as: 'assessments'
});

RiskAssessment.belongsTo(Risk, {
  foreignKey: 'riskId',
  as: 'risk'
});

Risk.belongsToMany(Vendor, {
  through: VendorRisk,
  foreignKey: 'riskId',
  otherKey: 'vendorId',
  as: 'vendors'
});

Vendor.belongsToMany(Risk, {
  through: VendorRisk,
  foreignKey: 'vendorId',
  otherKey: 'riskId',
  as: 'risks'
});

VendorRisk.belongsTo(Risk, {
  foreignKey: 'riskId',
  as: 'risk'
});

VendorRisk.belongsTo(Vendor, {
  foreignKey: 'vendorId',
  as: 'vendor'
});

export {
  Risk,
  Vendor,
  VendorRisk,
  RiskMitigation,
  RiskAssessment
};
