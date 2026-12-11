// Stage the exact runtime catalog so archived art and local audition files stay out of Pages.
import { cp, mkdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { artCatalog, artManifestPaths } from '../src/art-catalog.js';
import { tracks } from '../assets/audio/tracks.js';

const destination = process.argv[2];
if (!destination) throw new Error('Usage: node scripts/package-pages.js <new site directory>');
await mkdir(destination); // Require a fresh directory to avoid publishing stale files.
const manifests = await Promise.all(artManifestPaths.map(async path =>
  JSON.parse(await readFile(join('assets', path), 'utf8'))));
const art = artCatalog(...manifests);
const files = [
  'index.html', 'standalone.html', 'style.css', 'app.js', 'src', 'LICENSE', 'assets/audio/tracks.js',
  ...artManifestPaths.map(path => join('assets', path)),
  ...Object.values(art.images).map(path => join('assets', path)),
  ...Object.values(tracks).flatMap(group => Object.values(group).filter(Boolean))
    .map(path => join('assets/audio', path)),
];
for (const file of new Set(files)) {
  const target = join(destination, file);
  await mkdir(dirname(target), { recursive: true });
  await cp(file, target, { recursive: true });
}
