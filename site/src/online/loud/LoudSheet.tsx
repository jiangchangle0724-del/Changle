import { Send } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Sheet } from "../../components/Sheet";
import { haptic, sfx } from "../../lib/sfx";
import { Tick } from "../../lib/tick";
import { SFX_TOY } from "../../party/dj/sfx/look";
import { WithToys } from "../../party/dj/toys";
import { SFX_CATS, SFX_TIMES, sfxOf, type SfxCat } from "../../shared/dj/sfx";
import { FEEL_NAMES, FEELS, LOUD, READY, STYLE_NAMES, STYLES, VOICED, type Feel, type Style } from "../../shared/loud";
import { useStore } from "../../store";
import { Art } from "../../ui/Art";
import { Switch } from "../../ui/Switch";
import { onTv } from "../onTv";
import { useMay } from "../may";
import { useRoom } from "../RoomContext";
import { useFeel } from "../table/feel";
import { Sitter } from "../table/Sitter";
import { warmVoice } from "./hear";
import { Heard } from "./Heard";
import { Words } from "./Words";
import "./loud-sheet.css";

type Tab = "say" | "voice" | "sound" | "feel";
const STYLE = "changle.loud";
const savedStyle = (): Style => {
  try {
    const s = localStorage.getItem(STYLE) as Style;
    return STYLES.includes(s) ? s : "plain";
  } catch {
    return "plain";
  }
};

/** the one that is picked, in a row that is longer than the screen (its row alone: scrollIntoView moves the page too while the sheet is on its way up) */
const inView = (el: HTMLElement | null) => {
  const row = el?.parentElement;
  if (row) row.scrollLeft = el.offsetLeft - row.offsetLeft - (row.clientWidth - el.offsetWidth) / 2;
};

/**
 * 闹一闹: everything somebody can throw at the table from their phone (Steve, 2026-12-25): a line in one of eight styles, their own words or a
 * ready one; two dozen silly ones with a voice; 打碟's sounds; and the mood their 团子 is in. It stays up while it is used. With a TV at the
 * table all of it comes up there, and a word here says so.
 */
