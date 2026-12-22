import { Camera, ChevronRight } from "lucide-react";
import { useMemo, useState, type CSSProperties } from "react";
import { GAME_BY_ID, isGameId } from "../../games/registry";
import type { Lang } from "../../i18n";
import { sfx } from "../../lib/sfx";
import { clockOf } from "../../lib/time";
import { Art } from "../../ui/Art";
import { Button } from "../../ui/Button";
import { EmptyState } from "../../ui/EmptyState";
import { Sheet } from "../../ui/Sheet";
import type { HistoryRow } from "../History";
import type { SelfUser } from "../AccountContext";
import { Avatar } from "../Avatar";
import { Handover, useDrawn } from "./Handover";
import { company, howLong, nightName, nightsOf, type Night } from "./nights";
import type { There } from "./photo";

const gelOf = (id: string) => (isGameId(id) ? GAME_BY_ID[id].gel : "var(--gel-periwinkle)");
const nameOf = (id: string, zh: boolean) => (isGameId(id) ? (zh ? GAME_BY_ID[id].name.zh : GAME_BY_ID[id].name.en) : zh ? "一个已经下架的游戏" : "A game that's no longer here");
const drinksOf = (n: number, zh: boolean) => (zh ? `喝了 ${n} 次` : `${n} ${n === 1 ? "drink" : "drinks"}`);
const roundsOf = (n: number, zh: boolean) => (zh ? `${n} 局` : `${n} ${n === 1 ? "game" : "games"}`);

/** The games someone played, an evening to a card: the toys that were out, who was there, how long. A tap opens the whole evening. */
export function Nights({ rows, me, lang, first = 3, mine }: { rows: readonly HistoryRow[]; me: string; lang: Lang; /** how many show before the button */ first?: number; /** your own evenings: who else was there with an account, and a photo of everyone */ mine?: { me: SelfUser; with?: Record<string, string[]>; people?: Record<string, There> } }) {
  const zh = lang === "zh";
  const nights = useMemo(() => nightsOf(rows, me), [rows, me]);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Night | null>(null);
  const [shown, setShown] = useState<Night | null>(null);
  const list = all ? nights : nights.slice(0, first);
  return (
    <>
      <ul className="nights">
        {list.map((n) => (
          <li key={n.key}>
            <NightCard
              n={n}
              lang={lang}
              onOpen={() => {
                sfx.tap();
                setShown(n);
                setOpen(n);
              }}
            />
          </li>
        ))}
      </ul>
      {nights.length > list.length && (
        <Button tone="quiet" block onClick={() => (sfx.tap(), setAll(true))}>
          {zh ? `再往前 ${nights.length - list.length} 场` : `${nights.length - list.length} more before that`}
        </Button>
      )}
      {shown && <NightSheet n={shown} open={!!open} lang={lang} me={me} mine={mine?.me} crew={crewOf(shown, mine)} onClose={() => setOpen(null)} />}
    </>
  );
}

function NightCard({ n, lang, onOpen }: { n: Night; lang: Lang; onOpen: () => void }) {
  const zh = lang === "zh";
  const { date, when } = nightName(n, lang);
  const with_ = company(n, lang, 3);
  return (
    <button type="button" className="night" style={{ "--gel": gelOf(n.games[0].id) } as CSSProperties} onClick={onOpen}>
      <span className="night-top">
        <strong>{when}</strong>
        <small>{date}</small>
      </span>
      <span className="night-toys" aria-hidden="true">
        {n.games.slice(0, 3).map((g) => (
          <Art key={g.id} name={isGameId(g.id) ? g.id : "dice"} />
        ))}
      </span>
      <span className="night-say">
        <span className="night-who">{with_ || n.games.map((g) => nameOf(g.id, zh)).slice(0, 2).join(zh ? "、" : ", ")}</span>
        <small className="tabular">{[roundsOf(n.rows.length, zh), howLong(n, lang)].filter(Boolean).join(" · ")}</small>
      </span>
    </button>
  );
}

/** those with an account who were there that evening, whoever stayed longest first */
function crewOf(n: Night, mine?: { with?: Record<string, string[]>; people?: Record<string, There> }): There[] {
  const times = new Map<string, number>();
  for (const r of n.rows) for (const id of mine?.with?.[r.id] ?? []) times.set(id, (times.get(id) ?? 0) + 1);
  return [...times].sort((a, b) => b[1] - a[1]).flatMap(([id]) => mine?.people?.[id] ?? []);
}

