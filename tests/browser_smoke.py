"""Exercise the clam explorer at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_coasts(page):
    menu = page.locator("#coast")
    result = page.locator("#inspect")
    # Check the actual class at each marked point, including an unsuitable site.
    for coast, place, expected in [
        ("fundy", "Minas Basin", "Suitable"),
        ("south", "Lunenburg", "Suitable and Validated"),
        ("nb", "Passamaquoddy Bay", "Suitable"),
        ("breton", "Sydney", "Suitable and Validated"),
        ("halifax", "Halifax", "Suitable and Validated"),
        ("digby", "Digby", "Not Suitable"),
    ]:
        menu.select_option(coast)
        assert place + " coast example" in result.inner_text()
        assert f" · {expected}." in result.inner_text(), result.inner_text()
    # A second click near Digby town must replace the example, even off-layer.
    chart = page.locator("#map")
    chart.evaluate("el => el.scrollIntoView({block: 'center'})")
    box = chart.bounding_box()
    page.mouse.click(box["x"] + box["width"] / 2 + 88, box["y"] + box["height"] / 2 + 40)
    text = result.inner_text()
    assert "example" not in text and "Outside the modelled polygons" in text, text
    chart.click()
    assert "example" not in result.inner_text() and " · Not Suitable." in result.inner_text()
    menu.select_option("all")
    assert "Select a point" in result.inner_text() and "°" not in result.inner_text()

    page.locator("#recenter").click()
    assert menu.input_value() == "digby"
    assert "Digby coast example" in result.inner_text()
    assert "Not Suitable" in result.inner_text()
    page.locator("#overview").click()
    assert menu.input_value() == "all"
    assert "°" not in result.inner_text()


def check_year_controls(page):
    q = page.locator
    q("#region").select_option("Nova Scotia")
    q("#peer").select_option("New Brunswick")
    q("#year").select_option("2007")
    q("#baseline").select_option("2006")
    assert q("#peer-value").inner_text() == "665,711 kg"
    q("#swap").click()
    assert q("#region").input_value() == "New Brunswick"
    assert q("#peer").input_value() == "Nova Scotia"
    assert q("#year").input_value() == "2007" and q("#baseline").input_value() == "2006"
    assert q("#stat-value").inner_text() == "665,711 kg"
    assert "Withheld" in q("#peer-value").inner_text() and q("#peer-note").is_visible()
    assert "New Brunswick" in q("#chart-heading").inner_text()
    q("#later").click()
    assert q("#peer-value").inner_text() == "589,039 kg"
    assert "Withheld" in q("#stat-value").inner_text()
    q("#metric").select_option("price")
    assert "Withheld" in q("#stat-value").inner_text()
    assert q("#peer-value").inner_text() == "$1.50/kg"
    q("#earlier").click()
    assert q("#year").input_value() == "2007"
    active = q("#chart [aria-pressed=true]")
    active.press("ArrowRight")
    assert q("#year").input_value() == "2008"
    assert active.evaluate("node => node === document.activeElement")
    active.press("Home")
    assert q("#earlier").is_disabled()
    active.press("End")
    assert q("#later").is_disabled()
    # Swap a pair that differs from the defaults, with a money series.
    q("#peer").select_option("Canada")
    q("#metric").select_option("cad")
    q("#swap").click()
    assert q("#region").input_value() == "Canada"
    assert q("#peer").input_value() == "New Brunswick"
    assert q("#metric").input_value() == "cad"
    with page.expect_download() as single:
        q("#csv").click()
    assert single.value.suggested_filename == "clam-landings-canada.csv"
    csv = Path(single.value.path()).read_text()
    assert '"Canada",' in csv and '"New Brunswick",' not in csv


def check_cannery(page, screenshots):
    q = page.locator
    home = page.url.split("#")[0]
    assert q("#cannery").is_hidden()
    q(".dock-invite").click()
    choices = q("#cannery-picks button")
    choices.first.wait_for()
    assert choices.all_text_contents() == ["Digby", "Halifax", "A tie"]
    assert "11,373" in q(".dock-chart").inner_text()
    choices.first.click()
    assert "2,090" in q("#cannery-result").inner_text()
    assert "Missed it" in q("#cannery-result").inner_text()
    page.reload()
    assert q("#cannery-result").inner_text() == "Halifax reported 2,090 cases to Digby’s 554."
    q("#cannery-replay").click()
    choices.first.wait_for()
    for width, height in [(1280,800), (390,844), (320,568)]:
        page.set_viewport_size({"width":width, "height":height})
        # Reserve 44 px for the hub toolbar, absent from the standalone build.
        assert choices.last.evaluate("el => el.getBoundingClientRect().bottom <= innerHeight - 44")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.screenshot(path=str(screenshots / f"cannery-{width}.png"))
    choices.nth(1).press("Enter")
    assert "Correct!" in q("#cannery-result").inner_text()
    assert q("#cannery-stage").evaluate("el => el.getBoundingClientRect().bottom <= innerHeight - 44")
    q("#cannery-evidence summary").click()
    q("#cannery-scans svg").first.wait_for()
    assert "row 10 · 2,090 cases" in q("#cannery-scans").inner_text()
    q("#cannery-value").check()
    assert "row 11 · $9,614" in q("#cannery-scans").inner_text()
    assert "$6,703" in q("#cannery-result").inner_text()
    q("#cannery-stage button").nth(1).click()
    q("#cannery-a").select_option("Annapolis")
    assert "$10,281" in q(".dock-chart").inner_text()
    page.reload()
    assert "$10,281" in q(".dock-chart").inner_text()
    q("#cannery-b").select_option("Hants")
    assert "No figure for Hants" in q("#cannery-result").inner_text()
    q("#cannery-a").select_option("Kings")
    assert "Both entries are dashes" in q("#cannery-result").inner_text()
    q("#cannery-next").click()
    choices.first.wait_for()
    assert choices.nth(1).inner_text() == "Queens"
    choices.last.click()
    assert "554" in q("#cannery-result").inner_text()
    q(".dock-nav a").first.click()
    q("#cannery").wait_for(state="hidden")
    assert page.url == home + "#archive"


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "clamground")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/clamground/")
                page.locator("#region option").first.wait_for(state="attached")
                assert page.locator("#region").input_value()=="Nova Scotia"
                page.locator("#year").select_option("2024")
                assert "21,304,709 kg" in page.locator("#stat-value").inner_text()
                page.locator("#region").select_option("New Brunswick")
                page.locator("#year").select_option("2006")
                assert "Withheld by DFO" in page.locator("#stat-value").inner_text()
                page.locator("#map.leaflet-container").wait_for()
                assert page.locator("#coast").input_value() == "halifax"
                assert "Halifax coast example" in page.locator("#inspect").inner_text()
                assert "Suitable and Validated" in page.locator("#inspect").inner_text()
                check_coasts(page)
                page.locator("#county").select_option("Digby County")
                assert "11,373" in page.locator("#districts").inner_text()
                with page.expect_download():
                    page.locator("#csv").click()
                page.locator("#region").select_option("Nova Scotia")
                page.locator("#year").select_option("2024")
                page.locator("#year").select_option("2007")
                assert "Withheld by DFO" in page.locator("#stat-value").inner_text()
                assert page.locator("#withheld-note").is_visible()
                assert "confidentiality" in page.locator("#confidentiality").inner_text()
                page.locator("#year").select_option("2008")
                assert page.locator("#withheld-note").is_hidden()
                assert "589,039 kg" in page.locator("#stat-value").inner_text()
                page.locator("#baseline").select_option("2006")
                assert page.locator("#peer").input_value() != "Nova Scotia"
                assert "2 of 3" in page.locator("#comparison-results tr").first.inner_text()
                assert "Withheld" in page.locator("#paired-years").text_content()
                with page.expect_download() as downloaded:
                    page.locator("#paired-download").click()
                comparison = Path(downloaded.value.path()).read_text()
                assert "withheld" in comparison and "Nova Scotia" in comparison
                check_year_controls(page)
                page.locator("#county").select_option("Queens County")
                assert "468" in page.locator("#districts").inner_text()
                page.screenshot(path=str(screenshots / "desktop.png"),full_page=True)
                page.set_viewport_size({"width":375,"height":812})
                check_coasts(page)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"))
                check_cannery(page, screenshots)
                assert not errors, errors
                browser.close()
            print("Browser checks passed: source snapshots, map selection and reset, paired landings, keyboard navigation, 1931 districts and cannery challenge, download and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
