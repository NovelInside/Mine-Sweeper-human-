import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const html = await readFile('index.html', 'utf8');
const css = await readFile('style.css', 'utf8');
const license = await readFile('LICENSE', 'utf8');
// The offline release carries only the PNGs referenced by playable art sets.
const manifest = JSON.parse(await readFile('assets/manifest.json', 'utf8'));
for (const images of Object.values(manifest.fields)) {
  for (const [role, path] of Object.entries(images)) {
    const png = await readFile(`assets/${path}`);
    images[role] = `data:image/png;base64,${png.toString('base64')}`;
  }
}
const bundle = await build({
  define: { EMBEDDED_ART_MANIFEST: JSON.stringify(manifest) },
  entryPoints: ['app.js'],
  bundle: true,
  format: 'iife',
  write: false,
  charset: 'utf8',
  banner: {
    js: `/*! SAFE CELL — adapted from https://github.com/kubowania/minesweeper
${license.trim()}
*/`,
  },
});
const output = html
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`)
  .replace(
    /<script type="module">[^]*?<\/script>/,
    () => `<script>\n${bundle.outputFiles[0].text}</script>`,
  );
await writeFile('standalone.html', output);
