"""Verify v0.3 sprite selection, impact alignment and hidden tiles in Chromium."""
import argparse
import base64
import json
import shutil
from pathlib import Path

from game_frames import advance, finish, install
from playwright.sync_api import expect, sync_playwright


def compare_layouts(page):
    # Independent renderers and boards leave the player's campaign untouched.
    page.evaluate("""async () => {
      const { createRenderer } = await import('./src/renderer.js');
      const { loadArt } = await import('./src/field-art.js');
      const { stages } = await import('./src/maps.js');
      const { createBoard } = await import('./src/rules.js');
      const art = await loadArt();
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 720;
      const renderer = createRenderer(canvas, canvas.cloneNode(), canvas.cloneNode());
      for (const [index, stage] of stages.entries()) {
        const field = {...stage, index, seed: 42, tiles: createBoard(stage)};
        const scene = {campaign: {queue: []}, field, hover: -1};
        function pixels(pack) {
          renderer.buildTerrain(field, pack);
          renderer.drawField(0, scene);
          return canvas.toDataURL();
        }
        const hidden = pixels(art);
        if (hidden === pixels(null)) throw Error('Missing field artwork');
        for (const tile of field.tiles) tile.kind = tile.kind === 'bomb' ? 'valid' : 'bomb';
        if (hidden !== pixels(art)) throw Error('Hidden tile kinds changed the picture');
        field.tiles[0].checked = true;
        field.tiles[0].kind = 'bomb';
        const discovered = pixels(art);
        field.tiles[0].kind = 'valid';
        if (discovered === pixels(art)) throw Error('Discovery did not distinguish the tile');
      }
    }""")


def trace_art(page):
    root = Path(__file__).resolve().parents[1]
    images = [
        *root.glob("assets/v03/characters/*idle*.png"),
        *root.glob("assets/v03/effects/*.png"),
        *root.glob("assets/characters/*walk_north.png"),
    ]
    sources = {
        image.stem: [image.relative_to(root).as_posix(), base64.b64encode(image.read_bytes())[-160:].decode()]
        for image in images
    }
    page.add_init_script("window.artSources = " + json.dumps(sources))
    page.add_init_script("""{
      const draw = CanvasRenderingContext2D.prototype.drawImage;
      const names = new WeakMap();
      window.poses = {};
      window.effects = {};
      CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
        if (image instanceof HTMLImageElement && args.length === 8 &&
            ['field', 'closeup'].includes(this.canvas.id)) {
          if (!names.has(image)) {
            const match = Object.entries(artSources).find(([, [path, suffix]]) =>
              image.src.endsWith('/' + path) || image.src.endsWith(suffix));
            names.set(image, match?.[0]);
          }
          const name = names.get(image);
          const [sx, sy, sw, sh, x, y, width, height] = args;
          const effect = ['blast','smoke','dust'].includes(name);
          if (name && (sy !== 0 || this.imageSmoothingEnabled)) throw Error('Invalid pixel art sampling');
          if (effect && this.canvas.id === 'field') {
            effects[name] = { x: x + width / 2, y: y + height * (sh - 6) / sh };
          } else if (name?.startsWith('escort_') && this.canvas.id === 'field') {
            const footY = y + height * 90 / 96;
            if (footY < 640) window.groundEscort = { x: x + width / 2, y: footY };
          } else if (name && this.canvas.id === 'closeup') {
            if (sw !== 64 || sh !== 96) throw Error('Invalid character frame size');
            poses[name.split('_')[0]] = { name, frame: sx / 64 };
          }
        }
        return draw.call(this, image, ...args);
      };
    }""")


def play(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda request: errors.append(request.url))
    trace_art(page)
    install(page)
    page.goto(url, wait_until="networkidle")
    if url.endswith("/standalone.html"):
        page.context.set_offline(True)
    else:
        compare_layouts(page)
    page.locator(".stage:enabled").click()
    expect(page.locator("#field.pixel-art")).to_be_visible()
    advance(page, 32)

    def tile(col, row):
        box = page.locator("#field").bounding_box()
        depth = row + 5.5
        x = 500 + (col + 0.5 - 2.5) * 61 * (0.76 + depth * 0.025)
        page.mouse.click(box["x"] + x * box["width"] / 1000,
                         box["y"] + (93 + depth * 49) * box["height"] / 720)

    def sprite(role, suffix):
        pose = page.evaluate("role => poses[role]", role)
        assert pose["name"] == role + "_" + suffix, pose
        return pose["frame"]

    tile(2, 4)
    advance(page, 100)
    prisoner_frames, escort_frames = [], []
    for _ in range(7):
        advance(page, 417)
        prisoner_frames.append(sprite("prisoner", "walk_north"))
        escort_frames.append(sprite("escort", "walk_north"))
    for frames in (prisoner_frames, escort_frames):
        assert sorted(frames[:6]) == list(range(6)) and frames[-1] == frames[0], frames
    assert "dust" in page.evaluate("effects")
    finish(page)
    for col, row, direction in [(2, 3, "north"), (2, 2, "north"), (2, 1, "north"),
                                (1, 1, "west"), (2, 1, "east"), (2, 2, "south"), (2, 1, "north"),
                                (1, 1, "west")]:
        tile(col, row)
        advance(page, 450)
        suffix = "walk_north" if direction == "north" else "idle_" + direction
        sprite("prisoner", suffix)
        if direction == "west" and col == 1:
            sprite("escort", "walk_north")
        finish(page)
        sprite("prisoner", "idle_" + direction)
        sprite("escort", "idle_" + direction)
    tile(1, 2)
    advance(page, 2900)
    expect(page.locator("#cameraLabel")).to_contain_text("신호 끊김")
    effects = page.evaluate("effects")
    for name in ("smoke", "blast"):
        assert abs(effects[name]["x"] - (500 - 61 * (0.76 + 7.5 * 0.025))) < 0.001
        assert abs(effects[name]["y"] - (93 + 7.5 * 49)) < 0.001
    at_loss = page.evaluate("groundEscort")
    sprite("escort", "idle_south")
    advance(page, 699)
    assert page.evaluate("groundEscort") == at_loss
    sprite("escort", "idle_south")
    advance(page, 101)
    expect(page.locator("#cameraLabel")).to_contain_text("귀환")
    sprite("escort", "idle_west")
    assert page.evaluate("groundEscort") == at_loss
    advance(page, 100)
    assert page.evaluate("groundEscort") == at_loss
    advance(page, 20)
    sprite("escort", "walk_north")
    assert page.evaluate("groundEscort.y") < at_loss["y"]
    finish(page)
    sprite("escort", "idle_south")
    sprite("prisoner", "idle_north")
    assert not errors, errors


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        play(browser.new_page(viewport={"width": 1440, "height": 1100}), args.url)
        browser.close()
    print("PASS: hidden terrain, four directional poses, six north frames, and ground effects")
