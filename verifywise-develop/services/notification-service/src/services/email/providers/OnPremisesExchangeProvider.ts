import nodemailer, { Transporter } from 'nodemailer';
import { EmailProvider, EmailOptions, EmailResult, OnPremisesExchangeConfig } from '../../../types/email';

export class OnPremisesExchangeProvider implements EmailProvider {
  private transporter: Transporter;
  private config: OnPremisesExchangeConfig;

  constructor(config: OnPremisesExchangeConfig) {
    this.config = config;
    this.transporter = nodemailer.createTransporter({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth: {
        user: config.domain ? `${config.domain}\\${config.auth.user}` : config.auth.user,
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
          name: error.name || 'OnPremisesExchangeError',
          message: error.message || 'Failed to send email via On-Premises Exchange',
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
    return 'On-Premises Exchange';
  }
}
