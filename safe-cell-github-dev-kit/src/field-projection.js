// Projection and inverse share the same horizontal bounds at each board row.
export function fieldProjection({ width, height }, scene, canvas) {
  const { width: w, height: h } = canvas;
  let north, south, westAt, eastAt, southStep;
  if (scene) {
    const [[nwX, nwY], [neX], [seX, seY], [swX]] = scene.grid_quad;
    north = nwY * h;
    south = seY * h;
    westAt = (t) => (nwX + (swX - nwX) * t) * w;
    eastAt = (t) => (neX + (seX - neX) * t) * w;
    southStep = (scene.assembly_y * h - south) / 1.5;
  } else {
    north = 93 + (10 - height) * 49;
    south = 93 + 10 * 49;
    const span = (t) => width * 61 * (0.76 + (10 - height + height * t) * 0.025);
    westAt = (t) => 500 - span(t) / 2;
    eastAt = (t) => 500 + span(t) / 2;
    southStep = 49;
  }
  function project(x, y) {
    const row = y / height;
    const t = scene ? Math.min(row, 1) : row;
    const west = westAt(t);
    return {
      x: west + (eastAt(t) - west) * x / width,
      y: scene && row > 1 ? south + (y - height) * southStep : north + (south - north) * row,
    };
  }
  function hitTile(point) {
    const t = (point.y - north) / (south - north);
    if (t < 0 || t >= 1) return -1;
    const west = westAt(t);
    const col = (point.x - west) / (eastAt(t) - west) * width;
    return col < 0 || col >= width ? -1 : Math.floor(t * height) * width + Math.floor(col);
  }
  return { project, hitTile };
}
