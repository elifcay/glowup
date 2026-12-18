// Plan JSON'undan paylaşım kodu ve link üretir.
// Kullanım: node tools/plan-link.mjs plan.json [https://uygulama-adresi/]
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
const [, , file, base = ''] = process.argv;
const json = JSON.stringify(JSON.parse(readFileSync(file, 'utf8')));
const code = 'GU1.' + deflateRawSync(Buffer.from(json), { level: 9 }).toString('base64url');
console.log(code);
if (base) console.log(`${base.replace(/\/?$/, '/')}#/import?d=${code}`);
console.error(`${json.length} bayt JSON -> ${code.length} karakter kod`);
