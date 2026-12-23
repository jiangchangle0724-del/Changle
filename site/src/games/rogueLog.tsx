/**
 * 流氓十三张's 牌谱 (Steve, 11-26, after the open-source Kings Cup apps that count the cards; made over
 * Dec 22): a sheet off the pile with what is still in the deck, a picture for every rank and a lamp for
 * each of its cards, and the cards turned so far, newest first, each with whoever drew it and whoever
 * it landed on. The one phone keeps its own log (games/Rogue13.tsx); online it is the room's
 * (shared/engine/games/rogue.ts).
 *
 * When the deck has run out the same sheet opens by itself as the deck's recap: the king in the crown,
 * a title for everyone at the table (rogueTitles.ts), the picture to send round (rogueReport.ts), and
 * the button that deals the next deck for whoever may.
 */
import { ArrowRight, Image as ImageIcon, Share2 } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { AV_COLORS } from "../account/Avatar";
import { RANKS, ruleFor, ruleWords, type Rank, type Suit } from "../data/rogue13";
import { haptic } from "../lib/sfx";
import { usePenaltyText, useStore } from "../store";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { GAME_BY_ID } from "./registry";
import { RANK_COLOR, ROGUE_ART, seatArt, type Mood } from "./rogueArt";
import { CardFace, useHouse } from "./rogueCards";
import { Mug } from "./rogueTable";
import { awardsOf, type Award } from "./rogueTitles";
import { loadReport } from "./rogueWarm";
import "../styles/rogue-sheets.css";

/** One card of the deck as it was played: who drew it (a name, or a seat online), who its own penalty landed on. */
export type LogLine = { rank: Rank; suit: Suit; by: string; hit: string[] };

/** The 剩牌 of a deck: how many of each rank are still in it, in RANKS order. */
export function stockOf(ranks: Iterable<Rank>) {
  const n = RANKS.map(() => 0);
  for (const r of ranks) n[RANKS.indexOf(r)] += 1;
  return n;
}

/** Somebody at the table: as the log knows them, their name, their 团子's colour, how often it landed on them this deck. */
export type Person = { id: string; name: string; color: number; n: number };

/** How somebody looks after this many. */
export const faceAfter = (n: number, sober: boolean): Mood => (sober ? "idle" : n >= 8 ? "drunk" : n >= 4 ? "tipsy" : "idle");

