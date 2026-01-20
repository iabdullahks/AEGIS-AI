import { Request, Response } from 'express';
import { ReportTemplateService, CreateReportTemplateRequest, ReportTemplateFilter } from '../services/ReportTemplateService';
import { asyncHandler } from '../middleware/errorHandler';
import logger from '../utils/logger';

export class ReportTemplateController {
  private reportTemplateService: ReportTemplateService;

  constructor() {
    this.reportTemplateService = new ReportTemplateService();
  }

  createTemplate = asyncHandler(async (req: Request, res: Response) => {
    const templateRequest: CreateReportTemplateRequest = {
      name: req.body.name,
      description: req.body.description,
      type: req.body.type,
      format: req.body.format,
      template: req.body.template,
      variables: req.body.variables,
      isDefault: req.body.isDefault,
      version: req.body.version,
      createdBy: req.body.createdBy || 'system', // TODO: Get from auth token
    };

    logger.info(`Creating report template: ${templateRequest.name}`);

    const template = await this.reportTemplateService.createTemplate(templateRequest);

    res.status(201).json({
      status: 'success',
      data: template,
    });
  });

  getTemplate = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Getting report template: ${id}`);

    const template = await this.reportTemplateService.getTemplate(id);
    if (!template) {
      return res.status(404).json({
        status: 'error',
        message: 'Report template not found',
      });
    }

    res.status(200).json({
      status: 'success',
      data: template,
    });
  });

  getTemplates = asyncHandler(async (req: Request, res: Response) => {
    const filter: ReportTemplateFilter = {
      type: req.query.type as any,
      format: req.query.format as any,
      isDefault: req.query.isDefault ? req.query.isDefault === 'true' : undefined,
      isActive: req.query.isActive ? req.query.isActive === 'true' : undefined,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string) : undefined,
    };

    logger.info('Getting report templates with filter:', filter);

    const result = await this.reportTemplateService.getTemplates(filter);

    res.status(200).json({
      status: 'success',
      data: result.templates,
      pagination: {
        total: result.total,
        limit: filter.limit || 50,
        offset: filter.offset || 0,
      },
    });
  });

  updateTemplate = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const updates = req.body;

    logger.info(`Updating report template: ${id}`);

    const template = await this.reportTemplateService.updateTemplate(id, updates);

    res.status(200).json({
      status: 'success',
      data: template,
    });
  });

  deleteTemplate = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Deleting report template: ${id}`);

    await this.reportTemplateService.deleteTemplate(id);

    res.status(204).send();
  });

  duplicateTemplate = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const { name, createdBy } = req.body;

    logger.info(`Duplicating report template: ${id}`);

    const template = await this.reportTemplateService.duplicateTemplate(
      id,
      name,
      createdBy || 'system' // TODO: Get from auth token
    );

    res.status(201).json({
      status: 'success',
      data: template,
    });
  });

  validateTemplate = asyncHandler(async (req: Request, res: Response) => {
    const { template, variables } = req.body;

    logger.info('Validating report template');

    const validation = await this.reportTemplateService.validateTemplate(template, variables || []);

    res.status(200).json({
      status: 'success',
      data: validation,
    });
  });

  getDefaultTemplate = asyncHandler(async (req: Request, res: Response) => {
    const { type, format } = req.query;

    if (!type || !format) {
      return res.status(400).json({
        status: 'error',
        message: 'Type and format are required',
      });
    }

    logger.info(`Getting default template for ${type}/${format}`);

    const template = await this.reportTemplateService.getDefaultTemplate(type as any, format as any);

    if (!template) {
      return res.status(404).json({
        status: 'error',
        message: 'Default template not found',
      });
    }

    res.status(200).json({
      status: 'success',
      data: template,
    });
  });
}

export default ReportTemplateController;