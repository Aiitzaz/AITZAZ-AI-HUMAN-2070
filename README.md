# AITZAZ AI — HUMAN 2070

## AI backend (Cloudflare Workers AI)

The secure chat API lives in `src/index.js`. The model runs server-side through a Cloudflare Workers AI binding; no provider API key is placed in the browser.

### Deploy without a paid plan

1. In Cloudflare, open **Workers & Pages** and create a Worker.
2. Deploy a starter Worker, then open **Edit code** and replace its code with the contents of `src/index.js`.
3. In the Worker settings, open **Bindings** → **Add** → **Workers AI**.
4. Set the variable name to exactly `AI`, save, and redeploy.
5. Test `https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/health`. It should return JSON with `"ok":true`.
6. Copy the Worker URL. The website frontend will be connected to it in a follow-up configuration commit.

The `wrangler.toml` file also records the binding for CLI deployments.

### Free usage and safeguards

Cloudflare currently documents 10,000 Workers AI Neurons per day on its Workers Free plan. Requests stop when the free allocation or other free limits are reached; do not upgrade to a paid plan unless the owner explicitly approves. See [Cloudflare Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/).

The endpoint validates message size and count and only accepts browser requests from the published GitHub Pages origin. CORS is not authentication; do not use this public demo endpoint for private or sensitive conversations. Cloudflare may change model availability or free limits.

### Frontend

The public website remains hosted on GitHub Pages. The chat frontend must be configured with the deployed Worker URL before live AI replies are enabled.
