import { Undo2 } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TopBar } from "../../components/TopBar";
import { LIGHTS, setLight } from "../../lib/motion";
import { sfx } from "../../lib/sfx";
import {
  randomToy,
  TOY_BEARDS,
  TOY_BROW,
  TOY_CHEEK,
  TOY_COLORS,
  TOY_EYE,
  TOY_EYES,
  TOY_FRAMES,
  TOY_HAIR,
  TOY_HAIRS,
  TOY_MOUTH,
  TOY_SKINS,
  TOY_SPECS,
  TOY_TOPS,
  TOY_WEAR,
  type Toy,
} from "../../shared/toy";
import { useStore } from "../../store";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { prop } from "../../ui/props";
import { Tabs } from "../../ui/Tabs";
import { ToastProvider, useToast } from "../../ui/Toast";
import { useAccount } from "../AccountContext";
import { AV_COLORS } from "../Avatar";
import { keepToy, readToy, sameToy } from "./keep";
import { MOVES, type MoveId } from "./moves";
import { saveToy } from "./pictures";
import type { ToyStage } from "./stage";
import type { Shelf } from "./thumbs";
import { faceThumb, type FacePart } from "./faceThumb";
import { Toy3D, type ToyIs } from "./Toy3D";
import "../../styles/toy.css";

export const TOY_NAME = { zh: "我的公仔", en: "My Mini" };

type Key = "hair" | "face" | "wear" | "tops" | "extras" | "moves";
const SHELVES: { key: Key; zh: string; en: string }[] = [
  { key: "hair", zh: "发型", en: "Hair" },
  { key: "face", zh: "脸", en: "Face" },
  { key: "wear", zh: "衣服", en: "Clothes" },
  { key: "tops", zh: "帽子", en: "Hats" },
  { key: "extras", zh: "配饰", en: "Extras" },
  { key: "moves", zh: "动作", en: "Moves" },
];

/** /me/toy: dress your 公仔. Everything is a picture of your own toy with that on; no sliders, no typing. */
export function ToyMaker({ onBack }: { onBack: () => void }) {
  return (
    <ToastProvider>
      <Maker onBack={onBack} />
    </ToastProvider>
  );
}

