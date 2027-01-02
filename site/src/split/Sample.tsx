/**
 * 示例账本, on the screen (Steve, 2027-01-02: 做出来三个示例账单供玩家编辑，并且也做一个手势引导教玩家怎么用; sample.ts has what is in
 * them). LessonCard: the way into the lesson. Practice: the three examples, with it, on the first page; at the foot of 怎么用
 * without it (it stands with the three steps there). SamplePage: one, open: the page of any ledger (LedgerPage.tsx), where
 * everything works but what needs a server. Band: over it, that it is an example, 重新来过, and the way to a ledger of one's
 * own. NeedsOwn: what somebody tapped that an example can't do.
 */
import { ChevronRight, Plus, Pointer, RotateCcw } from "lucide-react";
import { useEffect, useMemo } from "react";
import type { Lang } from "../i18n";
import { useStore } from "../store";
import { Button } from "../ui/Button";
import { Sheet } from "../ui/Sheet";
import { useToast } from "../ui/Toast";
import { LedgerPage } from "./LedgerPage";
import { LedgerCard } from "./Ledgers";
import { inLesson, startLesson } from "./lesson";
import { count } from "./newcomers";
import { type SampleId, SAMPLES } from "./sample";
import { useStartLater } from "./Start";
import { exampleTouched, heldOf, meOf, readyExample, resetExample, useSaved } from "./store";
import { say, type Word } from "./words";

/** The page of one of them. Nobody's ledger: it is made as it is opened, and kept once it is changed. */
export function SamplePage({ id }: { id: SampleId }) {
  const { lang } = useStore();
  useMemo(() => readyExample(id, lang), [id, lang]);
  // (the lesson is given on one of them too, and has counts of its own)
  useEffect(() => {
    if (!inLesson()) count("open", "split-try");
  }, [id]);
  return <LedgerPage id={id} />;
}

/** 跟着手指学一遍. */
export function LessonCard({ lang }: { lang: Lang }) {
  return (
    <button
      type="button"
      className="split-lesson-card"
      onClick={() => {
        count("open", "split-lesson");
        startLesson();
      }}
    >
      <span className="split-lesson-hand" aria-hidden="true">
        <Pointer />
      </span>
      <span>
        <strong>{say(lang, "lesson")}</strong>
        <span>{say(lang, "lessonBody")}</span>
      </span>
      <ChevronRight aria-hidden="true" />
    </button>
  );
}

/** The three, as the cards of any ledger. */
export function Practice({ lang, lesson }: { lang: Lang; lesson?: boolean }) {
  return (
    <section className="split-practice" aria-labelledby="split-practice">
      <h2 id="split-practice">{say(lang, "practice")}</h2>
      {lesson && <LessonCard lang={lang} />}
      <p className="split-note">{say(lang, "practiceBody")}</p>
      <ul className="split-ledgers is-examples">
        {SAMPLES.map((id) => (
          <li key={id}>
            <ExampleCard id={id} lang={lang} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function ExampleCard({ id, lang }: { id: SampleId; lang: Lang }) {
  const ledger = useMemo(() => readyExample(id, lang), [id, lang]);
  // (drawn again when it changes: another tab, or 重新来过)
  const now = useSaved(id);
  const held = heldOf(id);
  return held && <LedgerCard ledger={now.ledgers[0] ?? ledger} held={held} me={meOf(id)} lang={lang} now={Date.now()} below tag={say(lang, "sampleTag")} />;
}

/** Over an example's page. */
export function Band({ id, lang }: { id: SampleId; lang: Lang }) {
  const toast = useToast();
  const { start, sheet } = useStartLater(lang);
  useSaved(id);
  const touched = exampleTouched(id);
  useEffect(() => {
    if (touched && !inLesson()) count("fill", "split-try");
  }, [touched]);
  return (
    <div className="split-sample-band">
      <span>{say(lang, "sampleBand")}</span>
      {touched && (
        <Button
          tone="icon"
          icon={RotateCcw}
          label={say(lang, "sampleAgain")}
          onClick={() => {
            const undo = resetExample(id, lang);
            toast(say(lang, "sampleAgainDone"), { action: { label: say(lang, "undo"), onClick: undo } });
          }}
        />
      )}
      <Button
        size="sm"
        onClick={() => {
          count("set", "split-try");
          start();
        }}
      >
        {say(lang, "sampleOwn")}
      </Button>
      {sheet}
    </div>
  );
}

/** What an example can't do: nothing of it is anywhere but on this phone. */
export type Needs = "invite" | "photo" | "link";
const NEEDS: Record<Needs, [Word, Word]> = { invite: ["sampleNoInvite", "sampleNoInviteBody"], photo: ["sampleNoPhoto", "sampleNoPhotoBody"], link: ["sampleNoLink", "sampleNoLinkBody"] };

export function NeedsOwn({ what, onClose, lang }: { what: Needs | null; onClose: () => void; lang: Lang }) {
  const { start, sheet } = useStartLater(lang);
  const [title, body] = NEEDS[what ?? "invite"];
  return (
    <>
      <Sheet
        open={what !== null}
        onClose={onClose}
        lang={lang}
        category="tool"
        title={say(lang, title)}
        footer={
          <Button
            size="lg"
            block
            icon={Plus}
            onClick={() => {
              count("set", "split-try");
              onClose();
              start();
            }}
          >
            {say(lang, "sampleStart")}
          </Button>
        }
      >
        <p className="split-note">{say(lang, body)}</p>
      </Sheet>
      {sheet}
    </>
  );
}
