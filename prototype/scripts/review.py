"""Offline visual and interaction checks in a temporary Chromium test profile."""
from pathlib import Path
import struct
import sys
import tempfile
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
REVIEW = ROOT / "review"
REVIEW.mkdir(exist_ok=True)
with sync_playwright() as playwright, tempfile.TemporaryDirectory(prefix="internetreceipt-fictional-", ignore_cleanup_errors=True) as profile:
    browser = playwright.chromium.launch_persistent_context(
        profile, channel="chromium", headless=True, viewport={"width": 1280, "height": 960},
        accept_downloads=True, offline=True, ignore_default_args=["--disable-extensions"],
        args=[f"--disable-extensions-except={DIST}", f"--load-extension={DIST}",
              "--disable-background-networking", "--no-first-run", "--disable-sync",
              "--disable-component-update", "--disable-gpu"]
    )
    remote_requests = []
    errors = []
    browser.on("request", lambda request: remote_requests.append(request.url) if request.url.startswith(("http:", "https:")) else None)
    page = browser.pages[0]
    page.goto("chrome://extensions/")
    item = page.locator("extensions-item").filter(has_text="InternetReceipt")
    item.wait_for(timeout=10000)
    extension_id = item.get_attribute("id")
    assert extension_id
    origin = f"chrome-extension://{extension_id}/"
    print("Unpacked extension loaded in disposable profile", flush=True)
    page = browser.new_page()
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    def open_route(route=""):
        url = origin + "index.html" + route
        if page.url == url:
            page.reload()
        else:
            page.goto(url)
        page.wait_for_load_state("load")
        page.locator("main").wait_for(timeout=10000)
        page.bring_to_front()
        page.evaluate("document.fonts.ready")
    def shot(name):
        page.bring_to_front()
        page.screenshot(path=str(REVIEW / f"{name}.png"), full_page=True, animations="disabled")
    def wait_preview():
        image = page.locator("img.print-preview")
        image.wait_for(timeout=10000)
        page.wait_for_function("document.querySelector('.print-preview')?.complete && document.querySelector('.print-preview')?.naturalWidth === 1080")
        return image
    def select_radio(name, label):
        page.get_by_role("group", name=name, exact=True).get_by_role("radio", name=label, exact=False).check()
        return wait_preview()
    def assert_select_focus(theme):
        assert theme.evaluate("""el => {
            const style = getComputedStyle(el);
            return el.matches(':focus-visible') && style.outlineStyle === 'solid' &&
                style.outlineWidth === '2px' && style.outlineOffset === '-2px' &&
                style.outlineColor === style.color;
        }"""), "Dropdown focus should use a single inset ink outline."

    def check_settings():
        open_route("#settings")
        theme = page.get_by_role("combobox", name="Theme")
        theme.select_option("light")
        theme.focus()
        page.keyboard.press("Tab")
        page.keyboard.press("Shift+Tab")
        assert theme.evaluate("(el)=>el===document.activeElement")
        assert_select_focus(theme)
        shot("10-theme-light")
        theme.select_option("dark")
        assert theme.input_value() == "dark"
        assert_select_focus(theme)
        # Dropdown chevron has its own reserved inset and is vertically centered.
        field = theme.bounding_box()
        chevron = page.locator(".select-chevron").bounding_box()
        assert abs((field["y"] + field["height"]/2) - (chevron["y"] + chevron["height"]/2)) < 1
        assert abs(field["x"] + field["width"] - chevron["x"] - chevron["width"] - 14) < 1
        shot("10-theme-dark")
        page.set_viewport_size({"width":360,"height":800})
        shot("10-theme-mobile")
        assert page.locator("body").evaluate("(el)=>el.scrollWidth") <= 360
        page.set_viewport_size({"width":1280,"height":960})
        page.get_by_role("link",name="Overview").click()
        shot("09-dark-overview")

    if "--settings-only" in sys.argv:
        check_settings()
        assert not remote_requests, remote_requests
        assert not errors, errors
        print("Passed: inset focus in light/dark, dropdown alignment and 360 px reflow; zero remote page requests or errors.")
        browser.close()
        raise SystemExit(0)
    open_route()
    shot("01-welcome")
    page.set_viewport_size({"width":376,"height":560})
    page.goto(origin+"popup.html")
    page.evaluate("document.fonts.ready")
    shot("02-popup")
    assert page.locator("body").evaluate("(el)=>el.scrollWidth") <= 376
    popup_height = page.locator("body").evaluate("(el)=>el.scrollHeight")
    print("Popup viewport height:", popup_height, flush=True)
    assert popup_height <= 560, popup_height
    page.set_viewport_size({"width":1280,"height":960})
    open_route("#overview/day")
    shot("03-overview")
    open_route("#receipt/day")
    shot("04-private-receipt")
    page.get_by_role("link", name="Make a shareable receipt").click()
    wait_preview()
    assert page.get_by_text("0 websites visible.", exact=False).is_visible()
    shot("05-numbers-only")
    page.get_by_role("radio", name="Highlights").check()
    assert page.get_by_text("0 websites visible.", exact=False).is_visible()
    page.get_by_role("button", name="Include these 3 sites").click()
    wait_preview()
    assert page.get_by_role("button", name="Save PNG with 3 websites").is_enabled()
    shot("06-highlights")
    page.get_by_role("checkbox", name="Include this site joke", exact=False).check()
    wait_preview()
    page.get_by_role("button", name="Hide all").click()
    wait_preview()
    assert page.get_by_role("checkbox", name="Include this site joke", exact=False).count()==0
    assert page.get_by_text("0 websites visible.", exact=False).is_visible()
    page.get_by_role("radio", name="Choose websites").check()
    page.get_by_role("checkbox", name="youtube.com").check()
    page.get_by_role("checkbox", name="github.com").check()
    wait_preview()
    page.get_by_role("checkbox", name="Include this site joke", exact=False).check()
    wait_preview()
    page.get_by_role("checkbox", name="youtube.com").uncheck()
    wait_preview()
    assert page.get_by_role("checkbox", name="Include this site joke", exact=False).count()==0
    page.get_by_role("checkbox", name="youtube.com").check()
    assert not page.get_by_role("checkbox", name="Include this site joke", exact=False).is_checked()
    page.get_by_role("button", name="Hide all").click()
    wait_preview()
    # Verify all 18 style/ratio exports resolve to the exact requested raster dimensions.
    for mode in ("Receipt","Personality only"):
        page.locator(".mode-select label").filter(has_text=mode).click()
        wait_preview()
        for style in ("Original","Midnight","Terminal"):
            select_radio("Style",style)
            for ratio,height in (("Story",1920),("Portrait",1350),("Square",1080)):
                image=select_radio("Size",ratio)
                assert image.evaluate("(el)=>el.naturalHeight")==height
                with page.expect_download() as info:
                    page.get_by_role("button", name="Save PNG", exact=False).click() if mode=="Receipt" else page.get_by_role("button", name="Save personality PNG").click()
                download=info.value
                filename=download.suggested_filename
                assert filename == ("internetreceipt-fictional-2026-12-17-day.png" if mode=="Receipt" else "internetreceipt-fictional-personality.png"), filename
                raw=download.path().read_bytes()
                assert raw[:8]==b"\x89PNG\r\n\x1a\n"
                assert struct.unpack(">II",raw[16:24])==(1080,height)
                (REVIEW/f"print-{mode.lower().replace(' ','-')}-{style.lower()}-{ratio.lower()}.png").write_bytes(raw)
    # Explicitly approved names also fit every style and ratio.
    open_route("#share/day")
    wait_preview()
    page.get_by_role("radio", name="Highlights").check()
    page.get_by_role("button", name="Include these 3 sites").click()
    wait_preview()
    for style in ("Original","Midnight","Terminal"):
        select_radio("Style",style)
        for ratio,height in (("Story",1920),("Portrait",1350),("Square",1080)):
            image=select_radio("Size",ratio)
            assert image.evaluate("(el)=>el.naturalHeight")==height
            with page.expect_download() as info:
                page.get_by_role("button",name="Save PNG with 3 websites").click()
            data=info.value.path().read_bytes()
            assert struct.unpack(">II",data[16:24])==(1080,height)
            (REVIEW/f"print-highlights-{style.lower()}-{ratio.lower()}.png").write_bytes(data)
    # Regression: the owner's weekly print with both optional observations.
    open_route("#share/week")
    wait_preview()
    page.get_by_role("radio", name="Highlights").check()
    page.get_by_role("button", name="Include these 3 sites").click()
    page.get_by_role("checkbox", name="Playful observation").check()
    page.get_by_role("checkbox", name="Include this site joke", exact=False).check()
    wait_preview()
    def save_footer_example(style, ratio, name, count):
        select_radio("Style", style)
        image = select_radio("Size", ratio)
        # Check the final raster itself has clear blank bands between copy and footer.
        gaps = image.evaluate("""image => {
            const canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(image, 0, 0);
            const bottom = canvas.height === 1920 ? 1600 : canvas.height - 72;
            const rule = bottom - 96;
            const pixels = ctx.getImageData(72, rule - 80, 936, 160).data;
            const background = ctx.getImageData(40, rule, 1, 1).data;
            const clear = (start, end) => {
                for (let y = start; y <= end; y++) {
                    for (let x = 0; x < 936; x++) {
                        const offset = ((y + 80) * 936 + x) * 4;
                        if (Math.abs(pixels[offset] - background[0]) +
                            Math.abs(pixels[offset + 1] - background[1]) +
                            Math.abs(pixels[offset + 2] - background[2]) > 45) return false;
                    }
                }
                return true;
            };
            return [clear(-66,-60), clear(-18,-8), clear(12,17), clear(58,65)];
        }""")
        assert all(gaps), (style, ratio, gaps)
        with page.expect_download() as info:
            page.get_by_role("button",name=f"Save PNG with {count} websites").click()
        (REVIEW/f"{name}.png").write_bytes(info.value.path().read_bytes())
    for style in ("Original", "Midnight", "Terminal"):
        for ratio in ("Story", "Portrait", "Square"):
            save_footer_example(style, ratio, f"print-weekly-copy-{style.lower()}-{ratio.lower()}", 3)
    # Maximum-density weekly receipt with all optional copy still approved.
    select_radio("Size","Portrait")
    page.get_by_role("radio",name="Choose websites").check()
    for name in ("youtube.com","github.com","wikipedia.org","reddit.com","figma.com","spotify.com","google.com"):
        page.get_by_role("checkbox",name=name).check()
    page.get_by_role("checkbox", name="Include this site joke", exact=False).check()
    save_footer_example("Original", "Portrait", "print-weekly-copy-dense-portrait", 7)
    for name in ("figma.com","spotify.com","google.com"):
        page.get_by_role("checkbox",name=name).uncheck()
    save_footer_example("Original", "Square", "print-weekly-copy-dense-square", 4)

    open_route("#share/week")
    wait_preview()
    page.get_by_role("radio",name="Choose websites").check()
    for name in ("youtube.com","github.com","wikipedia.org","reddit.com","figma.com"):
        page.get_by_role("checkbox",name=name).check()
    assert page.get_by_role("radio",name="Square",exact=False).is_disabled()
    page.get_by_role("checkbox",name="figma.com").uncheck()
    assert page.get_by_role("radio",name="Square",exact=False).is_enabled()
    select_radio("Size","Square")
    page.get_by_role("button",name="Hide all").click()
    wait_preview()
    # Keyboard uses native radios, including the two-mode segmented input.
    page.get_by_role("radio",name="Receipt",exact=True).focus()
    page.keyboard.press("ArrowRight")
    wait_preview()
    assert page.get_by_role("radio",name="Personality only",exact=True).is_checked()
    page.set_viewport_size({"width":360,"height":800})
    open_route("#share/day")
    wait_preview()
    shot("07-mobile-editor")
    assert page.locator("body").evaluate("(el)=>el.scrollWidth") <= 360
    open_route("#overview/day")
    shot("07-mobile-overview")
    assert page.locator("body").evaluate("(el)=>el.scrollWidth") <= 360
    page.set_viewport_size({"width":1280,"height":960})
    open_route("#weekly/week")
    for i in range(4):
        shot(f"08-weekly-{i+1}")
        if i<3: page.get_by_role("button",name="Next").click()
    check_settings()
    assert not remote_requests, remote_requests
    assert not errors, errors
    print("Passed: welcome, popup document, private receipt, approvals, invalidation, 38 PNG downloads, footer pixel spacing, dropdown alignment, selection caps, keyboard, mobile, weekly, theme; zero remote page requests and page errors.")
    browser.close()
