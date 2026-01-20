# Security Audit Guide for Microservices Architecture

This guide provides comprehensive security auditing for the VerifyWise microservices architecture, covering all security requirements from 12.1 through 12.8.

## Overview

The security audit consists of five main components:

1. **Authentication & Authorization** (Requirements 12.1, 12.2)
2. **API Security** (Requirements 12.3, 12.4)
3. **Secrets Management** (Requirement 12.5)
4. **Network Security** (Requirements 12.6, 12.7)
5. **Penetration Testing** (Requirement 12.8)

## Quick Start

### Prerequisites

- Node.js and npm installed
- kubectl configured and connected to your Kubernetes cluster
- Access to the VerifyWise microservices deployment
- Test user credentials (optional, defaults provided)

### Running the Complete Audit

```bash
# Linux/macOS
./scripts/run-security-audit.sh

# Windows
scripts\run-security-audit.bat

# Or run directly with Node.js
cd scripts
npx ts-node run-security-audit.ts
```

### Environment Variables

Configure these environment variables for customized testing:

```bash
export API_GATEWAY_URL="http://your-api-gateway-url"
export TEST_USER_EMAIL="test@yourcompany.com"
export TEST_USER_PASSWORD="YourTestPassword123!"
```

## Audit Components

### 1. Authentication & Authorization Audit

**Requirements Covered:** 12.1, 12.2

**Tests Performed:**
- JWT token generation and validation
- Invalid credentials rejection
- Protected endpoint access control
- Token expiration handling
- Role-based access control (RBAC)

**Key Security Checks:**
- ✅ JWT tokens are properly generated with correct structure
- ✅ Invalid credentials are rejected with appropriate error codes
- ✅ Protected endpoints require valid authentication
- ✅ Expired tokens are properly rejected
- ✅ User roles and permissions are enforced

### 2. API Security Audit

**Requirements Covered:** 12.3, 12.4

**Tests Performed:**
- Rate limiting effectiveness
- SQL injection protection
- Cross-site scripting (XSS) protection
- CORS configuration
- Input validation

**Key Security Checks:**
- ✅ Rate limiting prevents DoS attacks
- ✅ SQL injection attempts are blocked
- ✅ XSS payloads are sanitized or rejected
- ✅ CORS is properly configured
- ✅ Input validation prevents malicious data

### 3. Secrets Management Audit

**Requirement Covered:** 12.5

**Tests Performed:**
- Kubernetes secrets existence and configuration
- Hardcoded secrets detection in source code
- Environment variable usage
- Secret rotation policies
- Secret encryption at rest

**Key Security Checks:**
- ✅ Kubernetes secrets are properly configured
- ✅ No hardcoded secrets in source code
- ✅ Sensitive data uses environment variables
- ✅ Secrets have appropriate rotation policies
- ✅ Secrets are encrypted at rest

### 4. Network Security Audit

**Requirements Covered:** 12.6, 12.7

**Tests Performed:**
- Kubernetes network policies
- Service isolation
- API Gateway as single entry point
- TLS/SSL configuration
- Inter-service communication security

**Key Security Checks:**
- ✅ Network policies restrict inter-service communication
- ✅ Services are properly isolated
- ✅ Only API Gateway is exposed externally
- ✅ TLS/SSL is configured for secure communication
- ✅ Service-to-service authentication is implemented

### 5. Penetration Testing

**Requirement Covered:** 12.8

**Tests Performed:**
- Directory traversal attempts
- HTTP method testing
- Information disclosure checks
- Security headers validation
- Common vulnerability scanning

**Key Security Checks:**
- ✅ Directory traversal attacks are blocked
- ✅ Unnecessary HTTP methods are disabled
- ✅ Error messages don't disclose sensitive information
- ✅ Security headers are properly configured
- ✅ Common vulnerabilities are mitigated

## Understanding Audit Results

### Status Codes

- **PASS** ✅: Security check passed successfully
- **FAIL** ❌: Critical security issue found - immediate attention required
- **WARNING** ⚠️: Security improvement recommended
- **INFO** ℹ️: Informational result for context

### Report Files

The audit generates several report files:

1. **comprehensive-security-audit-report.json**: Detailed JSON report with all test results
2. **security-audit-summary.md**: Human-readable summary in Markdown format
3. **network-security-report.json**: Detailed network security test results
4. **secrets-audit-report.json**: Detailed secrets management audit results

