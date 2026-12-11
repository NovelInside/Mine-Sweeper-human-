"""Exercise the shipped UI. Usage: python tests/browser_smoke.py <url> [--captures DIR]"""
import argparse
import shutil
import json
from pathlib import Path
from browser_art import trace_art
from browser_audio import verify_file_playback, verify_shipped_audio, verify_denied_playback, verify_local_loader
from game_frames import advance, click_tile, enter_campaign, finish, install, tile_position
from playwright.sync_api import expect, sync_playwright


def play(page, url, captures):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    def check_failed_request(request):
        # Switching scenes pauses streamed tracks, which can cancel their in-flight reads.
        if request.resource_type == "media" and request.failure == "net::ERR_ABORTED":
            return
        errors.append((request.url, request.failure))

    page.on("requestfailed", check_failed_request)
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
    page.add_init_script("""Math.random = () => 0.999999;
        window.playedTones = [];
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
            window.playedTones.push(this.type);
            return start.apply(this, args);
        };
    """)
    install(page)
    trace_art(page)
    requests = []
    page.on("request", lambda request: requests.append(request.url))
    page.goto(url)
    standalone = page.url.endswith("/standalone.html")
    if standalone:
        page.context.set_offline(True)
    find = page.locator

    def capture(element_id, name):
        if captures:
            captures.mkdir(parents=True, exist_ok=True)
            find("#" + element_id).screenshot(path=captures / (name + ".png"))

    width, height = 5, 5
    manifest = Path(__file__).resolve().parents[1] / "assets/v03/manifest.json"
    nodes = json.loads(manifest.read_text())["world"]["nodes"]

    def map_click(index):
        canvas = find("#worldCanvas")
        expect(canvas).to_have_class("regional-art")
        box = canvas.bounding_box()
        assert abs(box["width"] / box["height"] - 1.5) < 0.005
        node = nodes[index]
        page.mouse.click(box["x"] + node["x"] * box["width"],
                         box["y"] + node["y"] * box["height"])

    def tile(col, row, button="left"):
        click_tile(page, width, height, col, row, button)

    expect(page).to_have_title("Mine Sweeper | A CAMPAIGN OF SILENCE")
    expect(find("#titleScreen")).to_be_visible()
    expect(find("#world")).to_be_hidden()
    expect(find("#titleScene")).to_have_class("title-scene title-art")
    expect(find("#titleHeading")).to_have_text("MINE SWEEPER")
    capture("titleScreen", "title")
    find("#titleVolume").click()
    expect(find("details.mixer")).to_have_attribute("open", "")
    find("summary").click()
    find("#startCampaign").click()
    expect(find("#intro")).to_contain_text("언제든 작전을 중단")
    expect(find("#world")).to_be_hidden()
    capture("intro", "introduction")
    find("#introBack").click()
    expect(find("#titleScreen")).to_be_visible()
    enter_campaign(page)
    expect(find("#world")).to_be_visible()
    expect(find(".stage b")).to_have_text(["남부 국경", "내륙 산악지대", "수도 방어선"])
    expect(find(".stage:enabled")).to_have_count(1)
    expect(find("#worldStats")).to_contain_text("22")
    expect(find("#worldCanvas")).to_have_class("regional-art")
    capture("worldCanvas", "operation-map")
    map_click(2)
    expect(find("#world")).to_be_visible()
    find("summary").click()
    for channel, keys, value in [("music", ("Home", "ArrowRight"), "1%"),
                                 ("ambience", ("End", "ArrowLeft"), "99%"),
                                 ("sfx", ("ArrowLeft",), "69%")]:
        for key in keys:
            find("#" + channel).press(key)
        expect(find(f'output[for="{channel}"]')).to_have_text(value)
    find("summary").click()
    expect(find("#audio")).to_have_attribute("aria-pressed", "true")
    assert page.evaluate("playedTones") == []
    previous_prisoner = None
    fields = [(5, 5), (7, 6), (8, 8)]
    for stage, (width, height) in enumerate(fields):
        if stage == 1:
            page.set_viewport_size({"width": 1210, "height": 1000})
        map_click(stage)
        expect(find("#field.pixel-art")).to_be_visible()
        advance(page, 32)
        expect(find("#field.rework-scene")).to_be_visible()
        box = find("#field").bounding_box()
        assert abs(box["width"] / box["height"] - 1.5) < 0.005
        capture("field", ("01-southern-border", "02-inland-mountains", "03-capital-defenses")[stage])
        if stage == 0:
            for speed in (2, 4, 1):
                find("#speed").click()
                expect(find("#speed")).to_have_text(f"속도 {speed}×")
            tile(2, 2)
            expect(find("#message")).to_contain_text("인접한 칸")
            tile(2, 4, "right")
            tile(2, 4)
            expect(find("#message")).to_contain_text("표시된 칸")
            tile(2, 4, "right")
            tile(1, 4)
            expect(find("#back")).to_be_disabled()
            advance(page, 320)
            expect(find("#fieldBanner")).to_contain_text("이동")
            tile(2, 4)
            advance(page, 8050)
            expect(find("#fieldBanner")).to_contain_text("신호 끊김")
            expect(find("#back")).to_be_disabled()
            expect(find("#logCount")).to_have_text("4건")
            finish(page)
            assert page.evaluate("playedTones") == []
            find("#audio").click()
            expect(find("#message")).to_contain_text("사망")
            find("#speed").click()
            find("#speed").click()
            find("#back").click()
            find(".stage:enabled").click()
            tile(1, 4)
            find("#cancelRepeat").click()
            tile(1, 4)
            find("#repeat").click()
            finish(page)
            expect(find("#battleStats .stat").nth(1).locator("b")).to_have_text("2")
        if previous_prisoner is not None:
            expect(find("#prisoner")).to_have_text(previous_prisoner, use_inner_text=True)
        if stage == 1:
            tile(2, 5)
            finish(page)
            expect(find("#prisoner")).to_contain_text("0004")
            expect(find("#battleStats .stat").nth(1).locator("b")).to_have_text("1")
        if stage == 2:
            def verify_contact(point, col, row):
                canvas = find("#field")
                box = canvas.bounding_box()
                x, y = tile_position(canvas, width, height, col, row)
                assert abs(point["x"] / 1080 - (x - box["x"]) / box["width"]) < 1e-5
                assert abs(point["y"] / 720 - (y - box["y"]) / box["height"]) < 1e-5

            tile(3, 7)
            impact = page.evaluate("""() => {
              for (let i = 0; i < 400; i++) {
                testFrames.advance(40);
                if (effects.blast && effects.smoke) return effects;
              }
              throw Error('Expected a visible impact at the capital entry');
            }""")
            for effect in ("blast", "smoke"):
                verify_contact(impact[effect], 3, 7)
            finish(page)
        expect(find("#battleStats .stat").last.locator("b")).to_have_text("?")
        expect(find("#field")).to_have_attribute("aria-label", f"{width}열 {height}행 가상 지뢰밭")
        paths = [
            [(2, 4), (2, 3), (2, 2), (2, 1), (1, 1), (2, 1), (3, 1), (3, 0)],
            [(3, 5), (3, 4), (2, 4), (1, 4), (1, 3), (0, 3), (0, 2), (0, 1), (0, 0)],
            [(4, 7), (4, 6), (5, 6), (5, 5), (6, 5), (6, 4), (7, 4), (7, 3), (7, 2), (7, 1), (7, 0)],
        ]
        visited = set()
        for col, row in paths[stage]:
            tile(col, row)
            finish(page)
            visited.add((col, row))
            expect(find("#message")).to_contain_text("생존")
            expect(find("#battleStats .stat").nth(2).locator("b")).to_have_text(str(len(visited)))
            if stage == 2 and row == 7:
                verify_contact(page.evaluate("poses.prisoner"), col, row)
            if stage == 0:
                expect(find("#prisoner")).to_contain_text("0003")
        previous_prisoner = find("#prisoner").inner_text()
        if stage < len(fields) - 1:
            expect(find("#modal h2")).to_have_text("전장 확보")
            find("#continue").click()
    expect(find("#modal h2")).to_have_text("작전 성공")
    expect(find(".ending-brand")).to_contain_text("Mine Sweeper")
    expect(find("#modal p").first).to_contain_text("수도 방어선")
    expect(find("#modal .stat b")).to_have_text(["3 / 3", "50", "4", "46"])
    memorial = find(".memorial li").all_text_contents()
    assert len(memorial) == 4, memorial
    assert all(line.endswith("남부 국경") for line in memorial[:2]), memorial
    assert memorial[2].endswith("내륙 산악지대"), memorial
    assert memorial[3].endswith("수도 방어선"), memorial
    capture("modalContent", "ending-complete")
    # Verify title return after success, including that beginning a new campaign resets the roster.
    find("#returnTitle").click()
    expect(find("#titleScreen")).to_be_visible()
    enter_campaign(page)
    expect(find("#worldStats .stat b")).to_have_text(["0 / 3", "22", "0", "0"])
    find("#restart").click()
    find("#doReset").click()
    expect(find("#titleScreen")).to_be_visible()
    enter_campaign(page)
    find("#quitWorld").click()
    find("#cancelQuit").click()
    find(".stage:enabled").click()
    find("#quitBattle").click()
    find("#confirmQuit").click()
    expect(find("#modal h2")).to_have_text("작전 중단")
    expect(find("#modal .stat b")).to_have_text(["0 / 3", "22", "0", "22"])
    expect(find(".memorial")).to_contain_text("기록된 사망자 없음")
    capture("modalContent", "ending-stopped")
    find("#returnTitle").click()
    expect(find("#titleScreen")).to_be_visible()
    enter_campaign(page)
    find(".stage:enabled").click()
    width, height = 5, 5
    for loss in range(22):
        tile(1, 4)
        if loss:
            find("#repeat").click()
        finish(page)
    expect(find("#modal h2")).to_have_text("작전 실패")
    expect(find("#modal .stat b")).to_have_text(["0 / 3", "22", "22", "0"])
    expect(find(".memorial li")).to_have_count(22)
    capture("modalContent", "ending-exhausted")
    find("#returnTitle").click()
    expect(find("#titleScreen")).to_be_visible()

    assert page.evaluate("playedTones") == []
    if standalone and url.endswith("/standalone.html"):
        assert requests == [url], requests
    # A second navigation checks persistence, including the restored mute button.
    page.context.set_offline(False)
    page.reload()
    expect(find("#audio")).to_have_attribute("aria-pressed", "false")
    find("summary").click()
    for channel, value in [("music", "1"), ("ambience", "99"), ("sfx", "69")]:
        expect(find("#" + channel)).to_have_value(value)
    find("#audio").click()
    page.reload()
    expect(find("#audio")).to_have_attribute("aria-pressed", "true")
    assert not errors, errors


