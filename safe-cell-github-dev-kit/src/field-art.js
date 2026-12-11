import { artCatalog } from './art-catalog.js';
import { stages } from './maps.js';

async function readManifest(base, path) {
  const response = await fetch(new URL(path, base));
  if (!response.ok) throw new Error(`Art manifest ${path}: HTTP ${response.status}`);
  return response.json();
}

export async function loadArt() {
  const base = new URL('./assets/', document.baseURI);
  const catalog = typeof EMBEDDED_ART_MANIFEST !== 'undefined' ? EMBEDDED_ART_MANIFEST
    : artCatalog(...await Promise.all(['manifest.json', 'v03/manifest.json'].map(path => readManifest(base, path))));
  if (catalog.world.nodes.length !== stages.length || catalog.world.nodes.some((node, index) => {
    const stage = stages[index];
    return node.id !== index + 1 || node.name !== stage.name ||
      node.width !== stage.width || node.height !== stage.height ||
      !(node.x > 0 && node.x < 1 && node.y > 0 && node.y < 1);
  })) throw new Error('Art map nodes do not match the campaign');
  const images = Object.fromEntries(await Promise.all(
    Object.entries(catalog.images).map(async ([role, path]) => {
      const image = new Image();
      image.src = new URL(path, base).href;
      await image.decode();
      return [role, image];
    }),
  ));
  if (images.world.naturalWidth !== catalog.world.width || images.world.naturalHeight !== catalog.world.height)
    throw new Error('Operation map dimensions do not match the manifest');
  return { ...catalog, images };
}
