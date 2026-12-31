import { Eye, PenLine, Plus, Share2, Sparkles, Trash2, Undo2 } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { Sheet } from "../../components/Sheet";
import { EASE, play, reduced } from "../../lib/motion";
import { withLink } from "../../lib/passOn";
import { afterTap, Tick } from "../../lib/tick";
import { track } from "../../lib/track";
import { MembersAi } from "../../member/MembersAi";
import { canShare, copyText } from "../../online/share";
import { Button } from "../../ui/Button";
import { deckArt, padArt, padOf } from "./art";
import { BUZZ, buzz, paper as sound, tick } from "./feel";
import { NoteCard, NoteSays } from "./notes";
import { linkTo, nameOf, OWN, read, said as says, same, withWords, wordsIn, type Gift, type OwnDeck } from "./own";
import { MANY, THEME, THEMES, WHY, type PadAi } from "./padAi";
import "./paper/marker-more.css";
import "./own.css";

/** To a friend: the phone's own share sheet, or the link copied (true). */
export async function sendDeck(d: OwnDeck, zh: boolean): Promise<boolean> {
  const text = zh ? `送你一本便利贴${d.name ? `「${d.name}」` : ""}，${d.words.length} 个词。手机举到额头上，大家给提示你来猜` : `A pad of notes for you${d.name ? `: "${d.name}"` : ""}, ${d.words.length} words. Phone to your forehead, everyone gives clues, you guess`;
  const url = linkTo(d);
  if (canShare()) {
    try {
      await navigator.share(withLink(text, url));
      track("share", "postit", "one");
      return false;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return false;
      // (it wouldn't: the link is copied instead)
    }
  }
  if (!(await copyText(`${text} ${url}`))) return false;
  track("share", "postit", "one");
  return true;
}

/**
 * 自己写一本: write a word, press return, and it is up on the wall; the phone can go round the table for
 * everybody to write a few. A list from anywhere can be pasted in whole. Kept with every note, so
 * closing it loses nothing.
 */
export function OwnSheet({ deck, people, zh, ai, byAi, onWay, family, onChange, onClose }: { deck: OwnDeck | null; /** who is playing, to put on notes in one tap */ people: string[]; zh: boolean; ai: PadAi; /** the AI is to write it, on a theme: not by hand */ byAi: boolean; onWay: (byAi: boolean) => void; family: boolean; onChange: (d: OwnDeck) => void; onClose: () => void }) {
  // (the sheet slides away with what was on it)
  const kept = useRef(deck);
  /** it had something on it when it was opened */
  const old = useRef(false);
  const was = useRef(false);
  if (deck && !was.current) old.current = deck.words.length > 0;
  was.current = !!deck;
  if (deck) kept.current = deck;
  const d = kept.current;
  /** (what the AI brings to a sheet already on its way out is let go: it would open it again) */
  const put = (x: OwnDeck) => {
    if (was.current) onChange(x);
  };
  const asked = byAi && ai.on;
  const title = asked ? (d?.words.length ? (zh ? `AI 再写 ${MANY} 个` : `${MANY} more by AI`) : zh ? "AI 写一本" : "A pad by AI") : old.current ? (zh ? "改一改这本" : "Edit this pad") : d?.shut?.length ? (zh ? "写好了" : "All written") : zh ? "自己写一本" : "Write your own";
  return (
    <Sheet open={!!deck} onClose={onClose} title={title} gel="var(--gel-lemon)">
      {d && <Write key={d.id} deck={d} people={people} zh={zh} ai={ai} byAi={asked} onWay={onWay} family={family} onChange={put} onClose={onClose} />}
    </Sheet>
  );
}

/** A note coming off: it drops away over everything, while the wall closes up behind it. */
function fall(note: HTMLElement | null) {
  if (!note || reduced()) return;
  const r = note.getBoundingClientRect();
  const one = note.cloneNode(true) as HTMLElement;
  one.setAttribute("aria-hidden", "true");
  Object.assign(one.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, zIndex: "60", pointerEvents: "none" });
  document.body.append(one);
  const a = play(one, [{ translate: "0 0", rotate: "0deg", opacity: 1 }, { translate: "4px 14px", rotate: "7deg", opacity: 1, offset: 0.3 }, { translate: "18px 150px", rotate: "24deg", opacity: 0 }], { duration: 380, easing: "ease-in" });
  if (a) a.onfinish = a.oncancel = () => one.remove();
  else one.remove();
}

