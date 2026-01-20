import Policy from './Policy';
import PolicyVersion from './PolicyVersion';
import PolicyTemplate from './PolicyTemplate';
import ComplianceFramework from './ComplianceFramework';
import ControlMapping from './ControlMapping';
import PolicyAcknowledgment from './PolicyAcknowledgment';

// Define relationships
Policy.hasMany(PolicyVersion, {
  foreignKey: 'policyId',
  as: 'versions',
  onDelete: 'CASCADE',
});

PolicyVersion.belongsTo(Policy, {
  foreignKey: 'policyId',
  as: 'policy',
});

Policy.hasMany(ControlMapping, {
  foreignKey: 'policyId',
  as: 'controlMappings',
  onDelete: 'CASCADE',
});

ControlMapping.belongsTo(Policy, {
  foreignKey: 'policyId',
  as: 'policy',
});

ComplianceFramework.hasMany(ControlMapping, {
  foreignKey: 'frameworkId',
  as: 'controlMappings',
  onDelete: 'CASCADE',
});

ControlMapping.belongsTo(ComplianceFramework, {
  foreignKey: 'frameworkId',
  as: 'framework',
});

Policy.hasMany(PolicyAcknowledgment, {
  foreignKey: 'policyId',
  as: 'acknowledgments',
  onDelete: 'CASCADE',
});

PolicyAcknowledgment.belongsTo(Policy, {
  foreignKey: 'policyId',
  as: 'policy',
});

export {
  Policy,
  PolicyVersion,
  PolicyTemplate,
  ComplianceFramework,
  ControlMapping,
  PolicyAcknowledgment,
};

export default {
  Policy,
  PolicyVersion,
  PolicyTemplate,
  ComplianceFramework,
  ControlMapping,
  PolicyAcknowledgment,
};
