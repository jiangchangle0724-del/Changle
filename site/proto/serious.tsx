/* Dev only: 一本正经's pieces one at a time, for looking at them. ?s=book|peek|entry|lect|count|gavel|show|wrong|stand&n=5&lang=en&p=0.5
   (?s=show|wrong&shell=1: where it stands in the game, under the bar)
   ?s=pages|slips|words: every card's page in a hand, every card's slip on the TV and on a phone (does it all fit?).
   ?s=how&f=1|2|3: the three pictures on the game's card, 1080 by 454; ?s=how&f=link: the one its link
   carries, 1200 by 630 (scripts/art/serious_how.py takes them all). */
import { createRoot } from "react-dom/client";
import { useMotionValue } from "motion/react";
import "@fontsource-variable/unbounded/wght.css";
import "@fontsource-variable/figtree/wght.css";
import "../src/styles/global.css";
import "../src/styles/tokens.css";
import "../src/styles/components.css";
import "../src/styles/party.css";
import "../src/styles/avatar.css";
import "../src/styles/account.css";
import "../src/components/PlayerPicker.css";
import "../src/ui/base.css";
import { StoreProvider, useStore } from "../src/store";
import { CARDS } from "../src/data/straightface";
import { DictBook, PeekBook, useOpening, usePeek } from "../src/party/straightface/Dictionary";
import { Entry, WordLine } from "../src/party/straightface/Entry";
import { PartPage } from "../src/party/straightface/PartPage";
import { AskCard, CountIn, GavelDown, Lectern, Speakers } from "../src/party/straightface/Stage";
import { BookShow, Standings } from "../src/party/straightface/Show";
import { usePhonePeople, Worn } from "../src/party/straightface/who";
import { Words } from "../src/party/straightface/Words";
import { useState, type CSSProperties, type ReactNode } from "react";
import { CAST, THING } from "../src/party/straightface/things";
import "./serious-how.css";
import "../src/party/straightface/straightface.css";
import "../src/party/straightface/night.css";
import "../src/party/straightface/short.css";
import "../src/party/straightface/tv-straightface.css";
import { isWordy } from "../src/party/straightface/TvStraightFace";
import { GameShell } from "../src/games/GameShell";
import { GAME_BY_ID } from "../src/games/registry";

const q = new URLSearchParams(location.search);
const s = q.get("s") ?? "book";
const n = Number(q.get("n") ?? 5);
const NAMES = ["Steve", "小雨", "Kevin", "阿强", "Amy", "老王", "Ben", "小林", "Dan"];
localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang: q.get("lang") ?? "zh", sound: false, music: false, family: false, customPenalty: "", players: NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, name })) }));
document.documentElement.style.setProperty("--gel", "#9d7bff");
document.documentElement.lang = q.get("lang") === "en" ? "en" : "zh-CN";
const card = CARDS.find((c) => c.id === (q.get("c") ?? "droste")) ?? CARDS.find((c) => c.term.en.startsWith("Droste"))!;

