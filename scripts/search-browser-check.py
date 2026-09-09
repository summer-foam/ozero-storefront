"""Read-only browser search regression; use --keyword for isolated live fixtures."""
import argparse
import json
import sys
import re
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright, expect

sys.stdout.reconfigure(encoding="utf-8")
parser = argparse.ArgumentParser()
parser.add_argument("--base", default="http://localhost:3001")
parser.add_argument("--keyword", default="glove")
parser.add_argument("--inspect", action="store_true")
args = parser.parse_args()

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={"width": 1366, "height": 768})
    errors = []
    requests = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: requests.append(parse_qs(urlparse(request.url).query))
            if "/api/shopify/catalog" in request.url and "operation=search" in request.url else None)
    page.goto(f"{args.base}/search/{args.keyword}", wait_until="networkidle")
    if args.inspect:
        print(page.locator("body").inner_text()[-5000:])
        print(json.dumps(page.locator("[aria-label]").evaluate_all("els => els.map(e => ({tag:e.tagName,label:e.getAttribute('aria-label')}))"), ensure_ascii=False))
    else:
        count = page.locator("[data-search-loaded-count]")
        expect(count).to_be_visible()
        total = int(re.search(r"of (\d+)", count.inner_text())[1])
        assert total > 12
        popup = page.get_by_role("button", name="Close newsletter popup", exact=True)
        if popup.is_visible():
            popup.click()
        result_area = page.get_by_role("region", name="Search results", exact=True)
        links = result_area.get_by_role("link", name=re.compile("^View "))
        expect(links).to_have_count(12)
        original = links.evaluate_all("els => els.map(e => e.getAttribute('href'))")
        fail = {"enabled": True}

        def simulate_failure(route):
            query = parse_qs(urlparse(route.request.url).query)
            if query.get("operation") == ["search"] and "after" in query and fail["enabled"]:
                route.fulfill(status=503, content_type="application/json", body='{"message":"Injected append outage"}')
            else:
                route.continue_()

        page.route("**/api/shopify/catalog?**", simulate_failure)
        page.get_by_role("button", name="Load more", exact=True).click()
        append_error = result_area.get_by_role("alert").filter(has_text="Unable to load more results.")
        expect(append_error).to_be_visible(timeout=60000)
        expect(links).to_have_count(12)
        assert links.evaluate_all("els => els.map(e => e.getAttribute('href'))") == original
        fail["enabled"] = False
        result_area.get_by_role("button", name="Try again", exact=True).click()
        expect(count).to_have_text(f"Loaded 24 of {total} products", timeout=60000)
        expect(append_error).to_have_count(0)
        assert all(request.get("after") for request in requests), "Initial pages were fetched again after hydration"
        assert len({request["after"][0] for request in requests}) == 1, "Retry changed cursor"
        for loaded in range(36, total + 12, 12):
            page.get_by_role("button", name="Load more", exact=True).click()
            expect(count).to_have_text(f"Loaded {min(loaded, total)} of {total} products", timeout=60000)
        expect(page.get_by_role("button", name="Load more", exact=True)).to_have_count(0)
        paths = links.evaluate_all("els => els.map(e => e.getAttribute('href'))")
        assert len(paths) == len(set(paths)) == total
        assert all(request["first"] == ["12"] for request in requests)
        print(f"PASS live pagination: {total} unique products; append failure retained 12; retry reused cursor", flush=True)
        page.goto(f"{args.base}/search/{args.keyword}?page=3", wait_until="networkidle")
        expect(count).to_have_text(f"Loaded {min(36, total)} of {total} products")
        print("PASS direct page=3 restoration", flush=True)
        # Desktop header exposes its search trigger as a read-only textbox.
        trigger = page.get_by_role("textbox", name="Search", exact=True)
        trigger.click()
        close = page.get_by_role("button", name="Close search", exact=True)
        expect(close).to_be_focused()
        drawer = page.get_by_role("dialog")
        expect(drawer.get_by_role("link", name=re.compile("^View "))).to_have_count(4, timeout=60000)
        page.keyboard.press("Escape")
        expect(close).to_have_count(0)
        expect(trigger).to_be_focused()
        print("PASS drawer: four recommendations; close-button opening focus; Escape restores trigger focus", flush=True)
        page.goto(f"{args.base}/search", wait_until="networkidle")
        expect(page.locator("[data-search-recommendations]").get_by_role("link", name=re.compile("^View "))).to_have_count(8, timeout=60000)
        print("PASS full-page recommendations: eight products", flush=True)
        page.goto(f"{args.base}/ja/search/{args.keyword}", wait_until="networkidle")
        expect(count).to_contain_text("件を表示")
        print("PASS Japanese market:", count.inner_text(), flush=True)
        page.goto(f"{args.base}/search/ozero-no-match-9f380be1", wait_until="networkidle")
        expect(page.get_by_text('No results for “ozero-no-match-9f380be1”', exact=True)).to_be_visible()
        print("PASS keyword switch and empty results", flush=True)
        page.set_viewport_size({"width": 390, "height": 844})
        mobile_trigger = page.locator("header").get_by_role("button", name="Search", exact=True)
        mobile_trigger.click()
        expect(close).to_be_focused()
        expect(page.get_by_role("textbox", name="Search products", exact=True)).not_to_be_focused()
        close.click()
        expect(close).to_have_count(0)
        expect(mobile_trigger).to_be_focused()
        print("PASS mobile drawer focus and close-button dismissal", flush=True)
    browser.close()
    assert not errors, errors
