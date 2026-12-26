#!/usr/bin/env python3
"""
The checks of .github/workflows on this computer: the same commands, read from the same files, so there is one
list. For when GitHub doesn't run them (a private repository: AGENTS.md), and for whoever would rather know first.

  python3 scripts/check.py              what this branch changed since origin/main: types, tests, build
  python3 scripts/check.py --phones     and the tests in phones' browsers (Android's engine and the iPhone's): long
  python3 scripts/check.py site when    these, whatever changed
  python3 scripts/check.py --phones --only screens site    the browser tests with "screens" in their name
  python3 scripts/check.py --pictures   new reference pictures of the site's screens (the label update-screenshots)
  python3 scripts/check.py --list       what would run, and nothing else

What it prints last goes in the pull request. It ends in 1 when something failed. Linux (a cloud session of Claude's
is one), Node 22, PyYAML. The browsers are kept in ~/pw, and pictures are compared with the fonts GitHub's machines
have, whatever else is installed here: they come out the same.
"""
import argparse, hashlib, html, itertools, os, re, signal, subprocess, sys, tempfile, time
from pathlib import Path

try:
    import yaml
except ImportError:
    sys.exit("PyYAML is missing: pip install pyyaml --break-system-packages")

ROOT = Path(subprocess.run(["git", "rev-parse", "--show-toplevel"], capture_output=True, text=True, check=True).stdout.strip())
BROWSERS = Path(os.environ.get("PLAYWRIGHT_BROWSERS_PATH") or Path.home() / "pw")
# steps that are only about GitHub's machines: their package mirror, what one job tells the next, their fonts
THEIRS = re.compile(r"/etc/apt|GITHUB_OUTPUT|fonts-noto-cjk")
# in a job with a browser, these are quick and need none
FREE = "!github.event.repository.private"
QUICK = re.compile(r"^npm (test|run (typecheck|build|ip-check|levels))$")
FONTS = re.compile(r"/Noto(Sans|Serif)CJK-(Regular|Bold)\.ttc$|NotoColorEmoji|/liberation/|/freefont/|/ipafont|/tlwg/|/unifont/|/wqy/|/X11/")


def git(*args):
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def changed():
    base = git("merge-base", "origin/main", "HEAD")
    if not base:
        sys.exit("No common start with origin/main here (a shallow clone?): name the workflows, for example: check.py site")
    now = git("status", "--porcelain", "-uall").splitlines()
    return sorted({f for f in git("diff", "--name-only", base).splitlines() if f} | {line[3:].split(" -> ")[-1] for line in now})


def touches(patterns, files):
    """GitHub's own reading of `paths`: * stops at a slash, ** doesn't, ! takes back."""
    def rule(p):
        return re.compile("".join({"**": ".*", "*": "[^/]*"}.get(x, re.escape(x)) for x in re.split(r"(\*\*|\*)", p)) + r"\Z")
    rules = [(p.startswith("!"), rule(p.lstrip("!"))) for p in patterns]
    for f in files:
        hit = False
        for no, r in rules:
            if r.match(f):
                hit = not no
        if hit:
            return True
    return False


def variants(job):
    """A job's matrix, without the parts it is cut in so that several machines can share it."""
    m = dict((job.get("strategy") or {}).get("matrix") or {})
    listed = m.pop("include", None) or []
    whole = [dict(zip(m, v)) for v in itertools.product(*m.values())] if m else []
    seen, out = set(), []
    for v in whole + listed or [{}]:
        v = {k: x for k, x in v.items() if k not in ("part", "name")}
        if str(v) not in seen:
            seen.add(str(v))
            out.append(v)
    return out


