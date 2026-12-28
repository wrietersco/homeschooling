# usage: python build-story.py <topics.json> <pakistan pack json>
import json,sys,pathlib
here=pathlib.Path(__file__).parent
T=json.load(open(sys.argv[1],encoding="utf-8"))
P=json.load(open(sys.argv[2],encoding="utf-8"))
def url(u): return None if not u else u if u.startswith("http") else "img"+u
def scene(s):
    return {"id":s["id"],"title":s["title"],"img":url(s["image"]["src"]),"narration":s.get("narration",""),"audio":url(s.get("audio")),
      "hotspots":[{"x":h["x"],"y":h["y"],"label":h["label"],"title":h["info"]["title"],"body":h["info"]["body"],"fact":h["info"].get("fact",""),
                   "audio":url(h.get("audio")),"child":None if h.get("childTopicId") else h.get("childSceneId")} for h in s["hotspots"]]}
def chapter(t,tid,live): return {"id":tid,"live":live,"title":t["title"],"root":t["rootSceneId"],"scenes":{k:scene({**v,"id":k}) for k,v in t["scenes"].items()}}
books=[t for t in T if t.get("view")!="globe" and t.get("status")=="published"]
books.sort(key=lambda t:(t["_id"]!="living-things",t["title"]))
data=[chapter(P,P["id"],False)]+[chapter(t,t["_id"],True) for t in books]
html=(here/"story.html").read_text(encoding="utf-8").replace("/*DATA*/null",json.dumps(data,ensure_ascii=False).replace("</","<\\/"))
(here.parent/"wikido-story-preview.html").write_text(html,encoding="utf-8")
print([(c["title"],len(c["scenes"])) for c in data])