function Maker({ onBack }: { onBack: () => void }) {
  const toast = useToast();
  const { lang } = useStore();
  const zh = lang === "zh";
  const { me, status, setMe, openSignIn, signInOpen } = useAccount();
  const [toy, setToy] = useState<Toy>(() => me?.toy ?? readToy() ?? randomToy());
  const [past, setPast] = useState<Toy[]>([]);
  const [shelf, setShelf] = useState<Key>("hair");
  const [is, setIs] = useState<ToyIs>("loading");
  const [stage, setStage] = useState<ToyStage | null>(null);
  const [saving, setSaving] = useState(false);
  const [asked, setAsked] = useState(false);
  const [fresh, setFresh] = useState(() => !me?.toy && !readToy());
  const [tries, setTries] = useState(0);
  const touched = useRef(false);
  const color = AV_COLORS[(me?.ac ?? 0) % AV_COLORS.length];
  useEffect(() => setLight(LIGHTS.me), []);

  // the account's own toy, when it arrives after the page did and nothing's been changed yet
  const theirs = me?.toy;
  useEffect(() => {
    if (theirs && !touched.current) setToy(theirs);
  }, [theirs]);

  // kept on this phone, a moment after the last change
  useEffect(() => {
    if (!touched.current) return;
    const t = window.setTimeout(() => keepToy(toy), 250);
    return () => window.clearTimeout(t);
  }, [toy]);

  const change = useCallback((p: Partial<Toy>) => {
    touched.current = true;
    setFresh(false);
    setToy((t) => {
      const next = { ...t, ...p };
      if (sameToy(t, next)) return t;
      setPast((h) => [...h.slice(-40), t]);
      return next;
    });
  }, []);
  const undo = () => {
    const last = past[past.length - 1];
    if (!last) return;
    sfx.tap();
    setPast((h) => h.slice(0, -1));
    setToy(last);
  };
  const shuffle = () => {
    sfx.dice(0.55, 0.7);
    stage?.whirl();
    window.setTimeout(
      () => {
        change(randomToy(Math.random, { move: toy.move }));
        sfx.pop();
      },
      stage && is === "on" ? 230 : 0,
    );
  };
  const go = (k: Key) => {
    if (k === shelf) return;
    sfx.tap();
    setShelf(k);
    if (k === "moves") stage?.play(toy.move);
    else if (shelf === "moves") stage?.play("idle");
  };

  const save = useCallback(async () => {
    if (!stage) return;
    setSaving(true);
    try {
      setMe(await saveToy(stage, toy, color));
      keepToy(null);
      touched.current = false;
      sfx.correct();
      onBack();
    } catch {
      toast(zh ? "没存上，检查一下网络，再点一次「完成」" : "That didn't save. Check your connection and tap Done again", { tone: "danger" });
      setSaving(false);
    }
  }, [stage, toy, color, setMe, onBack, toast, zh]);

  const done = () => {
    keepToy(toy);
    if (status !== "in") {
      setAsked(true);
      openSignIn();
      return;
    }
    // nothing changed, and its portraits are there: nothing to send
    if (me?.toy && sameToy(me.toy, toy) && me.face === "toy") return onBack();
    void save();
  };
  // signed in (or up) from here: that was the last step
  useEffect(() => {
    if (asked && status === "in" && !signInOpen) {
      setAsked(false);
      void save();
    } else if (asked && status !== "in" && !signInOpen) setAsked(false);
  }, [asked, status, signInOpen, save]);

  const view = shelf === "wear" || shelf === "moves" ? "full" : "head";
  const dead = is === "none" || is === "failed";
  return (
    <div className="screen toy-maker" style={{ ["--av" as string]: color }}>
      <TopBar
        onBack={onBack}
        title={TOY_NAME}
        right={
          <Button size="sm" onClick={done} busy={saving} disabled={!stage}>
            {zh ? "完成" : "Done"}
          </Button>
        }
      />
      <div className="toy-stage">
        {!dead && <Toy3D key={tries} toy={toy} color={color} view={view} quick label={zh ? "你的公仔，左右拖动可以转" : "Your Mini. Drag sideways to turn it"} onIs={setIs} onReady={setStage} onTouch={(w) => (w === "dizzy" ? sfx.wrong() : sfx.pop())} />}
        {is === "loading" && <span className="toy-glow" aria-hidden="true" />}
        {is === "none" && <EmptyState title={zh ? "这台设备画不了 3D" : "This device can't draw 3D"} body={zh ? "换一台手机，或者换个浏览器试试。" : "Try another phone or another browser."} />}
        {is === "failed" && (
          <EmptyState
            tone="error"
            title={zh ? "公仔没加载出来" : "Your Mini didn't load"}
            body={zh ? "检查一下网络。" : "Check your connection."}
            action={{ label: zh ? "再试一次" : "Try again", onClick: () => (setIs("loading"), setStage(null), setTries((n) => n + 1)) }}
          />
        )}
        {!dead && (
          <>
            <button type="button" className="toy-undo" onClick={undo} disabled={!past.length} aria-label={zh ? "撤销" : "Undo"}>
              <Undo2 aria-hidden="true" />
            </button>
            {fresh && is === "on" && <p className="toy-hint">{zh ? "不喜欢？摇一个" : "Not you? Roll another"}</p>}
            <button type="button" className="toy-dice" onClick={shuffle} aria-label={zh ? "随便摇一个" : "Roll a random one"}>
              <img src={prop("die-5")} alt="" width={96} height={96} draggable={false} />
            </button>
          </>
        )}
      </div>
      <div className="toy-panel">
        <Tabs items={SHELVES.map((s) => ({ key: s.key, label: zh ? s.zh : s.en, panelId: `toy-${s.key}` }))} value={shelf} onChange={go} label={zh ? "换什么" : "What to change"} />
        <div className="toy-shelf" role="tabpanel" id={`toy-${shelf}`} aria-labelledby={`toy-${shelf}-tab`} key={shelf}>
          <ShelfOf shelf={shelf} toy={toy} stage={stage} zh={zh} change={change} play={(m) => stage?.play(m)} />
        </div>
      </div>
    </div>
  );
}

