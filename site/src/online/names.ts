/** A name inside a Chinese sentence: a space on the side where it ends in Latin letters, none where it's characters. */
export const amid = (name: string) => `${/^[!-~]/.test(name) ? " " : ""}${name}${/[!-~]$/.test(name) ? " " : ""}`;
/** The same at the start of a sentence. */
export const first = (name: string) => amid(name).trimStart();
