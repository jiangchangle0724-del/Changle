import { MailX, UserX } from "lucide-react";
import { useEffect, useState } from "react";
import { TopBar } from "../components/TopBar";
import { api, ApiError } from "../lib/api";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { EmptyState } from "../ui/EmptyState";

/** what the page cancels, and what it says (Chinese, English) */
const WORDS = {
  email: {
    path: "/email/cancel",
    icon: MailX,
    title: ["取消换邮箱", "Cancel the email change"],
    // (the day is in the mail: the page can't say how long is left)
    ask: [
      "有人要把你的 changle 账号的登录邮箱换掉。不是你本人的话，点下面取消。",
      "Someone asked to move your changle account to another email. If it wasn't you, cancel it here.",
    ],
    button: ["取消这次换邮箱", "Cancel this change"],
    done: ["取消了，账号的邮箱没变", "Cancelled. The account's email stays as it is"],
    bad: ["可能已经取消过、3 天已经过了，或者链接没复制全。", "It may have been used already, the 3 days may be up, or the link was cut short."],
  },
  delete: {
    path: "/delete/cancel",
    icon: UserX,
    title: ["取消删号", "Cancel the deletion"],
    ask: [
      "有人要删除你的 changle 账号，心里有数里的记录也会一起清空。不是你本人的话，点下面取消。",
      "Someone asked to delete your changle account and its MoneyLens records. If it wasn't you, cancel it here.",
    ],
    button: ["取消删除", "Cancel the deletion"],
    done: ["取消了，账号还在", "Cancelled. The account stays"],
    bad: ["可能已经取消过、7 天已经过了，或者链接没复制全。", "It may have been used already, the 7 days may be up, or the link was cut short."],
  },
} as const;

/**
 * /me/email-cancel#<link> and /me/delete-cancel#<link>: from the mail to an account's address when
 * someone asked to move the account to another address saying this one gets no mail (the change
 * waits 3 days, worker/emailChange.ts), or to delete an account that has used MoneyLens (it waits
 * 7 days, worker/deleteWait.ts). One button cancels it, signed in or not. The link is a key: read
 * once, then taken off the address bar.
 */
export function EmailCancelPage({ onBack, what = "email" }: { onBack(): void; what?: "email" | "delete" }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const w = WORDS[what];
  const say = (t: readonly [string, string]) => t[zh ? 0 : 1];
  const [token] = useState(() => window.location.hash.slice(1));
  const [state, setState] = useState<"ask" | "done" | "bad" | "failed" | "slow">(token ? "ask" : "bad");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  const cancel = async () => {
    setBusy(true);
    try {
      await api(w.path, { method: "POST", body: { token } });
      setState("done");
    } catch (e) {
      setState(e instanceof ApiError && e.code === "link" ? "bad" : e instanceof ApiError && e.code === "slow-down" ? "slow" : "failed");
    } finally {
      setBusy(false);
    }
  };

  const Icon = w.icon;
  return (
    <div className="screen me">
      <TopBar onBack={onBack} />
      {state === "ask" && (
        <div className="empty me-out">
          <Icon size={40} aria-hidden />
          <p className="me-out-title">{say(w.title)}</p>
          <p>{say(w.ask)}</p>
          <Button tone="danger" busy={busy} onClick={() => void cancel()}>
            {say(w.button)}
          </Button>
        </div>
      )}
      {state === "done" && (
        <EmptyState
          icon={Icon}
          title={say(w.done)}
          body={zh ? "不是你本人的话，可能有人用过你登录着的手机：到「我的」最下面的「账号与安全」里点「退出其他手机」。" : 'If it wasn\'t you, someone may have used a phone you\'re signed in on: open Me, tap "Account and security" near the bottom, and sign out your other phones.'}
        />
      )}
      {state === "bad" && <EmptyState tone="error" title={zh ? "这个链接用不了" : "This link doesn't work"} body={say(w.bad)} />}
      {state === "slow" && (
        <EmptyState
          tone="error"
          title={zh ? "这个网络试得太多了" : "Too many tries from this network"}
          body={zh ? "过一个小时再点一次，或者换个网络（比如关掉 Wi-Fi 用手机流量）。" : "Try again in an hour, or from another network (say, mobile data instead of Wi-Fi)."}
          action={{ label: zh ? "再试一次" : "Try again", onClick: () => void cancel() }}
        />
      )}
      {state === "failed" && (
        <EmptyState tone="error" title={zh ? "没连上，检查一下网络" : "Couldn't connect. Check your connection"} action={{ label: zh ? "再试一次" : "Try again", onClick: () => void cancel() }} />
      )}
    </div>
  );
}
