"""Exercise replaceable channels and the shipped Ogg assets in Chromium."""
import base64
import io
import wave
from urllib.parse import urljoin
from pathlib import Path

from playwright.sync_api import expect

from game_frames import advance, click_tile, enter_campaign, finish, install

AUDIO_DIR = Path(__file__).resolve().parents[1] / "assets/audio"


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
        page.wait_for_function(
            "mediaPlays.at(-1).src.endsWith('/step.wav') && !mediaPlays.at(-1).loop && mediaPlays.at(-1).volume === 0.6",
            polling=50,
        )
        # Observe the 700 ms loss hold without relying on assertion backoff.
        page.wait_for_function(
            "document.querySelector('#fieldBanner').textContent.includes('신호 끊김')",
            polling=50,
            timeout=15000,
        )
        assert page.evaluate("mediaPlays.every(m => m.paused)")
        expect(page.locator("#back")).to_be_enabled(timeout=15000)
        click_entry_tile(page, 2)
        page.wait_for_function("""mediaPlays.at(-1).src.endsWith('/step.wav') &&
            !mediaPlays.at(-1).paused && mediaPlays.at(-1).currentTime > 0""", polling=50)
    finally:
        page.context.close()


def verify_shipped_audio(browser, url):
    page = browser.new_page()
    page.add_init_script("Math.random = () => 0.999999")
    try:
        page.add_init_script("""window.mediaPlays = [];
          window.mediaErrors = [];
          window.rejectedSource = null;
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function() {
            const index = mediaPlays.push(this) - 1;
            this.addEventListener('error', () => mediaErrors.push(index));
            if (this.src === rejectedSource) return Promise.reject(new DOMException('Test decoder failure', 'NotSupportedError'));
            return play.call(this);
          };
        """)
        install(page)
        page.goto(url)
        standalone = url.endswith("/standalone.html")
        if standalone:
            page.context.set_offline(True)

        def verify_loop(index, name, level):
            page.wait_for_function("""index => {
                const media = mediaPlays[index];
                return media && !media.paused && media.currentTime > 0;
            }""", arg=index, polling=50)
            verify_source(index, name, loop=True)
            assert page.evaluate("index => mediaPlays[index].volume", index) == level
            if standalone:
                # Seek close to the end of the actual track to observe the wrap.
                page.evaluate("""async index => {
                    const media = mediaPlays[index];
                    await new Promise(resolve => {
                        media.addEventListener('seeked', resolve, {once: true});
                        media.currentTime = media.duration - 0.7;
                    });
                    media.dataset.beforeWrap = String(media.currentTime);
                }""", index)
                page.wait_for_function("""index => {
                    const media = mediaPlays[index];
                    return !media.paused && media.currentTime < Number(media.dataset.beforeWrap) - 1;
                }""", arg=index, polling=50)

        def verify_source(index, name, loop):
            source, duration, actual_loop = page.evaluate("""index => {
                const m = mediaPlays[index];
                const source = m.src.startsWith('data:') ? m.src.split(',')[0]
                    : decodeURIComponent(new URL(m.src).pathname);
                return [source, m.duration, m.loop];
            }""", index)
            if standalone:
                encoded = base64.b64encode((AUDIO_DIR / name).read_bytes()).decode()
                assert page.evaluate("""([i, length, suffix]) =>
                    mediaPlays[i].src.split(',')[1].length === length &&
                    mediaPlays[i].src.endsWith(suffix)""", [index, len(encoded), encoded[-160:]]), name
                assert source == "data:audio/ogg;base64", source
            else:
                assert source.endswith("/assets/audio/" + name), source
            assert duration > 0, (name, duration)
            assert actual_loop == loop, name

        assert page.evaluate("mediaPlays.length") == 0
        page.click("summary")
        for channel, level in [("music", 20), ("ambience", 40), ("sfx", 60)]:
            page.locator("#" + channel).evaluate("(s,v) => {s.value=v; s.dispatchEvent(new Event('input'));}", level)
        page.click("summary")
        page.click("#startCampaign")
        expect(page.locator("#audio")).to_have_attribute("aria-pressed", "true")
        verify_loop(0, "world_music.ogg", 0.2)
        verify_loop(1, "wind.ogg", 0.4)
        expect(page.locator("#audioStatus")).to_contain_text("음악 20% · 재생 중")
        page.click("#openMap")
        page.click(".stage:enabled")
        verify_loop(2, "field_music.ogg", 0.2)
        assert page.evaluate("mediaPlays.length === 3 && mediaPlays[0].paused && !mediaPlays[1].paused")

        click_entry_tile(page, 2)
        assert page.evaluate("mediaPlays.length") == 4  # A command plays cloth, with footsteps starting on contact.
        page.wait_for_function("mediaPlays[3].currentTime > 0", polling=50)
        verify_source(3, "cloth.ogg", loop=False)
        advance(page, 80)
        page.wait_for_function("mediaPlays[4]?.ended", polling=50)
        verify_source(4, "step.ogg", loop=False)
        assert page.evaluate("mediaPlays[4].volume") == 0.6
        finish(page)
        expect(page.locator("#message")).to_contain_text("생존")

        click_entry_tile(page, 1)
        advance(page, 2900)
        expect(page.locator("#fieldBanner")).to_contain_text("신호 끊김")
        expect(page.locator("#back")).to_be_disabled()
        page.wait_for_function("mediaPlays.at(-1).currentTime > 0", polling=50)
        explosion = page.evaluate("mediaPlays.length - 1")
        verify_source(explosion, "explosion.ogg", loop=False)
        assert page.evaluate("mediaPlays.filter(m => m.loop).every(m => m.paused)")
        advance(page, 230)
        page.wait_for_function("mediaPlays.at(-1).currentTime > 0", polling=50)
        verify_source(page.evaluate("mediaPlays.length - 1"), "fear.ogg", loop=False)
        advance(page, 420)
        assert page.evaluate("mediaPlays.every(m => m.paused)")
        advance(page, 900)
        expect(page.locator("#back")).to_be_disabled()
        assert page.evaluate("mediaPlays.every(m => m.paused)")
        finish(page)
        page.wait_for_function("""mediaPlays.slice(-2).every(
          m => m.loop && !m.paused && m.currentTime > 0)""", polling=50)

        page.evaluate("index => { rejectedSource = mediaPlays[index].src; }", explosion)
        click_entry_tile(page, 1)
        page.click("#repeat")
        page.evaluate("""() => {
            for (let i = 0; i < 400; i++) {
                if (document.querySelector('#fieldBanner').textContent.includes('신호 끊김')) return;
                testFrames.advance(40);
            }
            throw Error('Expected a repeated loss');
        }""")
        page.wait_for_function("mediaPlays.at(-1).currentTime > 0", polling=50)
        gunshot = page.evaluate("mediaPlays.length - 1")
        verify_source(gunshot, "gunshot.ogg", loop=False)
        advance(page, 230)
        assert page.evaluate("index => mediaPlays[index].paused", gunshot)
        finish(page)

        page.click("#quitBattle")
        page.click("#confirmQuit")
        page.wait_for_function("!mediaPlays.at(-1).paused && mediaPlays.at(-1).currentTime > 0", polling=50)
        ending = page.evaluate("mediaPlays.length-1")
        verify_source(ending, "ending_music.ogg", loop=False)
        assert page.evaluate("mediaPlays.slice(0,-1).every(m => m.paused)")
        if standalone:
            # The static test server may estimate Ogg duration without byte-range support.
            page.evaluate("""() => {
                const media = mediaPlays.at(-1);
                media.currentTime = media.duration - 0.7;
            }""")
            page.wait_for_function("mediaPlays.at(-1).ended", polling=50)
        assert page.evaluate("mediaPlays.length - 1") == ending
        assert page.evaluate("mediaErrors.length") == 0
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


