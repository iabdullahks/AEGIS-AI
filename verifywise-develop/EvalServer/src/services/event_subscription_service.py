"""
Event Subscription Service for Evaluation Service
Manages event subscriptions and triggers automatic evaluations based on model events
"""

import os
from typing import Any, Dict, Optional
from utils.structured_logging import get_logger
from utils.event_subscriber import event_subscriber
from utils.event_publisher import event_publisher

logger = get_logger(__name__)


class EventSubscriptionService:
    """
    Event Subscription Service
    Handles incoming model events and triggers automatic evaluations
    """
    
    def __init__(self):
        self.auto_evaluation_enabled = os.getenv('AUTO_EVALUATION_ENABLED', 'true').lower() == 'true'
        self.default_test_suite_id = os.getenv('DEFAULT_TEST_SUITE_ID', None)
    
    async def initialize_subscriptions(self) -> None:
        """Initialize all event subscriptions"""
        logger.info('Initializing event subscriptions...')
        
        # Subscribe to model events
        await self.subscribe_to_model_events()
        
        # Start consuming events
        await event_subscriber.start_consuming()
        
        logger.info('Event subscriptions initialized successfully')
    
    async def subscribe_to_model_events(self) -> None:
        """Subscribe to model-related events"""
        # Subscribe to model.registered event
        event_subscriber.subscribe('model.registered', self.handle_model_registered)
        logger.info('Subscribed to model.registered event')
        
        # Subscribe to model.version_created event
        event_subscriber.subscribe('model.version_created', self.handle_model_version_created)
        logger.info('Subscribed to model.version_created event')
    
    async def handle_model_registered(self, event: Dict[str, Any]) -> None:
        """
        Handle model.registered event
        Triggers initial evaluation for newly registered models
        
        Args:
            event: The domain event containing model registration data
        """
        try:
            payload = event.get('payload', {})
            model_id = payload.get('modelId')
            model_name = payload.get('modelName', 'Unknown')
            
            logger.info(
                f'Processing model.registered event for model: {model_name}',
                extra={
                    'eventId': event.get('id'),
                    'modelId': model_id,
                    'correlationId': event.get('correlationId')
                }
            )
            
            if not model_id:
                logger.warning('model.registered event missing modelId, skipping')
                return
            
            # Check if auto-evaluation is enabled
            if not self.auto_evaluation_enabled:
                logger.info(f'Auto-evaluation disabled, skipping evaluation for model {model_id}')
                return
            
            # Trigger initial evaluation
            await self.trigger_evaluation(
                model_id=model_id,
                model_name=model_name,
                trigger_reason='model_registered',
                event_id=event.get('id'),
                correlation_id=event.get('correlationId')
            )
            
            logger.info(f'Successfully triggered initial evaluation for model: {model_id}')
            
        except Exception as error:
            logger.error(
                f'Error handling model.registered event: {error}',
                exc_info=True,
                extra={'eventId': event.get('id')}
            )
            raise
    
    async def handle_model_version_created(self, event: Dict[str, Any]) -> None:
        """
        Handle model.version_created event
        Triggers evaluation for new model versions
        
        Args:
            event: The domain event containing model version data
        """
        try:
            payload = event.get('payload', {})
            model_id = payload.get('modelId')
            version = payload.get('version', 'Unknown')
            version_id = payload.get('versionId')
            
            logger.info(
                f'Processing model.version_created event for model: {model_id}, version: {version}',
                extra={
                    'eventId': event.get('id'),
                    'modelId': model_id,
                    'version': version,
                    'correlationId': event.get('correlationId')
                }
            )
            
            if not model_id:
                logger.warning('model.version_created event missing modelId, skipping')
                return
            
            # Check if auto-evaluation is enabled
            if not self.auto_evaluation_enabled:
                logger.info(f'Auto-evaluation disabled, skipping evaluation for model {model_id} version {version}')
                return
            
            # Trigger version evaluation
            await self.trigger_evaluation(
                model_id=model_id,
                version=version,
                version_id=version_id,
                trigger_reason='model_version_created',
                event_id=event.get('id'),
                correlation_id=event.get('correlationId')
            )
            
            logger.info(f'Successfully triggered evaluation for model {model_id} version {version}')
            
        except Exception as error:
            logger.error(
                f'Error handling model.version_created event: {error}',
                exc_info=True,
                extra={'eventId': event.get('id')}
            )
            raise
    
    async def trigger_evaluation(
        self,
        model_id: str,
        model_name: Optional[str] = None,
        version: Optional[str] = None,
        version_id: Optional[str] = None,
        trigger_reason: str = 'manual',
        event_id: Optional[str] = None,
        correlation_id: Optional[str] = None
    ) -> None:
        """
        Trigger an automatic evaluation for a model
        
        Args:
            model_id: The ID of the model to evaluate
            model_name: Optional name of the model
            version: Optional version string
            version_id: Optional version ID
            trigger_reason: Reason for triggering the evaluation
            event_id: ID of the triggering event
            correlation_id: Correlation ID for tracing
        """
        try:
            logger.info(
                f'Triggering automatic evaluation for model {model_id}',
                extra={
                    'modelId': model_id,
                    'version': version,
                    'triggerReason': trigger_reason,
                    'correlationId': correlation_id
                }
            )
            
            # TODO: Implement actual evaluation triggering logic
            # This would typically:
            # 1. Create an evaluation record in the database
            # 2. Queue the evaluation job
            # 3. Publish evaluation.started event
            
            # For now, we'll just publish an evaluation.started event
            # to demonstrate the integration
            
            evaluation_id = f'eval-{model_id}-{version or "initial"}'
            
            # Publish evaluation.started event
            await event_publisher.publish(
                event_type='evaluation.started',
                payload={
                    'evaluationId': evaluation_id,
                    'modelId': model_id,
                    'modelName': model_name,
                    'version': version,
                    'versionId': version_id,
                    'triggerReason': trigger_reason,
                    'testSuiteId': self.default_test_suite_id,
                    'status': 'queued'
                },
                metadata={
                    'correlationId': correlation_id,
                    'triggeringEventId': event_id
                }
            )
            
            logger.info(
                f'Evaluation queued successfully: {evaluation_id}',
                extra={
                    'evaluationId': evaluation_id,
                    'modelId': model_id,
                    'correlationId': correlation_id
                }
            )
            
            # TODO: In a real implementation, you would:
            # 1. Validate the model exists and is accessible
            # 2. Select appropriate test suite(s) based on model type
            # 3. Create evaluation job in database
            # 4. Queue the evaluation for execution
            # 5. Handle evaluation execution asynchronously
            # 6. Publish evaluation.completed or evaluation.failed events
            
        except Exception as error:
            logger.error(
                f'Error triggering evaluation for model {model_id}: {error}',
                exc_info=True,
                extra={
                    'modelId': model_id,
                    'correlationId': correlation_id
                }
            )
            
            # Publish evaluation.failed event
            try:
                await event_publisher.publish(
                    event_type='evaluation.failed',
                    payload={
                        'modelId': model_id,
                        'version': version,
                        'error': str(error),
                        'triggerReason': trigger_reason
                    },
                    metadata={
                        'correlationId': correlation_id,
                        'triggeringEventId': event_id
                    }
                )
            except Exception as publish_error:
                logger.error(f'Failed to publish evaluation.failed event: {publish_error}')
            
            raise


# Export singleton instance
event_subscription_service = EventSubscriptionService()
