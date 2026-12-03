# Crypto Price Tracker

A real-time cryptocurrency price tracker. The Next.js page subscribes to a ConnectRPC server stream, and the Node.js backend uses Playwright to read Binance-listed prices from TradingView. The current page displays BTCUSD, ETHUSD, and SOLUSD.

The backend shares one Playwright browser and one page scraper per active ticker. Temporal workflows manage ticker scraper startup, subscriber counts, and shutdown after subscribers disconnect. The API and Temporal worker run in the same backend process so workflow activities can manage the same in-memory scraper instances that publish updates to connected clients.

## Requirements

- Node.js 20 or later
- pnpm 10 or later
- Temporal CLI for local Temporal development, or access to a Temporal service
- Chromium installed for Playwright
- A graphical display for headed Playwright (Windows desktop, Linux desktop, or Xvfb on a server)

## Run Locally

Install dependencies from the repository root:

    pnpm install --recursive
    pnpm --filter backend exec playwright install chromium

Generate the TypeScript Protobuf and ConnectRPC bindings from the shared schema:

    pnpm generate

Start a local Temporal server in its own terminal using Docker Desktop:

    docker run --rm --name temporal-dev -p 7233:7233 -p 8233:8233 temporalio/temporal:latest server start-dev --ip 0.0.0.0

In PowerShell, run the backend and frontend in separate terminals:

    $env:TEMPORAL_ADDRESS="localhost:7233"  
    pnpm --filter backend start

    pnpm --filter frontend dev

Open http://localhost:3000. The ConnectRPC API listens at http://localhost:3001.

To run without Temporal, set TEMPORAL_ENABLED=false in the backend terminal before starting it:

    $env:TEMPORAL_ENABLED = "false"
    pnpm --filter backend start

    TEMPORAL_ENABLED=false pnpm --filter backend start

## Configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| TEMPORAL_ENABLED | true unless set to false | Enables Temporal lifecycle workflows |
| TEMPORAL_ADDRESS | localhost:7233 | Temporal frontend address |
| TEMPORAL_NAMESPACE | default | Temporal namespace |
| TEMPORAL_TASK_QUEUE | crypto-price-tickers | Queue polled by the embedded worker |
| BACKEND_HOST | 0.0.0.0 | HTTP server bind address |
| BACKEND_PORT | 3001 | ConnectRPC server port |
| FRONTEND_ORIGINS | http://localhost:3000 | Comma-separated browser origins allowed by the API |
| NEXT_PUBLIC_BACKEND_URL | http://localhost:3001 | Backend URL used by the browser client |
| TRADINGVIEW_PRICE_TIMEOUT_MS | 60000 | Maximum time to wait for the first visible numeric quote before retrying |

Set FRONTEND_ORIGINS and NEXT_PUBLIC_BACKEND_URL to the deployed frontend and API URLs in production. These frontend variables are compiled into the Next.js client bundle, so configure them before building the frontend.

## Deploy

Deploy the frontend, backend, and Temporal service as separate components:

1. Build the frontend with pnpm --filter frontend build and host the resulting Next.js app on a Node.js-compatible platform. Set NEXT_PUBLIC_BACKEND_URL to the public API URL before building.
2. Run the backend as a persistent Node.js service with the Playwright Chromium browser installed. It serves the ConnectRPC API and polls the Temporal task queue from the same process. Set TEMPORAL_ADDRESS, TEMPORAL_NAMESPACE, TEMPORAL_TASK_QUEUE, BACKEND_PORT, and FRONTEND_ORIGINS for the environment.
3. Use a persistent Temporal deployment. temporal server start-dev is for local development, not production. Keep the Temporal frontend reachable from the backend, and do not expose it publicly.
4. Provide a display for headed Playwright. Linux hosts commonly use Xvfb; the browser currently launches in headed mode.
5. Terminate TLS at a trusted reverse proxy or hosting ingress, and route streaming requests to the backend without buffering or short idle timeouts. Only expose the frontend and the required ConnectRPC endpoint.

Keep at least one backend instance available for each active ticker workflow: scraper pages and RPC subscriber callbacks are held in that backend process's memory. Horizontal scaling requires routing a ticker's activity and subscribers to the same process or moving scraper execution and price fanout into a separately coordinated service.

## Protobuf Code Generation

The schema lives at Backend/src/proto/price/v1/price.proto. buf.gen.yaml generates matching TypeScript message and service descriptors into both the backend and frontend source trees. Run pnpm generate after changing the schema.

## Main Components

- Frontend/src/app/page.tsx — live ticker display
- Frontend/src/lib/price-stream-service.ts — browser ConnectRPC streaming client
- Backend/src/http-server.ts — Node.js HTTP and ConnectRPC server
- Backend/src/connect-rpc-server.tsx — streaming service implementation
- Backend/src/ticker-manager.tsx and Backend/src/ticker-scraper.tsx — shared Playwright scraper lifecycle
- Backend/src/temporal/ — workflow, activities, Temporal client, and worker
