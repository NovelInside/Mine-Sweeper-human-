"""Exercise the shipped UI. Usage: python tests/browser_smoke.py <url> [--captures DIR]"""
import argparse
import shutil
from pathlib import Path
from browser_audio import verify_file_playback, verify_shipped_audio
from game_frames import advance, finish, install
from playwright.sync_api import expect, sync_playwright


def play(page, url, captures):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("requestfailed", lambda request: errors.append(request.url))
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
    # An identity shuffle forces the existing column-5 route fallback on the four procedural fields.
    page.add_init_script("""Math.random = () => 0.999999;
        window.playedTones = [];
        const start = OscillatorNode.prototype.start;
        OscillatorNode.prototype.start = function (...args) {
            window.playedTones.push(this.type);
            return start.apply(this, args);
        };
    """)
    install(page)
    requests = []
    page.on("request", lambda request: requests.append(request.url))
    page.goto(url)
    standalone = page.url.endswith("/standalone.html")
    if standalone:
        page.context.set_offline(True)
    find = page.locator

    def capture(canvas_id, name):
        if captures:
            captures.mkdir(parents=True, exist_ok=True)
            find("#" + canvas_id).screenshot(path=captures / (name + ".png"))

    def tile(col, row, button="left"):
        canvas = find("#field")
        box = canvas.bounding_box()
        y = row + 0.5
        x = 500 + (col + 0.5 - 6) * 61 * (0.76 + y * 0.025)
        page.mouse.click(box["x"] + x * box["width"] / 1000,
                         box["y"] + (93 + y * 49) * box["height"] / 720, button=button)

    expect(find(".stage:enabled")).to_have_count(1)
    expect(find("#worldStats")).to_contain_text("22")
    capture("worldCanvas", "world")
    find("summary").click()
    for channel, keys, value in [("music", ("Home", "ArrowRight"), "1%"),
                                 ("ambience", ("End", "ArrowLeft"), "99%"),
                                 ("sfx", ("ArrowLeft",), "69%")]:
        for key in keys:
            find("#" + channel).press(key)
        expect(find(f'output[for="{channel}"]')).to_have_text(value)
    find("summary").click()
    find("#audio").click()
    expect(find("#audio")).to_have_attribute("aria-pressed", "true")
    assert page.evaluate("playedTones") == []
    for stage in range(5):
        if stage == 0:
            box = find("#worldCanvas").bounding_box()
            page.mouse.click(box["x"] + 466 / 1000 * box["width"],
                             box["y"] + 523 / 650 * box["height"])
        else:
            find(f'[data-stage="{stage}"]').click()
        if stage == 0:
            advance(page, 32)
            capture("field", "field")
            capture("closeup", "closeup")
            for speed in (2, 4, 1):
                find("#speed").click()
                expect(find("#speed")).to_have_text(f"속도 {speed}×")
            tile(5, 4)
            expect(find("#message")).to_contain_text("인접한 칸")
            tile(5, 9, "right")
            tile(5, 9)
            expect(find("#message")).to_contain_text("표시된 칸")
            tile(5, 9, "right")
            tile(4, 9)
            expect(find("#back")).to_be_disabled()
            advance(page, 320)
            expect(find("#cameraLabel")).to_contain_text("이동")
            tile(5, 9)
            advance(page, 2800)
            expect(find("#cameraLabel")).to_contain_text("신호 끊김")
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
            tile(4, 9)
            find("#cancelRepeat").click()
            tile(4, 9)
            find("#repeat").click()
            finish(page)
            expect(find("#battleStats .stat").nth(1).locator("b")).to_have_text("2")
        expect(find("#battleStats .stat").last.locator("b")).to_have_text("?")
        if stage == 0:
            # Known player inputs for the authored field, including a detour to a dead end.
            path = [(5, 9), (5, 8), (5, 7), (6, 7), (7, 7),
                    (8, 7), (9, 7), (10, 7), (10, 6), (10, 5), (9, 5),
                    (7, 6), (7, 5), (6, 5), (5, 5), (4, 5), (4, 4),
                    (4, 3), (5, 3), (6, 3), (6, 2), (6, 1), (6, 0)]
        else:
            path = [(5, row) for row in reversed(range(10))]
        for confirmed, (col, row) in enumerate(path, start=1):
            tile(col, row)
            finish(page)
            if stage == 0:
                expect(find("#message")).to_contain_text("생존")
                expect(find("#battleStats .stat").nth(2).locator("b")).to_have_text(str(confirmed))
        if stage < 4:
            expect(find("#modal h2")).to_have_text("전장 확보")
            find("#continue").click()
    expect(find("#modal h2")).to_have_text("작전 성공")
    expect(find("#modal .stats")).to_contain_text("94")
    expect(find(".memorial")).to_contain_text("남부 접경지")
    find("#review").click()
    expect(find(".stage:enabled")).to_have_count(0)
    find("#restart").click()
    find("#doReset").click()
    find("#quitWorld").click()
    find("#cancelQuit").click()
    find(".stage:enabled").click()
    find("#quitBattle").click()
    find("#confirmQuit").click()
    expect(find("#modal h2")).to_have_text("작전 중단")
    find("#newGame").click()
    find(".stage:enabled").click()
    for loss in range(22):
        tile(4, 9)
        if loss:
            find("#repeat").click()
        finish(page)
    expect(find("#modal h2")).to_have_text("작전 실패")
    expect(find("#modal .stat").last.locator("b")).to_have_text("0")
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


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("url")
    parser.add_argument("--captures", type=Path)
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=shutil.which("chromium"))
        if args.url.endswith("/index.html"):
            verify_file_playback(browser, args.url)
        verify_shipped_audio(browser, args.url)
        page = browser.new_page(viewport={"width": 1440, "height": 1100})
        play(page, args.url, args.captures)
        browser.close()
    print("PASS: five fields, controls, markers, repeat losses, progression, endings and reset")
