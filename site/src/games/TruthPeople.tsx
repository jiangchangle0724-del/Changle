import { Armchair, Plus, ShieldCheck, Undo2, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { Limit } from "../data/truthDare";
import type { Lang } from "../i18n";
import { haptic, sfx } from "../lib/sfx";
import { Button, Sheet } from "../ui";
import { Dumpling, type Wear } from "./TruthDumpling";
import { LimitPills, LimitsWhat } from "./TruthLimits";
import "./TruthDare.css";

const MOST = 15;
const NAME = 14;

/**
 * 这桌的人 (one phone): who is here tonight. Someone comes late or leaves early, a name is wrong, two
 * people swap chairs, one of them would rather skip some cards: all in one place, without leaving the
 * game. Whoever left can be taken back until the sheet closes.
 */
export function TruthPeople({
  open,
  onClose,
  lang,
  people,
  limits,
  onLimits,
  onAdd,
  onRemove,
  onRename,
  onArrange,
  later,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  /** as they sit, each in their color */
  people: { id: string; name: string; color: string; wear?: Wear }[];
  limits: Record<string, Limit[]>;
  onLimits: (id: string, list: Limit[]) => void;
  onAdd: (name: string) => void;
  onRemove: (ids: string[]) => void;
  onRename: (id: string, name: string) => void;
  onArrange: () => void;
  /** a card is up: the seats can wait until this round is over */
  later: boolean;
}) {
  const zh = lang === "zh";
  const [name, setName] = useState("");
  const [gone, setGone] = useState<string[]>([]);
  /** whose limits are unfolded */
  const [at, setAt] = useState<string | null>(null);
  const here = people.length - gone.length;
  const full = people.length >= MOST;

  const leave = () => {
    if (gone.length) onRemove(gone);
    setGone([]);
    setAt(null);
    setName("");
  };
  const close = () => {
    leave();
    onClose();
  };
  const add = (e: FormEvent) => {
    e.preventDefault();
    const who = name.trim();
    if (!who || full) return;
    onAdd(who);
    setName("");
    sfx.pop();
    haptic(8);
  };

  return (
    <Sheet open={open} onClose={close} lang={lang} title={zh ? `这桌的人（${here}）` : `At this table (${here})`}>
      <div className="td-people">
        <form className="people-add" onSubmit={add}>
          <label className="field">
            <input
              value={name}
              maxLength={NAME}
              enterKeyHint="done"
              autoComplete="off"
              disabled={full}
              aria-label={zh ? "新来的人叫什么" : "Name of someone new"}
              placeholder={full ? (zh ? `最多 ${MOST} 个人` : `${MOST} people at most`) : zh ? "又来了谁？" : "Who just came?"}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <Button type="submit" icon={Plus} disabled={!name.trim() || full}>
            {zh ? "加人" : "Add"}
          </Button>
        </form>

        <ul className="people-list">
          {people.map((p) => {
            const left = gone.includes(p.id);
            const on = limits[p.id] ?? [];
            const unfolded = at === p.id && !left;
            return (
              <li key={p.id} className="people-row" data-gone={left ? "" : undefined}>
                <div className="people-line">
                  <Dumpling color={p.color} wear={p.wear} face={left ? "away" : undefined} />
                  {left ? (
                    <span className="people-name">{zh ? `${p.name} 先走了` : `${p.name} has left`}</span>
                  ) : (
                    <input
                      className="people-name"
                      defaultValue={p.name}
                      maxLength={NAME}
                      autoComplete="off"
                      enterKeyHint="done"
                      aria-label={zh ? `${p.name} 的名字` : `${p.name}'s name`}
                      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                      onBlur={(e) => {
                        const to = e.currentTarget.value.trim();
                        if (!to) e.currentTarget.value = p.name;
                        else if (to !== p.name) onRename(p.id, to);
                      }}
                    />
                  )}
                  {left ? (
                    <Button tone="quiet" size="sm" icon={Undo2} onClick={() => setGone((g) => g.filter((id) => id !== p.id))}>
                      {zh ? "还在" : "Still here"}
                    </Button>
                  ) : (
                    <>
                      <button type="button" className="btn btn-quiet btn-sm people-limits" aria-expanded={unfolded} onClick={() => setAt(unfolded ? null : p.id)} aria-label={zh ? `${p.name} 的底线${on.length ? `（${on.length}）` : ""}` : `${p.name}'s limits${on.length ? ` (${on.length})` : ""}`}>
                        <ShieldCheck aria-hidden="true" />
                        <span>{zh ? "底线" : "Limits"}</span>
                        {on.length > 0 && <span className="own-badge">{on.length}</span>}
                      </button>
                      <Button tone="icon" icon={X} disabled={here <= 2} label={zh ? `${p.name} 先走了` : `${p.name} has left`} onClick={() => setGone((g) => [...g, p.id])} />
                    </>
                  )}
                </div>
                {unfolded && (
                  <div className="people-unfold">
                    <LimitPills lang={lang} on={on} onChange={(list) => onLimits(p.id, list)} />
                    <LimitsWhat lang={lang} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="people-seats">
          <p className="own-lead">{zh ? "手机放桌子中间，让小人坐到每个人真实的位置，瓶子就真的指着那个人。" : "Put the phone in the middle of the table and everyone in their real seat. Then the bottle points at the real person."}</p>
          <Button
            tone="quiet"
            block
            icon={Armchair}
            onClick={() => {
              leave();
              onArrange();
            }}
          >
            {later ? (zh ? "这轮完了就换座位" : "Change seats after this round") : zh ? "换座位" : "Change seats"}
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
