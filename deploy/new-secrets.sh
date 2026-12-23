#!/bin/sh
# Writes deploy/.env with new keys. Refuses to replace one that exists: losing
# FIELD_ENCRYPTION_KEY or CHANNEL_HASH_KEY makes the stored contacts unreadable.
set -eu
cd "$(dirname "$0")"
if [ -e .env ]; then
  echo 'deploy/.env already exists. Nothing was changed.' >&2
  exit 1
fi
umask 077
signing=$(openssl genpkey -algorithm ed25519 -outform DER | openssl base64 -A)
{
  cat .env.example
  echo
  echo "CURSOR_SECRET=$(openssl rand -hex 32)"
  echo "CHANNEL_HASH_KEY=$(openssl rand -hex 32)"
  echo "WEB_CLIENT_KEY=$(openssl rand -hex 32)"
  echo "ACCOUNT_SECRET=$(openssl rand -hex 32)"
  echo "FIELD_ENCRYPTION_KEY=$(openssl rand -base64 32)"
  echo "OFFLINE_SIGNING_KEY=$signing"
} >.env
echo 'Wrote deploy/.env. Now fill in the names, DATABASE_URL and GRIEVANCE_CONTACT.'
echo 'Build the app with this public key:'
echo "BUNDLE_PUBLIC_KEY=$(echo "$signing" | openssl base64 -d -A |
  openssl pkey -inform DER -pubout -outform DER | tail -c 32 | openssl base64 -A)"
