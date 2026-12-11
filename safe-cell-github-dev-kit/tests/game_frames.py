"""Drive the game's RAF callbacks through intermediate frames without real-time sleeps."""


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
    if canvas.evaluate("(canvas) => canvas.classList.contains('rework-scene')"):
        y = (row + 0.5) / height
        north_west = 0.32 if width == 7 else 0.30
        west = north_west + (0.2 - north_west) * y
        east = 1 - west
        x = west + (east - west) * (col + 0.5) / width
        y = 0.30 + 0.47 * y
    else:
        depth = row + 0.5 + 10 - height
        x = (500 + (col + 0.5 - width / 2) * 61 * (0.76 + depth * 0.025)) / 1000
        y = (93 + depth * 49) / 720
    return box["x"] + box["width"] * x, box["y"] + box["height"] * y


def click_tile(page, width, height, col, row, button="left"):
    page.mouse.click(*tile_position(page.locator("#field"), width, height, col, row), button=button)


def enter_campaign(page):
    page.locator("#startCampaign").click()
    page.locator("#openMap").click()
