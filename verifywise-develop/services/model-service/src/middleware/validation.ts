import { body, param, query } from 'express-validator';
import { ModelType, ModelStatus, DeploymentStatus } from '../types/model';

export const validateCreateModel = [
  body('name')
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Name must be between 1 and 255 characters'),
  
  body('description')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),
  
  body('type')
    .isIn(Object.values(ModelType))
    .withMessage(`Type must be one of: ${Object.values(ModelType).join(', ')}`),
  
  body('framework')
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Framework must be between 1 and 100 characters'),
  
  body('version')
    .isString()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Version must be between 1 and 50 characters'),
  
  body('status')
    .optional()
    .isIn(Object.values(ModelStatus))
    .withMessage(`Status must be one of: ${Object.values(ModelStatus).join(', ')}`),
  
  body('ownerId')
    .isUUID(4)
    .withMessage('Owner ID must be a valid UUID'),
  
  body('projectId')
    .optional()
    .isUUID(4)
    .withMessage('Project ID must be a valid UUID'),
  
  body('trainingData')
    .optional()
    .isString()
    .trim(),
  
  body('parameters')
    .optional()
    .isObject()
    .withMessage('Parameters must be an object'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array')
    .custom((tags) => {
      if (tags && tags.some((tag: any) => typeof tag !== 'string')) {
        throw new Error('All tags must be strings');
      }
      return true;
    }),
  
  body('metadata')
    .optional()
    .isObject()
    .withMessage('Metadata must be an object'),
];

export const validateUpdateModel = [
  body('name')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Name must be between 1 and 255 characters'),
  
  body('description')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),
  
  body('type')
    .optional()
    .isIn(Object.values(ModelType))
    .withMessage(`Type must be one of: ${Object.values(ModelType).join(', ')}`),
  
  body('framework')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Framework must be between 1 and 100 characters'),
  
  body('version')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Version must be between 1 and 50 characters'),
  
  body('status')
    .optional()
    .isIn(Object.values(ModelStatus))
    .withMessage(`Status must be one of: ${Object.values(ModelStatus).join(', ')}`),
  
  body('projectId')
    .optional()
    .isUUID(4)
    .withMessage('Project ID must be a valid UUID'),
  
  body('trainingData')
    .optional()
    .isString()
    .trim(),
  
  body('parameters')
    .optional()
    .isObject()
    .withMessage('Parameters must be an object'),
  
  body('tags')
    .optional()
    .isArray()
    .withMessage('Tags must be an array')
    .custom((tags) => {
      if (tags && tags.some((tag: any) => typeof tag !== 'string')) {
        throw new Error('All tags must be strings');
      }
      return true;
    }),
  
  body('metadata')
    .optional()
    .isObject()
    .withMessage('Metadata must be an object'),
];

export const validateUpdateModelStatus = [
  body('status')
    .isIn(Object.values(ModelStatus))
    .withMessage(`Status must be one of: ${Object.values(ModelStatus).join(', ')}`),
];

export const validateCreateModelVersion = [
  body('version')
    .isString()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Version must be between 1 and 50 characters'),
  
  body('changes')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Changes must not exceed 1000 characters'),
  
  body('performanceMetrics')
    .optional()
    .isObject()
    .withMessage('Performance metrics must be an object'),
  
  body('deploymentStatus')
    .optional()
    .isIn(Object.values(DeploymentStatus))
    .withMessage(`Deployment status must be one of: ${Object.values(DeploymentStatus).join(', ')}`),
  
  body('artifactPath')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Artifact path must not exceed 500 characters'),
  
  body('modelSize')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Model size must be a non-negative integer'),
  
  body('trainingDuration')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Training duration must be a non-negative integer'),
  
  body('metadata')
    .optional()
    .isObject()
    .withMessage('Metadata must be an object'),
];

