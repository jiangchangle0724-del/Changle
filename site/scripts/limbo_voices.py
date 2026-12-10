#!/usr/bin/env python3
"""
林波舞's spoken lines, recorded once with MiniMax voices:

- the coach's cues (Steve, 2026-11-19: 「语音提示往前还是往后，根据手机语言，用 MiniMax 里面的高质量
  人声」): the LINES table in src/party/limbo/voice.ts, to public/sounds/limbo/<lang>/<line>.mp3;
- the announcer's shouts (Steve, 2026-12-04: 「类似英雄联盟激情澎湃的声音…跟着难度升级，叫的越激情词汇
  越夸张」), with --hype: the HYPE_LINES table in src/party/limbo/hype.ts, to
  public/sounds/limbo/hype/<id>.mp3, in one voice, the emotion and the volume rising with the tier.

The tables are read from those files, so they never drift from what the game plays.

Needs a MiniMax API key and group id, from the environment (never in the repository or a chat):

    MINIMAX_API_KEY=… MINIMAX_GROUP_ID=… python3 scripts/limbo_voices.py

Options:
    --list-voices          print the system voices the account can use, and stop
    --zh-voice ID          the Mandarin voice (default female-tianmei)
    --en-voice ID          the English voice (default English_Graceful_Lady)
    --cn                   the mainland endpoint (api.minimaxi.com) instead of api.minimax.io
    --only zh|en           one language of the cues
    --hype                 record the announcer's shouts instead of the cues
    --hype-voice ID        the announcer's voice (default English_PassionateWarrior)
    --dry-run              show what would be asked for, make no requests

Stdlib only. With ffmpeg on the path, silence over 0.15 s at the start and end is trimmed.
"""
import argparse
import base64
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
VOICE_TS = SITE / "src" / "party" / "limbo" / "voice.ts"
HYPE_TS = SITE / "src" / "party" / "limbo" / "hype.ts"
OUT = SITE / "public" / "sounds" / "limbo"
MODEL = "speech-02-hd"
DEFAULT_VOICES = {"zh": "female-tianmei", "en": "English_Graceful_Lady"}
DEFAULT_HYPE_VOICE = "English_PassionateWarrior"
BOOST = {"zh": "Chinese", "en": "English"}
# how the announcer says each tier: more worked up the deeper the bar; a miss is a let-down
HYPE_STYLE = {
    "0": {"emotion": "happy", "speed": 1.05, "vol": 1.6},
    "1": {"emotion": "happy", "speed": 1.05, "vol": 1.8},
    "2": {"emotion": "surprised", "speed": 1.0, "vol": 2.0},
    "3": {"emotion": "surprised", "speed": 0.98, "vol": 2.2},
    "4": {"emotion": "surprised", "speed": 0.92, "vol": 2.4},
    "miss": {"emotion": "sad", "speed": 1.0, "vol": 1.6},
}
# and how loud each tier comes out (mean level in dBFS, as ffmpeg's volumedetect measures it, peaks
# held under -1 dB): MiniMax's `vol` doesn't do it (the first take came out 5 dB under the coach's
# lines at the low tiers and level with them at the top), so the files are levelled after, louder
# the deeper the bar, the coach's lines (about -15) in the middle
HYPE_LEVEL = {"0": -16.0, "1": -15.5, "2": -15.0, "3": -14.5, "4": -14.0, "miss": -16.5}


def lines_from_voice_ts():
    """The LINES table in voice.ts: { line: { zh: "…", en: "…" } }."""
    src = VOICE_TS.read_text(encoding="utf-8")
    table = re.search(r"export const LINES[^=]*=\s*\{(.*?)\n\};", src, re.S)
    if not table:
        sys.exit(f"no LINES table in {VOICE_TS}")
    out = {}
    for m in re.finditer(r"^\s*(\w+):\s*\{\s*zh:\s*\"([^\"]+)\",\s*en:\s*\"([^\"]+)\"\s*\}", table.group(1), re.M):
        out[m.group(1)] = {"zh": m.group(2), "en": m.group(3)}
    if not out:
        sys.exit("the LINES table has no lines I can read")
    return out


