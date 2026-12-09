#!/usr/bin/env python3
"""Frame page/index.html in PAIR's chrome and write index.html.

The collaboration network is a page of the Physical AI and Robotics Initiative
site, so it takes PAIR's header, navigation, footer and members' gate from
nd-pair/pair-theme -- the same partials the main site is built from -- rather
than drawing its own. Everything that differs is in site.json and the page's
front matter. scripts/build_site.py still builds the data (graph.json); this
builds the page.

    scripts/fetch_theme.sh && python3 scripts/build_page.py
    THEME_DIR=../pair-theme python3 scripts/build_page.py     # with a checkout
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THEME = os.environ.get("THEME_DIR") or os.path.join(ROOT, ".theme")
if not os.path.isdir(os.path.join(THEME, "partials")):
    sys.exit("No theme at %s -- run scripts/fetch_theme.sh (or set THEME_DIR)." % THEME)
sys.path.insert(0, os.path.join(THEME, "scripts"))
from pair_theme.build import Site                                   # noqa: E402

site = Site(ROOT, THEME)
with open(os.path.join(ROOT, "page", "index.html"), encoding="utf-8") as fh:
    fm_raw, body = fh.read().split("\n---\n", 1)
with open(os.path.join(ROOT, "index.html"), "w", encoding="utf-8") as fh:
    fh.write(site.frame("index.html", json.loads(fm_raw), body))
site.copy_gate()
print("built index.html")