type Item = { id: string; zh: string; en: string };

/** The shelf on show: its colours, and its things as pictures. */
function ShelfOf({ shelf, toy, stage, zh, change, play }: { shelf: Key; toy: Toy; stage: ToyStage | null; zh: boolean; change: (p: Partial<Toy>) => void; play: (m: MoveId) => void }) {
  const say = (x: { zh: string; en: string }) => (zh ? x.zh : x.en);
  const pick = (p: Partial<Toy>) => {
    sfx.pop();
    change(p);
  };
  switch (shelf) {
    case "hair":
      return (
        <>
          <Swatches label={zh ? "发色" : "Hair colour"} colors={TOY_HAIR} value={toy.hairColor} onPick={(hairColor) => pick({ hairColor })} />
          <Pictures stage={stage} shelf="hair" view="head" items={TOY_HAIRS} value={toy.hair} label={zh ? "发型" : "Hair"} say={say} each={(id) => ({ ...toy, top: "none", specs: "none", hair: id })} onPick={(hair) => pick({ hair })} />
        </>
      );
    case "face":
      return (
        <>
          <Part title={zh ? "肤色" : "Skin"}>
            <Swatches label={zh ? "肤色" : "Skin"} colors={TOY_SKINS} value={toy.skin} onPick={(skin) => pick({ skin })} />
          </Part>
          <Part title={zh ? "眼睛" : "Eyes"}>
            <Faces part="eye" items={TOY_EYE} toy={toy} say={say} label={zh ? "眼睛" : "Eyes"} onPick={(eye) => pick({ eye })} />
            <Swatches label={zh ? "眼睛颜色" : "Eye colour"} colors={TOY_EYES} value={toy.iris} onPick={(iris) => pick({ iris })} />
          </Part>
          <Part title={zh ? "嘴巴" : "Mouth"}>
            <Faces part="mouth" items={TOY_MOUTH} toy={toy} say={say} label={zh ? "嘴巴" : "Mouth"} onPick={(mouth) => pick({ mouth })} />
          </Part>
          <Part title={zh ? "眉毛" : "Brows"}>
            <Faces part="brow" items={TOY_BROW} toy={toy} say={say} label={zh ? "眉毛" : "Brows"} onPick={(brow) => pick({ brow })} />
          </Part>
          <Part title={zh ? "脸颊" : "Cheeks"}>
            <Faces part="cheek" items={TOY_CHEEK} toy={toy} say={say} label={zh ? "脸颊" : "Cheeks"} onPick={(cheek) => pick({ cheek })} />
          </Part>
        </>
      );
    case "wear":
      return (
        <>
          <Swatches label={zh ? "配色" : "Colours"} pairs value={toy.color} onPick={(color) => pick({ color })} />
          <Pictures stage={stage} shelf="wear" view="body" items={TOY_WEAR} value={toy.wear} label={zh ? "衣服" : "Clothes"} say={say} each={(id, x) => ({ ...toy, wear: id, color: id === toy.wear ? toy.color : x.c })} onPick={(wear, x) => pick({ wear, color: x.c })} />
        </>
      );
    case "tops":
      return (
        <>
          <Swatches label={zh ? "帽子颜色" : "Hat colours"} pairs own={zh ? "原色" : "Its own"} value={toy.topColor} disabled={toy.top === "none"} onPick={(topColor) => pick({ topColor })} />
          <Pictures stage={stage} shelf="tops" view="head" lift={(id) => (["bunny", "party", "santa", "chefhat", "tophat"].includes(id) ? 0.2 : ["crown", "duck", "halo", "sprout"].includes(id) ? 0.1 : 0)} items={TOY_TOPS} value={toy.top} label={zh ? "帽子" : "Hats"} say={say} each={(id, x) => ({ ...toy, specs: "none", top: id, topColor: id === toy.top ? toy.topColor : "c" in x ? x.c : -1 })} onPick={(top, x) => pick({ top, topColor: "c" in x ? x.c : -1 })} />
        </>
      );
    case "extras":
      return (
        <>
          <Part title={zh ? "眼镜" : "Glasses"}>
            <Pictures stage={stage} shelf="specs" view="head" items={TOY_SPECS} value={toy.specs} label={zh ? "眼镜" : "Glasses"} say={say} each={(id) => ({ ...toy, specs: id })} onPick={(specs) => pick({ specs })} />
            <Swatches label={zh ? "镜框颜色" : "Frame colour"} colors={TOY_FRAMES} value={toy.frame} disabled={toy.specs === "none"} onPick={(frame) => pick({ frame })} />
          </Part>
          <Part title={zh ? "胡子" : "Beard"}>
            <Pictures stage={stage} shelf="beards" view="head" items={TOY_BEARDS} value={toy.beard} label={zh ? "胡子" : "Beard"} say={say} each={(id) => ({ ...toy, beard: id })} onPick={(beard) => pick({ beard })} />
          </Part>
        </>
      );
    case "moves":
      return (
        <>
          <p className="toy-say">{zh ? "选一个招牌动作：别人点开你的主页，它就这样打招呼。" : "Pick its signature move: how it greets whoever opens your page."}</p>
          <MovePictures stage={stage} toy={toy} say={say} label={zh ? "动作" : "Moves"} onPick={(move) => (pick({ move }), play(move))} />
        </>
      );
  }
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="toy-part">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** arrow keys go along a row of choices, as in any radio group */
function arrows(e: React.KeyboardEvent<HTMLElement>) {
  const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!step) return;
  const all = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)'));
  const i = all.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const next = all[(i + step + all.length) % all.length];
  next.focus();
  next.click();
}