def steps(job, v, phones, only):
    """(folder, command, environment) of what there is to run; and whether something was left out."""
    fill = lambda s: re.sub(r"\$\{\{\s*matrix\.(\w+)\s*\}\}", lambda m: str(v.get(m[1], "")), str(s))
    folder = ((job.get("defaults") or {}).get("run") or {}).get("working-directory", ".")
    browser = any("playwright install" in str(s.get("run")) for s in job["steps"])
    out, left = [], False
    for s in job["steps"]:
        run, when = s.get("run"), str(s.get("if", ""))
        if not run or (THEIRS.search(run) and "playwright install" not in run) or re.search(r"failure\(|always\(|cancelled\(", when):
            continue
        same = re.fullmatch(r"matrix\.(\w+) == '([^']*)'", when)
        if same and str(v.get(same[1])) != same[2]:
            continue
        # (GitHub looks at the merge it makes of a change and main; here it is what the branch has more than main)
        run = re.sub(r" --shard=\S*", "", fill(run)).replace("HEAD^1 HEAD", git("merge-base", "origin/main", "HEAD")).strip()
        if browser and not QUICK.match(run) and run != "npm ci":
            if not phones:
                left = True
                continue
            if "playwright install" in run:
                run = "install " + " ".join(dict.fromkeys(re.findall(r"\b(?:chromium|webkit)\b", run)))
            elif only and "playwright test" in run:
                run += f" {only}"
            elif only:
                continue
        env = {k: fill(x) for k, x in {**(job.get("env") or {}), **(s.get("env") or {})}.items()}
        if not any("${{" in x for x in [run, *env.values()]):
            out.append((s.get("working-directory", folder), run, env))
    return out, left


def fonts():
    files = sorted({f for f in subprocess.run(["fc-list", "--format", "%{file}\n"], capture_output=True, text=True).stdout.split("\n") if f})
    away = "".join(f"<glob>{html.escape(f)}</glob>\n" for f in files if not FONTS.search(f))
    conf = Path(tempfile.gettempdir()) / "changle-check-fonts.conf"
    conf.write_text(f'<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig>\n<include>/etc/fonts/fonts.conf</include>\n<selectfont><rejectfont>\n{away}</rejectfont></selectfont>\n</fontconfig>\n')
    return str(conf)


def shell(command, folder, env, log, groups):
    """One step, as GitHub's shell runs it. What it leaves running (a local server) goes when its job is over."""
    with open(log, "w") as out:
        p = subprocess.Popen(["bash", "-eo", "pipefail", "-c", command], cwd=ROOT / folder, env=env, stdin=subprocess.DEVNULL, stdout=out, stderr=out, start_new_session=True)
        groups.append(p.pid)
        return p.wait()


def install(command, folder, env, log, groups):
    if command == "npm ci":  # only when the lock file is another than last time's
        stamp = ROOT / folder / "node_modules/.checked"
        lock = hashlib.sha256((ROOT / folder / "package-lock.json").read_bytes()).hexdigest()
        if stamp.exists() and stamp.read_text() == lock:
            return 0
        code = shell("npm ci --no-audit --no-fund", folder, env, log, groups)
        if not code:
            stamp.write_text(lock)
        return code
    which = command.split(" ", 1)[1]
    ready = BROWSERS / f".system-{which.replace(' ', '-')}"
    root = "" if os.geteuid() == 0 else "sudo -n "
    if not ready.exists():
        BROWSERS.mkdir(parents=True, exist_ok=True)
        if not shell(f"{root}apt-get update -qq || true; {root}npx playwright install-deps {which}", folder, env, log, groups):
            ready.touch()
    return shell(f"npx playwright install {which}", folder, env, log, groups)