def hype_lines():
    """The HYPE_LINES table in hype.ts: [(id, text, tier)], tier as a string ("0".."4" or "miss")."""
    src = HYPE_TS.read_text(encoding="utf-8")
    table = re.search(r"export const HYPE_LINES[^=]*=\s*\[(.*?)\n\];", src, re.S)
    if not table:
        sys.exit(f"no HYPE_LINES table in {HYPE_TS}")
    out = [(m.group(1), m.group(2), m.group(3).strip('"')) for m in re.finditer(r"\{\s*id:\s*\"([\w-]+)\",\s*text:\s*\"([^\"]+)\",\s*tier:\s*([\w\"]+)\s*\}", table.group(1))]
    if not out:
        sys.exit("the HYPE_LINES table has no lines I can read")
    return out


def api(host, group, key, path, body):
    req = urllib.request.Request(f"https://{host}{path}?GroupId={group}", data=json.dumps(body).encode(), headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        sys.exit(f"MiniMax {path}: HTTP {e.code}: {e.read().decode(errors='replace')[:400]}")


def check(resp, what):
    base = resp.get("base_resp") or {}
    if base.get("status_code", 0) != 0:
        sys.exit(f"MiniMax {what}: {base.get('status_code')} {base.get('status_msg')}")


def list_voices(host, group, key):
    resp = api(host, group, key, "/v1/get_voice", {"voice_type": "system"})
    check(resp, "get_voice")
    for v in resp.get("system_voice") or []:
        print(f"{v.get('voice_id'):40} {v.get('voice_name', '')}  {v.get('description', '')}")


def speak(host, group, key, text, voice, lang, style=None):
    voice_setting = {"voice_id": voice, "speed": 1.05, "vol": 1.4, "pitch": 0}
    if style:
        voice_setting.update(style)
    body = {
        "model": MODEL,
        "text": text,
        "stream": False,
        "voice_setting": voice_setting,
        "audio_setting": {"sample_rate": 32000, "bitrate": 128000, "format": "mp3", "channel": 1},
        "language_boost": BOOST[lang],
    }
    resp = api(host, group, key, "/v1/t2a_v2", body)
    check(resp, f"t2a_v2 {text!r}")
    audio = (resp.get("data") or {}).get("audio")
    if not audio:
        sys.exit(f"MiniMax gave no audio for {text!r}: {json.dumps(resp)[:300]}")
    try:
        return bytes.fromhex(audio)
    except ValueError:
        return base64.b64decode(audio)


def mean_db(mp3: bytes):
    """How loud a clip is: ffmpeg volumedetect's mean_volume, in dBFS (None without ffmpeg)."""
    ff = shutil.which("ffmpeg")
    if not ff:
        return None
    with tempfile.TemporaryDirectory() as d:
        src = Path(d) / "in.mp3"
        src.write_bytes(mp3)
        r = subprocess.run([ff, "-v", "info", "-i", str(src), "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True)
    m = re.search(r"mean_volume:\s*(-?[\d.]+) dB", r.stderr)
    return float(m.group(1)) if m else None


def trim(mp3: bytes, level=None) -> bytes:
    """
    Silence over 0.15 s at either end, off (ffmpeg, when there is one). With `level`, the clip is
    also brought to that mean loudness (dBFS), its peaks held under -1 dB.
    """
    ff = shutil.which("ffmpeg")
    if not ff:
        return mp3
    with tempfile.TemporaryDirectory() as d:
        src = Path(d) / "in.mp3"
        dst = Path(d) / "out.mp3"
        src.write_bytes(mp3)
        flt = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse"
        if level is not None:
            now = mean_db(mp3)
            if now is not None:
                flt += f",volume={level - now:.2f}dB,alimiter=limit=0.89:level=false"
        flt += ",apad=pad_dur=0.08"
        r = subprocess.run([ff, "-v", "error", "-y", "-i", str(src), "-af", flt, "-codec:a", "libmp3lame", "-b:a", "128k", str(dst)], capture_output=True)
        if r.returncode != 0 or not dst.exists():
            print("  (ffmpeg could not trim it: kept as made)", file=sys.stderr)
            return mp3
        return dst.read_bytes()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--list-voices", action="store_true")
    ap.add_argument("--zh-voice", default=DEFAULT_VOICES["zh"])
    ap.add_argument("--en-voice", default=DEFAULT_VOICES["en"])
    ap.add_argument("--cn", action="store_true")
    ap.add_argument("--only", choices=["zh", "en"])
    ap.add_argument("--hype", action="store_true")
    ap.add_argument("--hype-voice", default=DEFAULT_HYPE_VOICE)
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    host = "api.minimaxi.com" if a.cn else "api.minimax.io"
    lines = lines_from_voice_ts()
    voices = {"zh": a.zh_voice, "en": a.en_voice}
    langs = [a.only] if a.only else ["zh", "en"]
    if a.dry_run:
        if a.hype:
            for hid, text, tier in hype_lines():
                print(f"hype/{hid}.mp3  <- {a.hype_voice} {HYPE_STYLE[tier]} at {HYPE_LEVEL[tier]} dB: {text}")
            return
        for lang in langs:
            for line, text in lines.items():
                print(f"{lang}/{line}.mp3  <- {voices[lang]}: {text[lang]}")
        return
    key = os.environ.get("MINIMAX_API_KEY")
    group = os.environ.get("MINIMAX_GROUP_ID")
    if not key or not group:
        sys.exit("set MINIMAX_API_KEY and MINIMAX_GROUP_ID in the environment (see the top of this file)")
    if a.list_voices:
        list_voices(host, group, key)
        return
    if a.hype:
        folder = OUT / "hype"
        folder.mkdir(parents=True, exist_ok=True)
        for hid, text, tier in hype_lines():
            print(f"hype/{hid}: {text} ({a.hype_voice}, {HYPE_STYLE[tier]['emotion']})", flush=True)
            mp3 = trim(speak(host, group, key, text, a.hype_voice, "en", HYPE_STYLE[tier]), HYPE_LEVEL[tier])
            (folder / f"{hid}.mp3").write_bytes(mp3)
            print(f"  {len(mp3)} bytes, {mean_db(mp3)} dB")
        (folder / "README.md").write_text(
            "# 林波舞的解说 / Limbo's announcer\n\n"
            f"Made by `site/scripts/limbo_voices.py --hype` with MiniMax `{MODEL}`, voice `{a.hype_voice}`. "
            "The lines are the `HYPE_LINES` table in `site/src/party/limbo/hype.ts`; change a line there and run the script again. "
            "Each tier's emotion, speed and `vol` are the script's `HYPE_STYLE`, and the clips are levelled after (`HYPE_LEVEL`: louder the deeper the bar, peaks under -1 dB).\n",
            encoding="utf-8",
        )
        print("done:", folder)
        return
    for lang in langs:
        folder = OUT / lang
        folder.mkdir(parents=True, exist_ok=True)
        for line, text in lines.items():
            print(f"{lang}/{line}: {text[lang]} ({voices[lang]})", flush=True)
            mp3 = trim(speak(host, group, key, text[lang], voices[lang], lang))
            (folder / f"{line}.mp3").write_bytes(mp3)
            print(f"  {len(mp3)} bytes")
    (OUT / "README.md").write_text(
        "# 林波舞的语音提示 / Limbo's spoken cues\n\n"
        f"Made by `site/scripts/limbo_voices.py` with MiniMax `{MODEL}` (zh: `{voices['zh']}`, en: `{voices['en']}`). "
        "The lines are the `LINES` table in `site/src/party/limbo/voice.ts`; change a line there and run the script again.\n",
        encoding="utf-8",
    )
    print("done:", OUT)


if __name__ == "__main__":
    main()
