/** Put words on the clipboard; false where the phone wouldn't have it. */
export async function copyText(s: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(s);
    return true;
  } catch {
    // (an older browser, or one that wants it done the old way)
    const t = document.createElement("textarea");
    t.value = s;
    t.readOnly = true;
    t.style.position = "fixed";
    t.style.opacity = "0";
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      /* nothing to copy with */
    }
    t.remove();
    return ok;
  }
}
