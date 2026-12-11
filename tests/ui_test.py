"""UI smoke test: serves the app, walks every page for men and women, enters set scores,
plays several seasons, and fails on any page error.
Run: python3 tests/ui_test.py   (Playwright + Chromium). Screenshots go to $SHOTS (default ./shots)."""
import os, threading, http.server, functools
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get("SHOTS", os.path.join(ROOT, "shots"))
os.makedirs(OUT, exist_ok=True)
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
handler.log_message = lambda *a: None
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f"http://127.0.0.1:{srv.server_address[1]}/"
errors = []

def shot(pg, name, full=True):
    pg.wait_for_timeout(150)
    pg.screenshot(path=f"{OUT}/{name}.png", full_page=full)

def go(pg, h):
    pg.goto(URL + "#" + h)
    pg.wait_for_selector("#app > *")
    assert "Something went wrong" not in pg.inner_text("#app"), (h, pg.inner_text("#app")[:800])

def season(pg):
    pg.click(".clock [data-scope=year]")
    pg.wait_for_selector(".clock [data-act=advance]", timeout=60000)

def walk(pg, tag):
    for h in ["home", "matches", "competitions", "ranking", "members", "confeds", "honours", "records",
              "office", "office-qualifying", "office-cups", "office-rankings", "office-calendar", "office-simulation", "office-archive",
              "family-olympics", "family-worldcup", "family-nationsleague", "family-confed", "family-lcq",
              "nation-BRA", "nation-ITA-matches", "nation-USA-honours", "nation-YUG", "confed-EU"]:
        go(pg, h)
    # every competition page and tab of this year
    ids = pg.evaluate("() => [...document.querySelectorAll('a[href^=\"#c-\"]')].map(a => a.getAttribute('href').slice(3))")
    go(pg, "competitions")
    ids = pg.evaluate("() => [...new Set([...document.querySelectorAll('a[href^=\"#c-\"]')].map(a => a.getAttribute('href').slice(3)))]")
    for cid in ids:
        go(pg, "c-" + cid)
        for t in pg.locator(".tabs a, .tabs button").all_inner_texts():
            pg.click(f".tabs >> text={t}")
            assert "Something went wrong" not in pg.inner_text("#app"), (cid, t)

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1400, "height": 950})
    pg.on("pageerror", lambda e: errors.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and "Failed to load resource" not in m.text and errors.append(m.text))
    pg.goto(URL)
    pg.wait_for_selector(".feature")
    assert "2000" in pg.inner_text(".clock")
    shot(pg, "01-overview-2000", False)
    # VNL pool hosts: pick a team in the field and a city, save, and see it on the hosts card
    go(pg, "c-2000-NL"); pg.click(".tabs >> text=Format")
    box = pg.locator("[data-wh='0:0']")
    opts = box.locator("select option").evaluate_all("os => os.map(o => o.value).filter(Boolean)")
    box.locator("select").select_option(opts[-1]); pg.wait_for_timeout(100)
    assert box.locator("input").input_value(), "city suggested for the new host"
    box.locator("input").fill("Testville")
    shot(pg, "02-vnl-pool-hosts")
    pg.click("[data-act=save-format]"); pg.wait_for_timeout(300)
    go(pg, "c-2000-NL"); pg.click(".tabs >> text=Overview")
    assert "Testville" in pg.inner_text("#app"), "saved pool host shown"
    # Season calendar: month cards pick the month shown below
    go(pg, "competitions"); pg.click(".cal-m[data-m='7']"); pg.wait_for_timeout(200)
    assert "August" in pg.inner_text(".cal-detail h3"), pg.inner_text(".cal-detail h3")
    # Next season's events, a year early (preview)
    go(pg, "competitions"); pg.select_option("[data-act-change=view-year]", "2001"); pg.wait_for_timeout(300)
    pv = pg.evaluate("() => [...new Set([...document.querySelectorAll('a[href^=\"#c-2001\"]')].map(a => a.getAttribute('href').slice(3)))]")
    assert "2001-CF-EU" in pv and "2001-NL" in pv, pv
    for cid in pv:
        go(pg, "c-" + cid); assert "Preview of next season" in pg.inner_text("#app"), cid
    # Plan next season's hosts from the preview
    go(pg, "c-2001-CF-AS"); pg.click(".tabs >> text=Format"); pg.wait_for_selector("#fm-hosts")
    rws = pg.locator("#fm-hosts [data-row]")
    rws.nth(0).locator("select").select_option("JPN"); rws.nth(0).locator("input").fill("Tokyo")
    pg.click("[data-act=fm-add-host]"); rws.nth(1).locator("select").select_option("JPN"); rws.nth(1).locator("input").fill("Osaka")
    pg.click("[data-act=save-format]"); pg.wait_for_selector(".toast >> text=Saved for 2001")
    go(pg, "c-2001-CF-AS"); assert "Osaka" in pg.inner_text(".feature")
    go(pg, "competitions"); pg.select_option("[data-act-change=view-year]", "2000"); pg.wait_for_timeout(200)

    # Enter set scores (side-out era) for the first match
    pg.click(".clock [data-scope=day]")
    pg.wait_for_timeout(300)
    go(pg, "c-2000-CQ-EU"); pg.click(".tabs >> text=Matches")
    pg.locator(".mr button:has-text('Enter')").first.click()
    pg.wait_for_selector("dialog[open] [data-ls=away]")
    shot(pg, "02-score-entry", False)
    for i, (a, h) in enumerate([(25, 21), (23, 25), (27, 25), (25, 18)]):
        pg.fill(f'[data-ls=away][data-i="{i}"]', str(a)); pg.fill(f'[data-ls=home][data-i="{i}"]', str(h))
    assert pg.input_value("#r-away") == "3" and pg.input_value("#r-home") == "1"
    pg.click("dialog [data-act=save-score]")
    pg.wait_for_selector("dialog[open] .rp-big")
    assert "25–21" in pg.inner_text("dialog[open]")
    shot(pg, "03-box-score", False)
    pg.click("dialog [data-act=close-modal] >> nth=0")

    pg.click(".clock [data-scope=week]")
    pg.wait_for_timeout(300)
    walk(pg, "men2000")
    season(pg)
    go(pg, "home"); shot(pg, "04-men-2000-done", False)
    pg.click(".clock [data-act=advance]")
    pg.wait_for_timeout(300)
    # Play on to see Yugoslavia become Serbia and Montenegro (2003)
    for _ in range(3):
        season(pg); pg.click(".clock [data-act=advance]"); pg.wait_for_timeout(200)
    go(pg, "members"); assert "Former and suspended teams" in pg.inner_text("#app")
    shot(pg, "05-members-2004")
    walk(pg, "men2004")
    # Format builder: co-hosted Olympics, 3 groups, 6 through to a knockout (2 byes)
    go(pg, "c-2004-OG"); pg.click(".tabs >> text=Format"); pg.wait_for_selector("#fm-hosts")
    pg.click("[data-act=fm-add-host]")
    rows = pg.locator("#fm-hosts [data-row]")
    rows.nth(1).locator("select").select_option("ITA"); rows.nth(1).locator("input").fill("Rome")
    pg.select_option("#fm-kind", "groups"); pg.fill("#fm-groups", "3"); pg.fill("#fm-through", "6")
    pg.check("#fm-ko"); pg.uncheck("#fm-r2")
    pg.wait_for_timeout(100)
    assert "6-team knockout (2 byes" in pg.inner_text("#fm-preview"), pg.inner_text("#fm-preview")
    shot(pg, "13-format-builder")
    pg.click("[data-act=save-format]"); pg.wait_for_selector(".toast >> text=Saved")
    go(pg, "c-2004-OG"); assert "Rome" in pg.inner_text(".feature")
    season(pg)
    go(pg, "c-2004-OG"); pg.click(".tabs >> text=Knockout")
    assert pg.locator(".bgame.bye").count() == 2
    shot(pg, "14-byes-bracket")
    go(pg, "ranking"); shot(pg, "06-ranking", False)
    go(pg, "honours"); shot(pg, "07-honours")
    go(pg, "c-2000-OG"); shot(pg, "08-olympics-2000", False)
    pg.click(".tabs >> text=Knockout"); shot(pg, "08b-olympics-bracket", False)
    go(pg, "c-2002-WC"); pg.click(".tabs >> text=Groups"); shot(pg, "08c-wch-2002")

    # Women
    pg.click(".gender-switch >> text=Women")
    pg.wait_for_selector(".gender-switch .on >> text=Women")
    assert "2000" in pg.inner_text(".clock")
    go(pg, "home"); shot(pg, "09-women-2000", False)
    season(pg)
    go(pg, "c-2000-OG"); shot(pg, "10-women-og-2000", False)
    walk(pg, "women2000")
    # Back to men: still in 2004
    pg.click(".gender-switch >> text=Men")
    pg.wait_for_selector(".gender-switch .on >> text=Men")
    assert "2004" in pg.inner_text(".clock"), pg.inner_text(".clock")
    # Reload keeps both
    pg.reload(); pg.wait_for_selector(".feature")
    assert "2004" in pg.inner_text(".clock")

    # Phone size
    pg.set_viewport_size({"width": 390, "height": 860})
    go(pg, "home"); shot(pg, "11-phone", False)
    go(pg, "c-2000-OG"); pg.click(".tabs >> text=Matches")
    pg.locator(".mr").first.click(); pg.wait_for_selector("dialog[open]"); shot(pg, "12-phone-report", False)
    b.close()

print("errors:", errors)
assert not errors, errors
print("ui ok")
