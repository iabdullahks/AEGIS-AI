import fs from 'fs/promises';
import path from 'path';
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx';
import puppeteer from 'puppeteer';
import { Report, ReportTemplate } from '../models';
import {
  ReportType,
  ReportFormat,
  ReportStatus,
  ReportParameters,
} from '../types/reporting';
import { DashboardService } from './DashboardService';
import logger from '../utils/logger';
import { config } from '../config';

export interface ReportData {
  title: string;
  generatedAt: Date;
  generatedBy: string;
  data: Record<string, any>;
  parameters: ReportParameters;
}

export class ReportGenerationService {
  private dashboardService: DashboardService;
  private reportsDir: string;

  constructor() {
    this.dashboardService = new DashboardService();
    this.reportsDir = path.join(process.cwd(), 'reports');
    this.ensureReportsDirectory();
  }

  async generateReport(reportId: string): Promise<void> {
    const report = await Report.findByPk(reportId);
    if (!report) {
      throw new Error('Report not found');
    }

    try {
      // Update status to generating
      await report.update({ status: ReportStatus.GENERATING });

      logger.info(`Generating report: ${report.title} (${report.format})`);

      // Collect data for the report
      const reportData = await this.collectReportData(report);

      // Generate the report file
      const filePath = await this.generateReportFile(report, reportData);

      // Get file stats
      const stats = await fs.stat(filePath);

      // Update report with completion details
      await report.update({
        status: ReportStatus.COMPLETED,
        completedAt: new Date(),
        filePath,
        fileSize: stats.size,
        downloadUrl: `/api/reports/${report.id}/download`,
      });

      logger.info(`Report generated successfully: ${filePath}`);
    } catch (error) {
      logger.error(`Failed to generate report ${reportId}:`, error);
      
      await report.update({
        status: ReportStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : 'Unknown error',
      });

      throw error;
    }
  }

