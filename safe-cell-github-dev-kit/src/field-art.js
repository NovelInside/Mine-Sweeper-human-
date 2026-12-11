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
    : artCatalog(...await Promise.all(['manifest.json', 'v03/manifest.json', 'rework/manifest.json', 'rework/scenes-extension.json'].map(path => readManifest(base, path))));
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
  for (const [id, scene] of Object.entries(catalog.scenes)) {
    const stage = stages[Number(id) - 1];
    if (!stage || (scene.columns && (scene.columns !== stage.width || scene.rows !== stage.height)))
      throw new Error(`Art scene ${id} dimensions do not match the campaign`);
  }
  for (const { image, width, height } of [{ ...catalog.world, image: 'world' }, ...Object.values(catalog.scenes)]) {
    const { naturalWidth, naturalHeight } = images[image];
    if (naturalWidth !== width || naturalHeight !== height)
      throw new Error(`Image ${image} dimensions do not match the manifest`);
  }
  for (const [role, image] of Object.entries(images)) {
    if (!/^(prisoner|escort)_/.test(role)) continue;
    const { width, height, walk_frames } = catalog.frame;
    const frames = role.includes('_walk_') ? walk_frames : 1;
    if (image.naturalWidth !== width * frames || image.naturalHeight !== height)
      throw new Error(`Sprite ${role} dimensions do not match the manifest`);
  }
  return { ...catalog, images };
}