function Swatches({ colors, pairs, own, value, label, disabled, onPick }: { colors?: readonly string[]; pairs?: boolean; own?: string; value: number; label: string; disabled?: boolean; onPick: (i: number) => void }) {
  const list = pairs ? TOY_COLORS.map((c) => `linear-gradient(135deg, ${c.main} 0 50%, ${c.trim} 50% 100%)`) : (colors ?? []);
  const row = useRef<HTMLDivElement>(null);
  // the one that's on is in sight when the shelf opens
  useLayoutEffect(() => {
    const on = row.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    if (on && row.current) row.current.scrollLeft = on.offsetLeft - row.current.clientWidth / 2 + on.offsetWidth / 2;
  }, []);
  return (
    <div className="toy-swatches" role="radiogroup" aria-label={label} ref={row} onKeyDown={arrows}>
      {own && (
        <button type="button" role="radio" className="toy-swatch is-own" aria-checked={value === -1} tabIndex={value === -1 ? 0 : -1} disabled={disabled} onClick={() => onPick(-1)}>
          <span>{own}</span>
        </button>
      )}
      {list.map((c, i) => (
        <button key={i} type="button" role="radio" className="toy-swatch" aria-checked={value === i} aria-label={`${label} ${i + 1}`} tabIndex={value === i || (value < 0 && !own && i === 0) ? 0 : -1} disabled={disabled} onClick={() => onPick(i)}>
          <i style={{ background: c }} />
        </button>
      ))}
    </div>
  );
}

function Pic({ c }: { c?: HTMLCanvasElement }) {
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (c) box.current!.replaceChildren(c);
  }, [c]);
  return <span ref={box} className={`toy-pic${c ? "" : " is-waiting"}`} aria-hidden="true" />;
}

