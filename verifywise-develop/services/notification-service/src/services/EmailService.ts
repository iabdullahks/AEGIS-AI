import { EmailProviderFactory } from './email/EmailProviderFactory';
import {
  EmailProvider,
  EmailOptions,
  EmailResult,
  validateEmailOptions,
  RefreshableCredentials,
} from '../types/email';
import { logger } from '../utils/logger';
import { config } from '../config';

export class EmailService {
  private emailProvider: EmailProvider | null = null;

  /**
   * Initialize email provider based on configuration
   */
  private initializeEmailProvider(): EmailProvider {
    if (!this.emailProvider) {
      const providerType = EmailProviderFactory.getProviderType();
      this.emailProvider = EmailProviderFactory.createProvider(providerType);
      logger.info(`Email service initialized with ${this.emailProvider.getProviderName()} provider`);
    }
    return this.emailProvider;
  }

  /**
   * Check if the current provider supports credential rotation and refresh if needed
   */
  private async refreshCredentialsIfNeeded(provider: EmailProvider): Promise<void> {
    if ('refreshCredentials' in provider && 'needsCredentialRefresh' in provider) {
      const refreshableProvider = provider as EmailProvider & RefreshableCredentials;

      if (refreshableProvider.needsCredentialRefresh()) {
        logger.info(`Refreshing credentials for provider: ${provider.getProviderName()}`);
        await refreshableProvider.refreshCredentials();
      }
    }
  }

  /**
   * Send an email
   */
  async sendEmail(
    to: string,
    subject: string,
    html: string,
    from?: string
  ): Promise<EmailResult> {
    const provider = this.initializeEmailProvider();
    await this.refreshCredentialsIfNeeded(provider);

    const emailOptions: EmailOptions = {
      to,
      subject,
      html,
      from: from || config.email.from,
    };

    // Validate email options to prevent security issues
    validateEmailOptions(emailOptions);

    // Send email using the configured provider
    const result = await provider.sendEmail(emailOptions);

    if (result.success) {
      logger.info(`Email sent successfully to ${to}`, { messageId: result.messageId });
    } else {
      logger.error(`Failed to send email to ${to}`, { error: result.error });
    }

    return result;
  }

  /**
   * Send email with attachments
   */
  async sendEmailWithAttachments(
    to: string,
    subject: string,
    html: string,
    attachments: EmailOptions['attachments'],
    from?: string
  ): Promise<EmailResult> {
    const provider = this.initializeEmailProvider();
    await this.refreshCredentialsIfNeeded(provider);

    const emailOptions: EmailOptions = {
      to,
      subject,
      html,
      from: from || config.email.from,
      attachments,
    };

    // Validate email options to prevent security issues
    validateEmailOptions(emailOptions);

    // Send email using the configured provider
    const result = await provider.sendEmail(emailOptions);

    if (result.success) {
      logger.info(`Email with attachments sent successfully to ${to}`, { messageId: result.messageId });
    } else {
      logger.error(`Failed to send email with attachments to ${to}`, { error: result.error });
    }

    return result;
  }

  /**
   * Send bulk emails
   */
  async sendBulkEmails(
    recipients: string[],
    subject: string,
    html: string,
    from?: string
  ): Promise<{ sent: number; failed: number; results: EmailResult[] }> {
    const results: EmailResult[] = [];
    let sent = 0;
    let failed = 0;

    for (const recipient of recipients) {
      const result = await this.sendEmail(recipient, subject, html, from);
      results.push(result);

      if (result.success) {
        sent++;
      } else {
        failed++;
      }
    }

    logger.info(`Bulk email completed: ${sent} sent, ${failed} failed`);

    return { sent, failed, results };
  }

  /**
   * Validate email provider configuration
   */
  async validateProvider(): Promise<boolean> {
    const provider = this.initializeEmailProvider();
    return await provider.validateConfig();
  }

  /**
   * Get current provider name
   */
  getProviderName(): string {
    const provider = this.initializeEmailProvider();
    return provider.getProviderName();
  }

  /**
   * Force refresh credentials for the current email provider
   */
  async refreshProviderCredentials(): Promise<boolean> {
    try {
      const provider = this.initializeEmailProvider();

      if ('refreshCredentials' in provider) {
        const refreshableProvider = provider as EmailProvider & RefreshableCredentials;
        await refreshableProvider.refreshCredentials();
        logger.info(`Credentials refreshed successfully for ${provider.getProviderName()}`);
        return true;
      } else {
        logger.info(`Provider ${provider.getProviderName()} does not support credential rotation`);
        return false;
      }
    } catch (error) {
      logger.error('Failed to refresh email provider credentials:', error);
      throw error;
    }
  }

  /**
   * Get credential refresh status for the current provider
   */
  getCredentialRefreshStatus(): {
    supportsRefresh: boolean;
    needsRefresh: boolean;
    timeSinceLastRefresh?: number;
    providerName: string;
  } {
    const provider = this.initializeEmailProvider();

    if ('needsCredentialRefresh' in provider && 'getTimeSinceLastRefresh' in provider) {
      const refreshableProvider = provider as EmailProvider & RefreshableCredentials;
      return {
        supportsRefresh: true,
        needsRefresh: refreshableProvider.needsCredentialRefresh(),
        timeSinceLastRefresh: refreshableProvider.getTimeSinceLastRefresh(),
        providerName: provider.getProviderName(),
      };
    }

    return {
      supportsRefresh: false,
      needsRefresh: false,
      providerName: provider.getProviderName(),
    };
  }
}

// Export singleton instance
export const emailService = new EmailService();