def main():
    ask = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument("workflows", nargs="*", help="names of files in .github/workflows, without .yml")
    ask.add_argument("--phones", action="store_true")
    ask.add_argument("--only", help="of the browser tests, those with this in their file's name")
    ask.add_argument("--pictures", action="store_true")
    ask.add_argument("--list", action="store_true")
    a = ask.parse_args()
    env0 = {**os.environ, "CI": "1", "WRANGLER_SEND_METRICS": "false", "PLAYWRIGHT_BROWSERS_PATH": str(BROWSERS)}
    if a.phones or a.pictures:
        env0["FONTCONFIG_FILE"] = fonts()
    logs = Path(tempfile.mkdtemp(prefix="check-"))
    if a.pictures:
        for run in ("npm ci", "install chromium", "npm run build", f"npx playwright test {a.only or ''} --update-snapshots"):
            print(run, flush=True)
            if (install if run.startswith(("npm ci", "install ")) else shell)(run, "site", env0, logs / "pictures.log", []):
                sys.exit("FAILED\n" + (logs / "pictures.log").read_text(errors="replace")[-3000:])
        print("Look at each of these before you commit it:\n" + (git("status", "--porcelain", "-uall", "site/tests/visual/__screenshots__") or "(none: every screen is as it was)"))
        return

    flows, costs = {}, []
    for f in sorted((ROOT / ".github/workflows").glob("*.yml")):
        d = yaml.safe_load(f.read_text())
        on = d.get(True) or d.get("on") or {}  # (YAML reads a bare `on` as true)
        # what a change or a label starts must stay away from a private repository; a clock or a hand may start the small ones
        if set([on] if isinstance(on, str) else on) - {"schedule", "workflow_dispatch"}:
            costs += [f"{f.name}, job `{k}`" for k, job in d["jobs"].items() if FREE not in str(job.get("if"))]
        ask_for = (on.get("pull_request") or {}) if isinstance(on, dict) and "pull_request" in on else {"types": "none"}
        if not ask_for.get("types"):  # (those with types wait for a label)
            flows[f.stem] = (ask_for.get("paths") or ["**"], d)
    if costs:
        sys.exit("These would cost money by the minute on a private repository (AGENTS.md). Give each `if: ${{ " + FREE + " }}`:\n- " + "\n- ".join(costs))
    if a.workflows:
        if odd := [w for w in a.workflows if w not in flows]:
            sys.exit(f"No checks called {', '.join(odd)}. There are: {', '.join(flows)}")
        names = a.workflows
    else:
        files = changed()
        names = [n for n, (paths, _) in flows.items() if touches(paths, files)]
        print(f"{len(files)} files changed: {', '.join(names) or 'nothing here has checks'}")

    began, done, said, bad = time.time(), set(), [], 0
    for n in names:
        for key, job in flows[n][1]["jobs"].items():
            for v in variants(job):
                title = f"{n} / {key}" + (f" ({', '.join(map(str, v.values()))})" if v else "")
                todo, left = steps(job, v, a.phones, a.only)
                fresh = [s for s in todo if (s[0], s[1], str(s[2])) not in done]
                if not [s for s in fresh if s[1] != "npm ci" and not s[1].startswith("install ")]:
                    if left:
                        said.append(f"- {title}: not run (phones' browsers: --phones)")
                    continue
                print(f"\n== {title}: {len(fresh)} steps", flush=True)
                groups, failed, start = [], [], time.time()
                for i, (folder, run, env) in enumerate(fresh):
                    short = run.split("\n")[0][:110]
                    if a.list:
                        print(f"   {folder}: {short}")
                        continue
                    log = logs / f"{n}-{key}-{'-'.join(map(str, v.values()))}-{i}.log"
                    t = time.time()
                    setup = run == "npm ci" or run.startswith("install ")
                    code = (install if setup else shell)(run, folder, {**env0, **env}, log, groups)
                    if code:
                        failed.append(short)
                        print(f"   FAILED {short} ({time.time() - t:.0f} s)  whole log: {log}\n" + "\n".join("      " + x[:300] for x in log.read_text(errors="replace").splitlines()[-25:]), flush=True)
                        if setup:
                            break  # nothing after it can work
                    else:
                        done.add((folder, run, str(env)))
                        if time.time() - t > 20:
                            print(f"   ok {short} ({time.time() - t:.0f} s)", flush=True)
                for g in groups:
                    try:
                        os.killpg(g, signal.SIGKILL)
                    except ProcessLookupError:
                        pass
                bad += len(failed)
                said.append(f"- {title}: " + (f"**{len(failed)} of {len(fresh)} steps failed**: {'; '.join(failed)}" if failed else f"{len(fresh)} steps passed") + f", {(time.time() - start) / 60:.0f} min" + ("; phones' browsers not run (--phones)" if left else ""))
    if not a.list and said:
        print(f"\n---- for the pull request\nChecked with `scripts/check.py` at {git('rev-parse', '--short', 'HEAD')}{' and what is not committed yet' if git('status', '--porcelain') else ''}, {(time.time() - began) / 60:.0f} min:\n" + "\n".join(said))
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
