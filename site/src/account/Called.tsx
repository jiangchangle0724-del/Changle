import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GAME_BY_ID, isGameId } from "../games/registry";
import type { Lang } from "../i18n";
import { haptic, sfx } from "../lib/sfx";
import { fetchInfo, setIntent, type RoomInfo } from "../online/config";
import { goToTable, loadRoom } from "../online/door";
import { tableIn } from "../shared/calls";
import { useStore } from "../store";
import { useAccount, type PublicUser, type Ring } from "./AccountContext";
import { Avatar } from "./Avatar";
import "../styles/called.css";

/** how long it stays, unless it's tapped */
const STAYS = 25_000;

/** what's going on at a table, in a few words; "" when nobody is there any more */
export function tableNow(info: RoomInfo | null, lang: Lang) {
  const n = info?.exists ? info.online : 0;
  if (!info || !n) return "";
  const game = info.game && isGameId(info.game) ? GAME_BY_ID[info.game].name[lang] : "";
  if (lang === "zh") return game ? `${n} 个人在玩${game}` : `${n} 个人在桌上`;
  return game ? `${n} playing ${game}` : n === 1 ? "1 person at the table" : `${n} people at the table`;
}

/** Sits down at a friend's table under the account's own name: they were asked over, so the door doesn't ask again. */
export function sitAt(code: string, name: string) {
  setIntent({ code, create: false, name });
  void goToTable(code);
}

/** A friend calls you over to their table (`ring`: App.tsx): on whatever page is open, for a while. Anything else can go on under it. */
export function Called({ ring }: { ring: Ring }) {
  const { me } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const [call, setCall] = useState<{ who: PublicUser; code: string; n: number } | null>(null);
  const [info, setInfo] = useState<RoomInfo | null>(null);
  /** tables you said no to: asked again there, it stays quiet (the message is in the chat all the same) */
  const no = useRef(new Set<string>());
  useEffect(() => {
    const { who, msg } = ring;
    const code = tableIn(msg.body);
    // (at that table already, or in the chat with them, where the call is a card of its own)
    if (!who || !code || no.current.has(code) || [`/t/${code}`, `/chat/${who.id}`].includes(window.location.pathname)) return;
    setInfo(null);
    setCall((c) => ({ who, code, n: (c?.n ?? 0) + 1 }));
    sfx.pop();
    haptic([14, 60, 14]);
    fetchInfo(code).then(setInfo, () => {});
    // (the table's own files, so sitting down takes no time)
    loadRoom().catch(() => {});
  }, [ring]);
  useEffect(() => {
    if (!call) return;
    const t = window.setTimeout(() => setCall(null), STAYS);
    return () => window.clearTimeout(t);
  }, [call?.n]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!call) return null;
  const { who, code } = call;
  return (
    <div className="called" role="alert" key={call.n}>
      <Avatar uid={who.id} name={who.name} av={who.av} ac={who.ac} size={48} frame={who.frame} />
      <p>
        <strong>{zh ? `${who.name} 叫你去坐` : `${who.name} calls you over`}</strong>
        <small>{[zh ? `${code} 桌` : `Table ${code}`, tableNow(info, lang)].filter(Boolean).join(" · ")}</small>
      </p>
      <button
        type="button"
        className="called-go"
        onClick={() => {
          setCall(null);
          sitAt(code, me?.name ?? "");
        }}
      >
        {zh ? "去坐" : "Sit down"}
      </button>
      <button
        type="button"
        className="called-no"
        aria-label={zh ? "这次不去" : "Not this time"}
        onClick={() => {
          no.current.add(code);
          setCall(null);
        }}
      >
        <X aria-hidden="true" />
      </button>
    </div>
  );
}
