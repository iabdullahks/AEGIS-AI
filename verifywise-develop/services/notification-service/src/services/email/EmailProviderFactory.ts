import {
  EmailProvider,
  EmailProviderType,
  SMTPConfig,
  ExchangeOnlineConfig,
  OnPremisesExchangeConfig,
  AmazonSESConfig
} from '../../types/email';
import { ResendProvider } from './providers/ResendProvider';
import { SMTPProvider } from './providers/SMTPProvider';
import { ExchangeOnlineProvider } from './providers/ExchangeOnlineProvider';
import { OnPremisesExchangeProvider } from './providers/OnPremisesExchangeProvider';
import { AmazonSESProvider } from './providers/AmazonSESProvider';
import { config } from '../../config';

export class EmailProviderFactory {
  static createProvider(providerType: EmailProviderType): EmailProvider {
    switch (providerType) {
      case 'resend':
        return EmailProviderFactory.createResendProvider();
      case 'smtp':
        return EmailProviderFactory.createSMTPProvider();
      case 'exchange-online':
        return EmailProviderFactory.createExchangeOnlineProvider();
      case 'exchange-onprem':
        return EmailProviderFactory.createOnPremisesExchangeProvider();
      case 'amazon-ses':
        return EmailProviderFactory.createAmazonSESProvider();
      default:
        throw new Error(`Unsupported email provider: ${providerType}`);
    }
  }

  private static createResendProvider(): EmailProvider {
    const apiKey = config.email.resend.apiKey;
    if (!apiKey) {
      throw new Error('RESEND_API_KEY environment variable is required for Resend provider');
    }
    return new ResendProvider(apiKey);
  }

  private static createSMTPProvider(): EmailProvider {
    const smtpConfig = config.email.smtp;

    if (!smtpConfig.host || !smtpConfig.port || !smtpConfig.user || !smtpConfig.password) {
      throw new Error('SMTP configuration incomplete. Required: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD');
    }

    const smtpProviderConfig: SMTPConfig = {
      host: smtpConfig.host,
      port: smtpConfig.port,
      secure: smtpConfig.secure,
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.password,
      },
    };

    return new SMTPProvider(smtpProviderConfig);
  }

  private static createExchangeOnlineProvider(): EmailProvider {
    const user = process.env.EXCHANGE_ONLINE_USER;
    const pass = process.env.EXCHANGE_ONLINE_PASS;
    const tenantId = process.env.EXCHANGE_ONLINE_TENANT_ID;

    if (!user || !pass) {
      throw new Error('Exchange Online configuration incomplete. Required: EXCHANGE_ONLINE_USER, EXCHANGE_ONLINE_PASS');
    }

    const exchangeConfig: ExchangeOnlineConfig = {
      user,
      pass,
      tenantId,
    };

    return new ExchangeOnlineProvider(exchangeConfig);
  }

  private static createOnPremisesExchangeProvider(): EmailProvider {
    const host = process.env.EXCHANGE_ONPREM_HOST;
    const port = process.env.EXCHANGE_ONPREM_PORT;
    const user = process.env.EXCHANGE_ONPREM_USER;
    const pass = process.env.EXCHANGE_ONPREM_PASS;
    const domain = process.env.EXCHANGE_ONPREM_DOMAIN;
    const secure = process.env.EXCHANGE_ONPREM_SECURE === 'true';

    if (!host || !port || !user || !pass) {
      throw new Error('On-Premises Exchange configuration incomplete. Required: EXCHANGE_ONPREM_HOST, EXCHANGE_ONPREM_PORT, EXCHANGE_ONPREM_USER, EXCHANGE_ONPREM_PASS');
    }

    const exchangeConfig: OnPremisesExchangeConfig = {
      host,
      port: parseInt(port, 10),
      secure,
      domain,
      auth: {
        user,
        pass,
      },
    };

    return new OnPremisesExchangeProvider(exchangeConfig);
  }

  private static createAmazonSESProvider(): EmailProvider {
    const region = config.email.aws.region;
    const accessKeyId = config.email.aws.accessKeyId;
    const secretAccessKey = config.email.aws.secretAccessKey;

    if (!region || !accessKeyId || !secretAccessKey) {
      throw new Error('Amazon SES configuration incomplete. Required: AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY');
    }

    const sesConfig: AmazonSESConfig = {
      region,
      accessKeyId,
      secretAccessKey,
    };

    return new AmazonSESProvider(sesConfig);
  }

  static getProviderType(): EmailProviderType {
    const providerType = config.email.provider as EmailProviderType;
    const validProviders = ['resend', 'smtp', 'exchange-online', 'exchange-onprem', 'amazon-ses'];

    if (!providerType || !validProviders.includes(providerType)) {
      console.warn('EMAIL_PROVIDER not set or invalid, defaulting to "smtp"');
      return 'smtp';
    }
    return providerType;
  }
}
