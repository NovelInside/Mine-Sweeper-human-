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