def verify_local_loader(browser, url):
    page = browser.new_page()
    requests = []
    page.on("request", lambda request: requests.append(request.url))
    try:
        page.add_init_script("""window.localPlays = [];
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function () {
            localPlays.push(this);
            return play.call(this);
          };""")
        page.goto(url, wait_until="networkidle")
        if url.endswith("/standalone.html"):
            page.context.set_offline(True)
        # An explicit mute choice survives campaign start.
        page.click("#audio")
        page.click("#audio")
        enter_campaign(page)
        expect(page.locator("#audio")).to_have_attribute("aria-pressed", "false")
        page.click("#audio")
        page.click("summary")
        names = ["world_music.ogg", "field_music.ogg", "ending_music.ogg", "step.ogg",
                 "explosion.ogg", "fear.ogg", "gunshot.ogg", "wind.ogg", "cloth.ogg"]
        supported = (AUDIO_DIR / "step.ogg").read_bytes()

        def upload(name, contents):
            return {"name": name, "mimeType": "audio/ogg", "buffer": contents}

        inputs = page.locator("#localAudio")
        inputs.set_input_files([upload(name, supported) for name in names] + [upload("unknown.ogg", supported)])
        status = page.locator("#localAudioStatus")
        for name in ["ending_music.ogg", "wind.ogg", "cloth.ogg", "unknown.ogg"]:
            expect(status).to_contain_text(name)
        page.wait_for_function("""localPlays.filter(m => m.loop && !m.paused && m.src.startsWith('blob:')).length === 2""",
                               polling=50)
        inputs.set_input_files(upload("world_music.ogg", b"not an Ogg file"))
        expect(page.locator("#audioStatus")).to_contain_text("로컬 world_music.ogg")
        page.wait_for_function("""localPlays.filter(m => m.loop && !m.paused &&
          !m.src.startsWith('blob:')).length === 1""", polling=50)
        page.click("summary")
        page.click(".stage:enabled")
        page.wait_for_function("""localPlays.filter(m => m.loop && !m.paused &&
          m.src.startsWith('blob:')).length === 2""", polling=50)
        page.click("#quitBattle")
        page.click("#confirmQuit")
        page.wait_for_function("""localPlays.at(-1).src.startsWith('blob:') &&
          !localPlays.at(-1).loop && localPlays.at(-1).currentTime > 0""", polling=50)
        page.click("#review")
        page.click("summary")
        page.click("#clearLocalAudio")
        expect(status).to_have_text("내장 음원을 사용합니다.")
        assert page.evaluate("localPlays.filter(m => m.src.startsWith('blob:')).every(m => m.paused)")
        assert all(r.startswith((urljoin(url, "./"), "blob:", "data:"))
                   for r in requests), requests
        assert not page.evaluate("Object.values(localStorage).some(value => value.includes('blob:'))")
    finally:
        page.context.close()
