// Prepares the copy of the game that goes on GitHub Pages: node tools/publish.js <version> <folder>
// Browsers keep files for ten minutes, so just after an upload they could mix old and new ones and break.
// Each version therefore gets its own folder, and only index.html, which points at that folder, is shared.
import { cpSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const [version, out] = process.argv.slice(2);
if (!/^[\w-]+$/.test(version ?? '') || !out) throw new Error('Usage: node tools/publish.js <version> <folder>');
rmSync(out, { recursive: true, force: true });
for (const name of readdirSync('public')) if (name !== 'index.html') cpSync(`public/${name}`, `${out}/v/${version}/${name}`, { recursive: true });
cpSync('public/icon.svg', `${out}/icon.svg`);
cpSync('public/img/share.png', `${out}/img/share.png`); // link cards need an address that never changes
const page = readFileSync('public/index.html', 'utf8').replace(/((?:href|src|srcset)=")(?!#|\/|[a-z]+:)/g, `$1v/${version}/`);
writeFileSync(`${out}/index.html`, page);