/** A book on the card's pictures: how far open, whose, what is on its page. */
function Book({ x, y, w, turn = 0, open = 0, color, letter, children, className = "" }: { x: number; y: number; w: number; turn?: number; open?: number; color: string; letter: string; children?: ReactNode; className?: string }) {
  const { p } = useOpening(open);
  return (
    <div className={`how-book ${className}`} style={{ left: x, top: y, ["--dw" as string]: `${w}px`, rotate: `${turn}deg` } as CSSProperties}>
      <DictBook p={p} color={color} face={<span className="how-face">{letter}</span>} title=" " fade>
        {children}
      </DictBook>
    </div>
  );
}
const CONFETTI: [number, number, number, string][] = Array.from({ length: 34 }, (_, i) => {
  const a = i * 2.399;
  const d = 170 + ((i * 67) % 210);
  return [672 + Math.cos(a) * d * 1.35, 200 + Math.sin(a) * d * 0.86, (i * 53) % 180, ["#ff5a93", "#ffd43b", "#2ec5ff", "#46d98a", "#ffffff", "#c69bff"][i % 6]];
});
const Lines = () => (
  <span className="how-lines">
    {[62, 100, 94, 100, 88, 100, 58].map((w, i) => (
      <i key={i} style={{ width: `${w}%` }} />
    ))}
  </span>
);
/** The three pictures on the game's card, no words in them: one page of the four is printed; somebody explains; the books open. And the link's, with its name. */
function How({ f }: { f: string }) {
  return (
    <div className={`how how-${f}`}>
      <span className="how-lamp" />
      {f === "1" && (
        <>
          <Book x={26} y={136} w={186} turn={-10} color="#ff5a93" letter="A" />
          <Book x={868} y={136} w={186} turn={10} color="#2ec5ff" letter="B" />
          <Book x={214} y={104} w={196} turn={-4} open={1} color="#ffb01f" letter="K" />
          <Book x={668} y={104} w={196} turn={4} open={1} color="#46d98a" letter="M" />
          <span className="how-rays" style={{ left: 540, top: 240 }} />
          <Book x={420} y={92} w={240} open={1} color="#8f6bff" letter="S" className="is-true">
            <Lines />
          </Book>
          <img src={THING.halo} alt="" style={{ left: 445, top: -26, width: 190 }} />
        </>
      )}
      {f === "2" && (
        <>
          <span className="how-beam" />
          <Book x={24} y={186} w={150} turn={-8} color="#ffb01f" letter="K" className="is-next" />
          <Book x={156} y={172} w={156} turn={-3} color="#46d98a" letter="M" className="is-next" />
          <img src={CAST.bluffer} alt="" style={{ left: 366, top: -58, width: 372 }} />
          <img src={THING.lectern} alt="" style={{ left: 318, top: 116, width: 470 }} />
          <b className="how-clock">30</b>
          <img src={CAST.judge} alt="" style={{ left: 712, top: 100, width: 364 }} />
          <span className="how-swish" />
          <img src={THING.suspect} alt="" style={{ left: 712, top: 20, width: 132, rotate: "14deg" }} />
        </>
      )}
      {f === "3" && (
        <>
          <img src={THING.block} alt="" style={{ left: 20, top: 226, width: 270 }} />
          <img src={THING.gavel} alt="" style={{ left: 22, top: -10, width: 400, rotate: "10deg" }} />
          <span className="how-rays" style={{ left: 672, top: 232 }} />
          <Book x={378} y={112} w={196} turn={-3} open={1} color="#2ec5ff" letter="B" />
          <img src={CAST.bluffer} alt="" style={{ left: 358, top: 130, width: 246 }} />
          <Book x={852} y={112} w={196} turn={3} open={1} color="#ffb01f" letter="K" />
          <img src={CAST.bluffer} alt="" style={{ left: 836, top: 130, width: 246 }} />
          <Book x={556} y={70} w={246} open={1} color="#8f6bff" letter="S" className="is-true" />
          <img src={CAST.honest} alt="" style={{ left: 520, top: 56, width: 322 }} />
          {CONFETTI.map(([x, y, r, c], i) => (
            <i key={i} className="how-bit" style={{ left: x, top: y, rotate: `${r}deg`, background: c }} />
          ))}
        </>
      )}
      {f === "link" && (
        <>
          <span className="how-rays" style={{ left: 918, top: 318 }} />
          <Book x={640} y={228} w={218} turn={-9} open={1} color="#2ec5ff" letter="B" />
          <img src={CAST.bluffer} alt="" style={{ left: 616, top: 254, width: 274 }} />
          <Book x={992} y={228} w={218} turn={9} open={1} color="#ffb01f" letter="K" />
          <img src={CAST.bluffer} alt="" style={{ left: 966, top: 254, width: 274 }} />
          <Book x={772} y={112} w={292} open={1} color="#8f6bff" letter="S" className="is-true" />
          <img src={CAST.honest} alt="" style={{ left: 728, top: 96, width: 384 }} />
          <strong className="how-name">一本正经</strong>
          <em className="how-name-en">In All Seriousness</em>
          <span className="how-site">changle.ca</span>
        </>
      )}
    </div>
  );
}

