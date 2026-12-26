# Nobody here can listen, so a recogniser does: it writes down what it hears in every recording, beside what was asked for.
import json, os, sys, wave
from faster_whisper import WhisperModel
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "raw"); index = json.load(open(os.path.join(root, "index.json"), encoding="utf8")); m = WhisperModel(sys.argv[1] if len(sys.argv) > 1 else "medium", device="cpu", compute_type="int8", cpu_threads=4); out = {}
for f, w in sorted(index.items()):
    if f.startswith("crowd/"): continue
    seg, _ = m.transcribe(os.path.join(root, f + ".wav"), language=w["lang"], beam_size=3, condition_on_previous_text=False, initial_prompt="以下是普通话的句子。" if w["lang"] == "zh" else None); heard = "".join(s.text for s in seg).strip(); out[f] = heard; print(f, "|", w["text"], "|", heard, flush=True)
json.dump(out, open(os.path.join(root, "heard.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
