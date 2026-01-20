import nodemailer, { Transporter } from 'nodemailer';
import { EmailProvider, EmailOptions, EmailResult, SMTPConfig } from '../../../types/email';

export class SMTPProvider implements EmailProvider {
  private transporter: Transporter;
  private config: SMTPConfig;

  constructor(config: SMTPConfig) {
    this.config = config;
    this.transporter = nodemailer.createTransporter({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.auth.user,
        pass: config.auth.pass,
      },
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
          name: error.name || 'SMTPError',
          message: error.message || 'Failed to send email via SMTP',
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
    return 'SMTP';
  }
}
