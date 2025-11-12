# Kiro Integration for GPU4ALL

This directory contains all Kiro-related configurations that orchestrate the development workflow.

## Structure

- `specs/` - OpenAPI/contract specifications for APIs
- `hooks/` - Automated workflows triggered by events
- `steering/` - Guidelines that constrain Kiro's code generation
- `mcp/` - Model Context Protocol tools extending Kiro's capabilities

## Usage in This Project

### Specs (Spec-Driven Development)

We use specs to define contracts before implementation:
- `control-plane.yaml` - All backend API endpoints
- `agent-api.yaml` - Provider CLI control interface
- `types.yaml` - Shared TypeScript/OpenAPI types

### Hooks (Workflow Automation)

Event-driven automation:
- `post-merge.sh` - Auto-migrate DB, regenerate clients
- `doctor_run.ts` - Provider environment validation
- `on_booking_paid.ts` - Webhook handler orchestration

### Steering Docs (Code Quality Gates)

Constraints for generated code:
- `security.md` - Container hardening, non-root, capabilities
- `backend.md` - Error handling, logging, telemetry
- `frontend.md` - Accessibility, responsive design

### MCP Tools (Kiro Extensions)

Custom tools for development:
- `supabase.ts` - Database operations
- `cloudflare.ts` - Tunnel management
- `payments.ts` - Razorpay/Stripe helpers

## Vibe Coding Sessions

See `docs/vibe-sessions/` for transcripts of impressive Kiro generations.
