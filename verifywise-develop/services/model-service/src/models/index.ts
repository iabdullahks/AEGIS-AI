import Model from './Model';
import ModelVersion from './ModelVersion';
import ModelMetrics from './ModelMetrics';
import ModelDeployment from './ModelDeployment';

// Define associations
Model.hasMany(ModelVersion, {
  foreignKey: 'modelId',
  as: 'versions',
  onDelete: 'CASCADE',
});

ModelVersion.belongsTo(Model, {
  foreignKey: 'modelId',
  as: 'model',
});

Model.hasMany(ModelMetrics, {
  foreignKey: 'modelId',
  as: 'metrics',
  onDelete: 'CASCADE',
});

ModelMetrics.belongsTo(Model, {
  foreignKey: 'modelId',
  as: 'model',
});

ModelVersion.hasMany(ModelMetrics, {
  foreignKey: 'versionId',
  as: 'metrics',
  onDelete: 'CASCADE',
});

ModelMetrics.belongsTo(ModelVersion, {
  foreignKey: 'versionId',
  as: 'version',
});

Model.hasMany(ModelDeployment, {
  foreignKey: 'modelId',
  as: 'deployments',
  onDelete: 'CASCADE',
});

ModelDeployment.belongsTo(Model, {
  foreignKey: 'modelId',
  as: 'model',
});

ModelVersion.hasMany(ModelDeployment, {
  foreignKey: 'versionId',
  as: 'deployments',
  onDelete: 'CASCADE',
});

ModelDeployment.belongsTo(ModelVersion, {
  foreignKey: 'versionId',
  as: 'version',
});

export {
  Model,
  ModelVersion,
  ModelMetrics,
  ModelDeployment,
};

export default {
  Model,
  ModelVersion,
  ModelMetrics,
  ModelDeployment,
};