export default function LoudSheet({ open, onClose, at }: { open: boolean; onClose: () => void; at?: Tab }) {
  const { room, me, isHost, act } = useRoom();
  const { lang, family } = useStore();
  const zh = lang === "zh";
  // (打碟 has its own lines and sounds, on its own page: here there is only the mood)
  const booth = room?.playing === "dj";
  const [picked, setTab] = useState<Tab>(at ?? "say");
  const tab = booth ? "feel" : picked;
  const [style, setStyle] = useState<Style>(savedStyle);
  const [group, setGroup] = useState(READY[0].id);
  const [cat, setCat] = useState<SfxCat>("funny");
  const [text, setText] = useState("");
  /** taps come through again at this moment, and what was tapped last */
  const [wait, setWait] = useState<{ what: string; ms: number } | null>(null);
  const [sent, setSent] = useState(0);
  const mine = room?.seats.find((s) => s.id === me);
  const feel = useFeel(mine?.feel);
  const field = useRef<HTMLInputElement>(null);
  const may = useMay();
  useEffect(() => {
    if (open && at) setTab(at);
  }, [open, at]);
  // (the voices, once somebody looks at them: one after another)
  useEffect(() => {
    if (!open || tab !== "voice") return;
    let i = 0;
    const id = window.setInterval(() => (i < VOICED.length ? warmVoice(VOICED[i++].id, lang) : window.clearInterval(id)), 160);
    return () => window.clearInterval(id);
  }, [open, tab, lang]);
  useEffect(() => {
    if (!wait) return;
    const id = window.setTimeout(() => setWait(null), wait.ms);
    return () => window.clearTimeout(id);
  }, [wait]);
  useEffect(() => {
    if (!sent) return;
    const id = window.setTimeout(() => setSent(0), 1500);
    return () => window.clearTimeout(id);
  }, [sent]);
  if (!room || !mine) return null;
  const tv = onTv(room);
  /** what this tab's keys do goes nowhere now: nobody's does, or this phone's alone doesn't */
  const off = tab === "feel" ? may.quiet : tab === "say" ? !may.say : !may.sound;

  /** `noise`: it is only to be heard, and a TV that can't be heard yet has none of it */
  const did = (what: string, ms: number, noise = false) => {
    haptic(12);
    setWait({ what, ms });
    if (tv && !(noise && room.mute)) setSent((n) => n + 1);
  };
  const line = (what: string, a: { t?: string; r?: [string, number] }) => {
    if (wait || off) return;
    act({ a: "loud", s: style, ...a });
    did(what, LOUD.gapMs);
  };
  const own = (e: FormEvent) => {
    e.preventDefault();
    const t = [...text.trim()].slice(0, LOUD.chars).join("");
    if (!t || wait || off) return;
    line("own", { t });
    setText("");
    field.current?.blur();
  };
  const pick = (s: Style) => {
    sfx.tap();
    setStyle(s);
    try {
      localStorage.setItem(STYLE, s);
    } catch {
      /* private window: plain again next time */
    }
  };
  const wear = (f: Feel) => {
    if (off) return;
    haptic(14);
    act({ a: "feel", f: feel === f ? null : f });
  };
  const TABS: { id: Tab; name: string; art: string }[] = [
    { id: "say", name: zh ? "弹幕" : "Lines", art: "speaker" },
    { id: "voice", name: zh ? "搞怪" : "Silly", art: "megaphone" },
    { id: "sound", name: zh ? "音效" : "Sounds", art: "dj" },
    { id: "feel", name: zh ? "心情" : "Mood", art: "" },
  ];

  return (
    <Sheet open={open} onClose={onClose} title={booth ? (zh ? "心情" : "Mood") : zh ? "闹一闹" : "Make some noise"}>
      <div className="ld" data-off={off || undefined}>
        <div className="ld-tabs" role="tablist" hidden={booth}>
          {TABS.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} onClick={() => (sfx.tap(), setTab(x.id))}>
              {x.art ? <Art name={x.art} eager /> : <Sitter seat={{ ...mine, feel: feel ? mine.feel : { f: "rage", until: Infinity } }} later />}
              <b>{x.name}</b>
              <Tick />
            </button>
          ))}
        </div>

        {/* (the host's: in the same place on every tab, for the sounds are a long list) */}
        {isHost && tab === "say" && (
          <Switch block on={!may.off.say} onChange={(on) => act({ a: "hush", what: "say", on: !on })}>
            {zh ? "大家能发弹幕" : "Everyone can send lines"}
          </Switch>
        )}
        {isHost && (tab === "voice" || tab === "sound") && (
          <Switch block on={!may.off.sound} onChange={(on) => act({ a: "hush", what: "sound", on: !on })}>
            {zh ? "大家能放音效和搞怪配音" : "Everyone can play sounds and silly voices"}
          </Switch>
        )}

        {off && !isHost && (
          <p className="ld-off" role="status">
            {may.quiet
              ? zh ? "主人让你先安静一下，游戏照样玩" : "The host has muted you for now. The games go on as usual"
              : tab === "say"
                ? zh ? "主人先关掉了弹幕" : "The host has turned lines off for now"
                : zh ? "主人先关掉了音效和搞怪配音" : "The host has turned sounds and silly voices off for now"}
          </p>
        )}

        {tab === "say" && (
          <>
            <form className="ld-own" onSubmit={own}>
              <input ref={field} value={text} onChange={(e) => setText(e.target.value)} maxLength={LOUD.chars} enterKeyHint="send" placeholder={zh ? "自己写一句" : "Your own words"} aria-label={zh ? "自己写一句" : "Your own words"} />
              <button type="submit" className="btn btn-primary" disabled={!text.trim() || !!wait || off} aria-label={zh ? "发出去" : "Send"}>
                <Send size={20} aria-hidden="true" />
              </button>
            </form>
            <div className="ld-styles" role="radiogroup" aria-label={zh ? "特效" : "Style"}>
              {STYLES.map((s) => (
                <button key={s} ref={style === s ? inView : undefined} type="button" role="radio" aria-checked={style === s} onClick={() => pick(s)}>
                  <Words text={STYLE_NAMES[s][lang]} style={s} />
                  <Tick />
                </button>
              ))}
            </div>
            <div className="ld-groups" role="group" aria-label={zh ? "现成的" : "Ready ones"}>
              {READY.map((g) => (
                <button key={g.id} type="button" aria-pressed={group === g.id} onClick={() => (sfx.tap(), setGroup(g.id))}>
                  {g.name[lang]}
                  <Tick />
                </button>
              ))}
            </div>
            <div className="ld-lines">
              {READY.find((g) => g.id === group)!.lines.map((l, i) => (
                <button key={l.zh} type="button" disabled={off} data-wait={wait?.what === `${group}.${i}` || undefined} onClick={() => line(`${group}.${i}`, { r: [group, i] })}>
                  <WithToys text={l[lang]} />
                  <Tick />
                </button>
              ))}
            </div>
          </>
        )}

        {tab === "voice" && (
          <div className="ld-voices" data-busy={!!wait || undefined}>
            {VOICED.map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={off}
                data-wait={wait?.what === v.id || undefined}
                onClick={() => {
                  if (wait || off) return;
                  act({ a: "loud", v: v.id });
                  did(v.id, LOUD.voiceMs);
                }}
              >
                <Art name={v.toy} eager />
                <span>{v[lang]}</span>
                <Tick />
              </button>
            ))}
          </div>
        )}

        {tab === "sound" && (
          <>
            <div className="ld-cats" role="group" aria-label={zh ? "分类" : "Kinds"}>
              {SFX_CATS.filter((c) => !(family && c.id === "rude")).map((c) => (
                <button key={c.id} ref={cat === c.id ? inView : undefined} type="button" aria-pressed={cat === c.id} onClick={() => (sfx.tap(), setCat(c.id))}>
                  <Art name={SFX_TOY[c.id]} eager />
                  {zh ? c.zh : c.en}
                  <Tick />
                </button>
              ))}
            </div>
            <div className="ld-sounds">
              {sfxOf(cat).map(({ i, x }) => (
                <button
                  key={x.id}
                  type="button"
                  disabled={off}
                  data-wait={wait?.what === x.id || undefined}
                  onClick={() => {
                    if (wait || off) return;
                    act({ a: "sound", i });
                    did(x.id, SFX_TIMES.gapMs, true);
                  }}
                >
                  {zh ? x.zh : x.en}
                  <Tick />
                </button>
              ))}
            </div>
          </>
        )}

        {tab === "feel" && (
          <>
            <div className="ld-feels" role="radiogroup" aria-label={zh ? "心情" : "Mood"}>
              {FEELS.map((f) => (
                <button key={f} type="button" role="radio" aria-checked={feel === f} disabled={off} onClick={() => wear(f)}>
                  <Sitter seat={{ ...mine, feel: { f, until: Infinity } }} later />
                  <b>{FEEL_NAMES[f][lang]}</b>
                  <Tick />
                </button>
              ))}
            </div>
            <p className="hint">{zh ? "全桌都看得到，过五分钟自己消气。再点一下就收起来" : "Everyone sees it. It wears off in five minutes; tap it again to drop it"}</p>
          </>
        )}

        {(tab === "voice" || tab === "sound") && !off && <Heard />}

        <p key={sent} className="ld-sent" role="status" data-on={!!sent || undefined}>
          {sent > 0 && (zh ? "上电视了" : "It's on the TV")}
        </p>
      </div>
    </Sheet>
  );
}
