# Spoolhouse

Independent artists publish one profile as two experiences. The fan page opens with an interactive cassette deck, record player or CD player. The press kit gives bookers a direct route to recordings, printable bio, shows, photos and contact information.

[Try Artist Studio](https://spoolhouse-tape-deck.humbleoffering69420.chatgpt.site/studio) · [Example site](https://spoolhouse-tape-deck.humbleoffering69420.chatgpt.site/a/its-a-massacre) · [Example EPK](https://spoolhouse-tape-deck.humbleoffering69420.chatgpt.site/a/its-a-massacre/epk)

## Cloudflare Workers edition

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/winman9999/spoolhouse)

Use Workers Builds with the repository root, production branch main and Worker name **spoolhouse**. Enable R2 first. Set the build command to `npm run build` and deploy command to `npm run deploy`. The deploy command runs Wrangler and applies D1 migrations. If using the button, check the same build settings. Confirm bindings DB and BUCKET and apply the migration before taking signups. Use a fresh database and bucket. Keep the bucket private. The historical Pages workflow is for an earlier static export and cannot run the backend.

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
- D1 holds artist records. Each update checks the owner's revision. R2 stores up to three featured MP3s (12 MiB each, 20 minutes maximum) plus a JPG or PNG photo (4 MiB). Replacing a file in a draft preserves the live version until republishing. Public recordings can be downloaded.

## Beta scope

Use a small pilot. Before paid signup, prioritize recoverable identities and verified email, abuse reporting, storage quotas, stronger file inspection and metadata removal, rights handling and deletion tools. No billing or paid feature restrictions are active. Keep billing credentials, deployment tokens and customer data outside Git.
