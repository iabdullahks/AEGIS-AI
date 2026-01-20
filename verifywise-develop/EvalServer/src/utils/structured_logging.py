"""
Structured Logging for EvalServer
Provides JSON-formatted structured logging with trace context
"""
import os
import sys
import logging
import json
from datetime import datetime
from typing import Any, Dict, Optional
from .tracing import get_trace_context


class StructuredFormatter(logging.Formatter):
    """Custom formatter for structured JSON logging"""
    
    def format(self, record: logging.LogRecord) -> str:
        """Format log record as JSON"""
        # Base log entry
        log_entry: Dict[str, Any] = {
            'timestamp': datetime.utcnow().isoformat(),
            'level': record.levelname,
            'logger': record.name,
            'message': record.getMessage(),
            'service': os.getenv('SERVICE_NAME', 'evaluation-service'),
            'environment': os.getenv('NODE_ENV', 'development'),
        }
        
        # Add trace context if available
        trace_context = get_trace_context()
        if trace_context:
            log_entry.update({
                'correlationId': trace_context.correlation_id,
                'spanId': trace_context.span_id,
                'traceId': trace_context.trace_id,
                'parentSpanId': trace_context.parent_span_id,
            })
        
        # Add extra fields from record
        if hasattr(record, 'correlationId'):
            log_entry['correlationId'] = record.correlationId
        if hasattr(record, 'spanId'):
            log_entry['spanId'] = record.spanId
        if hasattr(record, 'traceId'):
            log_entry['traceId'] = record.traceId
        if hasattr(record, 'parentSpanId'):
            log_entry['parentSpanId'] = record.parentSpanId
        
        # Add any additional extra fields
        for key, value in record.__dict__.items():
            if key not in ['name', 'msg', 'args', 'created', 'filename', 'funcName',
                          'levelname', 'levelno', 'lineno', 'module', 'msecs',
                          'message', 'pathname', 'process', 'processName',
                          'relativeCreated', 'thread', 'threadName', 'exc_info',
                          'exc_text', 'stack_info', 'correlationId', 'spanId',
                          'traceId', 'parentSpanId']:
                log_entry[key] = value
        
        # Add exception info if present
        if record.exc_info:
            log_entry['exception'] = self.formatException(record.exc_info)
        
        # Add stack info if present
        if record.stack_info:
            log_entry['stack'] = self.formatStack(record.stack_info)
        
        return json.dumps(log_entry)


def setup_structured_logging(
    level: str = None,
    enable_json: bool = None
) -> None:
    """
    Setup structured logging for the application
    
    Args:
        level: Log level (DEBUG, INFO, WARNING, ERROR, CRITICAL)
        enable_json: Whether to use JSON formatting (default: True in production)
    """
    # Get configuration from environment
    if level is None:
        level = os.getenv('LOG_LEVEL', 'INFO').upper()
    
    if enable_json is None:
        enable_json = os.getenv('NODE_ENV', 'development') == 'production'
    
    # Get root logger
    root_logger = logging.getLogger()
    root_logger.setLevel(getattr(logging, level))
    
    # Remove existing handlers
    for handler in root_logger.handlers[:]:
        root_logger.removeHandler(handler)
    
    # Create console handler
    console_handler = logging.StreamHandler(sys.stdout)
    console_handler.setLevel(getattr(logging, level))
    
    # Set formatter
    if enable_json:
        formatter = StructuredFormatter()
    else:
        formatter = logging.Formatter(
            '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
        )
    
    console_handler.setFormatter(formatter)
    root_logger.addHandler(console_handler)
    
    # Configure uvicorn loggers
    for logger_name in ['uvicorn', 'uvicorn.access', 'uvicorn.error']:
        logger = logging.getLogger(logger_name)
        logger.handlers = []
        logger.propagate = True
    
    logging.info(
        f"Structured logging configured: level={level}, json={enable_json}"
    )


def get_logger(name: str) -> logging.Logger:
    """Get a logger with the specified name"""
    return logging.getLogger(name)
