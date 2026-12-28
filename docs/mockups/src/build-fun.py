"""Build docs/mockups/wikido-book-fun.html from book-fun.html and a topics snapshot.

Usage:  python docs/mockups/src/build-fun.py <path/to/topics.json>

The snapshot is not kept in the repo (it carries internal user ids). Only the
fields picked in scene() below end up in the built page.
"""
import json
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent
OUT = SRC.parent / "wikido-book-fun.html"

if len(sys.argv) != 2:
    sys.exit(__doc__)

topics = {t["_id"]: t for t in json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))}
books = [t for t in topics.values() if t.get("view") != "globe" and t.get("status") == "published"]
books.sort(key=lambda t: (t["_id"] != "living-things", t["title"]))


def url(value):
    return value if str(value or "").startswith("http") else None


def scene(s):
    src = s["image"]["src"]
    return {
        "title": s["title"],
        "img": src if src.startswith("http") else "img" + src,
        "alt": s["image"].get("alt", ""),
        # only used to decide which spots are safe to ask a child to find
        "depicts": s["image"].get("alt", "") + " " + s.get("artPrompt", ""),
        "narration": s.get("narration", ""),
        "audio": url(s.get("audio")),
        "hotspots": [
            {**{k: h.get(k) for k in ("x", "y", "label", "info", "childSceneId", "childTopicId")},
             "audio": url(h.get("audio"))}
            for h in s["hotspots"]
        ],
    }


data = {
    "chapters": [
        {"id": t["_id"], "title": t["title"], "tagline": t.get("tagline", ""), "root": t["rootSceneId"],
         "scenes": {k: scene(v) for k, v in t["scenes"].items()}}
        for t in books
    ],
    "atlas": [t["title"] for t in topics.values() if t.get("view") == "globe" and t.get("status") == "published"],
}

template = (SRC / "book-fun.html").read_text(encoding="utf-8")
html = template.replace("/*DATA*/null", json.dumps(data, ensure_ascii=False).replace("</", "<\\/"))
OUT.write_text(html, encoding="utf-8")
print(OUT, len(html), [c["title"] for c in data["chapters"]])
