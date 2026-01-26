# Elysia Host + Module Federation (Node runtime)

## Run (Node + pnpm)
1. `cd apps/remote && pnpm install && pnpm dev`
2. `cd apps/host && pnpm install && pnpm dev`

Remote manifest: `http://localhost:3022/mf-manifest.json`

## Try
```bash
curl "http://localhost:3000/federated?name=Nestor"
curl -X POST "http://localhost:3000/federated" -H "content-type: application/json" -d '{"hello":"world"}'
```
