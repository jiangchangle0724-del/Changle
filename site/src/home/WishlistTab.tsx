import { ArrowDownWideNarrow, ChevronRight, Dices, EyeOff, Share2, Vibrate, X } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { isOwner, useAccount } from "../account/AccountContext";
import { LateSheet, ScreenGuard } from "../components/ScreenGuard";
import { haptic, homeSfx as sfx } from "../lib/homeAudio";
import { reduced } from "../lib/motion";
import { skin } from "../lib/skin";
import { Tick } from "../lib/tick";
import { nyeNow, readdress } from "../router";
import type { Wish } from "../shared/wish";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { Button } from "../ui/Button";
import { labels } from "../ui/labels";
import { ToastProvider, useToast } from "../ui/Toast";
import { Clauses } from "./wish/Clauses";
import { Jar, type JarHandle } from "./wish/Jar";
import type { JarStar } from "./wish/jar/stage";
import { wishSfx } from "./wish/notes";
import { came, claimWishes, fetchWishes, flyStar, seenNews, sendVote, shareWish, sorry, takeOut, tellMe } from "./wish/send";
import { Slip, WantButton } from "./wish/Slip";
import { fill, goTo, paper, said, title, W, whose } from "./wish/words";
import "../styles/wish.css";

// the sheets come when they're first opened (and the writing one as soon as the page has settled)
const loadCompose = () => import("./wish/Compose");
const Compose = lazy(() => loadCompose().then((m) => ({ default: m.Compose })));
const WishSheet = lazy(() => import("./wish/WishSheet").then((m) => ({ default: m.WishSheet })));
const TrueSheet = lazy(() => import("./wish/TrueSheet").then((m) => ({ default: m.TrueSheet })));
const TipSheet = lazy(() => import("./Tip").then((m) => ({ default: m.TipSheet })));

/** so many rows before 看全部 */
const FIRST = 8;
/** how long before the list is looked at again, for what others put in meanwhile */
const AGAIN = 60_000;

/**
 * 许愿罐 (changle.ca/wish): a jar of folded stars on the site's table. Each is something somebody would
 * like to play or have. Shake one out and read it, light it if you want it too, or fold one of your own.
 */
/** `wish`: arrived at changle.ca/wish/<id>, that star comes out by itself; at /wish/new (from a game's 下一道), the paper. */
export function WishlistTab({ wish }: { wish?: number | "new" }) {
  return (
    <ToastProvider>
      <Wishes first={wish === "new" ? undefined : wish} fresh={wish === "new"} />
    </ToastProvider>
  );
}

/** The wish whose writer asked to be told, and was sent to sign in first (kept for this visit). */
const askedFor = {
  now: null as number | null,
  set(id: number) {
    this.now = id;
    try {
      sessionStorage.setItem("changle.wish.tell", String(id));
    } catch {
      /* it lasts as long as the page */
    }
  },
  take() {
    let id = this.now;
    this.now = null;
    try {
      id ??= Number(sessionStorage.getItem("changle.wish.tell")) || null;
      sessionStorage.removeItem("changle.wish.tell");
    } catch {
      /* the same */
    }
    return id;
  },
};

/** What has been out on this visit, the latest last: 摇一颗 brings one that hasn't been, while there are any. */
const seen: number[] = [];
const saw = (id: number) => {
  if (seen.includes(id)) seen.splice(seen.indexOf(id), 1);
  seen.push(id);
};

/** what is being built first, then the most wanted; between equals a person's before one of ours, then the newest */
const rank = (a: Wish, b: Wish) => Number(b.status === "planned") - Number(a.status === "planned") || b.votes - a.votes || Number(!!a.house) - Number(!!b.house) || b.at - a.at;

const until = (ok: () => boolean, ms: number) =>
  new Promise<void>((done) => {
    const end = performance.now() + ms;
    const look = () => (ok() || performance.now() > end ? done() : requestAnimationFrame(look));
    look();
  });
/**
 * The jar is at the top of the page: up there, so what happens in it is seen. Done when it is.
 * `sheet`: one is closing. That is a step back in the history (router.ts, useBackCloses), and the browser then
 * puts the page back where it was, an iPhone a quarter of a second later; so the page goes up after that. (Not
 * before, under the sheet: on an iPhone the sheet lies in the page, and went with it for a moment.)
 */
