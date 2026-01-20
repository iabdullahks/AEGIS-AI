# API Gateway JWT Architecture

## System Architecture Diagram

```mermaid
graph TB
    Client[Frontend Client]
    Gateway[API Gateway<br/>OpenResty + Lua]
    
    subgraph "Gateway Components"
        FeatureFlag[Feature Flag Check]
        JWTValidator[JWT Validator<br/>Lua Module]
        Router[Request Router]
    end
    
    subgraph "Configuration"
        ConfigMap[ConfigMap<br/>NGINX Config + Lua Scripts]
        Secrets[Secrets<br/>JWT Secret]
        Flags[Feature Flags<br/>ConfigMap]
    end
    
    subgraph "Upstream Services"
        AuthService[Auth Service<br/>Port 80]
        Monolith[Monolith Backend<br/>Port 80]
    end
    
    Client -->|HTTP Request| Gateway
    Gateway --> FeatureFlag
    FeatureFlag -->|Check Flag| Flags
    FeatureFlag -->|Route Decision| Router
    
    Gateway --> JWTValidator
    JWTValidator -->|Validate| Secrets
    JWTValidator -->|Add Headers| Router
    
    Gateway --> ConfigMap
    
    Router -->|/api/auth/*<br/>/api/users/*| AuthService
    Router -->|Fallback| Monolith
    
    AuthService -->|Response| Gateway
    Monolith -->|Response| Gateway
    Gateway -->|HTTP Response| Client
    
    style Gateway fill:#4A90E2
    style JWTValidator fill:#50C878
    style FeatureFlag fill:#FFB347
    style AuthService fill:#9370DB
    style Monolith fill:#D3D3D3
```

## Request Flow Diagram

```mermaid
sequenceDiagram
    participant Client
    participant Gateway as API Gateway
    participant FeatureFlag as Feature Flag
    participant JWT as JWT Validator
    participant AuthService as Auth Service
    participant Monolith
    
    Client->>Gateway: POST /api/auth/login
    Gateway->>FeatureFlag: Check auth-service-enabled
    
    alt Feature Flag = true
        FeatureFlag-->>Gateway: Route to Auth Service
        Gateway->>JWT: Check if JWT required
        JWT-->>Gateway: Public endpoint, skip validation
        Gateway->>AuthService: Forward request
        AuthService-->>Gateway: 200 OK + JWT token
    else Feature Flag = false
        FeatureFlag-->>Gateway: Route to Monolith
        Gateway->>Monolith: Forward request
        Monolith-->>Gateway: 200 OK + JWT token
    end
    
    Gateway-->>Client: 200 OK + JWT token
    
    Note over Client: Client stores JWT token
    
    Client->>Gateway: GET /api/users<br/>Authorization: Bearer <token>
    Gateway->>FeatureFlag: Check auth-service-enabled
    FeatureFlag-->>Gateway: Route to Auth Service
    Gateway->>JWT: Validate JWT
    
    alt Valid JWT
        JWT->>JWT: Verify signature
        JWT->>JWT: Check expiration
        JWT-->>Gateway: Valid + User Context
        Gateway->>Gateway: Add X-User-ID, X-User-Email, X-User-Roles
        Gateway->>AuthService: Forward with headers
        AuthService-->>Gateway: 200 OK + User list
        Gateway-->>Client: 200 OK + User list
    else Invalid JWT
        JWT-->>Gateway: 401 Unauthorized
        Gateway-->>Client: 401 Unauthorized
    end
```

## JWT Validation Flow

```mermaid
flowchart TD
    Start[Incoming Request] --> CheckPath{Check Request Path}
    
    CheckPath -->|Public Endpoint| SkipJWT[Skip JWT Validation]
    CheckPath -->|Protected Endpoint| ExtractToken[Extract JWT Token]
    
    ExtractToken --> HasToken{Has Authorization<br/>Header?}
    HasToken -->|No| Return401A[Return 401<br/>Missing Token]
    HasToken -->|Yes| ParseToken[Parse Bearer Token]
    
    ParseToken --> VerifySignature[Verify JWT Signature]
    VerifySignature --> ValidSignature{Valid<br/>Signature?}
    ValidSignature -->|No| Return401B[Return 401<br/>Invalid Signature]
    ValidSignature -->|Yes| CheckExpiration[Check Token Expiration]
    
    CheckExpiration --> IsExpired{Token<br/>Expired?}
    IsExpired -->|Yes| Return401C[Return 401<br/>Expired Token]
    IsExpired -->|No| ExtractClaims[Extract User Claims]
    
    ExtractClaims --> AddHeaders[Add User Context Headers<br/>X-User-ID, X-User-Email, X-User-Roles]
    AddHeaders --> ForwardRequest[Forward to Upstream Service]
    
    SkipJWT --> ForwardRequest
    ForwardRequest --> End[Return Response to Client]
    
    Return401A --> End
    Return401B --> End
    Return401C --> End
    
    style Start fill:#4A90E2
    style End fill:#50C878
    style Return401A fill:#FF6B6B
    style Return401B fill:#FF6B6B
    style Return401C fill:#FF6B6B
    style AddHeaders fill:#FFB347
```

