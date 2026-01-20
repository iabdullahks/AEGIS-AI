import { Op } from 'sequelize';
import { Report, ReportTemplate } from '../models';
import { ReportGenerationService } from './ReportGenerationService';
import {
  ReportType,
  ReportFormat,
  ReportStatus,
  ReportParameters,
} from '../types/reporting';
import logger from '../utils/logger';

export interface CreateReportRequest {
  title: string;
  description?: string;
  type: ReportType;
  format: ReportFormat;
  parameters?: ReportParameters;
  templateId?: string;
  generatedBy: string;
}

export interface ReportFilter {
  type?: ReportType;
  status?: ReportStatus;
  generatedBy?: string;
  dateRange?: {
    startDate: string;
    endDate: string;
  };
  limit?: number;
  offset?: number;
}

export class ReportService {
  private reportGenerationService: ReportGenerationService;

  constructor() {
    this.reportGenerationService = new ReportGenerationService();
  }

  async createReport(request: CreateReportRequest): Promise<Report> {
    try {
      logger.info(`Creating report: ${request.title}`);

      const report = await Report.create({
        title: request.title,
        description: request.description,
        type: request.type,
        format: request.format,
        status: ReportStatus.PENDING,
        parameters: request.parameters || {},
        templateId: request.templateId,
        generatedBy: request.generatedBy,
        generatedAt: new Date(),
      });

      // Start report generation asynchronously
      this.generateReportAsync(report.id);

      return report;
    } catch (error) {
      logger.error('Failed to create report:', error);
      throw error;
    }
  }

  async getReport(reportId: string): Promise<Report | null> {
    try {
      return await Report.findByPk(reportId, {
        include: [
          {
            model: ReportTemplate,
            as: 'template',
          },
        ],
      });
    } catch (error) {
      logger.error(`Failed to get report ${reportId}:`, error);
      throw error;
    }
  }

  async getReports(filter: ReportFilter = {}): Promise<{ reports: Report[]; total: number }> {
    try {
      const where: any = {};

      if (filter.type) {
        where.type = filter.type;
      }

      if (filter.status) {
        where.status = filter.status;
      }

      if (filter.generatedBy) {
        where.generatedBy = filter.generatedBy;
      }

      if (filter.dateRange) {
        where.generatedAt = {
          [Op.between]: [
            new Date(filter.dateRange.startDate),
            new Date(filter.dateRange.endDate),
          ],
        };
      }

      const { count, rows } = await Report.findAndCountAll({
        where,
        include: [
          {
            model: ReportTemplate,
            as: 'template',
          },
        ],
        order: [['generatedAt', 'DESC']],
        limit: filter.limit || 50,
        offset: filter.offset || 0,
      });

      return {
        reports: rows,
        total: count,
      };
    } catch (error) {
      logger.error('Failed to get reports:', error);
      throw error;
    }
  }

  async updateReport(reportId: string, updates: Partial<Report>): Promise<Report> {
    try {
      const report = await Report.findByPk(reportId);
      if (!report) {
        throw new Error('Report not found');
      }

      await report.update(updates);
      return report;
    } catch (error) {
      logger.error(`Failed to update report ${reportId}:`, error);
      throw error;
    }
  }

  async deleteReport(reportId: string): Promise<void> {
    try {
      const report = await Report.findByPk(reportId);
      if (!report) {
        throw new Error('Report not found');
      }

      // Delete the physical file if it exists
      if (report.filePath) {
        try {
          const fs = require('fs/promises');
          await fs.unlink(report.filePath);
        } catch (error) {
          logger.warn(`Failed to delete report file ${report.filePath}:`, error);
        }
      }

      await report.destroy();
      logger.info(`Report ${reportId} deleted successfully`);
    } catch (error) {
      logger.error(`Failed to delete report ${reportId}:`, error);
      throw error;
    }
  }

  async cancelReport(reportId: string): Promise<Report> {
    try {
      const report = await Report.findByPk(reportId);
      if (!report) {
        throw new Error('Report not found');
      }

      if (report.status !== ReportStatus.PENDING && report.status !== ReportStatus.GENERATING) {
        throw new Error('Report cannot be cancelled');
      }

      await report.update({ status: ReportStatus.CANCELLED });
      return report;
    } catch (error) {
      logger.error(`Failed to cancel report ${reportId}:`, error);
      throw error;
    }
  }

  async retryReport(reportId: string): Promise<Report> {
    try {
      const report = await Report.findByPk(reportId);
      if (!report) {
        throw new Error('Report not found');
      }

      if (report.status !== ReportStatus.FAILED) {
        throw new Error('Only failed reports can be retried');
      }

      await report.update({
        status: ReportStatus.PENDING,
        errorMessage: null,
        completedAt: null,
        filePath: null,
        fileSize: null,
        downloadUrl: null,
      });

      // Start report generation asynchronously
      this.generateReportAsync(report.id);

      return report;
    } catch (error) {
      logger.error(`Failed to retry report ${reportId}:`, error);
      throw error;
    }
  }

  async getReportFile(reportId: string): Promise<{ filePath: string; fileName: string }> {
    try {
      const report = await Report.findByPk(reportId);
      if (!report) {
        throw new Error('Report not found');
      }

      if (report.status !== ReportStatus.COMPLETED || !report.filePath) {
        throw new Error('Report file not available');
      }

      const fileName = `${report.title.replace(/[^a-zA-Z0-9]/g, '_')}.${report.format}`;
      
      return {
        filePath: report.filePath,
        fileName,
      };
    } catch (error) {
      logger.error(`Failed to get report file ${reportId}:`, error);
      throw error;
    }
  }

  async getReportStats(): Promise<any> {
    try {
      const [
        totalReports,
        pendingReports,
        completedReports,
        failedReports,
        recentReports,
      ] = await Promise.all([
        Report.count(),
        Report.count({ where: { status: ReportStatus.PENDING } }),
        Report.count({ where: { status: ReportStatus.COMPLETED } }),
        Report.count({ where: { status: ReportStatus.FAILED } }),
        Report.count({
          where: {
            generatedAt: {
              [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
            },
          },
        }),
      ]);

      return {
        totalReports,
        pendingReports,
        completedReports,
        failedReports,
        recentReports,
      };
    } catch (error) {
      logger.error('Failed to get report stats:', error);
      throw error;
    }
  }

  private async generateReportAsync(reportId: string): Promise<void> {
    try {
      // Use setTimeout to make it truly async
      setTimeout(async () => {
        try {
          await this.reportGenerationService.generateReport(reportId);
        } catch (error) {
          logger.error(`Async report generation failed for ${reportId}:`, error);
        }
      }, 100);
    } catch (error) {
      logger.error(`Failed to start async report generation for ${reportId}:`, error);
    }
  }
}

export default ReportService;