#!/usr/bin/env bash
set -euo pipefail

# Interactive helper to push the required app environment variables to the
# linked Vercel project. Run with:
#   chmod +x scripts/setup-vercel-env.sh
#   ./scripts/setup-vercel-env.sh

if ! command -v vercel &> /dev/null; then
  echo "❌ Vercel CLI not found. Install it with: npm i -g vercel"
  exit 1
fi

if [[ ! -f .vercel/project.json ]]; then
  echo "❌ No linked Vercel project found. Run: vercel link"
  exit 1
fi

PROJECT_NAME=$(grep -o '"projectName":"[^"]*"' .vercel/project.json | cut -d'"' -f4)
echo ""
echo "🔗 Linked Vercel project: $PROJECT_NAME"
echo ""
echo "This script sets the environment variables required by Daily Challenge."
echo "Leave a field empty and press Enter to skip it."
echo ""

# Args: name value environments [sensitive]
set_env() {
  local name="$1"
  local value="$2"
  local envs="$3"
  local sensitive="${4:-}"

  if [[ -z "$value" ]]; then
    return 0
  fi

  local args=(vercel env add "$name" --environment "$envs" --value "$value" --yes --force)
  if [[ "$sensitive" == "sensitive" ]]; then
    args+=(--sensitive)
  fi

  echo "➕ Setting $name..."
  "${args[@]}"
}

read -rsp "OPENROUTER_API_KEY: " OPENROUTER_API_KEY; echo
set_env OPENROUTER_API_KEY "$OPENROUTER_API_KEY" production,preview,development sensitive

read -rp "NEON_AUTH_BASE_URL (from 'neon env pull'): " NEON_AUTH_BASE_URL
set_env NEON_AUTH_BASE_URL "$NEON_AUTH_BASE_URL" production,preview,development

read -rsp "NEON_AUTH_COOKIE_SECRET (openssl rand -base64 32): " NEON_AUTH_COOKIE_SECRET; echo
set_env NEON_AUTH_COOKIE_SECRET "$NEON_AUTH_COOKIE_SECRET" production,preview,development sensitive

read -rp "ADMIN_EMAILS (comma-separated admin emails): " ADMIN_EMAILS
set_env ADMIN_EMAILS "$ADMIN_EMAILS" production,preview,development

read -rsp "CRON_SECRET: " CRON_SECRET; echo
set_env CRON_SECRET "$CRON_SECRET" production,preview,development sensitive

read -rsp "PostHog project API key (optional): " NEXT_PUBLIC_POSTHOG_KEY; echo
if [[ -n "$NEXT_PUBLIC_POSTHOG_KEY" ]]; then
  set_env NEXT_PUBLIC_POSTHOG_KEY "$NEXT_PUBLIC_POSTHOG_KEY" production,preview,development
  set_env NEXT_PUBLIC_POSTHOG_ENABLED "true" production,preview,development
fi

echo ""
echo "✅ Done. Trigger a redeploy with:"
echo "   git commit --allow-empty -m \"chore: trigger redeploy\" && git push"
