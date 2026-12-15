# Spoolhouse

Independent artists publish one profile as two experiences. The fan page opens with an interactive cassette deck, record player or CD player. The press kit gives bookers a direct route to recordings, printable bio, shows, photos and contact information.

[Try Artist Studio](https://spoolhouse.winman9999.workers.dev/studio) · [Example site](https://spoolhouse.winman9999.workers.dev/a/its-a-massacre) · [Example EPK](https://spoolhouse.winman9999.workers.dev/a/its-a-massacre/epk)

## Cloudflare Workers edition

Spoolhouse uses Workers Free, the included workers.dev address, D1 for artist records and Workers KV for uploaded media. No R2 subscription, paid plan or custom domain is required. Keep Workers on Free. The account shares [Workers](https://developers.cloudflare.com/workers/platform/pricing/), [D1](https://developers.cloudflare.com/d1/platform/pricing/) and [KV](https://developers.cloudflare.com/kv/platform/pricing/) allowances. At the free limits, affected requests can fail. KV includes 1 GB of storage and 1,000 writes per day across the account. New uploads can take time to propagate.

For the existing Worker, use Workers Builds with the repository root, production branch `main`, Worker name `spoolhouse`, build command `npm run build` and deploy command `npx wrangler deploy`. The production schema is initialized. Review any future D1 migrations and apply them with `npx wrangler d1 migrations apply spoolhouse-db --remote`. The checked-in IDs point to the existing DB and MEDIA bindings. For an independent installation create your own D1 database and KV namespace, replace both IDs, and initialize the database before accepting users.

For a manual dashboard deployment, `node portable/dashboard.mjs` creates `dist/dashboard.js`. Attach the same DB and MEDIA bindings and configure the rate limits in wrangler.jsonc. This fallback serves demo recordings, image textures and the font from the original public player. A full Wrangler build packages those assets locally.

For local development with Node 22.13+ run:

```sh
npm install
npm run build
npm run localdb
npm test
npm run dev
```

The build stages the 11 demo MP3s from the existing public player and verifies their SHA-256 digests. They stay out of source control. If the source is unavailable, restore public/audio/tape-1.mp3 through tape-11.mp3 from the original export before building. The app serves the files locally after deployment. No user uploads or private credentials belong in this repository.

The direct Worker uses a generated 256-bit private studio key. Store it in a password manager. The server stores only the SHA-256 digest as the owner ID. A secure HTTP-only cookie lasts seven days, after which the key is needed again. A lost key cannot be recovered. The separate ChatGPT Sites edition uses its own sign-in, database and bucket. Edits are not mirrored across hosts.

## Routes and behavior

- / retains the original featured player including device-local mixtapes.
- /studio reserves one slug per owner. Save edits privately or publish both views. File uploads also save the current draft.
- /preview and /preview?epk require the owner session.
- /a/{slug} and /a/{slug}/epk use only the last published snapshot. The reserved its-a-massacre example draws from the featured collection.
- D1 holds artist records. Each update checks the owner's revision. KV stores up to three featured MP3s (12 MiB each, 20 minutes maximum) plus a JPG or PNG photo (4 MiB). Replacing a file in a draft preserves the live version until republishing. Public recordings can be downloaded.

## Beta scope

Use a small pilot. Before paid signup, prioritize recoverable identities and verified email, abuse reporting, storage quotas, stronger file inspection and metadata removal, rights handling and deletion tools. No billing or paid feature restrictions are active. Keep billing credentials, deployment tokens and customer data outside Git.
