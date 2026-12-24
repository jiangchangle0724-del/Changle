"""What the finger did (finger.log) beside what the page heard and became meanwhile (said.log): one line for each step.
python3 judge.py finger.log said.log    (ends with 1 when something isn't as it should be)"""
import json, re, sys

steps, notes = [], []
for line in open(sys.argv[1], encoding="utf-8", errors="replace"):
    m = re.search(r"FINGER-(STEP|DONE|SAYS) \| (\d+) \| (.*)", line)
    if not m: continue
    kind, at, what = m[1], int(m[2]), m[3].strip()
    if kind == "STEP": steps.append([what, at, None])
    elif kind == "DONE" and steps: steps[-1][2] = at
    else: notes.append((at, what))
said = []
for line in open(sys.argv[2], encoding="utf-8", errors="replace"):
    try: j = json.loads(line[line.index("{"):])
    except ValueError: continue
    said.append(j)
# (each came by itself, and not always in turn: what counts is when the page said it)
said.sort(key=lambda j: j.get("at", 0))
state = lambda t: next((j["state"] for j in reversed(said) if "state" in j and j["at"] <= t), {})
errors = [j["error"] for j in said if "error" in j]

#: by its number: is it a tap (one click, one tick), and what must be true of the page after it (a: before, b: after)
SHOULD = {
    1: (True, lambda a, b: b["paper"] and re.match(r"/wish/\d+$", b["at"]), "a star comes out, one"),
    2: (True, lambda a, b: b["lit"] != a["lit"] and b["paper"] == a["paper"], "it lights up"),
    3: (True, lambda a, b: not b["paper"] and b["at"] == "/wish", "it goes home"),
    4: (True, lambda a, b: b["paper"] and re.match(r"/wish/\d+$", b["at"]), "another star"),
    5: (False, lambda a, b: b["paper"] == a["paper"] != "" and b["at"] == a["at"], "it comes back and opens"),
    6: (False, lambda a, b: not b["paper"] and b["at"] == "/wish", "it falls in"),
    7: (False, lambda a, b: not b["paper"] and b["down"] == a["down"], "nothing comes out, and the page stays"),
    8: (False, lambda a, b: not b["paper"] and b["down"] > a["down"] + 60, "the page goes along"),
    9: (True, lambda a, b: b["sheet"], "the paper to write on"),
    10: (True, lambda a, b: b["colour"] == 3, "the blue one"),
    11: (False, lambda a, b: b["words"] == "桌上冰球", "the words are on it"),
    12: (False, lambda a, b: b["landed"] and not b["sheet"] and b["down"] <= 1, "folded, in the jar, and the page at the jar"),
    13: (False, lambda a, b: b["tip"], "how to send a tip"),
    14: (True, lambda a, b: b["copied"] and not b["stuck"], "copied"),
}
def lost(heard):
    """how far a tap got that made no click (ear.js hears the finger, and the mouse the phone makes of it)"""
    if not any("touch" in j for j in heard): return "the page never felt it"
    if any(j.get("touch", "").startswith("cancel") for j in heard): return "the phone took it for a scroll"
    if any("KEPT" in j.get("touch", "") for j in heard): return "the page kept it from being a click"
    mouse = [j["mouse"].split()[0] for j in heard if "mouse" in j]
    if not mouse: return "felt, and the phone kept it for itself: something of its own over the page, or it took too long"
    return "only a pointer passing, to the phone: something came into view under it" if "down" not in mouse else "pressed, and no click"
bad = 0
print("| step | what should come of it | clicks heard | as it should be |\n|---|---|---|---|")
for i, (what, t0, t1) in enumerate(steps):
    n = int(what.split()[0]); tap, right, words = SHOULD[n]
    # (up to the next step, or a moment after this one)
    end = min((t1 or t0 + 20_000) + 400, steps[i + 1][1] if i + 1 < len(steps) else 1 << 60)
    a, b = state(t0), state(end)
    heard = [j for j in said if t0 <= j.get("at", 0) < end]
    clicks = [j["click"] for j in heard if "click" in j]
    try: ok = bool(right(a, b))
    except KeyError: ok = False
    once = not tap or (len([c for c in clicks if c != "tick"]) == 1 and clicks.count("tick") == 1)
    if not (ok and once): bad += 1
    print(f"| {what} | {words} | {', '.join(clicks) or '–'}{'' if once else ' (should be one, and one tick)' if clicks else f' ({lost(heard)})'} | {'yes' if ok and once else 'NO: ' + json.dumps({k: [a.get(k), b.get(k)] for k in b if a.get(k) != b.get(k)}, ensure_ascii=False)} |")
print()
for at, what in notes: print(f"* {what}")
for e in errors: print(f"* error on the page: {e[:300]}")
missing = sorted(set(SHOULD) - {int(s[0].split()[0]) for s in steps})
if missing: bad += 1; print(f"* never got to: {missing}")
print(f"\n{'All of it as it should be.' if not bad else f'{bad} not as it should be.'}")
sys.exit(1 if bad else 0)