export const validateRecordMetrics = [
  body('versionId')
    .optional()
    .isUUID(4)
    .withMessage('Version ID must be a valid UUID'),
  
  body('accuracy')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('Accuracy must be between 0 and 1'),
  
  body('precision')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('Precision must be between 0 and 1'),
  
  body('recall')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('Recall must be between 0 and 1'),
  
  body('f1Score')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('F1 Score must be between 0 and 1'),
  
  body('auc')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('AUC must be between 0 and 1'),
  
  body('rmse')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('RMSE must be non-negative'),
  
  body('mae')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('MAE must be non-negative'),
  
  body('customMetrics')
    .optional()
    .isObject()
    .withMessage('Custom metrics must be an object'),
  
  body('evaluationDate')
    .optional()
    .isISO8601()
    .withMessage('Evaluation date must be a valid ISO 8601 date'),
  
  body('evaluationContext')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Evaluation context must not exceed 255 characters'),
  
  body('datasetSize')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Dataset size must be a non-negative integer'),
];

export const validateUpdateMetrics = [
  body('accuracy')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('Accuracy must be between 0 and 1'),
  
  body('precision')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('Precision must be between 0 and 1'),
  
  body('recall')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('Recall must be between 0 and 1'),
  
  body('f1Score')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('F1 Score must be between 0 and 1'),
  
  body('auc')
    .optional()
    .isFloat({ min: 0, max: 1 })
    .withMessage('AUC must be between 0 and 1'),
  
  body('rmse')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('RMSE must be non-negative'),
  
  body('mae')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('MAE must be non-negative'),
  
  body('customMetrics')
    .optional()
    .isObject()
    .withMessage('Custom metrics must be an object'),
  
  body('evaluationContext')
    .optional()
    .isString()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Evaluation context must not exceed 255 characters'),
  
  body('datasetSize')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Dataset size must be a non-negative integer'),
];

export const validateUUIDParam = [
  param('id')
    .isUUID(4)
    .withMessage('ID must be a valid UUID'),
];

export const validateMetricsUUIDParam = [
  param('metricsId')
    .isUUID(4)
    .withMessage('Metrics ID must be a valid UUID'),
];

export const validatePaginationQuery = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  query('sortBy')
    .optional()
    .isString()
    .trim()
    .isIn(['name', 'createdAt', 'updatedAt', 'status', 'type', 'evaluationDate'])
    .withMessage('Sort by must be one of: name, createdAt, updatedAt, status, type, evaluationDate'),
  
  query('sortOrder')
    .optional()
    .isIn(['ASC', 'DESC'])
    .withMessage('Sort order must be ASC or DESC'),
];

export const validateModelFilters = [
  query('ownerId')
    .optional()
    .isUUID(4)
    .withMessage('Owner ID must be a valid UUID'),
  
  query('projectId')
    .optional()
    .isUUID(4)
    .withMessage('Project ID must be a valid UUID'),
  
  query('status')
    .optional()
    .isIn(Object.values(ModelStatus))
    .withMessage(`Status must be one of: ${Object.values(ModelStatus).join(', ')}`),
  
  query('type')
    .optional()
    .isIn(Object.values(ModelType))
    .withMessage(`Type must be one of: ${Object.values(ModelType).join(', ')}`),
  
  query('search')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),
  
  query('tags')
    .optional()
    .isString()
    .trim()
    .withMessage('Tags must be a comma-separated string'),
];

export const validateMetricsFilters = [
  query('versionId')
    .optional()
    .isUUID(4)
    .withMessage('Version ID must be a valid UUID'),
  
  query('evaluationContext')
    .optional()
    .isString()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Evaluation context must be between 1 and 255 characters'),
  
  query('dateFrom')
    .optional()
    .isISO8601()
    .withMessage('Date from must be a valid ISO 8601 date'),
  
  query('dateTo')
    .optional()
    .isISO8601()
    .withMessage('Date to must be a valid ISO 8601 date'),
  
  query('metric')
    .optional()
    .isIn(['accuracy', 'precision', 'recall', 'f1Score', 'auc', 'rmse', 'mae'])
    .withMessage('Metric must be one of: accuracy, precision, recall, f1Score, auc, rmse, mae'),
  
  query('versionIds')
    .optional()
    .isString()
    .trim()
    .withMessage('Version IDs must be a comma-separated string'),
];

export const validateSearchQuery = [
  query('q')
    .isString()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),
];