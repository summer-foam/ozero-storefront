"""Client-only Blog regression with in-memory API fixtures (never a site fallback).

Start Nuxt separately with NUXT_PUBLIC_BLOG_PREVIEW=true and
NUXT_PUBLIC_USE_MOCK=true, then run:
    python scripts/blog-browser-check.py --base http://localhost:3010

Requires the existing Python Playwright environment and Chromium. Screenshots,
trace and request evidence go to a unique system-temp directory. Browser routes
cannot intercept Nuxt server fetches: this does NOT prove SSR or Shopify success.
Optional --http-state unconfigured|disabled checks real HTTP error statuses only.
"""
import argparse
import json
import re
import sys
import tempfile
import traceback
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse


CURSOR_9 = "fixture-cursor-09"
CURSOR_10 = "fixture-cursor-10"
TITLE_PREFIX = "Browser fixture article"
VIEWPORTS = [(1440, 1000), (768, 1024), (390, 844)]
PREFERRED_TEMP = Path(r"C:\Users\Ryo\AppData\Local\Temp\opencode")
IMAGE_PATH = "/__blog_browser_fixture__/gloves.svg"
IMAGE_SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540"><rect width="960" height="540" fill="#cbd5e1"/><rect x="300" y="80" width="360" height="380" rx="80" fill="#334155"/><text x="480" y="500" text-anchor="middle" font-size="28">Blog test image</text></svg>'


def write_evidence(output, evidence):
    (output / "evidence.json").write_text(
        json.dumps(evidence, ensure_ascii=False, indent=2), encoding="utf-8")


def record_failure(evidence, error):
    # Retain the first failure even if trace export or browser cleanup also fails.
    failure = {"stage": evidence["stage"], "type": type(error).__name__,
               "reason": str(error), "traceback": traceback.format_exc()}
    evidence.setdefault("failure", failure)
    evidence["status"] = "failed"


def post(number, category="buying-guides"):
    return {
        "id": f"fixture-{number}", "slug": f"browser-fixture-{number}",
        "title": f"{TITLE_PREFIX} {number:02d}", "tag": category,
        "publishedAt": "2026-01-15T12:00:00Z",
        "coverImage": IMAGE_PATH,
    }


def listing(posts, previous=False, following=False, start=None, end=None):
    return {"posts": posts, "pageInfo": {
        "hasPreviousPage": previous, "hasNextPage": following,
        "startCursor": start, "endCursor": end,
    }}


def detail(number):
    return {
        **post(number, "care"), "excerpt": "A browser-only guide to caring for gloves.",
        "category": "care", "author": "OZERO", "imageAlt": "Fixture article cover", "readingMinutes": 3,
        "seo": {"title": f"{TITLE_PREFIX} {number:02d}", "description": "Test article."},
        "contents": [{"id": "wash-your-gloves", "title": "Wash your gloves"},
                     {"id": "dry-your-gloves", "title": "Dry your gloves"}],
        "body": [node for slug, title in [("wash-your-gloves", "Wash your gloves"),
                                         ("dry-your-gloves", "Dry your gloves")]
                 for node in [
                     {"tag": "h2", "attrs": {"id": slug},
                      "children": [{"tag": "#text", "text": title}]},
                     {"tag": "p", "children": [{"tag": "#text", "text":
                         "Care for your gloves gently and allow them to dry naturally. " * 12}]},
                 ]],
        "products": [{"id": "fixture-product", "slug": "fixture-winter-gloves",
                      "title": "Fixture winter gloves", "image": IMAGE_PATH}],
    }


