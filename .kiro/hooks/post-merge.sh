#!/bin/bash
# .kiro/hooks/post-merge.sh
# Auto-run after git merge to sync environment

set -e

echo "🔄 Running post-merge tasks..."

# 1. Install dependencies if package files changed
if git diff-tree -r --name-only --no-commit-id ORIG_HEAD HEAD | grep -qE 'package(-lock)?\.json|go\.(mod|sum)|Cargo\.(toml|lock)'; then
  echo "📦 Dependencies changed, installing..."
  npm install
fi

# 2. Run Supabase migrations if schema changed
if git diff-tree -r --name-only --no-commit-id ORIG_HEAD HEAD | grep -q 'supabase/migrations'; then
  echo "🗄️  Running database migrations..."
  npx supabase db push
fi

# 3. Regenerate OpenAPI client if spec changed
if git diff-tree -r --name-only --no-commit-id ORIG_HEAD HEAD | grep -q '.kiro/specs/control-plane.yaml'; then
  echo "🔧 Regenerating API client..."
  npm run generate:client
fi

# 4. Run tests
echo "🧪 Running tests..."
npm run test:quick

echo "✅ Post-merge tasks complete!"