function Write({ deck, people, zh, ai, byAi, onWay, family, onChange, onClose }: { deck: OwnDeck; people: string[]; zh: boolean; ai: PadAi; byAi: boolean; onWay: (byAi: boolean) => void; family: boolean; onChange: (d: OwnDeck) => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [name, setName] = useState(deck.name);
  /** the last one taken off, and where it was */
  const [off, setOff] = useState<{ word: string; at: number } | null>(null);
  /** face down: a friend wrote them, and they are for guessing */
  const shut = deck.shut ?? [];
  /** turned up while the sheet was open: each turns over as it is looked at */
  const [turned, setTurned] = useState<string[]>([]);
  const lang = zh ? "zh" : "en";
  const [sure, setSure] = useState(false);
  /** for a screen reader */
  const [said, setSaid] = useState("");
  const wall = useRef<HTMLUListElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const color = padOf(deck.id);
  const n = deck.words.length;
  const full = n >= OWN.words;
  const names = wordsIn(people.join("\n"), deck.words);
  /** what the AI is to write about */
  const [theme, setTheme] = useState("");
  /** the ones it has just dealt, each a moment after the last */
  const [dealt, setDealt] = useState<string[]>([]);

  // the newest is in sight, right over where the next one is written; the rest slide to their new places
  const before = useRef(n);
  const places = useRef(new Map<string, [number, number]>());
  useLayoutEffect(() => {
    const was = places.current;
    places.current = new Map();
    wall.current?.querySelectorAll<HTMLElement>("li[data-w]").forEach((li) => {
      const at: [number, number] = [li.offsetLeft, li.offsetTop];
      places.current.set(li.dataset.w!, at);
      const from = was.get(li.dataset.w!);
      if (from && (from[0] !== at[0] || from[1] !== at[1])) play(li, [{ translate: `${from[0] - at[0]}px ${from[1] - at[1]}px` }, { translate: "0 0" }], { duration: 220, easing: EASE.settle });
    });
    // (a pad the AI has written is seen from its first note on, as they come down)
    const box = wall.current;
    const first = dealt.length > 0 && n - before.current === dealt.length ? places.current.get(dealt[0]) : undefined;
    if (box && n > before.current) box.scrollTo({ top: first ? first[1] - box.offsetTop - 8 : box.scrollHeight, behavior: reduced() ? "auto" : "smooth" });
    before.current = n;
  }, [deck.words, n]);
  useEffect(() => {
    if (!sure) return;
    const id = window.setTimeout(() => setSure(false), 4000);
    return () => window.clearTimeout(id);
  }, [sure]);

  const add = (more: string[]) => {
    const words = [...deck.words, ...more].slice(0, OWN.words);
    if (words.length === n) return;
    onChange(withWords(deck, words));
    setOff(null);
    const names = words.slice(n).map((w) => says(w)[lang]);
    setSaid(zh ? `贴上了${names.join("、")}，一共 ${words.length} 个` : `Stuck on ${names.join(", ")}: ${words.length} in all`);
    sound.stick();
    buzz(BUZZ.tick);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() || full) return;
    const more = wordsIn(text, deck.words);
    // (one that is up already is simply cleared: it is there to be seen. One lying face down shows itself)
    const twice = wordsIn(text).map(same);
    if (more.length) add(more);
    else turn(shut.filter((w) => twice.includes(same(w))));
    setText("");
    field.current?.focus();
  };
  /** Thirty words on a theme, face down: nobody has read them, so everybody can guess. */
  const now = useRef(deck);
  now.current = deck;
  const deal = async () => {
    if (!theme.trim() || full || ai.busy) return;
    field.current?.blur();
    setOff(null);
    const got = await ai.write(theme, family);
    // (as the pad is by now: notes may have come off it meanwhile)
    const d = now.current;
    const more = wordsIn((got ?? []).join("\n"), d.words).slice(0, OWN.words - d.words.length);
    if (!more.length) return void (got && ai.nothingNew());
    const called = d.name || nameOf(theme);
    setDealt(more);
    setName(called);
    onChange({ ...withWords(d, [...d.words, ...more], [...(d.shut ?? []), ...more]), name: called });
    onWay(false);
    setTheme("");
    setSaid(zh ? `AI 写了 ${more.length} 个，都朝下` : `The AI wrote ${more.length}, all face down`);
    for (let i = 0; i < 8; i++) window.setTimeout(() => sound.land(i), i * 95);
    buzz(BUZZ.ok);
  };
  useEffect(() => ai.drop, []); // eslint-disable-line react-hooks/exhaustive-deps
  const take = (at: number, li: HTMLElement) => {
    fall(li.querySelector<HTMLElement>(".pi-note"));
    setOff({ word: deck.words[at], at });
    setSaid(zh ? `撕掉了${says(deck.words[at]).zh}` : `Took off ${says(deck.words[at]).en}`);
    onChange(withWords(deck, deck.words.filter((_, i) => i !== at)));
    sound.tear();
    buzz(BUZZ.pass);
  };
  /** Turned face up: somebody has read it now. */
  const turn = (some: string[]) => {
    if (!some.length) return;
    onChange(read(deck, some));
    setTurned([...turned, ...some]);
    setSaid(some.length === 1 ? says(some[0])[lang] : zh ? "都翻开了" : "All face up");
    sound.flip();
    buzz(BUZZ.tick);
  };
  const back = () => {
    if (!off) return;
    onChange(withWords(deck, [...deck.words.slice(0, off.at), off.word, ...deck.words.slice(off.at)]));
    setOff(null);
    sound.stick();
  };

  if (byAi && ai.members)
    return (
      <div className="pi-own is-members">
        <MembersAi
          lang={lang}
          title={{ zh: "会员专用", en: "For members" }}
          line={{ zh: "说个主题，它写 30 个词，张张朝下。谁都没看过，所以每个人都能猜。", en: "Name a theme and it writes 30 words, every note face down. Nobody has seen them, so everybody can guess." }}
        />
        <Button tone="quiet" size="lg" block icon={PenLine} onClick={() => (tick(), afterTap(() => onWay(false)))}>
          {zh ? "自己写，免费" : "Write your own, free"}
          <Tick />
        </Button>
      </div>
    );

  return (
    <div className="pi-own">
      <label className="field pi-own-name">
        <input
          value={name}
          maxLength={OWN.name * 2}
          enterKeyHint="next"
          autoComplete="off"
          aria-label={zh ? "这本叫什么" : "What it's called"}
          placeholder={zh ? "这本叫什么？比如：我们公司" : "Give it a name, like: The office"}
          onChange={(e) => {
            setName(e.target.value);
            onChange({ ...deck, name: nameOf(e.target.value) });
          }}
          // (return goes on to the words)
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            field.current?.focus();
          }}
        />
      </label>

      <ul className="pi-own-wall" ref={wall} aria-label={zh ? "已经写好的" : "Written so far"}>
        {n === 0 && !ai.busy ? (
          <li className="pi-own-none" key={byAi ? "ai" : "hand"}>
            {byAi
              ? zh
                ? "说个主题，AI 写一本，张张朝下。谁都没看过，所以每个人都能猜。只有主题会发出去"
                : "Name a theme and the AI writes the pad, every note face down. Nobody has seen them, so everybody can guess. Only the theme is sent"
              : zh
                ? "朋友的名字、公司的人、只有你们懂的梗。手机传一圈，每人写几个"
                : "Friends' names, people at work, jokes only you get. Pass the phone round, a few each"}
          </li>
        ) : (
          deck.words.map((w, i) => {
            const down = shut.includes(w);
            const t = says(w);
            return (
              <li key={w} data-w={w} style={dealt.includes(w) ? ({ "--wait": `${dealt.indexOf(w) * 26}ms` } as CSSProperties) : undefined}>
                <button
                  type="button"
                  className={down ? "is-down" : turned.includes(w) ? "is-turned" : ""}
                  aria-label={down ? (zh ? `第 ${i + 1} 张，没翻开。翻开看看` : `Note ${i + 1}, face down. Turn it over`) : zh ? `撕掉：${t.zh}` : `Take off: ${t.en}`}
                  onClick={(e) => {
                    const it = e.currentTarget;
                    afterTap(() => (down ? turn([w]) : take(i, it)));
                  }}
                >
                  <NoteCard paper={color}>
                    <NoteSays note={down ? null : t} zh={zh} both />
                  </NoteCard>
                  <Tick />
                </button>
              </li>
            );
          })
        )}
        {ai.busy &&
          Array.from({ length: 8 }, (_, i) => (
            <li key={`ghost${i}`} className="pi-own-ghost" style={{ "--i": i } as CSSProperties} aria-hidden="true">
              <NoteCard paper={color}>
                <NoteSays note={null} zh={zh} both />
              </NoteCard>
            </li>
          ))}
      </ul>

      <div className={`pi-own-says ${byAi && !ai.busy && !ai.off ? "is-themes" : ""}`}>
        {byAi && ai.busy ? (
          <span>{zh ? "AI 正在写，几秒钟" : "The AI is writing. A few seconds"}</span>
        ) : byAi && ai.off && ai.off !== "limit" ? (
          <span>{WHY[ai.off][lang]}</span>
        ) : byAi ? (
          THEMES.map((t) => (
            <button key={t.en} type="button" aria-pressed={theme === t[lang]} onClick={() => (tick(), setTheme(theme === t[lang] ? "" : t[lang]))}>
              {t[lang]}
              <Tick />
            </button>
          ))
        ) : off ? (
          <>
            <span>{zh ? `撕掉了「${says(off.word).zh}」` : `Took off "${says(off.word).en}"`}</span>
            <button type="button" onClick={() => afterTap(back)}>
              <Undo2 aria-hidden="true" />
              {zh ? "贴回去" : "Put it back"}
              <Tick />
            </button>
          </>
        ) : shut.length > 0 ? (
          <>
            <span>{zh ? `${shut.length} 张还没翻开，留着猜` : `${shut.length} face down, still to guess`}</span>
            <button type="button" onClick={() => afterTap(() => turn(shut))}>
              <Eye aria-hidden="true" />
              {zh ? "都翻开" : "Turn all"}
              <Tick />
            </button>
          </>
        ) : names.length > 1 && !full ? (
          <button type="button" className="is-names" onClick={() => afterTap(() => add(names))}>
            <Plus aria-hidden="true" />
            {zh ? `把这 ${names.length} 个人写进去` : `Add the ${names.length} of you`}
            <Tick />
          </button>
        ) : (
          <span>{full ? (zh ? "写满了" : "It's full") : n ? (zh ? "点一张就撕掉" : "Tap a note to take it off") : zh ? "也可以粘贴一整串，会自己分开" : "Or paste a whole list: it splits by itself"}</span>
        )}
      </div>

      <form className="pi-own-form" onSubmit={byAi ? (e) => (e.preventDefault(), void deal()) : submit}>
        {ai.on && (
          <button type="button" className="pi-own-way" disabled={ai.busy} onClick={() => (tick(), ai.clear(), onWay(!byAi))}>
            {byAi ? <PenLine aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
            {byAi ? (zh ? "自己写" : "By hand") : zh ? "AI 写" : "By AI"}
            <Tick />
          </button>
        )}
        {byAi ? (
          <label className="field" key="ai">
            <input
              ref={field}
              value={theme}
              maxLength={THEME}
              enterKeyHint="go"
              autoComplete="off"
              disabled={ai.busy || full}
              aria-label={zh ? "什么主题" : "What theme"}
              placeholder={zh ? "说个主题" : "Name a theme"}
              onChange={(e) => {
                setTheme(e.target.value);
                if (ai.off) ai.clear();
              }}
            />
          </label>
        ) : (
          <label className="field" key="hand">
            <input
              ref={field}
              value={text}
              maxLength={400}
              enterKeyHint="enter"
              autoComplete="off"
              autoCapitalize="off"
              disabled={full}
              aria-label={zh ? "写一个词" : "Write a word"}
              placeholder={ai.on ? (zh ? "写一个词" : "Write one") : zh ? "写一个，按回车贴上去" : "Write one, press return"}
              onChange={(e) => setText(e.target.value)}
              onPaste={(e) => {
                // (a field of one line would run a pasted list together)
                const list = wordsIn(e.clipboardData.getData("text"), deck.words);
                if (list.length < 2) return;
                e.preventDefault();
                add(list);
              }}
            />
            <button type="submit" className="pi-own-add" disabled={!text.trim() || full} aria-label={zh ? "贴上去" : "Stick it on"}>
              <Plus aria-hidden="true" />
            </button>
          </label>
        )}
      </form>

      <span className="ui-visually-hidden" role="status">
        {said}
      </span>
      <div className={`pi-own-foot ${sure ? "is-sure" : ""}`}>
        {byAi ? (
          <Button tone="primary" size="lg" icon={Sparkles} busy={ai.busy} disabled={!theme.trim() || full} onClick={() => (tick(), void deal())}>
            {full ? (zh ? "写满了" : "It's full") : zh ? `写 ${MANY} 个词` : `Write ${MANY} words`}
            <Tick />
          </Button>
        ) : sure ? (
          <>
            <Button tone="quiet" size="lg" onClick={() => (tick(), afterTap(() => setSure(false)))}>
              {zh ? "留着" : "Keep it"}
              <Tick />
            </Button>
            <Button
              tone="danger"
              size="lg"
              onClick={() => {
                tick();
                onChange({ ...deck, name: "", words: [] });
                onClose();
              }}
            >
              {zh ? "整本扔掉" : "Bin the pad"}
              <Tick />
            </Button>
          </>
        ) : (
          <>
            {n > 0 && (
              <Button tone="quiet" size="lg" icon={Trash2} onClick={() => (tick(), afterTap(() => setSure(true)))}>
                <span className="ui-visually-hidden">{zh ? "整本扔掉" : "Bin the pad"}</span>
                <Tick />
              </Button>
            )}
            <Button tone="primary" size="lg" onClick={() => (tick(), onClose())}>
              {n === 0 ? (zh ? "好了" : "Done") : n < OWN.least ? (zh ? `好了，再写 ${OWN.least - n} 个就能玩` : `Done, ${OWN.least - n} more to play`) : zh ? `好了，${n} 个词` : `Done, ${n} words`}
              <Tick />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** A pad came in a link. How many words, not which: whoever opens it is going to guess them. */
export function GiftSheet({ gift, room, zh, onTake, onClose }: { gift: Gift | null; /** there is a place left on the shelf */ room: boolean; zh: boolean; onTake: (g: Exclude<Gift, "broken">) => void; onClose: () => void }) {
  const kept = useRef(gift);
  if (gift) kept.current = gift;
  const g = kept.current;
  return (
    <Sheet open={!!gift} onClose={onClose} title={zh ? "朋友送你一本" : "A pad from a friend"} gel="var(--gel-lemon)">
      {g === "broken" ? (
        <div className="pi-gift">
          <p>{zh ? "链接不完整，词没带过来。让朋友再发一次" : "Part of the link is missing, and the words with it. Ask for it again"}</p>
          <Button tone="primary" size="lg" block onClick={() => (tick(), onClose())}>
            {zh ? "知道了" : "OK"}
            <Tick />
          </Button>
        </div>
      ) : (
        g && (
          <div className="pi-gift">
            <span className="pi-gift-pad" aria-hidden="true">
              <img src={padArt("lime")} alt="" width={480} height={480} />
              <span lang={zh ? "zh-CN" : "en"}>{g.name || (zh ? "我们的词" : "Our words")}</span>
              <img src={deckArt("own-new")} alt="" width={480} height={480} />
            </span>
            <p>
              <strong>{zh ? `${g.name ? `「${g.name}」` : ""}${g.words.length} 个词` : `${g.name ? `"${g.name}", ` : ""}${g.words.length} words`}</strong>
              {room ? (zh ? "写了什么先不说，你要自己猜" : "What's on them stays a secret: you'll be guessing") : zh ? `架子上放满了 ${OWN.decks} 本，先扔掉一本` : `The shelf is full (${OWN.decks} pads). Bin one first`}
            </p>
            <Button tone="primary" size="lg" block disabled={!room} onClick={() => (tick(), onTake(g))}>
              {zh ? "收下，放到架子上" : "Put it on my shelf"}
              <Tick />
            </Button>
          </div>
        )
      )}
    </Sheet>
  );
}

/** Under one of your own pads on the shelf: how many, and the two things to do with it. */
export function OwnRow({ deck, zh, onEdit }: { deck: OwnDeck; zh: boolean; onEdit: () => void }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(id);
  }, [copied]);
  const n = deck.words.length;
  return (
    <span className="pi-own-row" style={{ "--gel": "var(--gel-lemon)" } as CSSProperties}>
      <button type="button" onClick={() => (tick(), onEdit())}>
        {zh ? "改一改" : "Edit"}
        <Tick />
      </button>
      {n >= OWN.least && (
        <button type="button" onClick={() => (tick(), void sendDeck(deck, zh).then((did) => did && setCopied(true)))}>
          <Share2 aria-hidden="true" />
          <span aria-live="polite">{copied ? (zh ? "链接复制好了" : "Link copied") : zh ? "发给朋友" : "Send to a friend"}</span>
          <Tick />
        </button>
      )}
    </span>
  );
}

/** Under the blank pad: the other way to fill one. */
export function AiRow({ zh, onOpen }: { zh: boolean; onOpen: () => void }) {
  return (
    <span className="pi-own-row" style={{ "--gel": "var(--gel-lemon)" } as CSSProperties}>
      <button type="button" onClick={() => (tick(), onOpen())}>
        <Sparkles aria-hidden="true" />
        {zh ? "说个主题，AI 来写" : "Name a theme, the AI writes it"}
        <Tick />
      </button>
    </span>
  );
}
