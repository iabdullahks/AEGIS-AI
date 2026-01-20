import nodemailer, { Transporter } from 'nodemailer';
import { EmailProvider, EmailOptions, EmailResult, ExchangeOnlineConfig } from '../../../types/email';

export class ExchangeOnlineProvider implements EmailProvider {
  private transporter: Transporter;
  private config: ExchangeOnlineConfig;

  constructor(config: ExchangeOnlineConfig) {
    this.config = config;
    this.transporter = nodemailer.createTransporter({
      host: 'smtp.office365.com',
      port: 587,
      secure: false,
      auth: {
        user: config.user,
        pass: config.pass,
      },
      tls: {
        ciphers: 'SSLv3',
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
          name: error.name || 'ExchangeOnlineError',
          message: error.message || 'Failed to send email via Exchange Online',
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
    return 'Exchange Online';
  }
}
