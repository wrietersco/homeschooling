# usage: python build-v3.py <topics.json> <pakistan pack json>
# The book preview plus story mode -> wikido-v3.html
import json,sys,subprocess,tempfile,pathlib
src=pathlib.Path(__file__).resolve().parent
T=json.load(open(sys.argv[1],encoding="utf-8"))
P=json.load(open(sys.argv[2],encoding="utf-8"))
def local(u): return "http://localhost:5188/img"+u if u and u.startswith("/") else u
for s in P["scenes"].values():
    if s.get("audio"): s["audio"]=local(s["audio"])
    for h in s["hotspots"]:
        if h.get("audio"): h["audio"]=local(h["audio"])
T=[t for t in T if t["_id"]!=P["id"]]+[{**P,"_id":P["id"],"status":"published"}]
tmp=pathlib.Path(tempfile.gettempdir())/"wikido-v3-topics.json"
tmp.write_text(json.dumps(T,ensure_ascii=False),encoding="utf-8")
v2=src.parent/"wikido-book-fun.html"
keep=v2.read_bytes()
subprocess.run([sys.executable,str(src/"build-fun.py"),str(tmp)],check=True)
html=v2.read_text(encoding="utf-8")
v2.write_bytes(keep); tmp.unlink()
html=html.replace("</body>",(src/"story-mode.html").read_text(encoding="utf-8")+"</body>",1)
(src.parent/"wikido-v3.html").write_text(html,encoding="utf-8")
