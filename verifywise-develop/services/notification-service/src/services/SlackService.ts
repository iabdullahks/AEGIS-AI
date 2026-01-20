import { WebClient, ChatPostMessageArguments, WebAPICallResult } from '@slack/web-api';
import { logger } from '../utils/logger';
import { config } from '../config';

export interface SlackMessage {
  channel: string;
  text: string;
  blocks?: any[];
  attachments?: any[];
  thread_ts?: string;
}

export interface SlackMessageResult {
  success: boolean;
  ts?: string;
  channel?: string;
  error?: {
    name: string;
    message: string;
  };
}

export class SlackService {
  private client: WebClient | null = null;

  /**
   * Initialize Slack client
   */
  private initializeClient(): WebClient {
    if (!this.client) {
      const botToken = config.slack.botToken;
      if (!botToken) {
        throw new Error('SLACK_BOT_TOKEN is not configured');
      }
      this.client = new WebClient(botToken);
      logger.info('Slack client initialized');
    }
    return this.client;
  }

  /**
   * Send a message to a Slack channel
   */
  async sendMessage(message: SlackMessage): Promise<SlackMessageResult> {
    try {
      const client = this.initializeClient();

      const args: ChatPostMessageArguments = {
        channel: message.channel,
        text: message.text,
      };

      if (message.blocks) {
        args.blocks = message.blocks;
      }

      if (message.attachments) {
        args.attachments = message.attachments;
      }

      if (message.thread_ts) {
        args.thread_ts = message.thread_ts;
      }

      const result = await client.chat.postMessage(args);

      if (result.ok) {
        logger.info(`Slack message sent successfully to ${message.channel}`, {
          ts: result.ts,
        });

        return {
          success: true,
          ts: result.ts as string,
          channel: result.channel as string,
        };
      } else {
        logger.error(`Failed to send Slack message to ${message.channel}`, {
          error: result.error,
        });

        return {
          success: false,
          error: {
            name: 'SlackAPIError',
            message: result.error || 'Unknown error',
          },
        };
      }
    } catch (error: any) {
      logger.error('Error sending Slack message:', error);

      return {
        success: false,
        error: {
          name: error.name || 'SlackError',
          message: error.message || 'Failed to send Slack message',
        },
      };
    }
  }

  /**
   * Send a formatted message with blocks
   */
  async sendFormattedMessage(
    channel: string,
    text: string,
    blocks: any[]
  ): Promise<SlackMessageResult> {
    return this.sendMessage({
      channel,
      text,
      blocks,
    });
  }

  /**
   * Send a simple text message
   */
  async sendTextMessage(channel: string, text: string): Promise<SlackMessageResult> {
    return this.sendMessage({
      channel,
      text,
    });
  }

  /**
   * Send a message with attachments
   */
  async sendMessageWithAttachments(
    channel: string,
    text: string,
    attachments: any[]
  ): Promise<SlackMessageResult> {
    return this.sendMessage({
      channel,
      text,
      attachments,
    });
  }

  /**
   * Send a threaded reply
   */
  async sendThreadedReply(
    channel: string,
    text: string,
    threadTs: string
  ): Promise<SlackMessageResult> {
    return this.sendMessage({
      channel,
      text,
      thread_ts: threadTs,
    });
  }

  /**
   * Get channel information
   */
  async getChannelInfo(channelId: string): Promise<any> {
    try {
      const client = this.initializeClient();
      const result = await client.conversations.info({ channel: channelId });

      if (result.ok) {
        return result.channel;
      } else {
        throw new Error(result.error || 'Failed to get channel info');
      }
    } catch (error: any) {
      logger.error('Error getting Slack channel info:', error);
      throw error;
    }
  }

  /**
   * List channels
   */
  async listChannels(): Promise<any[]> {
    try {
      const client = this.initializeClient();
      const result = await client.conversations.list({
        types: 'public_channel,private_channel',
      });

      if (result.ok && result.channels) {
        return result.channels;
      } else {
        throw new Error(result.error || 'Failed to list channels');
      }
    } catch (error: any) {
      logger.error('Error listing Slack channels:', error);
      throw error;
    }
  }

  /**
   * Validate Slack configuration
   */
  async validateConfig(): Promise<boolean> {
    try {
      const client = this.initializeClient();
      const result = await client.auth.test();
      return result.ok === true;
    } catch (error) {
      logger.error('Slack configuration validation failed:', error);
      return false;
    }
  }

  /**
   * Create a notification block for Slack
   */
  createNotificationBlock(title: string, message: string, fields?: { title: string; value: string }[]): any[] {
    const blocks: any[] = [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: title,
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: message,
        },
      },
    ];

    if (fields && fields.length > 0) {
      blocks.push({
        type: 'section',
        fields: fields.map((field) => ({
          type: 'mrkdwn',
          text: `*${field.title}:*\n${field.value}`,
        })),
      });
    }

    blocks.push({
      type: 'divider',
    });

    return blocks;
  }

  /**
   * Create an alert block for Slack
   */
  createAlertBlock(
    severity: 'info' | 'warning' | 'error' | 'success',
    title: string,
    message: string
  ): any[] {
    const emoji = {
      info: ':information_source:',
      warning: ':warning:',
      error: ':x:',
      success: ':white_check_mark:',
    };

    return [
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `${emoji[severity]} *${title}*\n${message}`,
        },
      },
    ];
  }
}

// Export singleton instance
export const slackService = new SlackService();
