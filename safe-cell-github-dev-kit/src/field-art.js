// Standalone builds substitute the same manifest with inline PNG URLs.
export async function loadFieldArt(id) {
  const base = new URL('./assets/', document.baseURI);
  let manifest;
  if (typeof EMBEDDED_ART_MANIFEST !== 'undefined') {
    manifest = EMBEDDED_ART_MANIFEST;
  } else {
    const response = await fetch(new URL('manifest.json', base));
    if (!response.ok) throw new Error(`Art manifest: HTTP ${response.status}`);
    manifest = await response.json();
  }
  const images = await Promise.all(
    Object.entries(manifest.fields[id]).map(async ([role, path]) => {
      const image = new Image();
      image.src = new URL(path, base).href;
      await image.decode();
      return [role, image];
    }),
  );
  return { id, images: Object.fromEntries(images), frame: manifest.character_frame };
}
