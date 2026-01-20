import { Request, Response } from 'express';
import fs from 'fs/promises';
import { ReportService, CreateReportRequest, ReportFilter } from '../services/ReportService';
import { asyncHandler } from '../middleware/errorHandler';
import logger from '../utils/logger';

export class ReportController {
  private reportService: ReportService;

  constructor() {
    this.reportService = new ReportService();
  }

  createReport = asyncHandler(async (req: Request, res: Response) => {
    const reportRequest: CreateReportRequest = {
      title: req.body.title,
      description: req.body.description,
      type: req.body.type,
      format: req.body.format,
      parameters: req.body.parameters,
      templateId: req.body.templateId,
      generatedBy: req.body.generatedBy || 'system', // TODO: Get from auth token
    };

    logger.info(`Creating report: ${reportRequest.title}`);

    const report = await this.reportService.createReport(reportRequest);

    res.status(201).json({
      status: 'success',
      data: report,
    });
  });

  getReport = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Getting report: ${id}`);

    const report = await this.reportService.getReport(id);
    if (!report) {
      return res.status(404).json({
        status: 'error',
        message: 'Report not found',
      });
    }

    res.status(200).json({
      status: 'success',
      data: report,
    });
  });

  getReports = asyncHandler(async (req: Request, res: Response) => {
    const filter: ReportFilter = {
      type: req.query.type as any,
      status: req.query.status as any,
      generatedBy: req.query.generatedBy as string,
      limit: req.query.limit ? parseInt(req.query.limit as string) : undefined,
      offset: req.query.offset ? parseInt(req.query.offset as string) : undefined,
    };

    if (req.query.startDate && req.query.endDate) {
      filter.dateRange = {
        startDate: req.query.startDate as string,
        endDate: req.query.endDate as string,
      };
    }

    logger.info('Getting reports with filter:', filter);

    const result = await this.reportService.getReports(filter);

    res.status(200).json({
      status: 'success',
      data: result.reports,
      pagination: {
        total: result.total,
        limit: filter.limit || 50,
        offset: filter.offset || 0,
      },
    });
  });

  updateReport = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const updates = req.body;

    logger.info(`Updating report: ${id}`);

    const report = await this.reportService.updateReport(id, updates);

    res.status(200).json({
      status: 'success',
      data: report,
    });
  });

  deleteReport = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Deleting report: ${id}`);

    await this.reportService.deleteReport(id);

    res.status(204).send();
  });

  cancelReport = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Cancelling report: ${id}`);

    const report = await this.reportService.cancelReport(id);

    res.status(200).json({
      status: 'success',
      data: report,
    });
  });

  retryReport = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Retrying report: ${id}`);

    const report = await this.reportService.retryReport(id);

    res.status(200).json({
      status: 'success',
      data: report,
    });
  });

  downloadReport = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    logger.info(`Downloading report: ${id}`);

    const { filePath, fileName } = await this.reportService.getReportFile(id);

    // Check if file exists
    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({
        status: 'error',
        message: 'Report file not found',
      });
    }

    // Set appropriate headers
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Content-Type', this.getContentType(fileName));

    // Stream the file
    const fileBuffer = await fs.readFile(filePath);
    res.send(fileBuffer);
  });

  getReportStats = asyncHandler(async (req: Request, res: Response) => {
    logger.info('Getting report statistics');

    const stats = await this.reportService.getReportStats();

    res.status(200).json({
      status: 'success',
      data: stats,
    });
  });

  private getContentType(fileName: string): string {
    const extension = fileName.split('.').pop()?.toLowerCase();
    
    switch (extension) {
      case 'pdf':
        return 'application/pdf';
      case 'docx':
        return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      case 'json':
        return 'application/json';
      case 'csv':
        return 'text/csv';
      default:
        return 'application/octet-stream';
    }
  }
}

export default ReportController;