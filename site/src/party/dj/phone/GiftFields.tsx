/**
 * 点给谁 (Steve on Dec 2: "点歌时写一句话、点给谁…再加一个生日模式"), a sheet of its own since Dec 21: for a
 * song already on the 歌单, who it's for (a tap on someone at the table, or a name), a line (ready ones
 * or their own), and 🎂, a birthday song (cake and confetti on the TV, every phone lit).
 */
import { Cake, Gift as GiftIcon } from "lucide-react";
import { useState } from "react";
import { SeatFace } from "../../../online/People";
import { useRoom } from "../../../online/RoomContext";
import { GIFT } from "../../../shared/dj/types";
import type { ReqView } from "../../../shared/protocol";
import { useStore } from "../../../store";
import { Button } from "../../../ui/Button";
import { Sheet } from "../../../ui/Sheet";
import { haptic } from "../../../lib/sfx";
import type { G } from "./ask";

const READY: { zh: string; en: string }[] = [
  { zh: "这首送给你", en: "This one's for you" },
  { zh: "生日快乐！", en: "Happy birthday!" },
  { zh: "干杯！", en: "Cheers!" },
  { zh: "一起嗨起来！", en: "Let's go!" },
  { zh: "我爱你们", en: "Love you all" },
];

export function GiftSheet({ r, g, zh, gel, close }: { r: ReqView | null; g: G; zh: boolean; gel?: string; close: () => void }) {
  const { lang } = useStore();
  return (
    <Sheet open={!!r} onClose={close} lang={lang} title={zh ? "点给谁" : "Dedicate it"} gel={gel}>
      {r && <GiftForm key={r.id} r={r} g={g} zh={zh} close={close} />}
    </Sheet>
  );
}

function GiftForm({ r, g, zh, close }: { r: ReqView; g: G; zh: boolean; close: () => void }) {
  const { room, me } = useRoom();
  const [to, setTo] = useState(r.to ?? "");
  const [note, setNote] = useState(r.note ?? "");
  const [bday, setBday] = useState(!!r.bday);
  const others = (room?.seats ?? []).filter((s) => s.id !== me);
  return (
    <form
      className="djr-gift"
      onSubmit={(e) => {
        e.preventDefault();
        haptic(15);
        g("dress", { id: r.id, to: to.trim(), note: note.trim(), bday });
        close();
      }}
    >
      {others.length > 0 && (
        <div className="djr-gift-who" role="group" aria-label={zh ? "桌上的人" : "People here"}>
          {others.map((s) => (
            <button key={s.id} type="button" aria-pressed={to === s.name} onClick={() => setTo(to === s.name ? "" : s.name)}>
              <SeatFace seat={s} size={48} />
              <span>{s.name}</span>
            </button>
          ))}
        </div>
      )}
      <input className="djr-field" type="text" value={to} maxLength={GIFT.to} placeholder={zh ? "或者写个名字" : "Or write a name"} aria-label={zh ? "点给谁" : "Who it's for"} autoComplete="off" enterKeyHint="next" onChange={(e) => setTo(e.target.value)} />
      <input className="djr-field" type="text" value={note} maxLength={GIFT.note} placeholder={zh ? "说一句，电视上大字显示" : "A line, big on the TV"} aria-label={zh ? "说一句" : "A line to them"} autoComplete="off" enterKeyHint="done" onChange={(e) => setNote(e.target.value)} />
      <div className="djr-chips" role="group" aria-label={zh ? "现成的话" : "Ready lines"}>
        {READY.map((x) => {
          const line = zh ? x.zh : x.en;
          return (
            <button key={x.en} type="button" className="djr-chip" aria-pressed={note === line} onClick={() => setNote(note === line ? "" : line)}>
              {line}
            </button>
          );
        })}
      </div>
      <button type="button" role="switch" aria-checked={bday} className="djr-switch" onClick={() => setBday(!bday)}>
        <Cake size={22} aria-hidden="true" />
        <span>
          {zh ? "这是生日歌" : "It's a birthday song"}
          <small>{zh ? "电视上出蛋糕和彩纸，每台手机都亮" : "Cake and confetti on the TV, every phone lights up"}</small>
        </span>
        <i aria-hidden="true" />
      </button>
      <Button type="submit" tone="primary" size="lg" block icon={GiftIcon}>
        {zh ? "就这样" : "Done"}
      </Button>
    </form>
  );
}
