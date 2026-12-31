import { Dices } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAccount } from "../account/AccountContext";
import { hush } from "../lib/audio/core";
import { sfx } from "../lib/sfx";
import { afterTap, Tick } from "../lib/tick";
import { navigate } from "../router";
import { freeColor, seedColor } from "../shared/looks";
import type { SeatView } from "../shared/protocol";
import { useStore } from "../store";
import { CodeBoxes } from "./CodeBoxes";
import { fetchInfo, newCode, savedName, saveName, setIntent, tablePid, type RoomInfo } from "./config";
import { first } from "./names";
import { useQuietDoor } from "./oneSound";
import { helloLook, nameIdea, savedLook } from "./table/look";
import { TablePage } from "./table/TablePage";
import "./sit.css";

/** While they look at the table from the door, who is there is asked again this often (and for this long). */
const LOOK_MS = 5_000;
const LOOKS = 24;

/**
 * Arriving by link or QR: the table with everyone already round it, a place kept for you with your
 * 团子 on it, your name if you like, one button to sit down.
 */
export function JoinScreen({ code, onJoin, onBack }: { code: string; onJoin: (name: string) => void; onBack: () => void }) {
  const { ui, lang } = useStore();
  const zh = lang === "zh";
  const { me } = useAccount();
  const [name, setName] = useState(() => savedName());
  const [idea, setIdea] = useState(() => nameIdea(lang));
  useEffect(() => {
    if (me && !name) setName(me.name.slice(0, 14));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.id]);
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const looks = useRef(0);

  useEffect(() => {
    const ctl = new AbortController();
    let id = 0;
    const look = () =>
      fetchInfo(code, ctl.signal).then(
        (i) => {
          setInfo(i);
          setFailed(false);
          if (i.exists && ++looks.current < LOOKS) id = window.setTimeout(look, LOOK_MS);
        },
        () => !ctl.signal.aborted && setFailed(true),
      );
    void look();
    return () => {
      ctl.abort();
      window.clearTimeout(id);
    };
  }, [code, round]);

  const gone = !!info && !info.exists;
  const full = !!info?.full;
  // (as quiet as the phones that sit there already, when their big screen has the sound)
  useQuietDoor(!gone);
  // (till the table has said whether there is one, as if there were)
  const tv = info ? !!info.screens : !failed;
  useEffect(() => {
    if (!tv) return;
    hush(true);
    return () => hush(false);
  }, [tv]);
  // everyone there as they look, and a place for me in the colour the table will give me
  const { seats, host } = useMemo(() => {
    const table = info?.table ?? [];
    const them: SeatView[] = table.map((s, i) => ({ id: `s${i}`, name: "", on: s.on, c: s.c, ...(s.h ? { h: s.h } : {}) }));
    const mine: SeatView = { id: "me", name: "", on: true, c: freeColor(table.map((s) => s.c), savedLook().c ?? seedColor(tablePid(code))), h: helloLook().h ?? undefined, ...(me ? { uid: me.id, fg: me.fg } : {}) };
    return { seats: info && !gone && !full ? [...them, mine] : them, host: table.length ? `s${table.findIndex((s) => s.host)}` : "me" };
  }, [info, gone, full, code, me?.id, me?.fg]);

  if (gone) return <NoTable code={code} onBack={onBack} />;
  const n = info?.online ?? 0;
  return (
    <TablePage
      code={code}
      onBack={onBack}
      seats={seats}
      host={host}
      ghost="me"
      you={name.trim() || idea}
      waiting={!info && !failed}
      title={full ? (zh ? "坐满了" : "This table is full") : !info ? (failed ? (zh ? "没连上" : "No connection") : zh ? "正在入座" : "Sitting down") : info.host ? (zh ? `${first(info.host)}的桌子` : `${info.host}'s table`) : zh ? "这桌等你来开" : "This table is yours to open"}
      line={
        failed && !info
          ? ui("errUnreachable")
          : !info
            ? " "
            : full
              ? ui("errFull")
              : !info.seated
                ? zh
                  ? "大屏幕已经开好了，你第一个坐下，就由你来主持"
                  : "The big screen is ready. Sit down first and you're the host"
                : info.game
                  ? zh
                    ? "他们已经玩上了，坐下就能加入"
                    : "They're already playing. Sit down and join in"
                  : zh
                    ? n > 1
                      ? `${n} 个人在等你`
                      : "就等你了"
                    : n > 1
                      ? `${n} people are waiting for you`
                      : "They're waiting for you"
      }
    >
      <form
        className="join-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (failed && !info) return setRound((r) => r + 1);
          if (!full) onJoin(name.trim() || idea);
        }}
      >
        {!full && !(failed && !info) && (
          <div className="field dress-name">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={zh ? `你的名字，或者就叫${idea}` : `Your name, or just ${idea}`} aria-label={ui("yourName")} maxLength={14} autoComplete="nickname" enterKeyHint="go" />
            {!name && (
              <button
                type="button"
                className="dress-dice"
                aria-label={zh ? "换一个名字" : "Another name"}
                onClick={() => {
                  sfx.pop();
                  setIdea((x) => nameIdea(lang, x));
                }}
              >
                <Dices size={20} aria-hidden="true" />
              </button>
            )}
          </div>
        )}
        {!full && (
          <button
            type="submit"
            className="btn btn-primary btn-lg btn-block"
            disabled={!info && !failed}
            onClick={(e) => {
              // (an iPhone's tick lies over the button and keeps the press from sending the form by itself)
              const form = e.currentTarget.form;
              if (!form?.requestSubmit) return;
              e.preventDefault();
              afterTap(() => form.requestSubmit());
            }}
          >
            {failed && !info ? ui("tryAgain") : zh ? "坐下" : "Sit down"}
            <Tick />
          </button>
        )}
        <button type="button" className="link-btn" onClick={() => navigate(`/tv/${code}`, true)}>
          {zh ? "只看不玩（投到电视上）" : "Just watch (mirror it to a TV)"}
        </button>
      </form>
    </TablePage>
  );
}

/** No such table (it broke up, or the code was mistyped): open one, or type the code again. */
export function NoTable({ code, onBack }: { code: string; onBack: () => void }) {
  const { lang, ui } = useStore();
  const zh = lang === "zh";
  const open = () => {
    const next = newCode();
    const name = savedName() || nameIdea(lang);
    saveName(name);
    setIntent({ code: next, create: true, name });
    navigate(`/t/${next}`, true);
  };
  return (
    <TablePage code={code} onBack={onBack} quiet title={zh ? "这张桌子没有人" : "Nobody at this table"} line={zh ? "散场了，或者桌号打错了一个字" : "It broke up, or the code is a letter off"}>
      <div className="join-card">
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={open}>
          {ui("openTable")}
        </button>
        <div className="sit-code">
          <h2 className="field-label">{zh ? "再输一次桌号" : "Type the code again"}</h2>
          <CodeBoxes label={zh ? "四位桌号" : "Four-letter table code"} onCode={(next) => navigate(`/t/${next}`, true)} />
        </div>
      </div>
    </TablePage>
  );
}