def verify_hesitation_and_interrupt(browser, url):
    page = browser.new_page()
    try:
        install(page)
        page.add_init_script("""{
          Math.random = () => 0.01;
          window.playingMedia = [];
          const play = HTMLMediaElement.prototype.play;
          HTMLMediaElement.prototype.play = function() {
            playingMedia.push(this);
            return play.call(this);
          };
        }""")
        page.goto(url)
        if url.endswith("/standalone.html"):
            page.context.set_offline(True)
        enter_campaign(page)
        page.locator(".stage:enabled").click()
        expect(page.locator("#field.rework-scene")).to_be_visible()
        page.wait_for_function("playingMedia.filter(m => m.loop && !m.paused).length === 2", polling=50)
        click_tile(page, 5, 5, 2, 4)
        finish(page)
        click_tile(page, 5, 5, 2, 3)
        expect(page.locator("#fieldBanner")).to_contain_text("잠시 멈춰")
        assert page.evaluate("playingMedia.every(media => media.paused)")
        click_tile(page, 5, 5, 2, 3)
        expect(page.locator("#logCount")).to_have_text("3건")
        advance(page, 649)
        expect(page.locator("#fieldBanner")).to_contain_text("잠시 멈춰")
        advance(page, 1)
        expect(page.locator("#fieldBanner")).to_contain_text("이동 중")
        page.wait_for_function("playingMedia.filter(m => m.loop && !m.paused).length === 2", polling=50)
        finish(page)

        click_tile(page, 5, 5, 2, 2)
        expect(page.locator("#fieldBanner")).to_contain_text("이동 중")
        page.locator("#quitBattle").click()
        advance(page, 10000)
        expect(page.locator("#battleStats .stat").nth(2)).to_contain_text("2")
        page.locator("#cancelQuit").click()
        finish(page)
        expect(page.locator("#battleStats .stat").nth(2)).to_contain_text("3")
        click_tile(page, 5, 5, 1, 2)
        page.locator("#quitBattle").click()
        page.locator("#confirmQuit").click()
        expect(page.locator("#modal h2")).to_have_text("작전 중단")
        expect(page.locator("#modal .stat b")).to_have_text(["0 / 3", "22", "0", "22"])
        page.locator("#review").click()
        expect(page.locator(".stage:enabled")).to_have_count(0)
    finally:
        page.context.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("--captures", type=Path)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        if args.url.endswith("/index.html"):
            verify_file_playback(browser, args.url)
        verify_denied_playback(browser, args.url)
        verify_shipped_audio(browser, args.url)
        verify_local_loader(browser, args.url)
        verify_hesitation_and_interrupt(browser, args.url)
        page = browser.new_page(viewport={"width": 1440, "height": 1100})
        play(page, args.url, args.captures)
        browser.close()
    print("PASS: title and briefing, hesitation, mid-move interruption, three fields, roster continuity and three endings")
