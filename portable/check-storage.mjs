// Guard the self-funded pilot against accidentally reintroducing an R2 dependency.
// The actual Workers plan is managed separately in the Cloudflare dashboard.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
assert.ok(!config.r2_buckets?.length,'Spoolhouse is on Workers Free. Remove R2 bindings for the pilot.');
assert.ok(config.kv_namespaces?.some(ns=>ns.binding==='MEDIA'&&ns.id),'Missing Workers KV binding MEDIA');
assert.ok(config.d1_databases?.some(db=>db.binding==='DB'&&db.database_id),'Missing D1 binding DB');
console.log('Verified D1 and Workers KV configuration without R2.');