/** One evening, game by game, and its group photo. */
function NightSheet({ n, open, lang, me, mine, crew, onClose }: { n: Night; open: boolean; lang: Lang; me: string; mine?: SelfUser; crew: There[]; onClose: () => void }) {
  const zh = lang === "zh";
  const [photo, setPhoto] = useState(false);
  const { date, when } = nightName(n, lang);
  const with_ = company(n, lang, 12);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      lang={lang}
      title={when}
      gel={gelOf(n.games[0].id)}
      footer={
        mine && (
          <Button block icon={Camera} onClick={() => (sfx.pop(), setPhoto(true))}>
            {crew.length || n.people.length ? (zh ? "拍张合照" : "Take a group photo") : zh ? "拍张留念" : "Take a photo"}
          </Button>
        )
      }
    >
      <p className="night-sum tabular">{[date, roundsOf(n.rows.length, zh), howLong(n, lang), n.drinks ? drinksOf(n.drinks, zh) : ""].filter(Boolean).join(" · ")}</p>
      {crew.length > 0 && (
        <ul className="night-crew">
          {crew.map((p) => (
            <li key={p.id}>
              <a href={`/u/${p.id}`} aria-label={p.name}>
                <Avatar uid={p.id} name={p.name} av={p.av} ac={p.ac} size={44} />
              </a>
            </li>
          ))}
        </ul>
      )}
      {with_ && <p className="night-with">{n.people.length ? (zh ? `和${/^[\w(]/.test(with_) ? " " : ""}${with_}` : `With ${with_}`) : with_}</p>}
      <ol className="night-list">
        {n.rows.map((r) => {
          const g = isGameId(r.game) ? GAME_BY_ID[r.game] : null;
          const names = r.players.filter((p) => p !== me);
          const row = (
            <>
              <span className="night-pic" style={{ "--gel": gelOf(r.game) } as CSSProperties} aria-hidden="true">
                {g && <Art name={g.id} />}
              </span>
              <span className="night-game">
                <strong>{nameOf(r.game, zh)}</strong>
                <small className="tabular">
                  {[clockOf(r.at - r.minutes * 60_000, lang), r.minutes ? (zh ? `${r.minutes} 分钟` : `${r.minutes} min`) : "", names.length ? (zh ? `${names.length + (names.length < r.players.length ? 1 : 0)} 人` : `${r.players.length} people`) : ""].filter(Boolean).join(" · ")}
                </small>
              </span>
              {r.drinks > 0 && <span className="night-drinks">{drinksOf(r.drinks, zh)}</span>}
              {g && <ChevronRight aria-hidden="true" />}
            </>
          );
          return <li key={r.id}>{g ? <a href={`/g/${g.slug}`}>{row}</a> : <span>{row}</span>}</li>;
        })}
      </ol>
      {mine && <PhotoSheet n={n} open={photo} me={mine} crew={crew} lang={lang} onClose={() => setPhoto(false)} />}
    </Sheet>
  );
}

/** 合照: everyone's toys on one stage (photo.ts). */
function PhotoSheet({ n, open, me, crew, lang, onClose }: { n: Night; open: boolean; me: SelfUser; crew: There[]; lang: Lang; onClose: () => void }) {
  const zh = lang === "zh";
  const key = [n.key, lang, me.av, me.ac, me.name, ...crew.map((p) => `${p.id}.${p.av}`)].join();
  const made = useDrawn(open, key, `changle-night-${n.key}.png`, async () => (await import("./photo")).drawPhoto(n, me, crew, lang));
  return (
    <Sheet open={open} onClose={onClose} lang={lang} title={crew.length || n.people.length ? (zh ? "合照" : "Group photo") : zh ? "留念" : "Photo"} gel={gelOf(n.games[0].id)}>
      {made === null ? (
        <EmptyState title={zh ? "这台手机画不出来" : "This phone couldn't draw it"} body={zh ? "换一台手机，或者截个屏。" : "Try another phone, or take a screenshot."} />
      ) : (
        <Handover made={made} what="night" lang={lang} wait={zh ? "正在叫大家站好……" : "Getting everyone in place…"} alt={zh ? `${nightName(n, lang).when}的合照` : `A group photo from ${nightName(n, lang).when}`} />
      )}
    </Sheet>
  );
}
