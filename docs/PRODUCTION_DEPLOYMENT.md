# Production Deployment

## Requirements

- Node.js 24 or the current supported LTS.
- HTTPS for browser microphone, geolocation and deployed chart access.
- A server-side Gemini key in the hosting secret manager.
- A PostgreSQL database if account and profile persistence are enabled.
- Redis only for distributed rate limiting or caching.

## Render

1. Push this repository to GitHub.
2. In Render, choose **New Blueprint** and select `render.yaml`.
3. Add `GEMINI_API_KEY` as a secret.
4. Verify `/api/health`.

## Docker

```powershell
docker build -t jeevaniti-western .
docker run --rm -p 8082:8082 --env-file .env.local jeevaniti-western
```

Terminate TLS at a reverse proxy or managed load balancer and keep database credentials private.
