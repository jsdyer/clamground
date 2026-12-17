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
                page.locator("#county").select_option("Queens County")
                assert "468" in page.locator("#districts").inner_text()
                page.screenshot(path=str(screenshots / "desktop.png"),full_page=True)
                page.set_viewport_size({"width":375,"height":812})
                check_coasts(page)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"))
                assert not errors, errors
                browser.close()
            print("Browser checks passed: source snapshots, map selection, landings, 1931 districts, download and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