const toJar = async (sheet = false) => {
  if (window.scrollY <= 24) return;
  if (sheet) {
    let back = 0;
    const step = () => (back = performance.now());
    window.addEventListener("popstate", step, { once: true });
    await until(() => !!back && performance.now() - back > 260, 600);
    window.removeEventListener("popstate", step);
  }
  // (a finger on the page goes where it wants)
  let hand = false;
  const mine = () => (hand = true);
  const by = ["touchstart", "wheel"];
  for (const t of by) window.addEventListener(t, mine, { passive: true });
  for (let k = 0; k < 2 && window.scrollY > 1 && !hand; k++) {
    window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
    await until(() => window.scrollY <= 1 || hand, 900);
  }
  for (const t of by) window.removeEventListener(t, mine);
};

const starOf = (w: Wish): JarStar => ({ id: w.id, paper: paper(w), big: 1 + Math.min(0.3, w.votes * 0.04), lit: Math.min(1, w.votes / 9), little: Math.min(5, Math.max(0, w.votes - 1)) });

function Wishes({ first, fresh }: { first?: number; fresh: boolean }) {
  const toast = useToast();
  const { lang } = useStore();
  const zh = lang === "zh";
  const { me, openSignIn } = useAccount();
  const admin = !!me?.admin;
  const [wishes, setWishes] = useState<Wish[] | null>(null);
  const [order, setOrder] = useState<number[]>([]);
  const [failed, setFailed] = useState(false);
  /** the star that hangs over the jar, its paper open */
  const [out, setOut] = useState<number | null>(null);
  // (undefined: never opened, so its sheet hasn't been fetched)
  const [writing, setWriting] = useState<boolean>();
  const [detail, setDetail] = useState<number | null>();
  const [tip, setTip] = useState<boolean>();
  const [after, setAfter] = useState<{ id: number; same?: boolean } | null>(null);
  const [all, setAll] = useState(false);
  const jar = useRef<JarHandle>(null);
  const rows = useRef<HTMLElement>(null);
  const now = useRef<Wish[]>([]);
  now.current = wishes ?? [];
  const byId = (id: number | null | undefined) => (id == null ? null : (wishes?.find((w) => w.id === id) ?? null));

  /* ---------------- the wishes ---------------- */

  /** goes up with everything this phone changes: a list asked for before that is out of date when it comes */
  const changes = useRef(0);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      const before = changes.current;
      const get = () => fetchWishes(admin, signal);
      try {
        // (asked twice before it says so: a server that is just being replaced answers a moment later)
        const list = await get().catch(async (e) => {
          if (signal?.aborted || now.current.length) throw e;
          await new Promise((on) => setTimeout(on, 1200));
          return get();
        });
        if (signal?.aborted || (before !== changes.current && now.current.length)) return;
        setWishes(list);
        // (the order is set when the list arrives, not by a vote: a wish that jumped as you voted left a quick second tap on someone else's)
        setOrder((was) => {
          const ids = list
            .filter((w) => w.status !== "done" && !w.hidden)
            .sort(rank)
            .map((w) => w.id);
          return was.length === ids.length && was.every((id) => ids.includes(id)) ? was : ids;
        });
        setFailed(false);
      } catch {
        if (!signal?.aborted && !now.current.length) setFailed(true);
      }
    },
    [admin],
  );
  useEffect(() => {
    const ctl = new AbortController();
    void load(ctl.signal);
    return () => ctl.abort();
  }, [load, me?.id]);
  // what others wish for meanwhile falls in while you're looking
  useEffect(() => {
    const again = () => {
      if (document.visibilityState === "visible") void load();
    };
    const id = window.setInterval(again, AGAIN);
    const soon = window.setTimeout(() => void loadCompose().catch(() => {}), 2500);
    document.addEventListener("visibilitychange", again);
    window.addEventListener("online", again);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(soon);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("online", again);
    };
  }, [load]);

  const patch = (id: number, d: Partial<Wish>) => {
    changes.current++;
    setWishes((l) => l && l.map((w) => (w.id === id ? { ...w, ...d } : w)));
  };

  // what is in the jar: everything still to be made (yours, then the sixty most wanted)
  const inJar = useMemo(
    () =>
      wishes &&
      wishes
        .filter((w) => w.status !== "done" && !w.hidden && (!w.held || w.mine))
        .sort((a, b) => Number(b.mine) - Number(a.mine) || rank(a, b))
        .slice(0, 60),
    [wishes],
  );
  const stars = useMemo(() => inJar?.map(starOf) ?? null, [inJar]);

  /* ---------------- a star out of the jar ---------------- */

  const take = (id: number | null) => {
    if (failed) return void load();
    if (inJar && !inJar.length) return write();
    // (whoever wrote one knows what it says: theirs count as seen, long ago)
    const mine = now.current.filter((x) => x.mine).map((x) => x.id);
    const got = jar.current?.take(id, [...mine, ...seen]) ?? null;
    if (got === null) return;
    const w = now.current.find((x) => x.id === got);
    saw(got);
    setAfter(null);
    void toJar();
    wishSfx.up(w ? paper(w) : 0);
    haptic(12);
  };
  const putBack = () => {
    jar.current?.home();
    sfx.tap();
  };
  /** the address of what is out, known at once (React draws a moment later) */
  const own = useRef("/wish");
  const onOut = (id: number) => {
    setOut(id);
    wishSfx.paper();
    readdress((own.current = `/wish/${id}`));
  };
  const onOff = () => {
    setOut(null);
    readdress((own.current = "/wish"));
  };

  // arrived by a link to one wish: once the stars have come down, it comes out
  const arrived = useRef(!first);
  useEffect(() => {
    if (!first || !wishes || arrived.current) return;
    arrived.current = true;
    const w = wishes.find((x) => x.id === first && !x.hidden);
    if (w && !w.mine) came();
    if (!w) {
      toast(W.notHere[lang]);
      readdress("/wish");
    } else if (!inJar?.some((x) => x.id === w.id)) setDetail(w.id); // (it came true, or it waits for the owner, or sixty others are wanted more)
    else {
      saw(w.id);
      jar.current?.arrive(w.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first, wishes]);

  // a star came out, or went home, behind an open sheet: closing the sheet, a step back in the history,
  // brings the address from before with it
  useEffect(() => {
    const put = () => {
      if (/^\/wish(\/|$)/.test(window.location.pathname) && window.location.pathname !== own.current) readdress(own.current);
    };
    window.addEventListener("popstate", put);
    return () => window.removeEventListener("popstate", put);
  }, []);

  /* ---------------- wanting one, writing one ---------------- */

  const want = (w: Wish) => {
    const up = !w.voted;
    const was = { voted: w.voted, votes: w.votes };
    patch(w.id, { voted: up, votes: Math.max(0, w.votes + (up ? 1 : -1)) });
    if (up) {
      jar.current?.cheer(w.id);
      wishSfx.lit(paper(w));
      haptic([6, 40, 12]);
    } else {
      sfx.tap();
      haptic(4);
    }
    sendVote(w.id, up).then(
      (d) => patch(w.id, d),
      (e) => {
        patch(w.id, was);
        toast(sorry(e, lang), { tone: "danger" });
      },
    );
  };
  const paperUp = () => {
    jar.current?.home();
    setAfter(null);
    setWriting(true);
  };
  const write = () => {
    sfx.tap();
    haptic(8);
    paperUp();
  };
  // here to write one: the jar is seen first, then the paper comes up over it
  useEffect(() => {
    if (!fresh) return;
    readdress("/wish");
    const id = window.setTimeout(paperUp, 600);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);
  const landing = useRef<{ id: number; same?: boolean } | null>(null);
  const land = () => {
    const l = landing.current;
    if (!l) return;
    landing.current = null;
    saw(l.id);
    const w = now.current.find((x) => x.id === l.id);
    wishSfx.landed(w ? paper(w) : 0);
    haptic([10, 60, 20]);
    jar.current?.cheer(l.id);
    setAfter(l);
  };
  const sent = async (r: { wish: Wish; same?: boolean }, from: { x: number; y: number }) => {
    setWriting(false);
    landing.current = { id: r.wish.id, same: r.same };
    // the star goes to where the jar will be, and the page goes up after it
    const to = jar.current?.mouth();
    const down = window.scrollY > 24 ? window.scrollY : 0;
    const up = toJar(true);
    if (to) await flyStar(paper(r.wish), from, { ...to, y: to.y + down }, up);
    else await up;
    changes.current++;
    // (one that was there already is lit, not dropped in again)
    const there = now.current.some((w) => w.id === r.wish.id);
    if (!there) jar.current?.drop(starOf(r.wish), jar.current.mouth());
    setWishes((l) => (there ? (l ?? []).map((w) => (w.id === r.wish.id ? r.wish : w)) : [r.wish, ...(l ?? [])]));
    setOrder((o) => (o.includes(r.wish.id) ? o : [r.wish.id, ...o]));
    if (there) land();
  };

  const share = (w: Wish) => {
    sfx.tap();
    void shareWish(w, lang).then((how) => how === "copied" && toast(W.copied[lang], { tone: "success" }));
  };

  /* ---------------- hearing about it ---------------- */

  const tell = async (w: Wish, on: boolean) => {
    sfx.tap();
    if (!me) {
      // (asked for while signed out: done once they're in, even if signing in takes them to another page and back)
      askedFor.set(w.id);
      openSignIn();
      return;
    }
    try {
      patch(w.id, await tellMe(w.id, on));
      if (on) toast(W.telling[lang], { tone: "success" });
    } catch (e) {
      toast(sorry(e, lang), { tone: "danger" });
    }
  };
  // signed in, the wishes this phone made before go onto the account, so the reward finds them
  const loose = !!me && !!wishes?.some((x) => x.mine && !x.claimed && !x.hidden);
  const claimed = useRef(false);
  useEffect(() => {
    if (!me) return;
    const id = askedFor.take();
    if (id === null && (!loose || claimed.current)) return;
    claimed.current = true;
    void (async () => {
      try {
        await claimWishes();
        if (id) await tellMe(id, true);
        await load();
        if (id) toast(W.telling[lang], { tone: "success" });
      } catch (e) {
        // (nobody asked for the claiming: only a mail that was asked for is worth a word)
        if (id) toast(sorry(e, lang), { tone: "danger" });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me, loose]);

  const remove = async (w: Wish) => {
    try {
      await takeOut(w.id);
      changes.current++;
      setDetail(null);
      setAfter(null);
      setWishes((l) => l && l.filter((x) => x.id !== w.id));
      toast(W.gone[lang]);
    } catch (e) {
      toast(sorry(e, lang), { tone: "danger" });
    }
  };

  /* ---------------- shaking the phone ---------------- */

  // an iPhone wants to be asked, by a tap; other phones just say how they're held (Jar.tsx listens by itself)
  const [motion, setMotion] = useState<"no" | "ask">("no");
  const [shook, setShook] = useState(false);
  const permission = () => (typeof DeviceMotionEvent === "undefined" ? undefined : (DeviceMotionEvent as unknown as { requestPermission?: () => Promise<string> }).requestPermission?.call(DeviceMotionEvent));
  useEffect(() => {
    if (reduced()) return;
    // (one that said yes before says yes again without asking; otherwise this is refused, and a button asks.
    // A computer has the question too, and nothing to shake)
    permission()?.then(
      (r) => r === "granted" && jar.current?.listen(true),
      () => window.matchMedia("(pointer: coarse)").matches && setMotion("ask"),
    );
  }, []);
  const askMotion = () => {
    sfx.tap();
    const said = (yes: boolean) => {
      setMotion("no");
      jar.current?.listen(yes);
      toast((yes ? W.tilted : W.noTilt)[lang]);
    };
    permission()?.then(
      (r) => said(r === "granted"),
      () => said(false),
    );
  };

  /* ---------------- the page ---------------- */

  const w = byId(out);
  const listed = order.map((id) => wishes?.find((x) => x.id === id)).filter((x): x is Wish => !!x && x.status !== "done" && !x.hidden);
  const mine = (wishes ?? []).filter((x) => x.mine && !x.hidden);
  const waiting = admin ? listed.filter((x) => x.held && !x.mine) : [];
  const others = listed.filter((x) => !x.mine && !x.held);
  const made = (wishes ?? []).filter((x) => x.status === "done" && !x.hidden && !x.mine);
  const hidden = admin ? (wishes ?? []).filter((x) => x.hidden) : [];
  const shown = all ? others : others.slice(0, FIRST);
  // (signed in, the news is the account's: account/PerkNews.tsx)
  const news = me ? null : (mine.find((x) => x.news) ?? null);
  const landed = byId(after?.id);
  const heading = (skin() === "xmas" ? W.xmas : title(nyeNow()))[lang];

  const open = (x: Wish) => {
    sfx.tap();
    setDetail(x.id);
  };
  const row = (x: Wish, line = whose(x, lang)) => (
    <li className="wish-row" key={x.id}>
      <button type="button" className="wish-row-open" onClick={() => open(x)}>
        <span className="star-pic" style={{ ["--n" as string]: paper(x) } as CSSProperties} aria-hidden="true" />
        <span className="wish-row-text">
          {/* (somebody's own words: the owner's word editor leaves them alone) */}
          <span data-copy-off>
            <Clauses>{said(x, lang)}</Clauses>
          </span>
          <small>
            {x.status === "planned" && <b>{W.planned[lang]}</b>}
            {line}
          </small>
        </span>
      </button>
      {x.status !== "done" ? (
        <WantButton small wish={x} lang={lang} onWant={want} />
      ) : (
        x.made && (
          <a className="wish-row-go" href={x.made}>
            {goTo(x.made, lang)}
          </a>
        )
      )}
    </li>
  );

  return (
    <div className="wish">
      <section className="wish-hero" aria-label={heading}>
        <div className="wish-words">
          <h2 className="wish-title">{heading}</h2>
          <p className="wish-sub">{W[failed ? "offline" : "sub"][lang]}</p>
        </div>
        <Jar
          ref={jar}
          stars={stars}
          label={W.shake[lang]}
          backLabel={W.back[lang]}
          out={out}
          onTap={(id) => (out !== null && (id === null || id === out) ? putBack() : take(id))}
          onStar={putBack}
          onOut={onOut}
          onOff={onOff}
          onIn={(id) => landing.current?.id === id && window.setTimeout(land, reduced() ? 0 : 260)}
          onShaken={() => take(null)}
        >
          <Slip wish={w} open={!!w} lang={lang} onMore={() => w && open(w)} onWant={want} onClose={putBack} />
        </Jar>
        {/* (what is on the paper, for someone who can't see it open) */}
        <p className="ui-visually-hidden" aria-live="polite">
          {w ? `${said(w, lang)} ${whose(w, lang)}` : ""}
        </p>
        <div className="wish-go">
          <button
            type="button"
            className="pick-side"
            onClick={() => {
              setShook(true);
              take(null);
            }}
          >
            <Dices aria-hidden="true" />
            {W[w ? "next" : "shake"][lang]}
            <Tick />
          </button>
          <button type="button" className="pick-start" onClick={write}>
            {W.wish[lang]}
            <Tick />
          </button>
          {w ? (
            <button type="button" className="pick-side" onClick={() => share(w)}>
              <Share2 aria-hidden="true" />
              {W.share[lang]}
            </button>
          ) : (
            <button
              type="button"
              className="pick-side"
              onClick={() => {
                sfx.tap();
                rows.current?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
              }}
            >
              <ArrowDownWideNarrow aria-hidden="true" />
              {W.all[lang]}
            </button>
          )}
        </div>
        {motion === "ask" && shook && !w && !after && (
          <button type="button" className="wish-tilt" onClick={askMotion}>
            <Vibrate aria-hidden="true" />
            {W.tilt[lang]}
          </button>
        )}
        {after && landed && (
          <div className="wish-after" role="status">
            <button type="button" className="icon-btn wish-after-close" aria-label={labels.close[lang]} onClick={() => setAfter(null)}>
              <X size={20} />
            </button>
            <strong>{W[after.same ? "landedSame" : "landed"][lang]}</strong>
            <p>{landed.held ? W.held[lang] : W.landedHint[lang]}</p>
            <div>
              {!landed.held && (
                <Button icon={Share2} onClick={() => share(landed)}>
                  {W.ask4[lang]}
                </Button>
              )}
              {landed.mine && !landed.mail && (
                <Button tone="quiet" onClick={() => void tell(landed, true)}>
                  {W.tell[lang]}
                </Button>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="wishes" ref={rows}>
        {failed && (
          <div className="wish-off" role="alert">
            <p>{W.offline[lang]}</p>
            <Button tone="quiet" onClick={() => void load()}>
              {W.again[lang]}
            </Button>
          </div>
        )}
        {waiting.length > 0 && (
          <>
            <h2 className="section-title">{zh ? "等你看一眼的" : "Waiting for you"}</h2>
            <ul className="wish-list">{waiting.map((x) => row(x))}</ul>
          </>
        )}
        {mine.length > 0 && (
          <>
            <h2 className="section-title">{W.mine[lang]}</h2>
            <ul className="wish-list">{mine.map((x) => row(x, x.held ? W.held[lang] : x.status === "planned" ? "" : W[x.status === "done" ? "done" : "inJar"][lang]))}</ul>
          </>
        )}
        {(others.length > 0 || !wishes) && !failed && (
          <>
            <h2 className="section-title">{W.everyone[lang]}</h2>
            <p className="hint wish-hint">{W.everyoneHint[lang]}</p>
            {wishes ? (
              <ul className="wish-list">{shown.map((x) => row(x))}</ul>
            ) : (
              <ul className="wish-list" aria-busy="true">
                {Array.from({ length: 4 }, (_, i) => (
                  <li className="wish-row is-blank" key={i}>
                    <span className="ui-visually-hidden">{labels.loading[lang]}</span>
                  </li>
                ))}
              </ul>
            )}
            {others.length > shown.length && (
              <button type="button" className="wish-all" onClick={() => setAll(true)}>
                {fill(W.showAll[lang], { n: others.length })}
              </button>
            )}
          </>
        )}
        {made.length > 0 && (
          <>
            <h2 className="section-title">{W.made[lang]}</h2>
            <ul className="wish-list">{made.map((x) => row(x))}</ul>
          </>
        )}
        {hidden.length > 0 && (
          <details className="wish-hidden">
            <summary>
              <EyeOff size={18} aria-hidden="true" />
              {zh ? `藏起来的 ${hidden.length} 个（只有你看得到）` : `${hidden.length} hidden (only you see them)`}
            </summary>
            <ul className="wish-list">{hidden.map((x) => row(x))}</ul>
          </details>
        )}
        <button
          type="button"
          className="wish-tip"
          onClick={() => {
            sfx.clink();
            setTip(true);
          }}
        >
          <Art name="tip" />
          <span>
            <strong>{W.tip[lang]}</strong>
            <small>{W.tipLine[lang]}</small>
          </span>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </section>

      {writing !== undefined && (
        <LateSheet open={writing} onClose={() => setWriting(false)}>
          <Compose open={writing} onClose={() => setWriting(false)} lang={lang} wishes={wishes ?? []} onWant={want} onSent={(r, from) => void sent(r, from)} />
        </LateSheet>
      )}
      {detail !== undefined && (
        <LateSheet open={detail !== null} onClose={() => setDetail(null)}>
          <WishSheet
            wish={byId(detail)}
            lang={lang}
            admin={admin}
            locked={isOwner(me) && !me?.master}
            signedIn={!!me}
            onClose={() => setDetail(null)}
            onWant={want}
            onShare={share}
            onTell={(x, on) => void tell(x, on)}
            onTakeOut={(x) => void remove(x)}
            onChanged={() => void load()}
          />
        </LateSheet>
      )}
      {news && (
        <ScreenGuard quiet>
          <Suspense fallback={null}>
            <TrueSheet
              wish={news}
              lang={lang}
              onClose={() => {
                patch(news.id, { news: undefined });
                void seenNews(news.id).catch(() => {});
              }}
            >
              <Button
                tone="quiet"
                block
                onClick={() => {
                  openSignIn();
                }}
              >
                {W.trueGift[lang]}
              </Button>
            </TrueSheet>
          </Suspense>
        </ScreenGuard>
      )}
      {tip !== undefined && (
        <LateSheet open={tip} onClose={() => setTip(false)}>
          <TipSheet open={tip} onClose={() => setTip(false)} />
        </LateSheet>
      )}
    </div>
  );
}
