import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { extname } from 'node:path';
import { artCatalog } from '../src/art-catalog.js';
import { tracks } from '../assets/audio/tracks.js';

const html = await readFile('index.html', 'utf8');
const css = await readFile('style.css', 'utf8');
const license = await readFile('LICENSE', 'utf8');
// The offline release carries only the PNGs referenced by playable art sets.
const manifest = artCatalog(...await Promise.all(
  ['manifest.json', 'v03/manifest.json', 'rework/manifest.json', 'rework/scenes-extension.json'].map(async path => JSON.parse(await readFile('assets/' + path, 'utf8'))),
));
for (const [role, path] of Object.entries(manifest.images)) {
  const png = await readFile(`assets/${path}`);
  manifest.images[role] = `data:image/png;base64,${png.toString('base64')}`;
}
// Keep configured audio files available when the standalone game runs offline.
const audio = structuredClone(tracks);
const types = {
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.m4a': 'audio/mp4',
};
for (const group of Object.values(audio)) {
  for (const [key, path] of Object.entries(group)) {
    if (!path) continue;
    const file = await readFile(`assets/audio/${path}`);
    group[key] =
      `data:${types[extname(path).toLowerCase()] ?? 'application/octet-stream'};base64,${file.toString('base64')}`;
  }
}
const bundle = await build({
  define: {
    EMBEDDED_AUDIO_TRACKS: JSON.stringify(audio),
    EMBEDDED_ART_MANIFEST: JSON.stringify(manifest),
  },
  entryPoints: ['app.js'],
  bundle: true,
  format: 'iife',
  write: false,
  charset: 'utf8',
  banner: {
    js: `/*! Mine Sweeper — adapted from https://github.com/kubowania/minesweeper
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
