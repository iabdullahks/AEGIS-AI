-- JWT Validation Module for API Gateway
-- This Lua script validates JWT tokens at the API Gateway level

local jwt = require "resty.jwt"
local cjson = require "cjson"

local _M = {}

-- Get JWT secret from environment or config
local function get_jwt_secret()
    return os.getenv("JWT_SECRET") or "your-secret-key-change-in-production"
end

-- Extract token from Authorization header
local function extract_token()
    local auth_header = ngx.var.http_authorization
    if not auth_header then
        return nil, "Missing Authorization header"
    end
    
    local _, _, token = string.find(auth_header, "Bearer%s+(.+)")
    if not token then
        return nil, "Invalid Authorization header format"
    end
    
    return token, nil
end

-- Validate JWT token
function _M.validate()
    -- Extract token from header
    local token, err = extract_token()
    if err then
        ngx.status = ngx.HTTP_UNAUTHORIZED
        ngx.header.content_type = "application/json"
        ngx.say(cjson.encode({
            error = "Unauthorized",
            message = err
        }))
        return ngx.exit(ngx.HTTP_UNAUTHORIZED)
    end
    
    -- Verify JWT token
    local jwt_secret = get_jwt_secret()
    local jwt_obj = jwt:verify(jwt_secret, token)
    
    if not jwt_obj.verified then
        ngx.status = ngx.HTTP_UNAUTHORIZED
        ngx.header.content_type = "application/json"
        ngx.say(cjson.encode({
            error = "Unauthorized",
            message = "Invalid or expired token",
            reason = jwt_obj.reason
        }))
        return ngx.exit(ngx.HTTP_UNAUTHORIZED)
    end
    
    -- Set user context headers for downstream services
    local payload = jwt_obj.payload
    if payload.userId then
        ngx.req.set_header("X-User-ID", payload.userId)
    end
    if payload.email then
        ngx.req.set_header("X-User-Email", payload.email)
    end
    if payload.roles then
        ngx.req.set_header("X-User-Roles", cjson.encode(payload.roles))
    end
    
    -- Continue to upstream service
    return
end

-- Check if endpoint requires authentication
function _M.requires_auth()
    local uri = ngx.var.uri
    
    -- Public endpoints that don't require authentication
    local public_endpoints = {
        "^/api/auth/login$",
        "^/api/auth/register$",
        "^/api/auth/forgot%-password$",
        "^/api/auth/reset%-password$",
        "^/api/auth/oauth/",
        "^/health$"
    }
    
    for _, pattern in ipairs(public_endpoints) do
        if string.match(uri, pattern) then
            return false
        end
    end
    
    return true
end

return _M
