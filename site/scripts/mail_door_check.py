"""
The Mail door (worker/mail.ts), end to end on this machine: a notice from another Worker goes in
through a service binding, is checked, counted against the day's allowance (and 两清's, past its
own, against what 跟一单 has over), and reaches the stand-in Resend as a mail; nothing on the public
address leads to it.

Needs three things running, all from the site folder, and worker/.dev.vars with DEV_SHOW_CODES=1,
MASTER_EMAIL=master@example.test and DEV_MAIL_URL=http://127.0.0.1:8791/emails:

  node scripts/fake_mail.mjs                                                 # the stand-in Resend, 8791
  npx wrangler dev -c worker/wrangler.jsonc --port 8787 --ip 127.0.0.1       # the rooms server
  npx wrangler dev -c scripts/mail_door/wrangler.jsonc --port 8788 --ip 127.0.0.1   # a Worker that binds the door

(With tools/split's own `npm run dev` going, its stand-in answers to the same name: give both of
these CLOUDFLARE_DEV_REGISTRY_PATH=/tmp/some-folder, and they only find each other.)

The day's count lives in the hub's storage, so a second run the same day starts where the first
left off: to count from zero again, stop the rooms server and delete worker/.wrangler/state first.

  python3 scripts/mail_door_check.py
"""
import json
import math
import random
import string
import sys
import time
import urllib.error
import urllib.request

# (everything here is on this machine: no proxy)
urllib.request.install_opener(urllib.request.build_opener(urllib.request.ProxyHandler({})))

API = "http://127.0.0.1:8787/api"
DOOR = "http://127.0.0.1:8788/"
FAKE = "http://127.0.0.1:8791"
MASTER = "master@example.test"
A_DAY = 60  # 跟一单's allowance (worker/notice.ts, NOTICES_A_DAY), and 两清's
SPLIT_A_DAY = 20
fails: list[str] = []


def check(ok: bool, what: str):
    print(("PASS " if ok else "FAIL ") + what)
    if not ok:
        fails.append(what)


def http(url: str, body=None, token: str | None = None, method: str | None = None):
    method = method or ("POST" if body is not None else "GET")
    data = json.dumps(body).encode() if (body is not None or method == "POST") else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    req.add_header("Origin", "http://127.0.0.1:5173")
    req.add_header("X-Device", "door-" + "".join(random.choice(string.ascii_lowercase) for _ in range(8)))
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw or b"{}")
        except ValueError:
            return e.code, {"raw": raw.decode(errors="replace")[:200]}


def signup(name: str, email: str | None = None):
    """An account (dev mode shows the code); one from an earlier run signs in instead."""
    email = email or f"{name.lower()}.{''.join(random.choice(string.ascii_lowercase) for _ in range(6))}@example.com"
    st, d = http(API + "/auth/code", {"email": email, "lang": "zh"})
    if "dev" not in d:
        sys.exit(f"no code shown for {email} ({st} {d}): is DEV_SHOW_CODES=1 in worker/.dev.vars?")
    v = http(API + "/auth/verify", {"email": email, "code": d["dev"]})[1]
    d = v if "token" in v else http(API + "/auth/signup", {"ticket": v["ticket"], "name": name, "phone": "+1 604 555 0133", "city": "Vancouver", "gender": "private", "bio": "", "ac": 3, "adult": True})[1]
    return d["token"], d["user"], email


def door(notice):
    st, d = http(DOOR, notice, method="POST")
    if "reply" not in d:
        sys.exit(f"the door's Worker didn't answer ({st} {d}): is scripts/mail_door running on 8788?")
    return d["reply"]


def mails():
    return http(FAKE + "/mails")[1]["mails"]


