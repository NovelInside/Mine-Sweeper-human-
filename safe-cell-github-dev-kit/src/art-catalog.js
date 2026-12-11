// Combine the uploaded v0.3 pack with reusable ART-01 ground and north walk sheets.
export function artCatalog(legacy, revision) {
  const {
    soil, grass, weeds, mud, sandbags, crater, prisonerWalk, escortWalk,
  } = legacy.fields.southernBorder;
  const images = { soil, grass, weeds, mud, sandbags, crater, prisonerWalk, escortWalk };
  const { file, ...world } = revision.world;
  images.world = 'v03/' + file;
  for (const { backgroundPrefix } of world.nodes)
    for (const part of ['horizon', 'left', 'right'])
      images[backgroundPrefix + part] = `v03/backgrounds/${backgroundPrefix}_${part}.png`;
  for (const role of ['prisoner', 'escort'])
    for (const direction of revision.characters.idleDirections)
      images[role + direction] = `v03/characters/${role}_idle_${direction}.png`;
  for (const name of Object.keys(revision.effects))
    images[name] = `v03/effects/${name}.png`;
  const [width, height] = revision.characters.frame;
  return {
    world, images, effects: revision.effects,
    frame: { width, height, pivot: revision.characters.pivot, walk_frames: legacy.character_frame.walk_frames },
  };
}
