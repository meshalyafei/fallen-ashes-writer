// Locks the built app behind a password. The page is AES-GCM encrypted;
// the browser decrypts it only with the right password.
import { readFileSync, writeFileSync } from 'node:fs';
import { webcrypto as crypto } from 'node:crypto';

const pw = process.env.SITE_PASSWORD;
if (!pw) { console.error('SITE_PASSWORD is missing: refusing to publish an unlocked site.'); process.exit(1); }
const file = process.argv[2] || 'dist/index.html';
const html = readFileSync(file);
const ITER = 600000;
// Fixed salt (not secret) so a remembered key keeps working after each new version.
const salt = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fallen-ashes-writer-v1'))).slice(0, 16);
const iv = crypto.getRandomValues(new Uint8Array(12));
const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, true, ['encrypt']);
const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, html));
const b64 = (u) => Buffer.from(u).toString('base64');
const gate = readFileSync(new URL('./gate.html', import.meta.url), 'utf8')
  .replace('__SALT__', b64(salt)).replace('__IV__', b64(iv)).replace('__ITER__', String(ITER))
  .replace('__DATA__', b64(ct));
writeFileSync(file, gate);
console.log('Locked', file, (gate.length / 1024 / 1024).toFixed(2), 'MB');
