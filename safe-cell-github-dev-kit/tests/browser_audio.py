"""Exercise replaceable file-backed channels with an in-memory silent WAV fixture."""
import io
import wave

from playwright.sync_api import expect



def verify_file_playback(browser, url):
    with io.BytesIO() as data:
        with wave.open(data, "wb") as wav:
            wav.setparams((1, 1, 8000, 0, "NONE", "not compressed"))
            wav.writeframes(bytes([128]) * 8000)
        fixture = data.getvalue()

    page = browser.new_page()
    try:
        page.route("**/assets/audio/tracks.js", lambda route: route.fulfill(
            content_type="text/javascript", body="""export const tracks = {
              world:{music:'map.wav',ambience:'wind.wav'}, field:{music:'field.wav',ambience:'wind.wav'},
              effects:{step:'step.wav',safe:null}
            }"""))
        page.route("**/assets/audio/*.wav", lambda route: route.fulfill(content_type="audio/wav", body=fixture))
        page.add_init_script("""window.mediaPlays = [];
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function() {
            mediaPlays.push(this);
            return play.call(this);
          };
        """)
        page.goto(url, wait_until="networkidle")
        assert page.evaluate("mediaPlays.length") == 0
        page.click("#audio")
        page.wait_for_function("mediaPlays.length === 2 && mediaPlays.every(m => !m.paused && m.readyState >= 2)", polling=50)
        page.click("summary")
        for channel, level in [("music", 20), ("ambience", 40), ("sfx", 60)]:
            page.locator("#" + channel).evaluate("(s,v) => {s.value=v; s.dispatchEvent(new Event('input'));}", level)
        page.click("summary")
        assert page.evaluate("mediaPlays.map(m => [m.loop,m.volume])") == [[True, 0.2], [True, 0.4]]
        page.click(".stage:enabled")
        page.wait_for_function("mediaPlays.length === 3 && !mediaPlays[2].paused", polling=50)
        assert page.evaluate("mediaPlays.map(m => m.paused)") == [True, False, False]

        box = page.locator("#field").bounding_box()
        x = 500 + (4.5 - 6) * 61 * (0.76 + 9.5 * 0.025)
        page.mouse.click(box["x"] + x * box["width"] / 1000, box["y"] + (93 + 9.5 * 49) * box["height"] / 720)
        assert page.evaluate("mediaPlays.at(-1).src.endsWith('/step.wav') && !mediaPlays.at(-1).loop && mediaPlays.at(-1).volume === 0.6")
        expect(page.locator("#cameraLabel")).to_contain_text("신호 끊김", timeout=15000)
        assert page.evaluate("mediaPlays.every(m => m.paused)")
    finally:
        page.context.close()