  async generatePDF(reportData: ReportData, template?: ReportTemplate): Promise<string> {
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    try {
      const page = await browser.newPage();
      
      // Generate HTML content
      const htmlContent = await this.generateHTMLContent(reportData, template);
      
      await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

      // Generate PDF
      const fileName = `${reportData.title.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.pdf`;
      const filePath = path.join(this.reportsDir, fileName);

      await page.pdf({
        path: filePath,
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '20mm',
          bottom: '20mm',
          left: '20mm',
        },
      });

      return filePath;
    } finally {
      await browser.close();
    }
  }

  async generateDOCX(reportData: ReportData, template?: ReportTemplate): Promise<string> {
    const doc = new Document({
      sections: [
        {
          properties: {},
          children: [
            new Paragraph({
              text: reportData.title,
              heading: HeadingLevel.TITLE,
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `Generated on: ${reportData.generatedAt.toLocaleDateString()}`,
                  italics: true,
                }),
              ],
            }),
            new Paragraph({
              text: '',
            }),
            ...this.generateDOCXContent(reportData, template),
          ],
        },
      ],
    });

    const fileName = `${reportData.title.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.docx`;
    const filePath = path.join(this.reportsDir, fileName);

    const buffer = await Packer.toBuffer(doc);
    await fs.writeFile(filePath, buffer);

    return filePath;
  }

  async generateJSON(reportData: ReportData): Promise<string> {
    const fileName = `${reportData.title.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.json`;
    const filePath = path.join(this.reportsDir, fileName);

    const jsonContent = JSON.stringify(reportData, null, 2);
    await fs.writeFile(filePath, jsonContent, 'utf8');

    return filePath;
  }

  async generateCSV(reportData: ReportData): Promise<string> {
    const fileName = `${reportData.title.replace(/[^a-zA-Z0-9]/g, '_')}_${Date.now()}.csv`;
    const filePath = path.join(this.reportsDir, fileName);

    // Convert data to CSV format
    const csvContent = this.convertToCSV(reportData.data);
    await fs.writeFile(filePath, csvContent, 'utf8');

    return filePath;
  }

  private async collectReportData(report: Report): Promise<ReportData> {
    const data: Record<string, any> = {};

    switch (report.type) {
      case ReportType.EXECUTIVE_SUMMARY:
        data.executive = await this.dashboardService.getExecutiveDashboard();
        break;

      case ReportType.OPERATIONAL_REPORT:
        data.operational = await this.dashboardService.getOperationalDashboard();
        break;

      case ReportType.COMPLIANCE_REPORT:
        data.compliance = await this.collectComplianceData(report.parameters);
        break;

      case ReportType.RISK_ASSESSMENT:
        data.risks = await this.collectRiskData(report.parameters);
        break;

      case ReportType.MODEL_PERFORMANCE:
        data.models = await this.collectModelData(report.parameters);
        break;

      case ReportType.AUDIT_REPORT:
        data.audit = await this.collectAuditData(report.parameters);
        break;

      case ReportType.CUSTOM:
        data.custom = await this.collectCustomData(report.parameters);
        break;

      default:
        throw new Error(`Unsupported report type: ${report.type}`);
    }

    return {
      title: report.title,
      generatedAt: new Date(),
      generatedBy: report.generatedBy,
      data,
      parameters: report.parameters,
    };
  }

  private async generateReportFile(report: Report, reportData: ReportData): Promise<string> {
    const template = report.templateId 
      ? await ReportTemplate.findByPk(report.templateId)
      : undefined;

    switch (report.format) {
      case ReportFormat.PDF:
        return this.generatePDF(reportData, template);

      case ReportFormat.DOCX:
        return this.generateDOCX(reportData, template);

      case ReportFormat.JSON:
        return this.generateJSON(reportData);

      case ReportFormat.CSV:
        return this.generateCSV(reportData);

      default:
        throw new Error(`Unsupported report format: ${report.format}`);
    }
  }

  private async generateHTMLContent(reportData: ReportData, template?: ReportTemplate): Promise<string> {
    if (template) {
      return this.processTemplate(template.template, reportData);
    }

    // Default HTML template
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${reportData.title}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; }
          h1 { color: #333; border-bottom: 2px solid #333; }
          h2 { color: #666; margin-top: 30px; }
          .meta { color: #888; font-style: italic; margin-bottom: 30px; }
          .data-section { margin: 20px 0; }
          table { border-collapse: collapse; width: 100%; margin: 20px 0; }
          th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
          th { background-color: #f2f2f2; }
        </style>
      </head>
      <body>
        <h1>${reportData.title}</h1>
        <div class="meta">Generated on: ${reportData.generatedAt.toLocaleDateString()}</div>
        ${this.generateHTMLDataSections(reportData.data)}
      </body>
      </html>
    `;
  }

  private generateDOCXContent(reportData: ReportData, template?: ReportTemplate): Paragraph[] {
    const paragraphs: Paragraph[] = [];

    // Add data sections
    Object.entries(reportData.data).forEach(([section, data]) => {
      paragraphs.push(
        new Paragraph({
          text: section.charAt(0).toUpperCase() + section.slice(1),
          heading: HeadingLevel.HEADING_1,
        })
      );

      if (typeof data === 'object' && data !== null) {
        Object.entries(data).forEach(([key, value]) => {
          paragraphs.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: `${key}: `,
                  bold: true,
                }),
                new TextRun({
                  text: String(value),
                }),
              ],
            })
          );
        });
      } else {
        paragraphs.push(
          new Paragraph({
            text: String(data),
          })
        );
      }

      paragraphs.push(new Paragraph({ text: '' })); // Empty line
    });

    return paragraphs;
  }

  private generateHTMLDataSections(data: Record<string, any>): string {
    return Object.entries(data)
      .map(([section, sectionData]) => {
        return `
          <div class="data-section">
            <h2>${section.charAt(0).toUpperCase() + section.slice(1)}</h2>
            ${this.formatDataAsHTML(sectionData)}
          </div>
        `;
      })
      .join('');
  }

  private formatDataAsHTML(data: any): string {
    if (Array.isArray(data)) {
      return `<ul>${data.map(item => `<li>${this.formatDataAsHTML(item)}</li>`).join('')}</ul>`;
    }

    if (typeof data === 'object' && data !== null) {
      const rows = Object.entries(data)
        .map(([key, value]) => `<tr><td><strong>${key}</strong></td><td>${this.formatDataAsHTML(value)}</td></tr>`)
        .join('');
      return `<table>${rows}</table>`;
    }

    return String(data);
  }

  private convertToCSV(data: Record<string, any>): string {
    const rows: string[] = [];
    
    // Add header
    rows.push('Section,Key,Value');

    // Add data rows
    Object.entries(data).forEach(([section, sectionData]) => {
      if (typeof sectionData === 'object' && sectionData !== null) {
        Object.entries(sectionData).forEach(([key, value]) => {
          rows.push(`"${section}","${key}","${String(value).replace(/"/g, '""')}"`);
        });
      } else {
        rows.push(`"${section}","","${String(sectionData).replace(/"/g, '""')}"`);
      }
    });

    return rows.join('\n');
  }

  private processTemplate(template: string, data: ReportData): string {
    let processed = template;

    // Replace template variables
    processed = processed.replace(/\{\{title\}\}/g, data.title);
    processed = processed.replace(/\{\{generatedAt\}\}/g, data.generatedAt.toLocaleDateString());
    processed = processed.replace(/\{\{generatedBy\}\}/g, data.generatedBy);

    // Replace data variables
    Object.entries(data.data).forEach(([key, value]) => {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      processed = processed.replace(regex, JSON.stringify(value, null, 2));
    });

    return processed;
  }

  private async collectComplianceData(parameters: ReportParameters): Promise<any> {
    // Collect compliance-specific data
    // This would integrate with the project service to get assessment data
    return {
      assessments: [],
      complianceScore: 0,
      frameworks: [],
    };
  }

  private async collectRiskData(parameters: ReportParameters): Promise<any> {
    // Collect risk-specific data
    // This would integrate with the risk service
    return {
      risks: [],
      riskScore: 0,
      mitigations: [],
    };
  }

  private async collectModelData(parameters: ReportParameters): Promise<any> {
    // Collect model-specific data
    // This would integrate with the model service
    return {
      models: [],
      performance: {},
      evaluations: [],
    };
  }

  private async collectAuditData(parameters: ReportParameters): Promise<any> {
    // Collect audit-specific data
    // This would integrate with activity logs
    return {
      activities: [],
      changes: [],
      users: [],
    };
  }

  private async collectCustomData(parameters: ReportParameters): Promise<any> {
    // Collect custom data based on parameters
    return parameters.customFields || {};
  }

  private async ensureReportsDirectory(): Promise<void> {
    try {
      await fs.access(this.reportsDir);
    } catch {
      await fs.mkdir(this.reportsDir, { recursive: true });
    }
  }
}

export default ReportGenerationService;