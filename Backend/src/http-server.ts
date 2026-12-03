import { createServer } from "node:http";
import { connectNodeAdapter } from "@connectrpc/connect-node";
import type { ConnectRouter } from "@connectrpc/connect";
import { PriceService } from "./proto/price/v1/price_pb";
import { priceServiceImpl } from "./connect-rpc-server";

const port = Number(process.env.BACKEND_PORT ?? 3001);
const allowedOrigins = new Set(
  (process.env.FRONTEND_ORIGINS ?? "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);
const localDevelopmentOrigin = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function isOriginAllowed(origin: string | undefined) {
  if (!origin) return true;
  if (allowedOrigins.has(origin)) return true;
  return process.env.NODE_ENV !== "production" && localDevelopmentOrigin.test(origin);
}

const connectHandler = connectNodeAdapter({
  routes: (router: ConnectRouter) => router.service(PriceService, priceServiceImpl),
});

export function startHttpServer() {
  const server = createServer((request, response) => {
    const origin = request.headers.origin;
    const originAllowed = isOriginAllowed(origin);
    if (origin && originAllowed) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Vary", "Origin");
      response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
      response.setHeader(
        "Access-Control-Allow-Headers",
        [
          "Content-Type",
          "Connect-Protocol-Version",
          "Connect-Timeout-Ms",
          "Connect-Accept-Encoding",
          "Connect-Content-Encoding",
          "Grpc-Timeout",
          "X-Grpc-Web",
          "X-User-Agent",
        ].join(", ")
      );
      response.setHeader(
        "Access-Control-Expose-Headers",
        "Connect-Protocol-Version, Connect-Content-Encoding, Connect-Accept-Encoding"
      );
    }

    if (request.method === "OPTIONS") {
      response.writeHead(origin && !originAllowed ? 403 : 204);
      response.end();
      return;
    }

    connectHandler(request, response);
  });

  server.listen(port, process.env.BACKEND_HOST ?? "0.0.0.0", () => {
    console.log(`[Backend] ConnectRPC listening on http://localhost:${port}`);
  });

  return server;
}
