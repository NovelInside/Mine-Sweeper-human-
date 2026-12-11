// The first scene and the character set come from ART-REWORK.
// The regional map, effects and remaining scenery still use the previous packs.
export function artCatalog(legacy, revision, rework) {
  const { soil, grass, weeds, mud, sandbags, crater } = legacy.fields.southernBorder;
  const images = { soil, grass, weeds, mud, sandbags, crater };
  const { file, ...world } = revision.world;
  const { file: borderFile, ...border } = rework.background;
  images.world = 'v03/' + file;
  images.border = 'rework/' + borderFile;
  for (const { backgroundPrefix } of world.nodes.slice(1))
    for (const part of ['horizon', 'left', 'right'])
      images[backgroundPrefix + part] = `v03/backgrounds/${backgroundPrefix}_${part}.png`;
  for (const role of ['prisoner', 'escort'])
    for (const direction of rework.characters.directions)
      for (const pose of ['idle', 'walk'])
        images[`${role}_${pose}_${direction}`] = 'rework/' + rework.characters.path
          .replace('{role}', role).replace('{idle|walk}', pose).replace('{direction}', direction);
  for (const name of Object.keys(revision.effects))
    images[name] = `v03/effects/${name}.png`;
  const [width, height] = rework.characters.frame;
  const { pivot, walk_frames } = rework.characters;
  return { world, border, images, effects: revision.effects, frame: { width, height, pivot, walk_frames } };
}
