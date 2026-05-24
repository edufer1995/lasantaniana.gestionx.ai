# Webview Backup

This folder contains a backup snapshot of the WhatsApp Webview module.

## Why this exists

Webview was removed from the active runtime scope to focus only on WhatsApp Flow APIs.

## Current runtime behavior

- Webview routes are disabled by default using `WEBVIEW_ENABLED=false`.
- Flow routes remain active.

## To re-enable Webview quickly

1. Set `WEBVIEW_ENABLED=true` in `.env`.
2. Restart the server.

## Backed up paths

- `app/Controllers/Http/whatsapp/webview`
- `app/Services/whatsapp/webview`
- `resources/views/whatsapp/webview`
- `public/js/whatsapp/webview`
- `public/css/whatsapp/main.css`
- `start/routes/whatsapp/webview.routes.ts`
- `start/routes/whatsapp/views/webview.routes.ts`
