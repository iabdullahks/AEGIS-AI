"""
Distributed Tracing for EvalServer
Handles correlation IDs and distributed tracing across microservices
"""
import uuid
import logging
from datetime import datetime
from typing import Optional, Dict, Any
from contextvars import ContextVar
from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

logger = logging.getLogger(__name__)

# Context variable to store trace context
trace_context_var: ContextVar[Optional[Dict[str, Any]]] = ContextVar(
    'trace_context', default=None
)


class TraceContext:
    """Trace context for distributed tracing"""
    
    def __init__(
        self,
        correlation_id: str,
        span_id: str,
        service_name: str,
        parent_span_id: Optional[str] = None,
        trace_id: Optional[str] = None
    ):
        self.correlation_id = correlation_id
        self.span_id = span_id
        self.parent_span_id = parent_span_id
        self.trace_id = trace_id or correlation_id
        self.service_name = service_name
        self.timestamp = datetime.utcnow().isoformat()
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert trace context to dictionary"""
        return {
            'correlationId': self.correlation_id,
            'spanId': self.span_id,
            'parentSpanId': self.parent_span_id,
            'traceId': self.trace_id,
            'serviceName': self.service_name,
            'timestamp': self.timestamp
        }


def get_trace_context() -> Optional[TraceContext]:
    """Get current trace context"""
    ctx = trace_context_var.get()
    if ctx:
        return TraceContext(**ctx)
    return None


def set_trace_context(context: TraceContext) -> None:
    """Set trace context"""
    trace_context_var.set(context.to_dict())


def create_trace_context(
    service_name: str,
    correlation_id: Optional[str] = None,
    parent_span_id: Optional[str] = None
) -> TraceContext:
    """Generate a new trace context"""
    return TraceContext(
        correlation_id=correlation_id or str(uuid.uuid4()),
        span_id=str(uuid.uuid4()),
        service_name=service_name,
        parent_span_id=parent_span_id
    )


def add_trace_headers(headers: Optional[Dict[str, str]] = None) -> Dict[str, str]:
    """Add trace headers to outgoing HTTP requests"""
    if headers is None:
        headers = {}
    
    context = get_trace_context()
    if context:
        headers.update({
            'X-Correlation-ID': context.correlation_id,
            'X-Span-ID': context.span_id,
            'X-Parent-Span-ID': context.span_id,
        })
    
    return headers


def create_child_span(operation_name: str) -> TraceContext:
    """Create a child span for a specific operation"""
    parent_context = get_trace_context()
    if not parent_context:
        raise ValueError("No parent trace context found")
    
    child_context = TraceContext(
        correlation_id=parent_context.correlation_id,
        span_id=str(uuid.uuid4()),
        service_name=parent_context.service_name,
        parent_span_id=parent_context.span_id,
        trace_id=parent_context.trace_id
    )
    
    logger.debug(
        f"Created child span for operation: {operation_name}",
        extra={
            'correlationId': child_context.correlation_id,
            'spanId': child_context.span_id,
            'parentSpanId': child_context.parent_span_id,
            'operation': operation_name
        }
    )
    
    return child_context


class TracingMiddleware(BaseHTTPMiddleware):
    """FastAPI middleware for distributed tracing"""
    
    def __init__(self, app, service_name: str):
        super().__init__(app)
        self.service_name = service_name
    
    async def dispatch(self, request: Request, call_next):
        # Extract correlation ID from headers
        correlation_id = (
            request.headers.get('x-correlation-id') or
            request.headers.get('x-request-id') or
            str(uuid.uuid4())
        )
        
        parent_span_id = request.headers.get('x-span-id')
        
        # Create trace context
        trace_context = create_trace_context(
            self.service_name,
            correlation_id,
            parent_span_id
        )
        
        # Set trace context
        set_trace_context(trace_context)
        
        # Log incoming request
        logger.info(
            f"Incoming request: {request.method} {request.url.path}",
            extra={
                'correlationId': trace_context.correlation_id,
                'spanId': trace_context.span_id,
                'parentSpanId': trace_context.parent_span_id,
                'method': request.method,
                'path': request.url.path,
                'client': request.client.host if request.client else None
            }
        )
        
        # Process request
        response: Response = await call_next(request)
        
        # Add correlation ID to response headers
        response.headers['X-Correlation-ID'] = trace_context.correlation_id
        response.headers['X-Span-ID'] = trace_context.span_id
        
        # Log outgoing response
        logger.info(
            f"Outgoing response: {request.method} {request.url.path}",
            extra={
                'correlationId': trace_context.correlation_id,
                'spanId': trace_context.span_id,
                'statusCode': response.status_code,
                'method': request.method,
                'path': request.url.path
            }
        )
        
        return response
