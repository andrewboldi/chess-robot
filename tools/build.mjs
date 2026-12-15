// Build index.html from index.src.html: typeset every <m>…</m> (inline) and <mm>…</mm> (display) with KaTeX at build
// time, so the page ships KaTeX's CSS and fonts but no math JavaScript.
// Usage: KATEX=/path/to/katex node tools/build.mjs   (KATEX defaults to the npm package unpacked in the scratch folder)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const katexPath = process.env.KATEX || join(process.env.HOME, '.cache/claude-scratch/main/site/scratch/npm/katex-0.19.1/package');
const katex = require(katexPath);

const macros = { '\\T': 'T_{#1}', '\\real': '\\textsc{real}' };
const dec = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
let n = 0;
const render = (tex, displayMode) => {
  n++;
  return katex.renderToString(dec(tex), { displayMode, throwOnError: true, macros, output: 'htmlAndMathml', strict: 'ignore' });
};
let src = readFileSync(join(root, 'index.src.html'), 'utf8');
src = src.replace(/<mm>([\s\S]*?)<\/mm>/g, (_, t) => `<div class="eq">${render(t, true)}</div>`)
         .replace(/<m>([\s\S]*?)<\/m>/g, (_, t) => render(t, false));
const banner = '<!-- Built by tools/build.mjs from index.src.html. Edit the source, then run: node tools/build.mjs -->\n';
writeFileSync(join(root, 'index.html'), src.replace('<!DOCTYPE html>\n', '<!DOCTYPE html>\n' + banner));
console.log(`typeset ${n} formulas -> index.html`);