def main():
    for url in (API.replace("/api", "/health"), FAKE + "/mails"):
        try:
            urllib.request.urlopen(url, timeout=5)
        except Exception as e:  # noqa: BLE001
            sys.exit(f"{url} isn't answering ({e}): start it first (see the top of this file)")
    http(FAKE + "/reset")
    http(FAKE + "/fail/0")
    token, user, email = signup("Leader")
    base = {"app": "tuan", "to": email, "subject": "新订单 · 大米团", "text": "小明下了一单：\n牛腩 2 磅\n\n合计约 $36。", "link": "https://changle.ca/tuan/o/ABCDEF", "lang": "zh"}

    # ---- turned away before anything is sent ----
    check(door(None) == {"status": "failed", "why": "app"}, "nothing at all: failed, app")
    check(door({**base, "app": "spam"}) == {"status": "failed", "why": "app"}, "an app not on the list: failed, app")
    check(door({**base, "app": "split"}) == {"status": "failed", "why": "by"}, "两清, not saying who asked: failed, by")
    check(door({**base, "to": "nobody.here@example.com"}) == {"status": "failed", "why": "to"}, "an address with no account: failed, to")
    check(door({**base, "link": "https://example.com/x"}) == {"status": "failed", "why": "link"}, "a link elsewhere: failed, link")
    check(door({**base, "subject": "x" * 121}) == {"status": "failed", "why": "subject"}, "a subject too long: failed, subject")
    check(door({**base, "lang": "fr"}) == {"status": "failed", "why": "lang"}, "a language we don't have: failed, lang")
    check(len(mails()) == 0, "none of those reached the stand-in Resend")

    # ---- sent, and the mail as the stand-in Resend received it ----
    r = door({**base, "to": email.upper()})
    check(r == {"status": "sent"}, f"to the merchant, address in capitals: sent ({r})")
    r = door({**base, "link": "http://127.0.0.1:5173/tuan/o/ABCDEF"})
    check(r == {"status": "sent"}, f"a local link is let through in a local run: sent ({r})")
    got = mails()
    check(len(got) == 2, f"two mails reached the stand-in Resend ({len(got)})")
    m = got[0] if got else {}
    check(m.get("to") == [email], "to: the merchant's address only, lower case")
    check(m.get("from") == "changle <hello@changle.ca>", "from: MAIL_FROM")
    check(m.get("subject") == "新订单 · 大米团", "the subject")
    check("小明下了一单：<br>牛腩 2 磅" in m.get("html", "") and 'href="https://changle.ca/tuan/o/ABCDEF"' in m.get("html", "") and ">打开</a>" in m.get("html", ""), "the HTML has the text, the button and the link")
    check("代「跟一单」发出" in m.get("html", "") and m.get("text", "").endswith("代「跟一单」发出。"), "the footer names 跟一单, in HTML and in plain text")
    check(m.get("ua", "").startswith("changle/"), "the User-Agent Resend insists on is there")

    # ---- a banned account gets nothing ----
    mtoken, muser, _ = signup("Steve", MASTER)
    btoken, buser, bemail = signup("Banned")
    st, _ = http(API + "/admin/ban", {"uid": buser["id"], "on": True}, token=mtoken)
    check(st == 200, f"the owner bans an account ({st}; MASTER_EMAIL={MASTER} in .dev.vars?)")
    check(door({**base, "to": bemail}) == {"status": "failed", "why": "to"}, "a banned account: failed, to")

    # ---- Resend saying no: failed, and the day's count given back ----
    http(FAKE + "/fail/500")
    check(door(base) == {"status": "failed", "why": "mail"}, "Resend says no: failed, mail")
    http(FAKE + "/fail/0")

    # ---- 两清: its own of the day, then what 跟一单 has over at this hour (worker/notice.ts, nextTurn), then full, and until when ----
    def many(notice: dict, most: int):
        n = 0
        while n < most:
            r = door({**notice, "subject": f"第 {n + 1} 封"})
            if r.get("status") != "sent":
                return n, r
            n += 1
        return n, {}

    left = 1 - (time.time() % 86400) / 86400
    over = min(A_DAY - 2 - 20, math.floor(A_DAY - 2 - 40 * left))
    split, r = many({**base, "app": "split", "to": "nora@nowhere.example", "by": user["id"]}, 100)
    check(split in (SPLIT_A_DAY + over, SPLIT_A_DAY + over + 1), f"两清: its own {SPLIT_A_DAY} and {over} of 跟一单's ({split}; fewer means an earlier run today used some: see the top of this file)")
    now = time.time() * 1000
    check(r.get("status") == "full" and now < r.get("again", 0) <= (now // 86_400_000 + 1) * 86_400_000 + 60_000, f"one more: full, and when to ask again ({r})")

    # ---- 跟一单: what is left of its own, then full till tomorrow ----
    sent, r = many(base, 100)
    sent += 2
    check(sent == A_DAY + SPLIT_A_DAY - split, f"跟一单: {A_DAY} less what was borrowed ({sent})")
    check(r == {"status": "full", "again": (int(now) // 86_400_000 + 1) * 86_400_000 + 60_000}, f"one more: full, till tomorrow ({r})")
    check(door(base).get("status") == "full", "and it stays full")
    check(len(mails()) == sent + split == A_DAY + SPLIT_A_DAY, f"the stand-in Resend holds exactly the ones that went out ({len(mails())}): the failed one wasn't counted")
    st, o = http(API + "/admin/overview", token=mtoken)
    check(st == 200 and o.get("mailed") == {"sent": sent + split, "most": 100}, f"the back office: {o.get('mailed')} today, {o.get('mails')}")

    # ---- no public way in ----
    for path in ("/notice", "/mail"):
        st, body = http(API + path, base)
        check(st in (401, 404) and body.get("status") != "sent", f"POST rooms /api{path} is nothing ({st})")

    http(API + "/me", token=token, method="DELETE")
    print("\n" + ("ALL PASSED" if not fails else f"{len(fails)} FAILS: " + "; ".join(fails)))
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
