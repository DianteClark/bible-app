// App configuration. Edit these to customize your deployment.
export const CONFIG = {
  APP_NAME: 'Lamp',
  // Optional: URL of the Cloudflare Worker in /sync-worker (e.g. 'https://lamp-sync.yourname.workers.dev').
  // Leave empty to use long transfer codes only (no server needed).
  SYNC_ENDPOINT: 'https://lamp-sync.dlwc.workers.dev',
  // Cloudflare Worker in /remind-worker that sends daily reminder notifications (Web Push).
  REMIND_ENDPOINT: 'https://lamp-remind.dlwc.workers.dev',
};
