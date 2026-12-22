import { ChevronRight, Crown, UserRound } from "lucide-react";
import type { ReactNode } from "react";
import { useAccount } from "../account/AccountContext";
import type { Lang, T } from "../i18n";
import { Button } from "../ui";
import "./members-ai.css";

/*
 * What an AI does is the members' (Steve, 2026-12-22, docs/membership.md). Everyone else sees that it's
 * there, what it does, and the way in; whatever is free carries on beside it. Both open /member beside
 * the page they are on, so nobody loses their table to a look at the prices.
 */
const DOOR = { href: "/member", target: "_blank", rel: "noopener" } as const;

/** In place of an AI feature's own form: its name, what it does, the way to membership, and signing in for a member who isn't on this phone yet. */
export function MembersAi({ lang, title, line }: { lang: Lang; title: T; line: T }) {
  const zh = lang === "zh";
  const { me, openSignIn } = useAccount();
  return (
    <section className="members-ai">
      <span className="members-ai-crown" aria-hidden="true">
        <Crown />
      </span>
      <h3>{title[lang]}</h3>
      <p>{line[lang]}</p>
      <a className="members-ai-go" {...DOOR}>
        {zh ? "看看会员" : "See membership"}
        <ChevronRight aria-hidden="true" />
      </a>
      {!me && (
        <Button tone="quiet" size="sm" icon={UserRound} onClick={() => openSignIn()}>
          {zh ? "我是会员，登录" : "I'm a member: sign in"}
        </Button>
      )}
    </section>
  );
}

/** The same in one line, where an AI feature is a small thing on a page about something else. */
export function MembersAiLine({ children }: { children: ReactNode }) {
  return (
    <a className="members-ai-line" {...DOOR}>
      <Crown aria-hidden="true" />
      <span>{children}</span>
      <ChevronRight aria-hidden="true" />
    </a>
  );
}
