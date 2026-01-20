import nodemailer, { Transporter } from 'nodemailer';
import aws from '@aws-sdk/client-ses';
import { EmailProvider, EmailOptions, EmailResult, AmazonSESConfig } from '../../../types/email';

export class AmazonSESProvider implements EmailProvider {
  private transporter: Transporter;
  private config: AmazonSESConfig;

  constructor(config: AmazonSESConfig) {
    this.config = config;

    const ses = new aws.SES({
      apiVersion: config.apiVersion || '2010-12-01',
      region: config.region,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });

    this.transporter = nodemailer.createTransporter({
      SES: { ses, aws },
    });
  }

  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    try {
      const info = await this.transporter.sendMail({
        from: options.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        attachments: options.attachments,
      });

      return {
        success: true,
        messageId: info.messageId,
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          name: error.name || 'SESError',
          message: error.message || 'Failed to send email via Amazon SES',
        },
      };
    }
  }

  async validateConfig(): Promise<boolean> {
    try {
      await this.transporter.verify();
      return true;
    } catch (error) {
      return false;
    }
  }

  getProviderName(): string {
    return 'Amazon SES';
  }
}
