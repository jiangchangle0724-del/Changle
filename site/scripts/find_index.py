#!/usr/bin/env python3
"""猜歌名 · 一人一首: what a phone needs to find a song by typing (src/party/tune/find.ts): every song's id,
title and singer, a fifteenth of the size of src/data/songs.ts. Run it after the song list changes:

    python3 scripts/find_index.py          writes src/data/find.ts
    npx tsx tests/find.test.ts
"""
import json, os, re
from collections import defaultdict

SITE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B36 = "0123456789abcdefghijklmnopqrstuvwxyz"


def b36(n):
    s = ""
    while n:
        n, r = divmod(n, 36)
        s = B36[r] + s
    return s or "0"


def rows():
    for line in open(f"{SITE}/src/data/songs.ts", encoding="utf-8"):
        if line.startswith("  ["):
            yield json.loads(line.strip().rstrip(","))


def known():
    src = open(f"{SITE}/src/data/recordIds.ts", encoding="utf-8").read()
    return {int(x) for x in re.findall(r"\b\d{5,}\b", src)}


def main():
    on = known()
    by = defaultdict(list)
    for r in rows():
        by[(r[2], r[3])].append(r)
    # (the singers everyone knows first, then whoever has most songs: ties in a search fall this way)
    order = sorted(by, key=lambda k: (-sum(r[0] in on for r in by[k]), -len(by[k]), k))
    out = []
    for who in order:
        out.append(">" + who[0] + ("\t" + who[1] if who[1] else ""))
        for r in sorted(by[who], key=lambda r: (r[0] not in on, -r[9], -r[5], r[0])):
            flag = B36[r[4] + (8 if r[0] in on else 0) + (16 if r[9] else 0)]
            out.append(f"{b36(r[0])} {flag}{b36(max(0, r[5] - 1900)).rjust(2, '0')}{r[1]}")
    text = "\n".join(out).replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${")
    with open(f"{SITE}/src/data/find.ts", "w", encoding="utf-8") as f:
        f.write("// Made by scripts/find_index.py from songs.ts: every song by its singer, to be found by typing (party/tune/find.ts).\n")
        f.write("// \">singer<tab>in English\", then a line a song: its id (base 36), a letter (language + 8 on a record + 16 on a chart), the year after 1900 (base 36), the title.\n")
        f.write(f"export const FIND = `{text}`;\n")
    print(sum(len(v) for v in by.values()), "songs by", len(by), "singers")


if __name__ == "__main__":
    main()
