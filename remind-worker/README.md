# Daily reminders (Cloudflare Worker)

Sends one Web Push notification a day at each user's chosen local time.

- Deployed at `https://lamp-remind.dlwc.workers.dev` (set in `js/config.js` → `REMIND_ENDPOINT`).
- Subscriptions are stored in the `lamp-sync` KV namespace under the `sub:` prefix.
- A cron runs every 15 minutes; expired subscriptions (404/410) are removed automatically.
- The VAPID private key is the Worker secret `VAPID_PRIVATE_JWK` (not in the repo).
  The public key is in `wrangler.toml`. If you ever rotate it, every user must turn reminders on again.

Deploy changes: `cd remind-worker && wrangler deploy`.

iPhone note: iOS only allows web notifications for apps added to the Home Screen (iOS 16.4+).
