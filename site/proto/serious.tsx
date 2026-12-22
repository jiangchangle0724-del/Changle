/* Dev only: 一本正经's pieces one at a time, for looking at them. ?s=book|peek|entry|lect|count|gavel|show|wrong|stand&n=5&lang=en&p=0.5 */
import { createRoot } from "react-dom/client";
import { useMotionValue } from "motion/react";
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
import { DictBook, PeekBook } from "../src/party/straightface/Dictionary";
import { Entry, WordLine } from "../src/party/straightface/Entry";
import { PartPage } from "../src/party/straightface/PartPage";
import { AskCard, CountIn, GavelDown, Lectern, Speakers } from "../src/party/straightface/Stage";
import { BookShow, Standings } from "../src/party/straightface/Show";
import { usePhonePeople, Worn } from "../src/party/straightface/who";
import { useState } from "react";
import "../src/party/straightface/straightface.css";
import "../src/party/straightface/tv-straightface.css";
import { isWordy } from "../src/party/straightface/TvStraightFace";

const q = new URLSearchParams(location.search);
const s = q.get("s") ?? "book";
const n = Number(q.get("n") ?? 5);
const NAMES = ["Steve", "小雨", "Kevin", "阿强", "Amy", "老王", "Ben", "小林", "Dan"];
localStorage.setItem("lazysusan.settings.v1", JSON.stringify({ lang: q.get("lang") ?? "zh", sound: false, music: false, family: false, customPenalty: "", players: NAMES.slice(0, n).map((name, i) => ({ id: `p${i}`, name })) }));
document.documentElement.style.setProperty("--gel", "#9d7bff");
document.documentElement.lang = q.get("lang") === "en" ? "en" : "zh-CN";
const card = CARDS.find((c) => c.id === (q.get("c") ?? "droste")) ?? CARDS.find((c) => c.term.en.startsWith("Droste"))!;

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
  const people = players.map((x) => who(x.id));
  const speakers = people.slice(1);
  if (s === "slips")
    return (
      <div className="tvx tvsf" style={{ width: 1600, position: "static" }}>
        {CARDS.map((c) => (
          <div key={c.id} data-card={c.id} className="tvsf-scene tvsf-result" style={{ position: "relative", inset: "auto", height: 860 }}>
            <Entry term={c.term} pack={c.pack} level={c.level} definition={c.definition} shown className={isWordy(c.definition[q.get("lang") === "en" ? "en" : "zh"] + c.funFact[q.get("lang") === "en" ? "en" : "zh"]) ? "is-wordy" : ""}>
              <p className="entry-fact">{c.funFact[q.get("lang") === "en" ? "en" : "zh"]}</p>
            </Entry>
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
                  <PartPage honest={honest} term={c.term} definition={c.definition} seeds={[0, 1].map((k) => ({ zh: c.bluffSeeds.zh[k], en: c.bluffSeeds.en[k] }))} round={i} seat={honest ? 0 : 1} />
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
      <PeekBook color={people[1].color} face={people[1].face(100)} title={people[1].name} sub="的词典" label="hold" hint="手机给 小雨，按住封面翻开看">
        <PartPage honest={q.get("r") === "honest"} term={card.term} definition={card.definition} seeds={card.bluffSeeds.zh.map((zh, i) => ({ zh, en: card.bluffSeeds.en[i] }))} round={0} seat={2} />
      </PeekBook>
    );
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
    <div className="screen" style={{ display: "grid", placeItems: "center", isolation: "isolate", minHeight: "100svh", padding: 16 }}>
      <Lab />
    </div>
  </StoreProvider>,
);
