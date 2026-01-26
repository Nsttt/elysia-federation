import { createInstance } from "@module-federation/enhanced/runtime";
import { node } from "@elysiajs/node";
import { Elysia } from "elysia";

type RemoteRequest = {
  method: string;
  path: string;
  query: Record<string, string | string[]>;
  body: unknown;
  user: { id: string };
};

type RemoteResponse = {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
};

type RemoteHandler = (input: RemoteRequest) => Promise<RemoteResponse> | RemoteResponse;
type RemoteModule = RemoteHandler | { default: RemoteHandler };

const ssrPublicPathPlugin = () => ({
  name: "ssr-public-path-fallback",
  loadRemoteSnapshot: async (args: { remoteSnapshot: { publicPath?: string; ssrPublicPath?: string } }) => {
    if (!args.remoteSnapshot.ssrPublicPath && args.remoteSnapshot.publicPath) {
      args.remoteSnapshot.ssrPublicPath = args.remoteSnapshot.publicPath;
    }
    return args;
  },
});

const mf = createInstance({
  name: "elysia_host",
  remotes: [
    {
      name: "elysia_remote",
      entry: "http://localhost:3022/mf-manifest.json",
    },
  ],
  plugins: [ssrPublicPathPlugin()],
});

let remoteHandlerPromise: Promise<RemoteHandler> | null = null;
const getRemoteHandler = () => {
  if (!remoteHandlerPromise) {
    remoteHandlerPromise = mf
      .loadRemote<RemoteModule | null>("elysia_remote/api-handler")
      .then((module) => {
        const handler = module && typeof module === "object" && "default" in module
          ? module.default
          : module;
        if (!handler) {
          throw new Error("remote_handler_not_found");
        }
        return handler;
      });
  }
  return remoteHandlerPromise;
};

const app = new Elysia({ adapter: node() })
  .get("/", () => ({ ok: true, service: "elysia-host" }))
  .all("/federated", async ({ request, query, body, set }) => {
    try {
      const handler = await getRemoteHandler();
      const url = new URL(request.url);
      const result = await handler({
        method: request.method,
        path: url.pathname,
        query,
        body,
        user: { id: "u_123" },
      });

      set.status = result.status;
      if (result.headers) {
        for (const [key, value] of Object.entries(result.headers)) {
          set.headers[key] = value;
        }
      }
      return result.body;
    } catch (error) {
      set.status = 502;
      return {
        ok: false,
        error: "remote_unavailable",
        message: error instanceof Error ? error.message : "unknown_error",
      };
    }
  })
  .listen(3000);

const hostname = app.server?.hostname ?? "127.0.0.1";
const port = app.server?.port ?? 3000;
console.log(`🦊 Elysia host listening at ${hostname}:${port}`);
