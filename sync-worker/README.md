# Optional: short sync codes (Cloudflare Worker)

The app works without this. By default "Move to another device" makes a long
transfer code that contains your data, with no server involved.

If you'd like **6-character codes** (like `K7QP2M`) instead:

1. Install Wrangler: `npm i -g wrangler` and run `wrangler login`.
2. Create the storage: `wrangler kv namespace create CODES`. Copy the `id` it prints into `wrangler.toml`.
3. Deploy: `cd sync-worker && wrangler deploy`.
4. Put the URL it prints (e.g. `https://lamp-sync.<you>.workers.dev`) into `js/config.js` → `SYNC_ENDPOINT`.

Codes expire after 30 days. Cloudflare's free plan covers 100k requests/day.

## Reading groups

The same worker also stores shared reading-plan groups under `g:<CODE>` keys (13-month TTL, max 40 members):
`POST /group` creates one, `GET /group/CODE` reads it, `POST /group/CODE/me|note|leave` updates progress, posts an encouragement or leaves.
