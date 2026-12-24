// What to do next, as a row to tap (今天's first steps, Today.tsx; what a first save opens, Opened.tsx): what it is, a
// line of what comes of it, and where it goes. `copy`: a link to send on, which a tap copies.
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { copyText } from "../api";
import { t, type Key } from "../i18n";
import { IconCheck, IconNext } from "./common";
import { IconLink } from "./icons-my";

export interface NextStep {
  name: Key;
  line: Key;
  /** (a link to copy has its own) */
  icon?: ComponentChildren;
  href?: string;
  onClick?: () => void;
  /** what it opens is on its way (soon.ts) */
  busy?: boolean;
  copy?: string;
}

/** `next`: the one to do first, with a line around it. */
export function Step({ step: { icon, name, line, href, onClick, busy, copy }, next = false }: { step: NextStep; next?: boolean }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  const inside = (
    <>
      <span class="setup-icon" data-new={copied ? "" : undefined} aria-hidden="true">
        {copied ? <IconCheck size={18} /> : copy ? <IconLink /> : icon}
      </span>
      <span class="setup-words">
        <strong aria-live="polite">{t(copied ? "copied" : name)}</strong>
        <span class="hint">{t(line)}</span>
      </span>
      {!copy && <IconNext size={16} />}
    </>
  );
  const first = next ? "" : undefined;
  return href ? (
    <a class="setup-step" data-next={first} href={href}>
      {inside}
    </a>
  ) : (
    <button type="button" class="setup-step" data-next={first} aria-busy={busy ? "true" : undefined} onClick={copy ? () => void copyText(copy).then(setCopied) : onClick}>
      {inside}
    </button>
  );
}
