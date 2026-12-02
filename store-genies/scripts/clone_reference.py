from pathlib import Path
from urllib.parse import urljoin, urlparse
import json
import re
import requests

BASE = "https://storegenies.vercel.app/"
ROOT = Path("/home/user/store-genies-exact")
HOST = urlparse(BASE).netloc
session = requests.Session()
session.headers["User-Agent"] = "Mozilla/5.0 StoreGeniesMigration/1.0"
queue = [BASE]
seen_pages = set()
assets = {}
missing = []

while queue:
    url = queue.pop(0).split("#")[0]
    if url in seen_pages:
        continue
    seen_pages.add(url)
    response = session.get(url, timeout=30)
    print("PAGE", response.status_code, url)
    if response.status_code != 200:
        missing.append({"url": url, "status": response.status_code})
        continue

    parsed = urlparse(url)
    name = Path(parsed.path).name or "index.html"
    if not name.endswith(".html"):
        name += ".html"
    html = response.text
    (ROOT / name).write_text(html, encoding="utf-8")

    references = re.findall(r"(?:href|src)=[\"']([^\"']+)[\"']", html)
    references += re.findall(r"url\([\"']?([^\)\"']+)", html)
    for ref in references:
        ref = ref.strip()
        if not ref or ref.startswith(("data:", "mailto:", "tel:", "javascript:")):
            continue
        absolute = urljoin(url, ref).split("#")[0]
        target = urlparse(absolute)
        if target.netloc != HOST:
            continue
        if target.path.endswith(".html") or target.path in ("", "/"):
            if absolute not in seen_pages:
                queue.append(absolute)
        elif target.path.startswith("/assets/"):
            assets[absolute] = target.path.lstrip("/")

for url, relative in sorted(assets.items()):
    response = session.get(url, timeout=30)
    print("ASSET", response.status_code, relative)
    if response.status_code == 200:
        destination = ROOT / relative
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_bytes(response.content)
    else:
        missing.append({"url": url, "status": response.status_code})

(ROOT / "scripts" / "clone-report.json").write_text(
    json.dumps({"pages": sorted(seen_pages), "assets": sorted(assets), "missing": missing}, indent=2),
    encoding="utf-8",
)
print(f"Cloned {len(seen_pages)} pages; found {len(assets)} referenced assets; missing {len(missing)} resources.")