function Grid<T extends Item>({ items, value, label, say, pics, names, onPick }: { items: readonly T[]; value: string; label: string; say: (x: T) => string; pics: (HTMLCanvasElement | undefined)[]; names?: boolean; onPick: (id: T["id"], x: T) => void }) {
  return (
    <div className="toy-grid" role="radiogroup" aria-label={label} onKeyDown={arrows}>
      {items.map((x, i) => (
        <button key={x.id} type="button" role="radio" className="toy-pick" aria-checked={value === x.id} aria-label={say(x)} tabIndex={value === x.id ? 0 : -1} onClick={() => onPick(x.id, x)}>
          <Pic c={pics[i]} />
          {names && <span className="toy-pick-name">{say(x)}</span>}
        </button>
      ))}
    </div>
  );
}

/** how big a choice's picture is, in the screen's own pixels */
const cellPx = () => Math.min(232, Math.round(88 * Math.min(3, window.devicePixelRatio || 1)));

/** Your toy with each thing on the shelf, drawn again (in a moment) when the rest of it changes. */
function Pictures<T extends Item>({ stage, shelf, view, items, value, label, say, each, lift, onPick }: { stage: ToyStage | null; shelf: Shelf; view: "head" | "body"; items: readonly T[]; value: string; label: string; say: (x: T) => string; each: (id: T["id"], x: T) => Toy; lift?: (id: string) => number; onPick: (id: T["id"], x: T) => void }) {
  const [pics, setPics] = useState<HTMLCanvasElement[]>([]);
  const toys = items.map((x) => each(x.id, x));
  const key = JSON.stringify(toys);
  const drawn = useRef("");
  useEffect(() => {
    if (!stage || drawn.current === key) return;
    let off = false;
    const t = window.setTimeout(
      () =>
        void stage.stock(shelf).then(
          () => {
            if (off) return;
            drawn.current = key;
            setPics(stage.sheet(toys.map((toy) => ({ toy })), view, cellPx(), (i) => lift?.(items[i].id) ?? 0));
          },
          () => {},
        ),
      drawn.current ? 140 : 0,
    );
    return () => {
      off = true;
      window.clearTimeout(t);
    };
    // (the toys are in the key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage, shelf, view, key]);
  return <Grid items={items} value={value} label={label} say={say} pics={pics} onPick={onPick} />;
}

/** Your toy caught in the middle of each move. */
function MovePictures({ stage, toy, say, label, onPick }: { stage: ToyStage | null; toy: Toy; say: (x: Item) => string; label: string; onPick: (m: MoveId) => void }) {
  const [pics, setPics] = useState<HTMLCanvasElement[]>([]);
  useEffect(() => {
    if (!stage) return;
    let off = false;
    void Promise.all([stage.dress(toy), stage.readyProps()]).then(
      () => !off && setPics(stage.sheet(MOVES.map((m) => ({ toy, move: m.id })), "full", cellPx())),
      () => {},
    );
    return () => {
      off = true;
    };
    // (what it wears can't change on this shelf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);
  return <Grid items={MOVES as readonly (Item & { id: MoveId })[]} value={toy.move} label={label} say={say} pics={pics} names onPick={(m) => onPick(m)} />;
}

/** Parts of a face are flat: painted straight onto the button. */
function Faces<T extends Item>({ part, items, toy, say, label, onPick }: { part: FacePart; items: readonly T[]; toy: Toy; say: (x: T) => string; label: string; onPick: (id: T["id"]) => void }) {
  const { skin, iris, hairColor, eye, brow, mouth, cheek } = toy;
  const pics = useMemo(
    () => items.map((x) => faceThumb({ ...toy, [part]: x.id }, part, cellPx())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, part, skin, iris, hairColor, part === "eye" ? brow : eye, part === "mouth" ? 0 : part === "eye" ? 0 : cheek, part === "cheek" ? mouth : 0],
  );
  return <Grid items={items} value={toy[part]} label={label} say={say} pics={pics} onPick={(id) => onPick(id)} />;
}
