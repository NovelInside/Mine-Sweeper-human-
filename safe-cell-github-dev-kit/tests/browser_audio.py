"""Exercise replaceable channels and the shipped Ogg assets in Chromium."""
import io
import wave

from playwright.sync_api import expect

from game_frames import advance, click_tile, enter_campaign, finish, install


def click_entry_tile(page, column):
    expect(page.locator("#field")).to_have_class("pixel-art rework-scene")
    click_tile(page, 5, 5, column, 4)


def verify_file_playback(browser, url):
    with io.BytesIO() as data:
        with wave.open(data, "wb") as wav:
            wav.setparams((1, 1, 8000, 0, "NONE", "not compressed"))
            wav.writeframes(bytes([128]) * 8000)
        fixture = data.getvalue()

    page = browser.new_page()
    page.add_init_script("Math.random = () => 0.999999")
    try:
        page.route("**/assets/audio/tracks.js", lambda route: route.fulfill(
            content_type="text/javascript", body="""export const tracks = {
              world:{music:'map.wav',ambience:'wind.wav'}, field:{music:'field.wav',ambience:'wind.wav'},
              effects:{step:'step.wav',safe:null}
            }"""))
        page.route("**/assets/audio/*.wav", lambda route: route.fulfill(content_type="audio/wav", body=fixture))
        page.add_init_script("""window.mediaPlays = [];
          window.synthStarts = 0;
          const start = OscillatorNode.prototype.start;
          OscillatorNode.prototype.start = function (...args) {
            synthStarts++;
            return start.apply(this, args);
          };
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
        enter_campaign(page)
        page.click(".stage:enabled")
        page.wait_for_function("mediaPlays.length === 3 && !mediaPlays[2].paused", polling=50)
        assert page.evaluate("mediaPlays.map(m => m.paused)") == [True, False, False]

        click_entry_tile(page, 1)
        assert page.evaluate("mediaPlays.at(-1).src.endsWith('/step.wav') && !mediaPlays.at(-1).loop && mediaPlays.at(-1).volume === 0.6")
        # Observe the 700 ms loss hold without relying on assertion backoff.
        page.wait_for_function(
            "document.querySelector('#fieldBanner').textContent.includes('신호 끊김')",
            polling=50,
            timeout=15000,
        )
        assert page.evaluate("mediaPlays.every(m => m.paused)")
        expect(page.locator("#back")).to_be_enabled(timeout=15000)
        click_entry_tile(page, 2)
        page.wait_for_function("synthStarts === 2", polling=50)
    finally:
        page.context.close()


def verify_shipped_audio(browser, url):
    page = browser.new_page()
    page.add_init_script("Math.random = () => 0.999999")
    try:
        page.add_init_script("""window.mediaPlays = [];
          window.mediaErrors = [];
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function() {
            const index = mediaPlays.push(this) - 1;
            this.addEventListener('error', () => mediaErrors.push(index));
            return play.call(this);
          };
        """)
        install(page)
        page.goto(url)
        standalone = url.endswith("/standalone.html")
        if standalone:
            page.context.set_offline(True)

        def verify_loops(first, names, durations, levels):
            page.wait_for_function("""first => mediaPlays.length >= first + 2 &&
                mediaPlays.slice(first, first + 2).every(m => !m.paused && m.currentTime > 0)""", arg=first, polling=50)
            assert page.evaluate("first => mediaPlays.slice(first, first + 2).map(m => m.volume)", first) == levels
            for offset, (name, duration) in enumerate(zip(names, durations)):
                verify_source(first + offset, name, duration, loop=True)
            # Speed up native playback to observe a wrap even on servers without Range support.
            page.evaluate("""first => mediaPlays.slice(first, first + 2).forEach(m => {
                let previous = m.currentTime;
                m.addEventListener('timeupdate', () => {
                    if (previous - m.currentTime > 1) {
                        m.dataset.looped = 'true';
                        m.playbackRate = 1;
                    }
                    previous = m.currentTime;
                });
                m.playbackRate = 8;
            })""", first)
            page.wait_for_function("""first => mediaPlays.slice(first, first + 2).every(
                m => m.dataset.looped === 'true' && !m.paused && m.currentTime > 0)""", arg=first, polling=50)

        def verify_source(index, name, duration, loop):
            source, actual_duration, actual_loop = page.evaluate("""index => {
                const m = mediaPlays[index];
                const source = m.src.startsWith('data:') ? m.src.split(',')[0] : new URL(m.src).pathname;
                return [source, m.duration, m.loop];
            }""", index)
            if standalone:
                assert source == "data:audio/ogg;base64", source
            else:
                assert source.endswith("/assets/audio/" + name), source
            # Chromium may estimate Ogg durations when HTTP range reads are unavailable.
            assert actual_duration > 0, (name, actual_duration)
            if standalone:
                assert abs(actual_duration - duration) < 0.01, (name, actual_duration)
            assert actual_loop == loop, name

        assert page.evaluate("mediaPlays.length") == 0
        page.click("summary")
        for channel, level in [("music", 20), ("ambience", 40), ("sfx", 60)]:
            page.locator("#" + channel).evaluate("(s,v) => {s.value=v; s.dispatchEvent(new Event('input'));}", level)
        page.click("summary")
        page.click("#audio")
        verify_loops(0, ("world_music.ogg", "world_wind.ogg"), (48, 24), [0.2, 0.4])
        expect(page.locator("#audioStatus")).to_contain_text("음악 20% · 재생 중")
        verify_source(2, "safe.ogg", 0.24, loop=False)
        enter_campaign(page)
        page.click(".stage:enabled")
        verify_loops(3, ("field_music.ogg", "field_wind.ogg"), (36, 30), [0.2, 0.4])
        assert page.evaluate("mediaPlays.slice(0, 2).every(m => m.paused)")

        click_entry_tile(page, 2)
        for index, name, duration in [(5, "step.ogg", 0.38), (6, "safe.ogg", 0.24)]:
            page.wait_for_function("i => mediaPlays[i]?.ended", arg=index, polling=50)
            verify_source(index, name, duration, loop=False)
            assert page.evaluate("i => mediaPlays[i].volume", index) == 0.6
            if index == 5:
                finish(page)

        click_entry_tile(page, 1)
        advance(page, 3200)
        expect(page.locator("#fieldBanner")).to_contain_text("신호 끊김")
        expect(page.locator("#back")).to_be_disabled()
        assert page.evaluate("mediaPlays.every(m => m.paused)")
        advance(page, 2100)
        expect(page.locator("#back")).to_be_disabled()
        assert page.evaluate("mediaPlays.every(m => m.paused)")
        finish(page)
        page.wait_for_function("""mediaPlays.length === 10 &&
            mediaPlays.slice(-2).every(m => m.loop && !m.paused && m.currentTime > 0)""", polling=50)
        page.click("#audio")
        assert page.evaluate("mediaPlays.every(m => m.paused) && mediaErrors.length === 0")
    finally:
        page.context.close()


def verify_denied_playback(browser, url):
    page = browser.new_page()
    page.add_init_script("Math.random = () => 0.999999")
    try:
        page.add_init_script("""{
          const play = HTMLMediaElement.prototype.play;
          window.rejectLoops = true;
          HTMLMediaElement.prototype.play = function() {
            if (this.loop && window.rejectLoops)
              return Promise.reject(new DOMException('Test user gesture policy', 'NotAllowedError'));
            return play.call(this);
          };
        }""")
        page.goto(url)
        if url.endswith("/standalone.html"):
            page.context.set_offline(True)
        page.click("#audio")
        page.click("summary")
        expect(page.locator("#audioStatus")).to_contain_text("재생 거부")
        expect(page.locator("#audio")).to_have_text("소리 상태 확인")
        page.evaluate("window.rejectLoops = false")
        page.click("#retryAudio")
        expect(page.locator("#audioStatus")).to_contain_text("환경음 50% · 재생 중")
        expect(page.locator("#audio")).to_have_text("소리 켜짐")
    finally:
        page.context.close()
