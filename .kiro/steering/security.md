# Security Steering for GPU4ALL

This document constrains all code generation and implementation to follow security best practices.

## Container Security

### ALWAYS Enforce

```bash
# ✅ Correct: Non-root, capabilities dropped, loopback-only
docker run --rm --gpus all \
  -p 127.0.0.1:8888:8888 \
  --user 1000:1000 \
  --cap-drop ALL \
  --security-opt no-new-privileges \
  --security-opt seccomp=default \
  jupyter/scipy-notebook

# ❌ NEVER: privileged, root user, host network
docker run --privileged --user root --network host
```

### Container Rules

- **User**: Always run as non-root (`--user 1000:1000` or named user)
- **Capabilities**: Drop all (`--cap-drop ALL`), add only what's needed
- **Privileges**: No new privileges (`--security-opt no-new-privileges`)
- **Seccomp/AppArmor**: Use default profiles (never unconfined)
- **Bind ports**: Localhost only (`127.0.0.1:PORT`) unless explicitly proxied
- **Host mounts**: NEVER mount `/`, `/home`, `/etc`, or Docker socket
- **Ephemeral**: Always `--rm` for session containers
- **Resource limits**: Set `--memory`, `--cpus` to prevent DoS

## Data Privacy

### Storage Rules

```typescript
// ✅ Correct: Presigned URLs, short TTL
const sasUrl = await generateSAS({
  container: 'sessions',
  permissions: 'rw',
  expiryMinutes: 60
});

// ❌ NEVER: Store user data on provider host
fs.writeFileSync('/host/path/user-file.txt', data);
```

- **No host writes**: All user data via Azure Blob presigned SAS
- **Token lifetime**: Max 1 hour for presigned URLs
- **Ephemeral FS**: Container filesystem discarded on stop
- **Secrets**: Never log tokens, API keys, passwords
- **TLS everywhere**: No plaintext HTTP for user traffic

## Authentication & Authorization

### API Security

```typescript
// ✅ Correct: Verify JWT, check RLS
export async function authenticate(req: Request) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) throw new UnauthorizedError();
  
  const { data: user, error } = await supabase.auth.getUser(token);
  if (error) throw new UnauthorizedError();
  
  return user;
}

// ❌ NEVER: Trust client-provided IDs without auth
const userId = req.body.user_id; // Attacker can spoof
```

- **Bearer tokens**: All protected endpoints require JWT
- **RLS in Supabase**: Row-level security on all tables
- **Webhook verification**: Always verify Stripe/Razorpay signatures
- **Rate limiting**: Apply to all public endpoints
- **CORS**: Whitelist only known origins

## Tunnel Security

### Cloudflare Tunnel Rules

```yaml
# ✅ Correct: Strict ingress, catch-all 404
ingress:
  - hostname: session-abc123.gpu4all.dev
    service: http://localhost:8888
  - service: http_status:404  # Block everything else
```

- **Ingress whitelist**: Only expose session endpoint
- **Catch-all deny**: Route unknown traffic to 404
- **No wildcards**: Use specific subdomains per session
- **Zero Trust**: Optional Cloudflare Access gate
- **Audit logs**: Enable Cloudflare logging

## Secrets Management

### Environment Variables

```bash
# ✅ Correct: Load from secure store
export SUPABASE_KEY=$(az keyvault secret show \
  --vault-name gpu4all \
  --name supabase-key \
  --query value -o tsv)

# ❌ NEVER: Hardcode secrets
const API_KEY = "sk_live_abcd1234";
```

- **Azure Key Vault**: Store all secrets
- **Never commit**: `.env` files must be in `.gitignore`
- **Rotate**: API keys rotated every 90 days
- **Least privilege**: API tokens scoped to minimum permissions
- **Audit**: Log all secret access

## Input Validation

### Sanitization Rules

```typescript
// ✅ Correct: Validate all inputs
const schema = z.object({
  gpu_id: z.string().uuid(),
  hours: z.number().int().min(1).max(24)
});
const validated = schema.parse(req.body);

// ❌ NEVER: Use raw inputs in queries
db.query(`SELECT * FROM gpus WHERE id = '${req.body.gpu_id}'`);
```

- **Schema validation**: Zod/Joi on all endpoints
- **SQL injection**: Use parameterized queries only
- **Path traversal**: Never allow `../` in file paths
- **Command injection**: Never shell out with user input
- **XSS**: Sanitize all HTML, use Content-Security-Policy

## Incident Response

### When Code Violates These Rules

1. **Reject**: Do not merge PR
2. **Explain**: Reference this doc section
3. **Fix**: Provide secure alternative
4. **Test**: Add security test case

### Reporting

If you discover a security issue:

- **Do NOT** open a public GitHub issue
- **Email**: security@gpu4all.dev
- **Include**: steps to reproduce, impact, suggested fix
