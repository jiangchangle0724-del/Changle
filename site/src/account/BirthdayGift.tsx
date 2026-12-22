import { CalendarHeart } from "lucide-react";
import { useState } from "react";
import { api } from "../lib/api";
import { sfx } from "../lib/sfx";
import { useStore } from "../store";
import { Art } from "../ui/Art";
import { Button } from "../ui/Button";
import { useToast } from "../ui/Toast";
import { useAccount, type SelfUser } from "./AccountContext";

/** On your page in your birthday month: a month's membership to take (once a year), or why it's next year's. */
export function BirthdayGift({ me }: { me: SelfUser }) {
  const { setMe } = useAccount();
  const { lang } = useStore();
  const zh = lang === "zh";
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  if (me.birthdayGift !== "ready" && me.birthdayGift !== "wait") return null;
  const take = async () => {
    setBusy(true);
    try {
      setMe((await api<{ user: SelfUser }>("/me/birthday", { body: {} })).user);
      sfx.win();
      toast(zh ? "生日快乐！会员开好了，用一个月" : "Happy birthday! You're a member for a month", { tone: "success" });
    } catch {
      toast(zh ? "没领成，再试一次" : "That didn't go through. Try again", { tone: "danger" });
    } finally {
      setBusy(false);
    }
  };
  const ready = me.birthdayGift === "ready";
  return (
    <section className="me-birthday">
      <Art name="cake" />
      <div>
        <strong>{zh ? `${me.name}，生日月快乐！` : `Happy birthday month, ${me.name}!`}</strong>
        <p>{ready ? (zh ? "送你一个月会员，AI 随便用。" : "A month's membership, on us. All the AI you like.") : zh ? "生日是最近才填的，明年这个月送你一个月会员。" : "You told us only lately, so the free month comes next year."}</p>
      </div>
      {ready && (
        <Button size="sm" icon={CalendarHeart} busy={busy} onClick={() => void take()}>
          {zh ? "收下" : "Take it"}
        </Button>
      )}
    </section>
  );
}
