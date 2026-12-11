"""Check ART-REWORK in Chromium and optionally capture the first field and a motion sequence."""
import argparse
import base64
import json
import shutil
from pathlib import Path

from game_frames import advance, click_tile, enter_campaign, finish, install, tile_position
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
      const renderer = createRenderer(canvas, canvas.cloneNode());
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
    images = [*root.glob("assets/rework/characters/*.png"), *root.glob("assets/v03/effects/*.png")]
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
        if (this.canvas.id !== 'field') return draw.call(this, image, ...args);
        if (image instanceof HTMLCanvasElement && args.length === 2) {
          window.poses = {};
          window.effects = {};
        }
        if (image instanceof HTMLImageElement && args.length === 8) {
          if (!names.has(image)) {
            const match = Object.entries(artSources).find(([, [path, suffix]]) =>
              image.src.endsWith('/' + path) || image.src.endsWith(suffix));
            names.set(image, match?.[0]);
          }
          const name = names.get(image);
          const [sx, sy, sw, sh, x, y, width, height] = args;
          const effect = ['blast','smoke','dust'].includes(name);
          if (name && (sy !== 0 || this.imageSmoothingEnabled)) throw Error('Invalid pixel art sampling');
          if (effect) {
            effects[name] = { x: x + width / 2, y: y + height * (sh - 6) / sh };
          } else if (sw === 64 && sh === 96) {
            if (!name) throw Error('A sprite outside the ART-REWORK catalog was drawn');
            const [role, action, direction] = name.split('_');
            // Waiting actors share the idle sheet. Ignore the two fixed queue scales.
            if (role === 'escort' || (height !== sh * 0.76 && height !== sh * 0.40)) {
              poses[role] = { action, direction, frame: sx / 64, x: x + width / 2, y: y + height * 90 / 96 };
            }
          }
        }
        return draw.call(this, image, ...args);
      };
    }""")


def enter_border(page, url):
    install(page)
    # Exercise the visuals with a stored mute choice. Native audio is covered in browser_audio.
    page.add_init_script("""Math.random = () => 0.999999;
      localStorage.setItem('safe-cell.audio.v1', '{"muted":true}');
    """)
    page.goto(url, wait_until="networkidle")
    if url.endswith("/standalone.html"):
        page.context.set_offline(True)
    enter_campaign(page)
    page.locator(".stage:enabled").click()
    field = page.locator("#field.rework-scene")
    expect(field).to_be_visible()
    expect(page.locator("#closeup")).to_have_count(0)
    box = field.bounding_box()
    assert abs(box["width"] / box["height"] - 1.5) < 0.004
    advance(page, 32)
    return field


def play(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda request: errors.append(request.url))
    trace_art(page)
    field = enter_border(page, url)
    if url.endswith("/index.html"):
        compare_layouts(page)
    page.set_viewport_size({"width": 1000, "height": 1000})
    box = field.bounding_box()
    assert abs(box["width"] / box["height"] - 1.5) < 0.004
    # Assembly is below the board. Clicking there cannot issue a move.
    click_tile(page, 5, 5, 2, 5.5)
    expect(page.locator("#logCount")).to_have_text("0건")

    def command(col, row):
        click_tile(page, 5, 5, col, row)

    def steps(cells, direction, verify_frames=True):
        frames = {"prisoner": set(), "escort": set()}
        for col, row in cells:
            command(col, row)
            samples = page.evaluate("""() => {
                const frames = [];
                for (let i = 0; i < 140 && document.querySelector('#back').disabled; i++) {
                  testFrames.advance(50);
                  frames.push({ actors: poses, dust: effects.dust, busy: document.querySelector('#back').disabled });
                }
                return frames;
            }""")
            assert samples and not samples[-1]["busy"]
            for sample in samples:
                for role, pose in sample["actors"].items():
                    if pose["action"] == "walk" and pose["direction"] == direction:
                        frames[role].add(pose["frame"])
            assert any(sample.get("dust") for sample in samples)
            for role, pose in samples[-1]["actors"].items():
                assert (pose["action"], pose["direction"]) == ("idle", direction), (role, pose)
            foot = samples[-1]["actors"]["prisoner"]
            x, y = tile_position(field, 5, 5, col, row)
            box = field.bounding_box()
            assert abs(foot["x"] / 1080 - (x - box["x"]) / box["width"]) < 0.00001
            assert abs(foot["y"] / 720 - (y - box["y"]) / box["height"]) < 0.00001
        if verify_frames:
            assert all(indices == set(range(6)) for indices in frames.values()), (direction, frames)

    steps([(2, 4), (2, 3), (2, 2), (2, 1)], "north")
    steps([(3, 1)], "east", verify_frames=False)
    steps([(2, 1), (1, 1)], "west")
    steps([(2, 1), (3, 1)], "east")
    steps([(2, 1)], "west", verify_frames=False)
    steps([(2, 2), (2, 3), (2, 4)], "south")
    steps([(2, 3), (2, 2), (2, 1)], "north")
    steps([(1, 1)], "west", verify_frames=False)
    command(1, 2)
    advance(page, 2900)
    expect(page.locator("#fieldBanner")).to_contain_text("신호 끊김")
    effects = page.evaluate("effects")
    for name in ("smoke", "blast"):
        x, y = tile_position(field, 5, 5, 1, 2)
        box = field.bounding_box()
        assert abs(effects[name]["x"] / 1080 - (x - box["x"]) / box["width"]) < 0.00001
        assert abs(effects[name]["y"] / 720 - (y - box["y"]) / box["height"]) < 0.00001

    at_loss = page.evaluate("poses.escort")
    assert at_loss["action"] == "idle" and at_loss["direction"] == "south"
    advance(page, 699)
    assert page.evaluate("poses.escort") == at_loss
    advance(page, 101)
    expect(page.locator("#fieldBanner")).to_contain_text("귀환")
    turned = page.evaluate("poses.escort")
    assert turned["action"] == "idle" and turned["direction"] == "west"
    assert (turned["x"], turned["y"]) == (at_loss["x"], at_loss["y"])
    advance(page, 100)
    advance(page, 20)
    returning = page.evaluate("poses.escort")
    assert returning["action"] == "walk" and returning["direction"] == "north"
    assert returning["y"] < at_loss["y"]
    frames = page.evaluate("""() => {
        const south = new Set();
        for (let i = 0; i < 100 && document.querySelector('#back').disabled; i++) {
          testFrames.advance(40);
          if (poses.escort.action === 'walk' && poses.escort.direction === 'south') south.add(poses.escort.frame);
        }
        return [...south];
    }""")
    assert set(frames) == set(range(6)), frames
    finish(page)
    assert page.evaluate("[poses.escort.action, poses.escort.direction, poses.prisoner.direction]") == [
        "idle", "south", "north"
    ]
    assert not errors, errors


def capture_review(page, url, directory):
    directory.mkdir(parents=True, exist_ok=True)
    field = enter_border(page, url)
    page.locator("#battle").screenshot(path=directory / "southern-border.png")
    for row in (4, 3, 2, 1):
        click_tile(page, 5, 5, 2, row)
        finish(page)
    page.locator("#fieldBanner").scroll_into_view_if_needed()
    box = field.bounding_box()
    frames = directory / "frames"
    frames.mkdir(exist_ok=True)
    frame = 0

    def record(duration_frames):
        nonlocal frame
        for _ in range(duration_frames):
            page.screenshot(path=frames / f"{frame:04}.png", clip=box)
            advance(page, 80)
            frame += 1

    record(4)
    click_tile(page, 5, 5, 1, 1)
    record(39)
    click_tile(page, 5, 5, 1, 2)
    record(126)
    expect(page.locator("#back")).to_be_enabled()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("--captures", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        play(browser.new_page(viewport={"width": 1440, "height": 1100}), args.url)
        if args.captures:
            capture_review(browser.new_page(viewport={"width": 1440, "height": 1100}), args.url, args.captures)
        browser.close()
    print("PASS: aligned background, hidden terrain, six frames in four directions for both roles, turn and escort return")
