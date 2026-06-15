# Deployment Guide

## Recommended production stack

- Next.js: Vercel hoặc VPS Docker.
- PostgreSQL: Supabase/Neon/managed Postgres.
- n8n: VPS Docker riêng.
- Redis: Upstash hoặc VPS.
- Storage: Cloudflare R2/Supabase Storage.
- DNS/SSL: Cloudflare.

## Environment variables

Copy `.env.example` to production environment and fill real values.

## n8n production notes

- Đặt n8n sau HTTPS reverse proxy.
- Không public editor cho khách hàng.
- Dùng webhook secret.
- Backup `/home/node/.n8n` hoặc dùng external Postgres cho n8n.

## Social API notes

- Meta/TikTok/LinkedIn/Google đều cần app review nếu publish cho nhiều khách hàng.
- Facebook profile auto-post không nên triển khai; dùng manual/share dialog.
