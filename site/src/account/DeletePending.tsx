import { UserX } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";
import type { SelfUser } from "./AccountContext";

/** a waiting deletion's day, as the page says it */
function day(at: number, zh: boolean) {
  return new Intl.DateTimeFormat(zh ? "zh-CN" : "en-CA", { month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(at);
}

/**
 * A deletion waiting its 7 days (an account that has used MoneyLens, worker/deleteWait.ts): when,
 * and a button that cancels it. At the top of /me on every phone signed in to the account (they're
 * told when one is asked or cancelled), so whoever holds the account sees one they didn't ask for.
 */
export function DeletePending({ me, onChanged }: { me: SelfUser; onChanged(u: SelfUser): void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const pending = me.deletePending;
  if (!pending) return null;
  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await api<{ user: SelfUser }>("/me/delete/cancel", { method: "POST", body: {} });
      onChanged(r.user);
      toast(zh ? "取消了，账号不删了" : "Cancelled. Your account stays", { tone: "success" });
    } catch {
      toast(zh ? "没取消成，再试一次" : "That didn't cancel. Try again", { tone: "danger" });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="delete-pending" role="status">
      <UserX size={20} aria-hidden />
      <p>
        {zh
          ? `这个账号会在 ${day(pending.at, zh)}删除，心里有数里的记录也一起清空。不是你要删的，马上取消。`
          : `This account will be deleted on ${day(pending.at, zh)}, with its MoneyLens records. If you didn't ask for it, cancel now.`}
      </p>
      <Button size="sm" busy={busy} onClick={() => void cancel()}>
        {zh ? "取消删除" : "Cancel the deletion"}
      </Button>
    </div>
  );
}
