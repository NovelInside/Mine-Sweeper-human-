export const artManifestPaths = [
  'manifest.json', 'v03/manifest.json', 'rework/manifest.json', 'rework/scenes-extension.json',
];

export function artCatalog(legacy, revision, rework, extension) {
  const { soil, grass, weeds, mud, sandbags, crater } = legacy.fields.southernBorder;
  const images = { crater };
  const { file, ...world } = revision.world;
  const { file: borderFile, ...border } = rework.background;
  images.world = 'v03/' + file;
  images.border = 'rework/' + borderFile;
  const scenes = { 1: { ...border, image: 'border' } };
  for (const { file, stage_id, ...scene } of extension.scenes) {
    const image = `scene${stage_id}`;
    images[image] = 'rework/' + file;
    scenes[stage_id] = { ...scene, image };
  }
  for (const { backgroundPrefix } of world.nodes.filter(node => !scenes[node.id])) {
    Object.assign(images, { soil, grass, weeds, mud, sandbags });
    for (const part of ['horizon', 'left', 'right'])
      images[backgroundPrefix + part] = `v03/backgrounds/${backgroundPrefix}_${part}.png`;
  }
  for (const role of ['prisoner', 'escort'])
    for (const direction of rework.characters.directions)
      for (const pose of ['idle', 'walk'])
        images[`${role}_${pose}_${direction}`] = 'rework/' + rework.characters.path
          .replace('{role}', role).replace('{idle|walk}', pose).replace('{direction}', direction);
  for (const name of Object.keys(revision.effects))
    images[name] = `v03/effects/${name}.png`;
  const [width, height] = rework.characters.frame;
  const { pivot, walk_frames } = rework.characters;
  return { world, scenes, images, effects: revision.effects, frame: { width, height, pivot, walk_frames } };
}