## Feature Flag Decision Flow

```mermaid
flowchart TD
    Request[Incoming Request] --> CheckRoute{Check Route}
    
    CheckRoute -->|/api/auth/*<br/>/api/users/*| CheckFlag[Check Feature Flag:<br/>auth-service-enabled]
    CheckRoute -->|Other Routes| OtherService[Route to Other Services]
    
    CheckFlag --> FlagValue{Flag Value?}
    
    FlagValue -->|true| RouteAuth[Route to Auth Service]
    FlagValue -->|false| RouteMonolith[Route to Monolith]
    FlagValue -->|not set| DefaultAuth[Default: Route to Auth Service]
    
    RouteAuth --> AuthService[Auth Service<br/>Microservice]
    RouteMonolith --> Monolith[Monolith Backend]
    DefaultAuth --> AuthService
    
    AuthService --> Response[Return Response]
    Monolith --> Response
    OtherService --> Response
    
    style Request fill:#4A90E2
    style RouteAuth fill:#50C878
    style RouteMonolith fill:#FFB347
    style Response fill:#9370DB
```

## Component Interaction Diagram

```mermaid
graph LR
    subgraph "Kubernetes Cluster"
        subgraph "API Gateway Pod"
            NGINX[NGINX/OpenResty]
            LuaVM[Lua VM]
            JWTLib[lua-resty-jwt]
        end
        
        subgraph "ConfigMaps"
            NGINXConfig[NGINX Config]
            LuaScripts[Lua Scripts]
            FeatureFlags[Feature Flags]
        end
        
        subgraph "Secrets"
            JWTSecret[JWT Secret]
        end
        
        subgraph "Services"
            AuthSvc[Auth Service]
            MonolithSvc[Monolith Service]
        end
    end
    
    NGINX --> LuaVM
    LuaVM --> JWTLib
    
    NGINX -.Mount.-> NGINXConfig
    LuaVM -.Mount.-> LuaScripts
    LuaVM -.Read.-> FeatureFlags
    JWTLib -.Read.-> JWTSecret
    
    NGINX -->|Proxy| AuthSvc
    NGINX -->|Proxy| MonolithSvc
    
    style NGINX fill:#4A90E2
    style LuaVM fill:#50C878
    style JWTLib fill:#FFB347
    style AuthSvc fill:#9370DB
```

## Deployment Architecture

```mermaid
graph TB
    subgraph "Kubernetes Namespace: verifywise-dev"
        subgraph "API Gateway Deployment"
            Pod1[Gateway Pod 1<br/>OpenResty]
            Pod2[Gateway Pod 2<br/>OpenResty]
        end
        
        subgraph "Configuration Layer"
            CM1[api-gateway-jwt-config<br/>ConfigMap]
            CM2[api-gateway-lua-scripts<br/>ConfigMap]
            CM3[feature-flags<br/>ConfigMap]
            Secret1[auth-service-secrets<br/>Secret]
        end
        
        subgraph "Services"
            GatewaySvc[api-gateway-jwt<br/>Service<br/>LoadBalancer]
            AuthSvc[auth-service<br/>Service]
            MonolithSvc[backend-service<br/>Service]
        end
        
        Pod1 --> CM1
        Pod1 --> CM2
        Pod1 --> CM3
        Pod1 --> Secret1
        
        Pod2 --> CM1
        Pod2 --> CM2
        Pod2 --> CM3
        Pod2 --> Secret1
        
        GatewaySvc --> Pod1
        GatewaySvc --> Pod2
        
        Pod1 --> AuthSvc
        Pod1 --> MonolithSvc
        Pod2 --> AuthSvc
        Pod2 --> MonolithSvc
    end
    
    Internet[Internet/Client] --> GatewaySvc
    
    style Pod1 fill:#4A90E2
    style Pod2 fill:#4A90E2
    style GatewaySvc fill:#50C878
    style AuthSvc fill:#9370DB
    style MonolithSvc fill:#D3D3D3
```

