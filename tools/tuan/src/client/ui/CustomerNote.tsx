// 顾客备注和标签 (Steve's "继续", 2026-12-04; src/engine/customers.ts): what a shop's people know about somebody, to read
// wherever their number turns up (顾客名单, Customers.tsx; and since T101 a booking on the board, Board.tsx, and something
// made to order, CustomDesk.tsx), and the form it's changed in. Nobody else sees any of it. Only the merchant's pages
// download it.
import { useEffect, useRef, useState } from "preact/hooks";
import { CUSTOMER_NOTE_MAX, TAG_MAX, TAGS_MAX, type CustomerNote } from "../../engine/customers";
import { ApiFail, noteCustomer } from "../api";
import { t } from "../i18n";
import { IconPlus, Toast } from "./common";

const tagsOf = (note: CustomerNote | null | undefined) =>
  (note?.tags ?? []).map((tag) => (
    <span key={tag} class="cust-tag">
      {tag}
    </span>
  ));

/** A name in a list, with the shop's tags for them after it. */
export const NameTags = ({ name, note }: { name: string; note: CustomerNote | null | undefined }) => (
  <span class="name-tags">
    <strong>{name}</strong>
    {tagsOf(note)}
  </span>
);

/** The shop's word about somebody: their tags, then the note; nothing where there's neither. */
export function About({ note }: { note: CustomerNote | null | undefined }) {
  return (
    <>
      {!!note?.tags.length && <span class="cust-tags">{tagsOf(note)}</span>}
      {note?.note && <span class="cust-note">{note.note}</span>}
    </>
  );
}

/** The same on a slip of its own, with the way to change it; where there's no word about them yet, only the way to write one. */
export function Known({ note, onEdit }: { note: CustomerNote | null | undefined; onEdit?: () => void }) {
  if (!note?.tags.length && !note?.note)
    return onEdit ? (
      <button type="button" class="more-btn link-btn" onClick={onEdit}>
        <IconPlus />
        {t("whoNote")}
      </button>
    ) : null;
  return (
    <div class="known">
      <div class="known-what">
        <About note={note} />
      </div>
      {onEdit && (
        <button type="button" class="link-btn" aria-label={t("whoNoteEdit")} onClick={onEdit}>
          {t("whoNoteChange")}
        </button>
      )}
    </div>
  );
}

const FORM = "cust-note-form";
/** …kept: for the foot of the sheet the form is in. */
export const SaveNote = ({ busy }: { busy: boolean }) => (
  <button type="submit" form={FORM} class="btn btn-primary btn-block" aria-busy={busy} disabled={busy}>
    {t("custSave")}
  </button>
);

/** The ideas a tag may start from: the shop's own first, then a few of the page's (熟客, VIP, 忌口; at a place people come to, 教练, 包场). */
const ideasOf = (shop: readonly string[], visits: boolean): string[] => [...new Set([...shop, ...t(visits ? "custTagIdeasVisit" : "custTagIdeas").split(/[、,]\s*/)])].filter(Boolean);

/**
 * A customer's tags (each taken off with a tap; one typed, or one of the ideas, added) and a note. `line`: who it is, said
 * over it; `ideas`: the shop's tags; `visits`: they come to it and have bought no goods (its ideas of a tag). What's typed while it's being kept stays.
 */
export function NoteForm({ slug, number, note: kept, line, ideas = [], visits = false, onBusy, onSaved }: { slug: string; number: string; note: CustomerNote | null | undefined; line: string; ideas?: readonly string[]; visits?: boolean; onBusy: (busy: boolean) => void; onSaved: (note: CustomerNote) => void }) {
  const [tags, setTags] = useState<string[]>(kept?.tags ?? []);
  const [typed, setTyped] = useState("");
  const [note, setNote] = useState(kept?.note ?? "");
  const [said, setSaid] = useState<string | null>(null);
  const saving = useRef(false);
  useEffect(() => {
    if (!said) return;
    const timer = setTimeout(() => setSaid(null), 3500);
    return () => clearTimeout(timer);
  }, [said]);
  const editedSinceSave = useRef(false);
  function edited() {
    editedSinceSave.current = true;
    setSaid(null);
  }
  const full = tags.length >= TAGS_MAX;
  const add = (tag: string) => {
    const one = Array.from(tag.trim().replace(/\s+/g, " ")).slice(0, TAG_MAX).join("");
    if (!one || full || tags.some((had) => had.toLowerCase() === one.toLowerCase())) return;
    setTags([...tags, one]);
    setTyped("");
    edited();
  };
  async function save(event: Event) {
    event.preventDefault();
    if (saving.current) return;
    saving.current = true;
    editedSinceSave.current = false;
    onBusy(true);
    setSaid(null);
    try {
      const saved = await noteCustomer(slug, number, { note, tags });
      onSaved(saved);
      if (!editedSinceSave.current) {
        setTags(saved.tags);
        setNote(saved.note);
        setSaid(t("custSaved"));
      }
    } catch (e) {
      setSaid(t(e instanceof ApiFail && e.code === "network" ? "netDown" : "editErrFailed"));
    }
    saving.current = false;
    onBusy(false);
  }
  return (
    <form id={FORM} class="stack" onSubmit={(event) => void save(event)}>
      <p class="hint">{line}</p>
      <div class="field">
        <span class="field-label">{t("custTags")}</span>
        {tags.length > 0 && (
          <div class="cust-tag-row">
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                class="tab"
                aria-pressed="true"
                aria-label={t("custTagDrop", { tag })}
                onClick={() => {
                  setTags(tags.filter((one) => one !== tag));
                  edited();
                }}
              >
                {tag} ×
              </button>
            ))}
          </div>
        )}
        <div class="cust-tag-add">
          <input
            type="text"
            name="tag"
            maxLength={TAG_MAX}
            autocomplete="off"
            enterkeyhint="done"
            placeholder={t("custTagPlaceholder")}
            value={typed}
            disabled={full}
            onInput={(event) => setTyped(event.currentTarget.value)}
            onKeyDown={(event) => {
              // (not the Enter that puts a Chinese word in the field: Safari says that one only by its number)
              if (event.key !== "Enter" || event.isComposing || event.keyCode === 229) return;
              event.preventDefault();
              add(typed);
            }}
          />
          <button type="button" class="btn btn-quiet" disabled={full || !typed.trim()} onClick={() => add(typed)}>
            {t("custTagAdd")}
          </button>
        </div>
        {!full && (
          <div class="cust-tag-row">
            {ideasOf(ideas, visits)
              .filter((idea) => !tags.some((tag) => tag.toLowerCase() === idea.toLowerCase()))
              .slice(0, 8)
              .map((idea) => (
                <button key={idea} type="button" class="tab" onClick={() => add(idea)}>
                  + {idea}
                </button>
              ))}
          </div>
        )}
        <span class="hint">{t("custTagsHint", { n: TAGS_MAX })}</span>
      </div>
      <label class="field">
        <span class="field-label">{t("custNote")}</span>
        <textarea
          name="note"
          rows={3}
          maxLength={CUSTOMER_NOTE_MAX}
          placeholder={t(visits ? "custNotePlaceholderVisit" : "custNotePlaceholder")}
          value={note}
          onInput={(event) => {
            setNote(event.currentTarget.value);
            edited();
          }}
        />
        <span class="hint">{t("custNoteHint")}</span>
      </label>
      <Toast text={said} />
    </form>
  );
}
