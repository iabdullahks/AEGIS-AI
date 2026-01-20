import axios from 'axios';
import { EmailProvider, EmailOptions, EmailResult } from '../../../types/email';

export class ResendProvider implements EmailProvider {
  private apiKey: string;
  private apiUrl = 'https://api.resend.com/emails';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async sendEmail(options: EmailOptions): Promise<EmailResult> {
    try {
      const response = await axios.post(
        this.apiUrl,
        {
          from: options.from,
          to: options.to,
          subject: options.subject,
          html: options.html,
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      return {
        success: true,
        messageId: response.data.id,
      };
    } catch (error: any) {
      return {
        success: false,
        error: {
          name: error.response?.data?.name || 'ResendError',
          message: error.response?.data?.message || error.message || 'Failed to send email via Resend',
        },
      };
    }
  }

  async validateConfig(): Promise<boolean> {
    try {
      // Test API key by making a simple request
      await axios.get('https://api.resend.com/domains', {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
        },
      });
      return true;
    } catch (error) {
      return false;
    }
  }

  getProviderName(): string {
    return 'Resend';
  }
}