## Common Security Issues and Solutions

### Authentication Issues

**Issue**: JWT tokens not properly validated
**Solution**: Ensure JWT middleware validates tokens on all protected endpoints

**Issue**: Weak password policies
**Solution**: Implement strong password requirements and validation

### API Security Issues

**Issue**: No rate limiting
**Solution**: Configure rate limiting at API Gateway level

**Issue**: SQL injection vulnerabilities
**Solution**: Use parameterized queries and input validation

### Secrets Management Issues

**Issue**: Hardcoded secrets in code
**Solution**: Move all secrets to environment variables or Kubernetes secrets

**Issue**: No secret rotation
**Solution**: Implement automated secret rotation policies

### Network Security Issues

**Issue**: Services exposed externally
**Solution**: Ensure only API Gateway is externally accessible

**Issue**: No network policies
**Solution**: Implement Kubernetes Network Policies

## Security Best Practices

### 1. Authentication & Authorization
- Use strong JWT secrets and rotate them regularly
- Implement proper session management
- Use role-based access control (RBAC)
- Validate tokens on every protected endpoint

### 2. API Security
- Implement rate limiting on all endpoints
- Use input validation and sanitization
- Configure proper CORS policies
- Implement request/response logging

### 3. Secrets Management
- Never hardcode secrets in source code
- Use Kubernetes secrets or external secret management
- Implement secret rotation policies
- Encrypt secrets at rest

### 4. Network Security
- Implement network policies to restrict traffic
- Use TLS for all communications
- Isolate services from external access
- Monitor network traffic

### 5. General Security
- Keep dependencies updated
- Implement security monitoring
- Conduct regular security audits
- Have incident response procedures

## Troubleshooting

### Common Issues

**Issue**: "kubectl not found"
**Solution**: Install kubectl and configure access to your Kubernetes cluster

**Issue**: "Cannot access API Gateway"
**Solution**: Ensure API Gateway is running and accessible at the configured URL

**Issue**: "Kubernetes namespace not found"
**Solution**: Ensure the verifywise-dev namespace exists or update the namespace in scripts

**Issue**: "Test user authentication failed"
**Solution**: Verify test user credentials or create a test user account

### Debug Mode

Run individual audit components for debugging:

```bash
# Run only authentication audit
npx ts-node security-audit.ts --component=auth

# Run only network security tests
npx ts-node network-security-test.ts

# Run only secrets audit
npx ts-node secrets-audit.ts
```

## Continuous Security

### Automated Security Audits

Integrate security audits into your CI/CD pipeline:

```yaml
# GitHub Actions example
- name: Run Security Audit
  run: |
    cd kubernetes/microservices/scripts
    ./run-security-audit.sh
```

### Regular Audits

Schedule regular security audits:
- **Daily**: Automated basic security checks
- **Weekly**: Comprehensive security audit
- **Monthly**: External penetration testing
- **Quarterly**: Full security review and policy updates

### Security Monitoring

Implement continuous security monitoring:
- Monitor authentication failures
- Track API rate limiting triggers
- Alert on secret access patterns
- Monitor network policy violations

## Compliance Mapping

This security audit helps ensure compliance with:

- **ISO 27001**: Information Security Management
- **SOC 2**: Security and Availability Controls
- **NIST Cybersecurity Framework**: Identify, Protect, Detect, Respond, Recover
- **OWASP Top 10**: Web Application Security Risks
- **CIS Controls**: Critical Security Controls

## Support and Updates

### Getting Help

If you encounter issues with the security audit:

1. Check the troubleshooting section above
2. Review the detailed error messages in the reports
3. Ensure all prerequisites are met
4. Check Kubernetes cluster connectivity

### Updating Security Tests

To add new security tests:

1. Add test cases to the appropriate audit component
2. Update the documentation
3. Test the new checks thoroughly
4. Update the CI/CD integration

### Security Incident Response

If the audit finds critical security issues:

1. **Immediate**: Address critical vulnerabilities
2. **Short-term**: Implement recommended fixes
3. **Long-term**: Review and update security policies
4. **Follow-up**: Re-run audit to verify fixes

## Conclusion

Regular security audits are essential for maintaining a secure microservices architecture. This comprehensive audit tool helps ensure your VerifyWise deployment meets security best practices and compliance requirements.

Remember: Security is an ongoing process, not a one-time check. Schedule regular audits and stay updated with the latest security practices and threats.