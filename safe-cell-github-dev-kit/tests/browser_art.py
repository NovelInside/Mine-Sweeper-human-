"""Test the first field in Chromium. Optionally save two unedited gameplay captures."""
import argparse
import shutil
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def compare_layouts(page):
    # Use separate canvases and independent state; the player's campaign stays untouched.
    page.evaluate("""async () => {
      const { createRenderer } = await import('./src/renderer.js');
      const { loadFieldArt } = await import('./src/field-art.js');
      const { stages } = await import('./src/maps.js');
      const { createBoard } = await import('./src/rules.js');
      const art = await loadFieldArt(stages[0].art);
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 720;
      const renderer = createRenderer(canvas, canvas.cloneNode(), canvas.cloneNode());
      const field = {index: 0, seed: 42, tiles: createBoard(stages[0])};
      const scene = {campaign: {queue: []}, field, speed: 1, hover: -1, effects: []};
      function pixels(pack) {
        renderer.buildTerrain(field, pack);
        renderer.drawField(0, scene);
        return canvas.toDataURL();
      }
      const hidden = pixels(art);
      if (hidden === pixels(null)) throw Error('First-field artwork missing');
      for (const t of field.tiles) t.kind = t.kind === 'bomb' ? 'valid' : 'bomb';
      if (hidden !== pixels(art)) throw Error('Hidden tile kinds changed the picture');
      field.tiles[0].checked = true;
      field.tiles[0].kind = 'bomb';
      const discovered = pixels(art);
      field.tiles[0].kind = 'valid';
      if (discovered === pixels(art)) throw Error('Discovery did not distinguish the tile');
      field.index = 1;
      if (pixels(art) !== pixels(null)) throw Error('First-field artwork leaked into stage 2');
    }""")


def play(page, url, captures):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda req: errors.append(req.url))
    # Observe actual drawImage calls, including the embedded sheets of the standalone release.
    page.add_init_script("""Math.random = () => 0.135;
      window.walkSheets = new Map();
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
        if (this.canvas.id === 'field' && image instanceof HTMLImageElement &&
            image.naturalWidth === 384 && args.length === 8) {
          const [sx, sy, sw, sh, x, y, width, height] = args;
          if (sy !== 0 || sw !== 64 || sh !== 96 || this.imageSmoothingEnabled)
            throw Error('Invalid pixel sprite sampling');
          walkSheets.set(image, {frame: sx / 64, footY: y + height * 90 / 96});
        }
        return draw.call(this, image, ...args);
      };
    """)
    page.clock.install()
    page.goto(url, wait_until="networkidle")
    standalone = page.url.endswith("/standalone.html")
    if standalone:
        page.context.set_offline(True)
    else:
        compare_layouts(page)
    page.clock.pause_at(page.evaluate("Date.now() + 5000"))
    page.locator(".stage:enabled").click()
    field = page.locator("#field")
    expect(page.locator("#field.pixel-art")).to_be_visible()
    page.clock.fast_forward(32)

    def capture(name):
        if captures:
            captures.mkdir(exist_ok=True, parents=True)
            page.locator("#battle").screenshot(path=captures / (name + ".png"))

    def step(row):
        box = field.bounding_box()
        gy = row + 0.5
        x = 500 - 0.5 * 61 * (0.76 + gy * 0.025)
        page.mouse.click(box["x"] + x * box["width"] / 1000,
                         box["y"] + (93 + gy * 49) * box["height"] / 720)

    capture("southern-border")
    for row in (9, 8):
        step(row)
        page.clock.fast_forward(5000)
        page.clock.fast_forward(5000)
        expect(page.locator("#message")).to_contain_text("생존")

    step(7)
    page.clock.fast_forward(700)
    frames = []
    for _ in range(7):
        page.clock.fast_forward(140)
        poses = page.evaluate("[...walkSheets.values()]")
        assert len(poses) == 2, "Both walking sheets must render on the field"
        prisoner, escort = poses
        assert prisoner["footY"] < escort["footY"], "The escort must trail the prisoner going north"
        assert prisoner["frame"] == escort["frame"]
        frames.append(prisoner["frame"])
    assert sorted(frames[:6]) == list(range(6)) and frames[-1] == frames[0], frames
    assert all(b == (a + 1) % 6 for a, b in zip(frames, frames[1:])), frames
    expect(page.locator("#cameraLabel")).to_contain_text("이동")
    capture("north-walk")
    assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("--captures", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        page = browser.new_page(viewport={"width": 1440, "height": 1100})
        play(page, args.url, args.captures)
        browser.close()
    print("PASS: first-field artwork and both six-frame north walks")