function Again() {
  const [k, setK] = useState(0);
  return <GavelDown key={k} onDone={() => setK((x) => x + 1)} />;
}
function Lab() {
  const who = usePhonePeople();
  const { players } = useStore();
  const p = useMotionValue(Number(q.get("p") ?? 0));
  const [tagged, setTagged] = useState<string | null>(null);
  const [wipe, setWipe] = useState(false);
  const peek = usePeek("lab");
  const people = players.map((x) => who(x.id));
  const speakers = people.slice(1);
  if (s === "slips")
    return (
      <div className="tvx tvsf" style={{ width: 1600, position: "static" }}>
        {CARDS.map((c) => (
          <div key={c.id} data-card={c.id} className={`tvsf-scene tvsf-${q.get("w") ?? "result"}`} style={{ position: "relative", inset: "auto", width: 1480, height: 860 }}>
            {q.get("w") === "side" ? <div className="tvsf-side"><Entry term={c.term} pack={c.pack} level={c.level} /></div> : q.get("w") === "word" ? <Entry term={c.term} pack={c.pack} level={c.level} /> : <Entry term={c.term} pack={c.pack} level={c.level} definition={c.definition} shown className={isWordy(c.definition[q.get("lang") === "en" ? "en" : "zh"] + c.funFact[q.get("lang") === "en" ? "en" : "zh"]) ? "is-wordy" : ""}>
              <p className="entry-fact"><Words>{c.funFact[q.get("lang") === "en" ? "en" : "zh"]}</Words></p>
            </Entry>}
          </div>
        ))}
      </div>
    );
  // every word on its slip: as it goes up, after the round, and in the evening's pile (scripts read data-word)
  if (s === "words")
    return (
      <div className="sf" data-room={q.get("room") ?? undefined} style={{ display: "block", width: "calc(100vw - 32px)" }}>
        {CARDS.map((c) => (
          <div key={c.id}>
            <div className="sf-word" data-word={c.id} data-where="up"><Entry term={c.term} pack={c.pack} level={c.level} /></div>
            <div className="sf-result" data-word={c.id} data-where="after"><Entry term={c.term} pack={c.pack} level={c.level} definition={c.definition} shown /></div>
            <ol className="sf-night-deck" data-word={c.id} data-where="night"><li><Entry term={c.term} pack={c.pack} level={c.level} definition={c.definition} shown className="sf-slip" /></li></ol>
          </div>
        ))}
      </div>
    );
  if (s === "pages")
    return (
      <div>
        {CARDS.flatMap((c, i) =>
          [true, false].map((honest) => (
            <div key={c.id + honest} className="dict" data-card={`${c.id} ${honest ? "honest" : "bluffer"}`} style={{ ["--dw" as string]: `${q.get("dw") ?? 221}px`, margin: 4 }}>
              <div className="dict-tilt">
                <div className="dict-page">
                  <PartPage honest={honest} term={c.term} definition={c.definition} seeds={[0, 1].map((k) => k + Number(q.get("k") ?? 0)).map((k) => ({ zh: c.bluffSeeds.zh[k], en: c.bluffSeeds.en[k] }))} round={i} seat={honest ? 0 : 1} />
                </div>
              </div>
            </div>
          )),
        )}
      </div>
    );
  if (s === "book")
    return (
      <div style={{ ["--x" as string]: 1 }}>
        <DictBook p={p} color={people[Number(q.get("i") ?? 1)].color} face={people[Number(q.get("i") ?? 1)].face(100)} title={people[Number(q.get("i") ?? 1)].name} sub="的词典">
          <PartPage honest={q.get("r") === "honest"} term={card.term} definition={card.definition} seeds={card.bluffSeeds.zh.map((zh, i) => ({ zh, en: card.bluffSeeds.en[i] }))} round={0} seat={2} />
        </DictBook>
      </div>
    );
  if (s === "peek")
    return (
      <PeekBook peek={peek} color={people[1].color} face={people[1].face(100)} title={people[1].name} sub="的词典" label="hold">
        <PartPage honest={q.get("r") === "honest"} term={card.term} definition={card.definition} seeds={card.bluffSeeds.zh.map((zh, i) => ({ zh, en: card.bluffSeeds.en[i] }))} round={0} seat={2} />
      </PeekBook>
    );
  if (s === "how") return <How f={q.get("f") ?? "1"} />;
  if (s === "entry")
    return (
      <div style={{ display: "grid", gap: 24, width: "100%" }} onClick={() => setWipe(true)}>
        <Entry term={card.term} pack={card.pack} level={card.level} definition={wipe ? card.definition : null} wiping={wipe}>
          {wipe && <p className="entry-fact"><b>冷知识</b>{card.funFact.zh}</p>}
        </Entry>
        <WordLine term={card.term} />
        <div style={{ display: "flex", gap: 60, justifyContent: "center", padding: 40 }}>
          <Worn who={people[0]} as="judge" size={60} /> <Worn who={people[1]} as="honest" size={60} /> <Worn who={people[2]} as="bluffer" size={60} />
        </div>
      </div>
    );
  if (s === "lect")
    return (
      <div style={{ display: "grid", gap: 14, width: "100%" }}>
        <WordLine term={card.term} />
        <Lectern who={speakers[1]} seconds={30} resetKey={1} line="第 2 个，一共 4 个" quiet />
        <AskCard seed={3} />
        <Speakers people={speakers} at={1} tagged={tagged} onTag={setTagged} />
      </div>
    );
  if (s === "count") return <CountIn onDone={() => {}} />;
  if (s === "gavel") return <Again />;
  if (s === "show" || s === "wrong") return <BookShow verdict={{ judge: people[0], accused: speakers[1], honest: s === "show" ? speakers[1] : speakers[0], speakers }} onEnd={() => {}} settled={q.get("settled") === "1"} quiet />;
  return (
    <Standings
      rows={people.map((w, i) => ({ who: w, part: i === 0 ? "judge" : i === 2 ? "honest" : "bluffer", tagged: i === 3, delta: [2, 0, 2, -1, 1][i] ?? 0, total: [5, 3, 4, 0, 2, 6, 1, 3, 2][i] }))}
      pointed={["p4"]}
      onPoint={() => {}}
    />
  );
}

createRoot(document.getElementById("root")!).render(
  <StoreProvider>
    {q.get("shell") ? (
      <div className="app">
        <GameShell title={GAME_BY_ID.straightface.name} rules={null} onBack={() => {}} status={{ kind: "round", current: 1, total: n }}>
          <div className="sf sf-one">
            <div className="sf-phase" data-phase="show">
              <Lab />
            </div>
          </div>
        </GameShell>
      </div>
    ) : (
    <div className="screen" style={{ display: "grid", placeItems: "center", isolation: "isolate", minHeight: "100svh", padding: 16 }}>
      <Lab />
    </div>
    )}
  </StoreProvider>,
);
