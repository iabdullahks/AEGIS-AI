import { initNotificationModel, Notification } from './Notification';
import { initIntegrationModel, Integration } from './Integration';
import { initWebhookModel, Webhook } from './Webhook';
import { initAutomationRuleModel, AutomationRule } from './AutomationRule';

export const initModels = () => {
  // Initialize all models
  initNotificationModel();
  initIntegrationModel();
  initWebhookModel();
  initAutomationRuleModel();

  // Define associations if needed
  // Example: Notification.belongsTo(Integration);
};

export { Notification, Integration, Webhook, AutomationRule };

export * from './Notification';
export * from './Integration';
export * from './Webhook';
export * from './AutomationRule';
