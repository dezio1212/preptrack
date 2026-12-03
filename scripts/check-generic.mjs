// Memastikan kode mesin (src) tidak mengandung istilah ujian tertentu.
// Semua yang spesifik ujian harus berada di folder paket/ (data), bukan di kode.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const AKAR = path.resolve(import.meta.dirname, '..');
const FOLDER = ['shared/src', 'server/src', 'web/src', 'web/public', 'web/index.html'];
const TERLARANG = /\b(cpns|casn|sscasn|bkn|twk|tiu|tkp|skd|skb|toefl|ielts|utbk)\b/i;

function telusuri(p) {
  const s = statSync(p);
  if (s.isFile()) return [p];
  return readdirSync(p).flatMap((f) => telusuri(path.join(p, f)));
}

const temuan = [];
for (const f of FOLDER) {
  let berkas;
  try {
    berkas = telusuri(path.join(AKAR, f));
  } catch {
    continue;
  }
  for (const file of berkas) {
    if (!/\.(ts|tsx|js|mjs|html|css|json|webmanifest)$/.test(file)) continue;
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((baris, i) => {
        const m = baris.match(TERLARANG);
        if (m) temuan.push(`${path.relative(AKAR, file)}:${i + 1}  "${m[0]}"  → ${baris.trim().slice(0, 100)}`);
      });
  }
}

if (temuan.length) {
  console.error(`✗ Ditemukan ${temuan.length} istilah khusus ujian di kode mesin:\n` + temuan.join('\n'));
  process.exit(1);
}
console.log('✓ Kode mesin generik: tidak ada istilah khusus ujian di src.');
