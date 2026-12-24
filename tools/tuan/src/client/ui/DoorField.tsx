// 门牌 (T111): where exactly, among a shop's own settings: a pickup point's, 定制's and 预约's. It stays behind a line that
// says what it's for until there's one: a stall or a shop with a door on the street has no use for it, and a home kitchen
// does. Only whoever's order, booking or piece the shop said yes to is ever told it (src/server/worker.ts, doorSaid).
import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { DOOR_MAX } from "../../engine/place";
import { t } from "../i18n";
import { IconPlus } from "./common";

export function DoorField({ door, onDoor, children }: { door: string; onDoor: (door: string) => void; /** what else there is to know, under it */ children?: ComponentChildren }) {
  const [open, setOpen] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  // (asked for: they're about to write it)
  useEffect(() => {
    if (open) field.current?.focus({ preventScroll: true });
  }, [open]);
  if (!open && !door)
    return (
      <button type="button" class="link-btn more-btn" onClick={() => setOpen(true)}>
        <IconPlus size={16} />
        {t("doorAdd")}
      </button>
    );
  return (
    <div class="field">
      <label class="field-label" for="door">
        {t("doorMine")}
      </label>
      <textarea id="door" name="door" ref={field} rows={2} maxLength={DOOR_MAX} autocomplete="off" placeholder={t("doorMineHint")} aria-describedby="door-line" value={door} onInput={(event) => onDoor(event.currentTarget.value)} />
      <p class="hint" id="door-line">
        {t("doorMineLine")}
      </p>
      {children}
    </div>
  );
}
