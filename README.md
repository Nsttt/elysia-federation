# Elysia + Module Federation (Node runtime)

## Overview
This repo demonstrates **Module Federation on Node.js** with an **Elysia** host that loads a remote API handler at runtime.
The host does **not** use a bundler plugin. It consumes a remote module via the MF runtime-only API.

## Why this matters
- **Dynamic server composition**: swap or upgrade server logic without redeploying the host.
- **Independent delivery**: remote teams ship server features independently.
- **Plugin architecture**: load tenant-specific or feature-flagged modules on demand.
- **Faster iteration**: avoid bundling the host just to consume a remote.

## Architecture
- **Host**: `apps/host`
  - Elysia on Node via `@elysiajs/node`.
  - Loads `elysia_remote/api-handler` from a manifest URL at runtime.
- **Remote**: `apps/remote`
  - MF remote built for Node via rslib (`target: "node"`).
  - Exposes `./api-handler` and serves `mf-manifest.json`.

## How it works (step by step)
1. Host creates an MF runtime instance with a remote manifest URL.
2. On `/federated` request, host calls `loadRemote("elysia_remote/api-handler")`.
3. MF runtime fetches the manifest, resolves the remote entry, then loads the exposed chunk.
4. The remote handler runs **inside the host process** and returns a response payload.
5. Host returns that payload to the client.

## Run (Node + pnpm)
```bash
pnpm install

pnpm -C apps/remote dev
pnpm -C apps/host dev
```

Remote manifest:
```
http://localhost:3022/mf-manifest.json
```

## Test
```bash
curl http://localhost:3000/
curl http://localhost:3000/federated
curl -X POST http://localhost:3000/federated \
  -H "content-type: application/json" \
  -d '{"hello":"world"}'
```

Expected `/federated` response includes:
- `source: "mf-remote"`
- `request: { ... }` echo of the input

## Important notes
- **Remote logs appear in the host process** because the remote module executes inside the host.
- The host unwraps `default` exports from `loadRemote` (ESM interop).
- Node runtime prefers `ssrPublicPath` for remote entry URLs. The host adds a small runtime plugin to
  fall back to `publicPath` when `ssrPublicPath` is missing to avoid `undefinedremoteEntry.js`.

## Troubleshooting
### `fetch failed` / `undefinedremoteEntry.js`
Cause: `ssrPublicPath` is undefined in the manifest, and Node runtime uses it.
Fix: host applies an MF runtime plugin that sets `ssrPublicPath = publicPath`.

### No remote logs
Remote code runs in the host process. Check host logs, not the remote dev server.
