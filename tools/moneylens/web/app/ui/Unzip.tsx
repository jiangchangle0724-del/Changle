// A zip among the files chosen is opened first, and the statements in it take its place (src/core/zip.ts): Alipay and
// WeChat Pay email a person their own bill in one, and tell them its password in the app. On a phone there is often
// nothing that opens it. The password is used on this device, in the readers' worker, and is kept nowhere.
import { useEffect, useRef, useState } from "preact/hooks";
import { MAX_FILE_BYTES } from "../../../src/core/sniff";
import { readIn } from "../../../src/web/readerload";
import { t } from "../i18n";
import { Note } from "./common";

/** By its name, or by what the phone calls it where it has none. (What it holds is for the reader to find.) */
export const isZip = (file: File): boolean => /\.zip$/i.test(file.name) || /[-/]zip/.test(file.type);

/** Asks for the password of the zip of this name; `wrong`: the last one given was not it. Null: this one is left out. */
export type AskPassword = (name: string, wrong: boolean) => Promise<string | null>;
/**
 * The files, each zip's own in its place. One with nothing in it to read stays as it is, to be refused in its turn with
 * the reason. Null once the screen waits for it no more.
 */
export async function unzipped(files: readonly File[], here: () => boolean, ask: AskPassword): Promise<File[] | null> {
  const out: File[] = [];
  for (const file of files) {
    // (one past the limit is not read at all: it is refused for its size)
    const bytes = isZip(file) && file.size <= MAX_FILE_BYTES ? await file.arrayBuffer().then((all) => new Uint8Array(all), () => null) : null;
    let opened = bytes && (await readIn({ op: "unzip", bytes })), left = false;
    while (bytes && opened?.is === "locked" && here()) {
      const password = await ask(file.name, opened.wrong);
      left = password === null;
      opened = password === null ? null : await readIn({ op: "unzip", bytes, password });
    }
    if (!here()) return null;
    if (opened?.is === "files") out.push(...opened.files.map((one) => new File([one.bytes as Uint8Array<ArrayBuffer>], one.name)));
    else if (!left) out.push(file);
  }
  return out;
}

/** The question itself, of a zip or of a PDF. `give`: the password as typed, or null to leave this file out. */
export function Locked({ name, pdf, wrong, tries, give }: { name: string; pdf?: boolean; wrong: boolean; /** how many were given so far */ tries: number; give: (password: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null), [empty, setEmpty] = useState(false), said = wrong || empty;
  useEffect(() => { setEmpty(false); input.current?.focus(); input.current?.select(); }, [tries]);
  return <form class="panel" onSubmit={(e) => {
    e.preventDefault();
    // (the message it is copied from ends in a space or a full stop as often as not)
    const password = input.current!.value.trim();
    if (password) give(password);
    else setEmpty(true), input.current!.focus();
  }}>
    <h2 class="sub">{t(pdf ? "pdfLockTitle" : "unzipTitle")}</h2>
    <p class="facts"><span>{name}</span></p>
    <p class="hint" id="unzip-lead">{t(pdf ? "pdfLockLead" : "unzipLead")}</p>
    <div class="field">
      <label class="field-label" for="unzip-password">{t("unzipPassword")}</label>
      <input ref={input} id="unzip-password" name="unzip-password" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellcheck={false} enterkeyhint="go" maxLength={99}
        aria-invalid={said} aria-describedby={said ? "unzip-wrong unzip-lead" : "unzip-lead"} />
    </div>
    {said && <div id="unzip-wrong" key={tries}><Note tone="error">{t(empty ? "unzipEmpty" : "unzipWrong")}</Note></div>}
    <button type="submit" class="btn btn-primary btn-block">{t("unzipOpen")}</button>
    <button type="button" class="btn btn-quiet btn-block" onClick={() => give(null)}>{t("unzipSkip")}</button>
  </form>;
}
