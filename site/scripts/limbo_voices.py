#!/usr/bin/env python3
"""
林波舞's spoken lines, recorded once with MiniMax voices:

- the coach's cues (Steve, 2026-11-19: 「语音提示往前还是往后，根据手机语言，用 MiniMax 里面的高质量
  人声」): the LINES table in src/party/limbo/voice.ts, to public/sounds/limbo/<lang>/<line>.mp3;
- the announcer's shouts (Steve, 2026-12-04: 「类似英雄联盟激情澎湃的声音…跟着难度升级，叫的越激情词汇
  越夸张」), with --hype: the HYPE_LINES table in src/party/limbo/hype.ts, to
  public/sounds/limbo/hype/<id>.mp3 (English) and hype/zh/<id>.mp3 (Chinese), one voice a language,
  the emotion and the volume rising with the tier.

The tables are read from those files, so they never drift from what the game plays. Only what has no
recording yet is recorded: the ones people know stay as they are.

Needs a MiniMax API key and group id, from the environment (never in the repository or a chat): the
"limbo voices" workflow has them.

    MINIMAX_API_KEY=… MINIMAX_GROUP_ID=… python3 scripts/limbo_voices.py

Options:
    --list-voices          print the system voices the account can use, and stop
    --only zh|en           one language
    --hype                 the announcer's shouts instead of the cues
    --voice ID             another voice (with --only)
    --names a,b,c          these lines again, recorded or not
    --all                  everything again (another voice)
    --try                  the voices on the short list, a few lines each, into voices-try/
    --cn                   the mainland endpoint (api.minimaxi.com) instead of api.minimax.io
    --dry-run              show what would be asked for, make no requests

Stdlib only. With ffmpeg on the path, the silence at either end is taken off and every line is brought
to its level.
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
import time
import urllib.error
import urllib.request
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
VOICE_TS = SITE / "src" / "party" / "limbo" / "voice.ts"
HYPE_TS = SITE / "src" / "party" / "limbo" / "hype.ts"
OUT = SITE / "public" / "sounds" / "limbo"
TRY = SITE / "voices-try"
# (the English was recorded with the older model: a new line in the same voice wants the same one)
MODEL = {"zh": "speech-2.8-hd", "en": "speech-02-hd"}
BOOST = {"zh": "Chinese", "en": "English"}
VOICES = {
    "cues": {"zh": "Chinese (Mandarin)_Crisp_Girl", "en": "English_Graceful_Lady"},
    "hype": {"zh": "English_PassionateWarrior", "en": "English_PassionateWarrior"},
}
# who tried out for it (--try), and what they were given to say. (2026-12-24: nobody here can listen, so they were
# measured. The coach is the brightest of the four, to be heard over the band. The announcer is the same man in both
# languages: of the six he is the highest and the brightest, a shout and not a reading, a recogniser reads all of his
# Chinese back right, and his tones are as near to the five Mandarin voices' as theirs are to each other's.)
SHORTLIST = {
    ("cues", "zh"): ["Chinese (Mandarin)_Crisp_Girl", "female-tianmei", "Chinese (Mandarin)_Warm_Bestie", "Chinese (Mandarin)_Sweet_Lady"],
    ("hype", "zh"): ["Chinese (Mandarin)_Unrestrained_Young_Man", "Chinese (Mandarin)_Male_Announcer", "Chinese (Mandarin)_Radio_Host", "male-qn-badao", "Chinese (Mandarin)_Stubborn_Friend", "English_PassionateWarrior"],
}
AUDITION = {"cues": ["down", "walk", "low"], "hype": ["nice", "unstoppable", "insane", "not-human", "so-close"]}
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
# the deeper the bar, the coach's lines in the middle
HYPE_LEVEL = {"0": -16.0, "1": -15.5, "2": -15.0, "3": -14.5, "4": -14.0, "miss": -16.5}
CUE_LEVEL = -15.0


def cue_lines(lang):
    """The LINES table in voice.ts: [(line, what it says, None)]."""
    src = VOICE_TS.read_text(encoding="utf-8")
    table = re.search(r"export const LINES[^=]*=\s*\{(.*?)\n\};", src, re.S)
    if not table:
        sys.exit(f"no LINES table in {VOICE_TS}")
    out = [(m.group(1), m.group(2 if lang == "zh" else 3), None) for m in re.finditer(r"^\s*(\w+):\s*\{\s*zh:\s*\"([^\"]+)\",\s*en:\s*\"([^\"]+)\"\s*\}", table.group(1), re.M)]
    if not out:
        sys.exit("the LINES table has no lines I can read")
    return out


def hype_lines(lang):
    """The HYPE_LINES table in hype.ts: [(id, what is shouted, tier)], tier as a string ("0".."4" or "miss")."""
    src = HYPE_TS.read_text(encoding="utf-8")
    table = re.search(r"export const HYPE_LINES[^=]*=\s*\[(.*?)\n\];", src, re.S)
    if not table:
        sys.exit(f"no HYPE_LINES table in {HYPE_TS}")
    out = [(m.group(1), m.group(3 if lang == "zh" else 4), m.group(2).strip('"')) for m in re.finditer(r"\{\s*id:\s*\"([\w-]+)\",\s*tier:\s*([\w\"]+),\s*zh:\s*\"([^\"]+)\",\s*en:\s*\"([^\"]+)\"\s*\}", table.group(1))]
    if not out:
        sys.exit("the HYPE_LINES table has no lines I can read")
    return out


def folder_of(kind, lang):
    """Where a recording goes (voice.ts `lineUrl`, hype.ts `hypeUrl`)."""
    return OUT / lang if kind == "cues" else OUT / "hype" if lang == "en" else OUT / "hype" / lang


def api(host, group, key, path, body):
    """One request; asked again when there have been too many a minute, or theirs is down for now."""
    for turn in range(1, 8):
        req = urllib.request.Request(f"https://{host}{path}?GroupId={group}", data=json.dumps(body).encode(), headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                resp = json.loads(r.read().decode())
        except urllib.error.HTTPError as e:
            if e.code < 500 or turn == 7:
                sys.exit(f"MiniMax {path}: HTTP {e.code}: {e.read().decode(errors='replace')[:400]}")
            resp = {"base_resp": {"status_code": 1000}}
        except (urllib.error.URLError, TimeoutError) as e:
            if turn == 7:
                sys.exit(f"MiniMax {path}: {e}")
            resp = {"base_resp": {"status_code": 1000}}
        if (resp.get("base_resp") or {}).get("status_code", 0) not in (1000, 1001, 1002, 1024, 1033, 1039) or turn == 7:
            return resp
        time.sleep(4 * turn)


def check(resp, what):
    base = resp.get("base_resp") or {}
    if base.get("status_code", 0) != 0:
        sys.exit(f"MiniMax {what}: {base.get('status_code')} {base.get('status_msg')}")


def list_voices(host, group, key):
    resp = api(host, group, key, "/v1/get_voice", {"voice_type": "system"})
    check(resp, "get_voice")
    for v in resp.get("system_voice") or []:
        print(f"{v.get('voice_id'):40} {v.get('voice_name', '')}  {v.get('description', '')}")


billed = 0


def speak(host, group, key, text, voice, lang, tier=None):
    global billed
    voice_setting = {"voice_id": voice, "speed": 1.05, "vol": 1.4, "pitch": 0}
    if tier:
        voice_setting.update(HYPE_STYLE[tier])
    elif lang == "zh":
        voice_setting["emotion"] = "happy"
    body = {
        "model": MODEL[lang],
        "text": text if tier else text + ("！" if lang == "zh" else "!"),
        "stream": False,
        "voice_setting": voice_setting,
        "audio_setting": {"sample_rate": 32000, "bitrate": 128000, "format": "mp3", "channel": 1},
        "language_boost": BOOST[lang],
    }
    resp = api(host, group, key, "/v1/t2a_v2", body)
    check(resp, f"t2a_v2 {text!r}")
    billed += (resp.get("extra_info") or {}).get("usage_characters") or 0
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


def finish(mp3: bytes, level: float) -> bytes:
    """
    The silence at either end off (a breath of it stays: 0.03 s before, so a cue comes at once, and
    0.12 s after), and brought to `level` (mean, dBFS), its peaks held under -1 dB.
    """
    ff = shutil.which("ffmpeg")
    if not ff:
        return mp3
    trim = "silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.03,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse"

    def through(data, flt):
        with tempfile.TemporaryDirectory() as d:
            src, dst = Path(d) / "in.mp3", Path(d) / "out.wav"
            src.write_bytes(data)
            r = subprocess.run([ff, "-v", "error", "-y", "-i", str(src), "-af", flt, str(dst)], capture_output=True)
            return dst.read_bytes() if r.returncode == 0 and dst.exists() else None

    cut = through(mp3, trim)
    now = cut and mean_db(cut)
    if not cut or now is None:
        print("  (ffmpeg could not trim it: kept as made)", file=sys.stderr)
        return mp3
    with tempfile.TemporaryDirectory() as d:
        src, dst = Path(d) / "in.wav", Path(d) / "out.mp3"
        src.write_bytes(cut)
        r = subprocess.run([ff, "-v", "error", "-y", "-i", str(src), "-af", f"volume={level - now:.2f}dB,alimiter=limit=0.89:level=false,apad=pad_dur=0.08", "-codec:a", "libmp3lame", "-b:a", "128k", str(dst)], capture_output=True)
        return dst.read_bytes() if r.returncode == 0 and dst.exists() else mp3


def readme(kind):
    said = ", ".join(f"{lang}: `{VOICES[kind][lang]}` (`{MODEL[lang]}`)" for lang in ("zh", "en"))
    if kind == "hype":
        (OUT / "hype" / "README.md").write_text(
            "# 林波舞的解说 / Limbo's announcer\n\n"
            f"Made by `site/scripts/limbo_voices.py --hype` with MiniMax voices ({said}); English is here, Chinese in `zh/`. "
            "The lines are the `HYPE_LINES` table in `site/src/party/limbo/hype.ts`; add a line there and run the script again (it records what is missing). "
            "Each tier's emotion, speed and `vol` are the script's `HYPE_STYLE`, and the clips are levelled after (`HYPE_LEVEL`: louder the deeper the bar, peaks under -1 dB).\n",
            encoding="utf-8",
        )
    else:
        (OUT / "README.md").write_text(
            "# 林波舞的语音提示 / Limbo's spoken cues\n\n"
            f"Made by `site/scripts/limbo_voices.py` with MiniMax voices ({said}). "
            "The lines are the `LINES` table in `site/src/party/limbo/voice.ts`; add a line there and run the script again (it records what is missing).\n",
            encoding="utf-8",
        )


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--list-voices", action="store_true")
    ap.add_argument("--only", choices=["zh", "en"])
    ap.add_argument("--hype", action="store_true")
    ap.add_argument("--voice", default="")
    ap.add_argument("--names", default="")
    ap.add_argument("--all", action="store_true")
    ap.add_argument("--try", dest="audition", action="store_true")
    ap.add_argument("--cn", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    host = "api.minimaxi.com" if a.cn else "api.minimax.io"
    kind = "hype" if a.hype else "cues"
    langs = [a.only] if a.only else ["zh", "en"]
    if a.voice:
        if not a.only:
            sys.exit("--voice wants --only: a voice is for one language")
        VOICES[kind][a.only] = a.voice
    names = {n.strip() for n in a.names.split(",") if n.strip()}

    # what to ask for: (file, words, voice, language, tier)
    jobs = []
    for lang in langs:
        lines = hype_lines(lang) if a.hype else cue_lines(lang)
        unknown = names - {name for name, _, _ in lines}
        if unknown:
            sys.exit(f"no such line: {', '.join(sorted(unknown))}")
        if a.audition:
            for i, voice in enumerate(SHORTLIST.get((kind, lang), [])):
                jobs += [(TRY / f"{kind}-{lang}-{i + 1}" / f"{name}.mp3", text, voice, lang, tier) for name, text, tier in lines if name in AUDITION[kind]]
            continue
        for name, text, tier in lines:
            path = folder_of(kind, lang) / f"{name}.mp3"
            if a.all or name in names or (not names and not path.exists()):
                jobs.append((path, text, VOICES[kind][lang], lang, tier))
    if a.dry_run:
        for path, text, voice, lang, tier in jobs:
            print(f"{path.relative_to(SITE)}  <- {voice}{f' {HYPE_STYLE[tier]}' if tier else ''}: {text}")
        print(f"{len(jobs)} to record")
        return
    key = os.environ.get("MINIMAX_API_KEY")
    group = os.environ.get("MINIMAX_GROUP_ID")
    if not key or not group:
        sys.exit("set MINIMAX_API_KEY and MINIMAX_GROUP_ID in the environment (see the top of this file)")
    if a.list_voices:
        list_voices(host, group, key)
        return
    for path, text, voice, lang, tier in jobs:
        mp3 = finish(speak(host, group, key, text, voice, lang, tier), HYPE_LEVEL[tier] if tier else CUE_LEVEL)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(mp3)
        level = mean_db(mp3)
        print(f"{path.relative_to(SITE)}  {text}  ({voice}): {len(mp3)} bytes{'' if level is None else f', {level} dB'}", flush=True)
    if not a.audition:
        readme(kind)
    print(f"{len(jobs)} recorded, {billed} characters billed")


if __name__ == "__main__":
    main()