class BlogFixture:
    def __init__(self):
        self.requests = []
        self.errors = []
        self.image_requests = []
        self.fail_stories = False

    def image(self, route):
        # Match the local source AND Nuxt Image's /_ipx/... transformed URLs.
        # This deliberately bypasses image optimization; it verifies rendered layout.
        self.image_requests.append(route.request.url)
        route.fulfill(status=200, content_type="image/svg+xml", body=IMAGE_SVG)

    def handle(self, route):
        url = urlparse(route.request.url)
        query = parse_qs(url.query)
        self.requests.append({"path": url.path, "query": query})
        try:
            assert route.request.method == "GET", "Unexpected Blog mutation"
            if url.path == "/api/blog":
                assert set(query) <= {"category", "after", "before"}, query
                category = query.get("category", [""])[0]
                if category == "stories" and self.fail_stories:
                    # Persistent until the UI displays its retry state: $fetch may retry GETs.
                    route.fulfill(status=503, json={"statusCode": 503, "message": "Injected Blog outage"})
                    return
                if category:
                    assert category in {"care", "stories", "buying-guides"}, category
                    assert not ({"after", "before"} & set(query)), "Category retained stale cursor"
                    payload = listing([post(n, category) for n in range(21, 24)])
                elif "after" in query:
                    assert query["after"] == [CURSOR_9] and "before" not in query, query
                    payload = listing([post(n) for n in range(10, 19)], previous=True,
                                      start=CURSOR_10, end="fixture-cursor-18")
                else:
                    if "before" in query:
                        assert query["before"] == [CURSOR_10], query
                    payload = listing([post(n) for n in range(1, 10)], following=True,
                                      start="fixture-cursor-01", end=CURSOR_9)
            else:
                match = re.fullmatch(r"/api/blog/browser-fixture-(\d+)", url.path)
                assert match, f"Unexpected detail request: {url.path}"
                payload = detail(int(match[1]))
            route.fulfill(status=200, json=payload)
        except Exception as error:
            self.errors.append(str(error))
            route.fulfill(status=500, json={"message": str(error)})


def client_navigate(page, path):
    """Use the mounted router because the paused site's chrome hides Blog links."""
    page.evaluate("""async path => {
        const router = document.querySelector('#__nuxt').__vue_app__.config.globalProperties.$router;
        await router.push(path);
    }""", path)
    expect(page).to_have_url(re.compile(re.escape(path) + r"$"))


def boot(page, base, fixture, locale=""):
    page.route(re.compile(r"/api/blog(?:[/?]|$)"), fixture.handle)
    page.route(lambda url: IMAGE_PATH in unquote(urlparse(url).path), fixture.image)
    # Use a small non-Blog page: the mock home page starts many remote image
    # requests which can exhaust localhost connections before Vite loads entry.js.
    page.goto(base + (f"/{locale}/contact" if locale else "/contact"), wait_until="domcontentloaded")
    page.wait_for_function("""() => !!document.querySelector('#__nuxt')
        ?.__vue_app__?.config.globalProperties?.$router""")
    page.evaluate("window.__blogBrowserDocumentMarker = 'mounted-before-blog'")
    # Avoid a promotional modal covering navigation controls during the checks.
    close = page.get_by_role("button", name="Close newsletter popup", exact=True)
    if close.is_visible():
        close.click()


def check_document(page):
    assert page.evaluate("window.__blogBrowserDocumentMarker") == "mounted-before-blog", \
        "Blog navigation unexpectedly reloaded the document (fixtures cannot cover SSR)"


def cards(page, numbers):
    numbers = list(numbers)
    main = page.get_by_role("main")
    links = main.get_by_role("link", name=re.compile(TITLE_PREFIX))
    # Both pages contain nine cards: count alone can pass before navigation resolves.
    expect(links.first).to_have_attribute("href", f"/blog/browser-fixture-{numbers[0]}")
    expect(links).to_have_count(len(numbers))
    actual = links.evaluate_all("els => els.map(el => new URL(el.href).pathname)")
    assert actual == [f"/blog/browser-fixture-{n}" for n in numbers], actual


def capture_viewports(page, output, label, evidence):
    for width, height in VIEWPORTS:
        evidence["stage"] = f"browser:{label}:viewport:{width}"
        page.set_viewport_size({"width": width, "height": height})
        page.evaluate("document.fonts.ready")
        # Decorative card covers have alt="" and intentionally no img role.
        images = page.get_by_role("main").locator("img")
        expected_images = 9 if label == "list" else 2
        assert images.count() >= expected_images, f"Missing {label} fixture images"
        for image in images.all():
            # Scroll lazy images into view, then require actual decoding and layout.
            image.scroll_into_view_if_needed()
            expect(image).to_be_visible()
            page.wait_for_function("""image => image.complete && image.naturalWidth > 0
                && image.getBoundingClientRect().width > 0
                && image.getBoundingClientRect().height > 0""", arg=image.element_handle())
        page.evaluate("window.scrollTo(0, 0)")
        page.wait_for_function("""() => document.documentElement.scrollWidth <= innerWidth""")
        page.screenshot(path=str(output / f"{label}-{width}.png"), full_page=True)
        evidence.setdefault("viewports", []).append({"page": label, "width": width,
                                                     "images": images.count(), "status": "passed"})
    page.set_viewport_size({"width": 1440, "height": 1000})


