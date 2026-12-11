"""Drive the game's RAF callbacks through intermediate frames without real-time sleeps."""


import json
from pathlib import Path

REWORK = Path(__file__).resolve().parents[1] / "assets/rework"
BORDER = json.loads((REWORK / "manifest.json").read_text())["background"]
SCENES = {(5, 5): BORDER}
for scene in json.loads((REWORK / "scenes-extension.json").read_text())["scenes"]:
    SCENES[scene["columns"], scene["rows"]] = scene


def install(page):
    page.add_init_script("""{
      let now = 0;
      let next = [];
      Object.defineProperty(performance, 'now', {value: () => now});
      window.requestAnimationFrame = fn => next.push(fn);
      function frame(delta) {
        now += delta;
        const callbacks = next;
        next = [];
        for (const fn of callbacks) fn(now);
      }
      window.testFrames = {
        advance(ms) {
          while (ms > 0) {
            const dt = Math.min(70, ms);
            frame(dt);
            ms -= dt;
          }
        },
        finish() {
          for (let i = 0; i < 6000; i++) {
            if (!document.querySelector('#back').disabled) return;
            frame(70);
          }
          throw Error('Movement did not release the input lock');
        }
      };
    }""")


def advance(page, milliseconds):
    page.evaluate("ms => testFrames.advance(ms)", milliseconds)


def finish(page):
    page.evaluate("testFrames.finish()")


def tile_position(canvas, width, height, col, row):
    box = canvas.bounding_box()
    scene = SCENES[width, height]
    nw, ne, se, sw = scene["grid_quad"]
    t = (row + 0.5) / height
    west = nw[0] + (sw[0] - nw[0]) * min(1, t)
    east = ne[0] + (se[0] - ne[0]) * min(1, t)
    x = west + (east - west) * (col + 0.5) / width
    y = nw[1] + (sw[1] - nw[1]) * t if t <= 1 else (
        sw[1] + (row + 0.5 - height) * (scene["assembly_y"] - sw[1]) / 1.5
    )
    return box["x"] + box["width"] * x, box["y"] + box["height"] * y


def click_tile(page, width, height, col, row, button="left"):
    page.mouse.click(*tile_position(page.locator("#field"), width, height, col, row), button=button)


def enter_campaign(page):
    page.locator("#startCampaign").click()
    page.locator("#openMap").click()
