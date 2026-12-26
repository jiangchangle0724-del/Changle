// A title as its organizer typed it, without the shouting: "NEW YEAR'S EVE PARTY 2027" and "ELF: THE
// MUSICAL" are read as slower and louder than anything around them on the page.
/** Words a shouted title keeps in capitals. */
const CAPITALS = /^(NYE|NYD|DJS?|UBC|SFU|BCIT|BC|B\.C\.|USA|UK|NYC|TV|VR|AI|II|III|IV|VI|VII|VIII|IX|XX|LGBTQ2?S?\+?|2SLGBTQIA\+?|BIPOC|POC|AGM|VIP|R&B|EDM|K-POP|J-POP|ABBA|AC\/DC|CBC|VSO|YWCA|YMCA|PNE|VIFF|BFL|MC|OK|PG)$/;
const SMALL = /^(a|an|and|as|at|by|for|from|in|of|on|or|the|to|vs|with|x)$/;

const capital = (_: string, before: string, letter: string) => before + letter.toUpperCase();

/** "ELF: THE MUSICAL" as "Elf: The Musical": a title a site shouts. Any that isn't all capitals stays. */
export function calm(title: string): string {
  const words = title.split(" ");
  if (/[a-zà-ÿ]/.test(title) || words.filter((w) => /[A-ZÀ-Þ]{3}/.test(w)).length < 2) return title;
  let opens = true;
  return words
    .map((w) => {
      const bare = w.replace(/^[^\p{L}\d]+|[^\p{L}\d+.]+$/gu, "");
      const low = w.toLowerCase();
      const kept = CAPITALS.test(bare) || /\d/.test(bare) || (!/[AEIOUYÀ-Þ]/.test(bare) && !/^(MRS?|MS|DR|ST|JR|SR)\.?$/.test(bare));
      const out = kept ? w : !opens && SMALL.test(low) ? low : low.replace(/^([^\p{L}\d]*)(\p{L})/u, capital).replace(/([-–—/]|\bmc|^[ODL]['’])(\p{L})/giu, capital);
      // after a colon or a dash it starts again
      opens = /[:.!?–—|-]$/.test(w);
      return out;
    })
    .join(" ");
}

/** The bangs, stars and pictures hung at either end of a name (not a ™ or a ©, which are part of it). */
const HUNG = /^(?:(?![©®™])\p{Extended_Pictographic}|[\s\u{FE0F}\u{200D}*~|\\/_=•·-])+|(?:(?![©®™])\p{Extended_Pictographic}|[\s\u{FE0F}\u{200D}*~|\\/_=•·-])+$/gu;

/** A name as the page shows it: no shouting, nothing hung round it ("‼️ MAN UP'S BOXING DAY BLOWOUT ‼️"), "//" as the dot it stands for. */
export function shown(title: string): string {
  const bare = title.replace(HUNG, "").replace(/(?<!:)\s*\/\/\s*/g, " · ").replace(/\s{2,}/g, " ");
  return calm(bare || title);
}