def run_browser(browser, base, output, evidence):
    evidence["stage"] = "browser:context"
    context = browser.new_context(viewport={"width": 1440, "height": 1000},
                                  service_workers="block", reduced_motion="reduce")
    context.tracing.start(screenshots=True, snapshots=True, sources=True)
    fixture = BlogFixture()
    errors = []
    evidence.update(requests=fixture.requests, fixtureErrors=fixture.errors,
                    pageErrors=errors, imageRequests=fixture.image_requests)
    context.on("page", lambda page: page.on("pageerror", lambda error: errors.append(str(error))))
    page = context.new_page()
    try:
        evidence["stage"] = "browser:boot"
        boot(page, base, fixture)
        evidence["stage"] = "browser:list"
        client_navigate(page, "/blog")
        cards(page, range(1, 10))
        assert fixture.requests, "No browser Blog request was intercepted"
        capture_viewports(page, output, "list", evidence)
        evidence["stage"] = "browser:next-page"
        main = page.get_by_role("main")
        main.get_by_role("link", name="Next articles", exact=True).click()
        cards(page, range(10, 19))
        assert parse_qs(urlparse(page.url).query) == {"after": [CURSOR_9]}
        evidence["stage"] = "browser:previous-page"
        main.get_by_role("link", name="Previous articles", exact=True).click()
        cards(page, range(1, 10))
        assert parse_qs(urlparse(page.url).query) == {"before": [CURSOR_10]}
        # Filtering while a cursor is present must reset pagination.
        evidence["stage"] = "browser:category"
        main.get_by_role("navigation", name="Article categories").get_by_role(
            "link", name=re.compile("Care", re.I)).click()
        cards(page, range(21, 24))
        assert parse_qs(urlparse(page.url).query) == {"category": ["care"]}
        evidence["stage"] = "browser:detail"
        main.get_by_role("link", name=re.compile(f"{TITLE_PREFIX} 21")).click()
        expect(main.get_by_role("heading", level=1)).to_have_text(f"{TITLE_PREFIX} 21")
        evidence["stage"] = "browser:contents-and-product"
        main.locator("summary").filter(has_text=re.compile(r"^Contents$")).click()
        toc = main.get_by_role("navigation", name="Contents", exact=True)
        expect(toc).to_be_visible()
        toc.get_by_role("link", name="Dry your gloves", exact=True).click()
        expect(page).to_have_url(re.compile(r"/blog/browser-fixture-21#dry-your-gloves$"))
        heading = main.get_by_role("heading", name="Dry your gloves", exact=True)
        expect(heading).to_have_attribute("id", "dry-your-gloves")
        expect(heading).to_be_in_viewport()
        expect(main.get_by_role("link", name=re.compile("Fixture winter gloves"))).to_have_attribute(
            "href", "/product/fixture-winter-gloves")
        capture_viewports(page, output, "detail", evidence)
        check_document(page)
        print("PASS list 9 → next 9 → previous 9 → category → detail → contents → product href; 3 viewport overflow checks")

        evidence["stage"] = "browser:failure-and-retry"
        fixture.fail_stories = True
        client_navigate(page, "/blog?category=stories")
        retry = main.get_by_role("button", name="Try again", exact=True)
        expect(retry).to_be_visible()
        expect(main.get_by_role("link", name=re.compile(TITLE_PREFIX))).to_have_count(0)
        page.screenshot(path=str(output / "list-error.png"), full_page=True)
        attempts = len(fixture.requests)
        fixture.fail_stories = False
        retry.click()
        cards(page, range(21, 24))
        expect(retry).to_have_count(0)
        assert len(fixture.requests) > attempts, "Retry did not issue a browser request"
        assert fixture.requests[-1]["query"] == {"category": ["stories"]}
        check_document(page)
        print("PASS persistent API outage → visible retry → successful same-query request")

        for locale, label, notice in [
            ("ja", "英語で読む", "現在、記事は英語でご覧いただけます。"),
            ("ko", "영어로 읽기", "현재 저널은 영어로 제공됩니다."),
        ]:
            for suffix in ["", "/browser-fixture-21"]:
                evidence["stage"] = f"browser:{locale}:english-entry:{suffix or 'list'}"
                localized = context.new_page()
                boot(localized, base, fixture, locale)
                client_navigate(localized, f"/{locale}/blog{suffix}")
                localized_main = localized.get_by_role("main")
                expect(localized_main.get_by_text(notice, exact=True)).to_be_visible()
                english = localized_main.get_by_role("link", name=label, exact=True)
                expect(english).to_have_attribute("href", f"/blog{suffix}")
                localized.screenshot(path=str(output / f"{locale}-{'detail' if suffix else 'list'}-entry.png"), full_page=True)
                english.click()
                expect(localized).to_have_url(base + f"/blog{suffix}")
                if suffix:
                    expect(localized_main.get_by_role("heading", level=1)).to_have_text(f"{TITLE_PREFIX} 21")
                else:
                    cards(localized, range(1, 10))
                check_document(localized)
                localized.close()
            print(f"PASS {locale} list/detail English entry links and client navigation")
        assert not fixture.errors, fixture.errors
        assert not errors, errors
        assert fixture.image_requests, "No fixture image requests intercepted"
    except BaseException as error:
        record_failure(evidence, error)
        write_evidence(output, evidence)
        for index, open_page in enumerate(context.pages):
            try:
                open_page.screenshot(path=str(output / f"failure-{index}.png"), full_page=True)
            except Exception:
                pass  # Preserve the original failure if the browser has already closed.
        raise
    finally:
        write_evidence(output, evidence)
        evidence["stage"] = "browser:trace-export"
        context.tracing.stop(path=str(output / "trace.zip"))
        evidence["stage"] = "browser:context-close"
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://localhost:3010")
    parser.add_argument("--http-state", choices=["disabled", "unconfigured"],
                        help="Only check real HTTP error responses; do not run browser fixtures")
    args = parser.parse_args()
    base = args.base.rstrip("/")
    output = Path(tempfile.mkdtemp(prefix="ozero-blog-browser-",
                                   dir=PREFERRED_TEMP if PREFERRED_TEMP.is_dir() else None))
    print(f"Evidence directory: {output}", flush=True)
    evidence = {"status": "running", "stage": "playwright:import", "base": base,
                "mode": args.http_state or "browser-fixtures", "httpChecks": [],
                "coverage": "SSR success, live Shopify data and image optimization are not verified."}
    write_evidence(output, evidence)
    try:
        # Import after evidence initialization so missing dependencies also leave diagnostics.
        global expect
        from playwright.sync_api import expect, sync_playwright
        evidence["stage"] = "playwright:start"
        with sync_playwright() as playwright:
            if args.http_state:
                evidence["stage"] = "http:context"
                request = playwright.request.new_context(base_url=base)
                expected = 404 if args.http_state == "disabled" else 503
                try:
                    for path in ["/api/blog", "/api/blog/browser-fixture-21", "/blog"]:
                        evidence["stage"] = f"http:GET:{path}"
                        check = {"path": path, "expectedStatus": expected, "status": "pending"}
                        evidence["httpChecks"].append(check)
                        write_evidence(output, evidence)
                        try:
                            response = request.get(path)
                            check["actualStatus"] = response.status
                            assert response.status == expected, (path, response.status, expected)
                            check["status"] = "passed"
                        except BaseException as error:
                            check.update(status="failed", reason=str(error), type=type(error).__name__)
                            record_failure(evidence, error)
                            write_evidence(output, evidence)
                            raise
                        print(f"PASS real HTTP {path}: {expected}")
                        write_evidence(output, evidence)
                finally:
                    request.dispose()
                print("Only error-state HTTP smoke verified; successful SSR remains unverified.")
            else:
                evidence["stage"] = "browser:launch"
                browser = playwright.chromium.launch(headless=True)
                try:
                    run_browser(browser, base, output, evidence)
                finally:
                    browser.close()
                print("PASS client fixture regression. SSR rendering and live Shopify data were NOT verified.")
        evidence.update(status="passed", stage="complete")
    except BaseException as error:
        record_failure(evidence, error)
        raise
    finally:
        write_evidence(output, evidence)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