export function RogueLog({
  open,
  onClose,
  stock,
  per,
  log,
  people,
  recap = false,
  onShuffle,
  recapExtra,
  deck = 1,
}: {
  open: boolean;
  onClose: () => void;
  /** in RANKS order; empty when the table doesn't say (an older room) */
  stock: number[];
  /** how many of each rank this deck began with */
  per: number;
  /** oldest first, as the table keeps it */
  log: LogLine[];
  /** everyone at the table, in the order they sit */
  people: Person[];
  /** the deck has run out: this is its recap */
  recap?: boolean;
  /** the deck has run out and this phone may deal the next: the footer's button does */
  onShuffle?: () => void;
  /** a line under the recap (the shake-to-shuffle hint) */
  recapExtra?: ReactNode;
  /** which deck of the night this is, from 1 (the 战报 says) */
  deck?: number;
}) {
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  const custom = usePenaltyText().isCustom;
  const house = useHouse();
  const left = stock.reduce((a, b) => a + b, 0);
  const pays = custom ? (zh ? "受罚" : "pays") : zh ? "喝" : "drinks";
  const find = (id: string) => people.find((p) => p.id === id);
  // (names may come and go online: whoever has left is still in the log, by name if it has one)
  const awards = useMemo(() => (recap ? awardsOf(people.map((p) => p.id), log, (id) => find(id)?.n ?? 0, house, custom) : new Map<string, Award>()), [recap, people, log, house, custom]); // eslint-disable-line react-hooks/exhaustive-deps

  // the 战报 (rogueReport.ts): drawn when asked, shown in this sheet in place of the log, shared from there
  const [report, setReport] = useState<{ url: string; blob: Blob } | null>(null);
  const [drawing, setDrawing] = useState(false);
  useEffect(() => {
    if (!open && report) {
      URL.revokeObjectURL(report.url);
      setReport(null);
    }
  }, [open, report]);
  const makeReport = async () => {
    if (!recap || drawing) return;
    haptic(10);
    setDrawing(true);
    try {
      const { renderReport } = await loadReport();
      const blob = await renderReport({ lang, people, awards, deck, custom });
      setReport({ url: URL.createObjectURL(blob), blob });
    } catch {
      /* no canvas, no picture: the sheet stays as it was */
    } finally {
      setDrawing(false);
    }
  };
  const shareReport = async () => {
    if (!report) return;
    haptic(10);
    const { sharePicture } = await loadReport();
    await sharePicture(report.blob, `changle-rogue-${deck}`, lang);
  };
  const closeReport = () => {
    if (report) URL.revokeObjectURL(report.url);
    setReport(null);
  };
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      gel={GAME_BY_ID.rogue.gel}
      title={report ? (zh ? "战报" : "The tally") : recap ? (zh ? "这副牌打完了" : "That's the deck") : zh ? "牌谱" : "Card log"}
      footer={
        report ? (
          <div className="rgo-foot">
            <Button tone="quiet" onClick={closeReport}>
              {zh ? "返回" : "Back"}
            </Button>
            <Button tone="primary" block icon={Share2} onClick={() => void shareReport()}>
              {zh ? "分享或保存" : "Share or save"}
            </Button>
          </div>
        ) : recap ? (
          <div className="rgo-foot">
            <Button tone="quiet" icon={ImageIcon} onClick={() => void makeReport()} disabled={drawing}>
              {drawing ? (zh ? "正在画" : "Drawing") : zh ? "战报" : "Share"}
            </Button>
            {onShuffle ? (
              <Button
                tone="primary"
                block
                onClick={() => {
                  onClose();
                  onShuffle();
                }}
              >
                {zh ? "洗牌，下一副" : "Shuffle, next deck"}
              </Button>
            ) : (
              <Button tone="primary" block onClick={onClose}>
                {zh ? "知道了" : "Got it"}
              </Button>
            )}
          </div>
        ) : undefined
      }
    >
      {report ? (
        <figure className="rgo-report">
          <img src={report.url} alt={zh ? "这副牌的战报" : "This deck's tally"} />
          <figcaption>{zh ? "长按也能存图" : "Long-press the picture to save it too"}</figcaption>
        </figure>
      ) : (
        recap && <Podium people={people} awards={awards} custom={custom} extra={recapExtra} />
      )}
      {stock.length > 0 && !recap && !report && (
        <section aria-labelledby="rgo-stock-h">
          <h3 id="rgo-stock-h" className="rgs-h">
            {zh ? `牌堆里还剩 ${left} 张` : `${left} still in the deck`}
          </h3>
          <ul className="rgo-stock">
            {RANKS.map((rank, i) => {
              const n = stock[i] ?? 0;
              return (
                <li key={rank} className={n === 0 ? "is-out" : ""} style={{ "--rc": RANK_COLOR[rank] } as CSSProperties} aria-label={zh ? `${rank} 还剩 ${n} 张` : `${rank}: ${n} left`}>
                  <CardFace rank={rank} lang={lang} custom={custom} small />
                  <span className="rgo-lamps" aria-hidden="true">
                    {Array.from({ length: per }, (_, k) => (
                      <i key={k} className={k < n ? "is-on" : ""} />
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {!report && (
        <section aria-labelledby="rgo-played-h">
          <h3 id="rgo-played-h" className="rgs-h">
            {zh ? `翻过的牌，${log.length} 张` : `Played: ${log.length}`}
          </h3>
          {log.length === 0 ? (
            <p className="rgo-none">{zh ? "这副牌还没翻过一张" : "Nothing turned from this deck yet"}</p>
          ) : (
            <ol className="rgo-list" reversed>
              {[...log].reverse().map((line, k) => {
                const all = people.length > 2 && line.hit.length >= people.length;
                return (
                  <li key={`${log.length - k}-${line.rank}${line.suit}`}>
                    <span className="rgo-mini">
                      <CardFace rank={line.rank} suit={line.suit} lang={lang} custom={custom} small />
                    </span>
                    <strong>{tr(ruleWords(ruleFor(line.rank, house), custom).title)}</strong>
                    <span className="rgo-who">
                      <Face person={find(line.by)} name={line.by} />
                      {line.hit.length > 0 && (
                        <>
                          <ArrowRight size={15} strokeWidth={2.6} role="img" aria-label={pays} />
                          {all ? <b>{zh ? "全场" : "Everyone"}</b> : line.hit.map((id) => <Face key={id} person={find(id)} name={id} drinks={!custom} />)}
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      )}
    </Sheet>
  );
}

/** Somebody in a line: their 团子 and their name. */
function Face({ person, name, drinks = false }: { person?: Person; name: string; drinks?: boolean }) {
  return (
    <span className="rgo-face" style={person && ({ "--tc": AV_COLORS[person.color] } as CSSProperties)}>
      {person && <img src={seatArt(person.color, drinks ? "drink" : "idle")} alt="" draggable={false} />}
      {person?.name ?? name}
    </span>
  );
}

/** The end of a deck: whoever it landed on most, in the crown, and a title for each of the others. */
export function Podium({ people, awards, custom, extra }: { people: Person[]; awards: Map<string, Award>; custom: boolean; extra?: ReactNode }) {
  const { lang, tr } = useStore();
  const zh = lang === "zh";
  const sorted = [...people].sort((a, b) => b.n - a.n);
  const top = sorted[0]?.n ?? 0;
  const kings = top > 0 ? sorted.filter((p) => p.n === top) : [];
  const rest = kings.length && kings.length < 5 ? sorted.filter((p) => p.n !== top) : kings.length ? sorted.slice(4) : sorted;
  return (
    <section className="rgw" aria-label={zh ? "这副牌的结果" : "How the deck went"}>
      {kings.length ? (
        <>
        <div className="rgw-kings" data-n={Math.min(4, kings.length)}>
          {kings.slice(0, 4).map((p, i) => (
            <div key={p.id} className="rgw-king" style={{ "--tc": AV_COLORS[p.color], "--k": i } as CSSProperties}>
              <i className="rgw-rays" />
              <span className="rgw-body">
                <img src={seatArt(p.color, custom ? "wow" : "drunk")} alt="" draggable={false} />
                <img className="rgw-crown" src={`${ROGUE_ART}/crown.webp`} alt="" draggable={false} />
              </span>
              <b>{p.name}</b>
            </div>
          ))}
        </div>
          <p className="rgw-title">
            {tr(awards.get(kings[0].id)?.title ?? { zh: "酒王", en: "King" })}
            <span className="tabular">
              {!custom && <Mug />}
              {zh ? `${top} 次` : `×${top}`}
            </span>
          </p>
        </>
      ) : (
        <p className="rgw-title is-none">{zh ? "这副牌谁也没中" : "It landed on nobody"}</p>
      )}
      {rest.length > 0 && (
        <ul className="rgw-list">
          {rest.map((p, i) => {
            const a = awards.get(p.id);
            return (
              <li key={p.id} style={{ "--tc": AV_COLORS[p.color], "--k": i } as CSSProperties}>
                <img src={seatArt(p.color, p.n === 0 ? "cheer" : faceAfter(p.n, custom))} alt="" draggable={false} />
                <span>
                  <strong>{p.name}</strong>
                  {a && (
                    <span className="rgw-award">
                      {tr(a.title)}
                      {a.why && a.why.zh !== `${p.n} 次` && <small>{tr(a.why)}</small>}
                    </span>
                  )}
                </span>
                <em className="tabular" aria-label={zh ? `${p.n} 次` : `${p.n} times`}>
                  {!custom && p.n > 0 && <Mug />}
                  {p.n}
                </em>
              </li>
            );
          })}
        </ul>
      )}
      {extra}
    </section>
  );
}
