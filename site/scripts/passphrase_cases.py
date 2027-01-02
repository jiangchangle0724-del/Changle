#!/usr/bin/env python3
"""接头暗号 for one (今晚的案子): new cases for src/party/passphrase/cases.{zh,en}.ts.

Somebody writes what headquarters wires and whom it means, a case a line, and after a ! what else would fit that telegram
and so must not be in the building:

  吹: 气球, 蜡烛, 牛 ! 口哨, 笛子, 泡泡糖 | 取经: 猴子, 和尚, 猪 ! 骆驼, 紧箍咒 | 失眠: 绵羊, 咖啡, 蚊子 ! 枕头, 闹钟

This finds the other sixteen for each among the game's everyday words (data/passphrase.ts): nothing like any of the nine or of
the telegrams, going by how words are used (the vectors of spaCy's medium models), words the cases have used least first, the
ones that are nearest to a telegram on the blue team's list (they leave first), the one that is furthest the assassin. It prints
the lines to add at the END of the file (a friend's link goes by a case's number). Then read every one of them: what fits a
telegram after all is for you to see (--not 3:银行 takes a word out of the third and puts another in). The rules are checked by
tests/passphrase-solo.test.ts.

  pip install numpy spacy spacy-pkuseg, and zh_core_web_md and en_core_web_md from github.com/explosion/spacy-models/releases
  python scripts/passphrase_cases.py zh new.txt [--not 3:银行,手表 --not 5:云]
"""
import argparse, hashlib, os, re, subprocess

import numpy as np
import spacy

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("lang", choices=["zh", "en"])
ap.add_argument("file")
ap.add_argument("--not", dest="nots", action="append", default=[])
args = ap.parse_args()
zh = args.lang == "zh"
# how near is too near: to a telegram, and to somebody it means
NEAR, NEAR_RED = (0.30, 0.48) if zh else (0.27, 0.42)

tell = 'import { PASS_WORDS } from "./src/data/passphrase"; console.log(PASS_WORDS[process.argv[1]].all.join("\\n"))'
everyday = subprocess.run(["npx", "tsx", "-e", tell.replace("process.argv[1]", f'"{args.lang}"')], cwd=HERE, capture_output=True, text=True, check=True).stdout.strip().split("\n")
had = open(os.path.join(HERE, f"src/party/passphrase/cases.{args.lang}.ts"), encoding="utf-8").read()
vocab = spacy.load("zh_core_web_md" if zh else "en_core_web_md", exclude=["tagger", "parser", "ner", "attribute_ruler", "lemmatizer", "senter"]).vocab
plain = lambda w: re.sub(r"[^\w]", "", w.lower())
seen = {}


def vec(w):
    if w not in seen:
        parts = [w] if vocab.has_vector(w) else (list(w) if zh else re.split(r"[\s-]", w))
        xs = [vocab.get_vector(p if vocab.has_vector(p) else p.lower()) for p in parts if vocab.has_vector(p) or vocab.has_vector(p.lower())]
        x = np.mean(xs, 0) if xs else np.zeros(300)
        seen[w] = x / (np.linalg.norm(x) or 1)
    return seen[w]


near = lambda a, b: float(vec(a) @ vec(b))
root = lambda s: re.sub(r"(ing|ers|er|ed|es|s|e)$", "", s) if len(s) > 5 else s
close = lambda a, b: bool(set(a) & set(b)) if zh else plain(a) in plain(b) or plain(b) in plain(a) or root(plain(a)) == root(plain(b))
nots = {}
for n in args.nots:
    k, _, ws = n.partition(":")
    nots.setdefault(int(k), set()).update(w.strip() for w in ws.split(","))

used = {w: len(re.findall(rf"[,#]{re.escape(w)}(?=[,#\n])", had)) for w in everyday}
for k, line in enumerate((l for l in open(args.file, encoding="utf-8").read().split("\n") if l.strip()), 1):
    wires, away = [], set(nots.get(k, ()))
    for g in line.split(" | "):
        head, _, other = g.partition(" ! ")
        word, _, means = head.partition(": ")
        wires.append((word.strip(), [w.strip() for w in means.split(",")]))
        away |= {w.strip() for w in other.split(",") if w.strip()}
    red = [w for _, means in wires for w in means]
    clues = [w for w, _ in wires]
    assert len(set(red)) == 9, f"case {k} means {len(set(red))} windows, not nine"
    draws = lambda w: max(max(near(c, w) for c in clues), 0.7 * max(near(r, w) for r in red))
    fits = [w for w in everyday if w not in away and not any(close(w, x) for x in red + clues) and max(near(c, w) for c in clues) < NEAR and max(near(r, w) for r in red) < NEAR_RED]
    fits.sort(key=lambda w: (used[w], hashlib.md5(f"{line[:40]}{w}".encode()).hexdigest()))
    rest = []
    for w in fits:
        if len(rest) < 16 and not any(close(w, x) for x in rest):
            rest.append(w)
    assert len(rest) == 16, f"case {k}: only {len(rest)} others"
    for w in rest:
        used[w] += 1
    rest.sort(key=draws, reverse=True)
    killer = rest.pop()
    blue = sorted(rest, key=lambda w: hashlib.md5(f"{w}{line[:9]}".encode()).hexdigest())[:8]
    print("|".join(f"{w}:{','.join(m)}" for w, m in wires), ",".join(w for w in rest if w in blue), ",".join(w for w in rest if w not in blue), killer, sep="#")
