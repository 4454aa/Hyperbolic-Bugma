"""Build the offline standalone game from the current source and level data."""
from pathlib import Path
import base64
import json
ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
def read(name):
    return (SRC / name).read_text(encoding="utf-8")
def build():
    data = json.loads((ROOT / "data/levels.json").read_text(encoding="utf-8"))
    assert all(l.get("format") == "phi-center" for l in data)
    assert len({l["name"] for l in data}) == len(data), "Level names must be unique"
    compact = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    mapping = read("mapping.js").replace("/*TRIGGER_ATLAS*/", (ROOT / "assets/trigger_atlas.json").read_text(encoding="utf-8"))
    cover = base64.b64encode((ROOT / "assets/titlekurai.png").read_bytes()).decode("ascii")
    style = read("ui.css").replace("/*TITLE_ART*/", "data:image/png;base64," + cover)
    parts = {"SAVES": read("saves.js"),"BOARD": read("board.js"), "CLIENT": read("game_ui.js"), "STYLE": style, "SESSION": read("session.js"), "DATA": read("geometry.js") + "\nlet G=makeGeometry(0);\nconst LEVELS=" + compact + ";", "ENGINE": read("engine.js"), "SPRITES": read("sprites.js"), "WALLS": read("walls.js"), "MAPPING": mapping, "COMBAT_VISUAL": read("combat_visual.js"), "GPU": read("gpu.js")}
    html = read("ui.html")
    for name, content in parts.items():
        marker = "/*" + name + "*/"
        assert html.count(marker) == 1, f"Missing or duplicate {marker}"
        html = html.replace(marker, content)
    (ROOT / "index.html").write_text(html, encoding="utf-8", newline="\n")
    print(f"Built index.html: {len(data)} scenarios, {len(html.encode('utf-8'))} bytes")
if __name__ == "__main__":
    build()