## Data Flow: Successful Authentication

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Gateway
    participant FF as Feature Flag
    participant A as Auth Service
    
    Note over C: User wants to login
    C->>G: POST /api/auth/login<br/>{email, password}
    
    G->>FF: Check auth-service-enabled
    FF-->>G: true (route to Auth Service)
    
    Note over G: Public endpoint,<br/>no JWT required
    
    G->>A: POST /api/auth/login<br/>{email, password}
    A->>A: Validate credentials
    A->>A: Generate JWT token
    A-->>G: 200 OK<br/>{accessToken, refreshToken}
    
    G-->>C: 200 OK<br/>{accessToken, refreshToken}
    
    Note over C: Store JWT token
    
    C->>G: GET /api/users<br/>Authorization: Bearer <token>
    
    G->>FF: Check auth-service-enabled
    FF-->>G: true
    
    G->>G: Extract JWT from header
    G->>G: Verify JWT signature
    G->>G: Check expiration
    G->>G: Extract user claims
    
    Note over G: Add user context headers
    
    G->>A: GET /api/users<br/>X-User-ID: 123<br/>X-User-Email: user@example.com<br/>X-User-Roles: ["admin"]
    
    A->>A: Use user context<br/>(no JWT re-validation)
    A-->>G: 200 OK<br/>[{user1}, {user2}]
    
    G-->>C: 200 OK<br/>[{user1}, {user2}]
```

## Error Handling Flow

```mermaid
flowchart TD
    Request[Request Arrives] --> Route{Route<br/>Exists?}
    
    Route -->|No| Return404[Return 404<br/>Not Found]
    Route -->|Yes| CheckAuth{Auth<br/>Required?}
    
    CheckAuth -->|No| Forward[Forward to Service]
    CheckAuth -->|Yes| HasToken{Has JWT<br/>Token?}
    
    HasToken -->|No| Return401A[Return 401<br/>Missing Token]
    HasToken -->|Yes| ValidToken{Valid<br/>Token?}
    
    ValidToken -->|No| Return401B[Return 401<br/>Invalid Token]
    ValidToken -->|Yes| Forward
    
    Forward --> ServiceAvailable{Service<br/>Available?}
    
    ServiceAvailable -->|No| Return503[Return 503<br/>Service Unavailable]
    ServiceAvailable -->|Yes| CallService[Call Upstream Service]
    
    CallService --> Timeout{Request<br/>Timeout?}
    
    Timeout -->|Yes| Return504[Return 504<br/>Gateway Timeout]
    Timeout -->|No| ServiceResponse[Get Service Response]
    
    ServiceResponse --> RateLimit{Rate Limit<br/>Exceeded?}
    
    RateLimit -->|Yes| Return429[Return 429<br/>Too Many Requests]
    RateLimit -->|No| ReturnResponse[Return Response to Client]
    
    style Request fill:#4A90E2
    style ReturnResponse fill:#50C878
    style Return404 fill:#FF6B6B
    style Return401A fill:#FF6B6B
    style Return401B fill:#FF6B6B
    style Return503 fill:#FF6B6B
    style Return504 fill:#FF6B6B
    style Return429 fill:#FFB347
```

## Configuration Update Flow

```mermaid
sequenceDiagram
    participant Admin
    participant kubectl
    participant K8s as Kubernetes API
    participant CM as ConfigMap
    participant Gateway as Gateway Pod
    participant NGINX
    
    Note over Admin: Update feature flag
    
    Admin->>kubectl: kubectl patch configmap feature-flags
    kubectl->>K8s: Update ConfigMap
    K8s->>CM: Update data
    
    CM-->>Gateway: ConfigMap changed (watch)
    Gateway->>NGINX: Reload configuration
    
    Note over NGINX: New requests use<br/>updated configuration
    
    NGINX-->>Gateway: Configuration reloaded
    Gateway-->>Admin: Configuration updated
    
    Note over Admin: Update JWT secret
    
    Admin->>kubectl: kubectl apply secret
    kubectl->>K8s: Update Secret
    K8s->>Gateway: Secret updated
    
    Note over Admin: Restart required for secrets
    
    Admin->>kubectl: kubectl rollout restart
    kubectl->>K8s: Restart deployment
    K8s->>Gateway: Terminate old pods
    K8s->>Gateway: Start new pods
    
    Gateway->>NGINX: Start with new secret
    NGINX-->>Admin: Pods ready with new secret
```

## Summary

This architecture provides:

1. **JWT Validation**: Centralized at gateway level
2. **Feature Flags**: Runtime routing control
3. **User Context**: Propagated to all services
4. **High Availability**: Multiple gateway replicas
5. **Security**: Token validation, rate limiting, CORS
6. **Flexibility**: Easy configuration updates
7. **Migration Support**: Strangler fig pattern enabled

The implementation satisfies all requirements while providing a robust, scalable, and maintainable solution for the microservices migration.
