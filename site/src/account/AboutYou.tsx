import { AGES, ageWords, birthday, birthdayWords, daysIn, type Age } from "../shared/profile";
import type { Gender } from "./AccountContext";

/** 年龄、性别、生日: the questions sign-up and 编辑资料 share (src/shared/profile.ts). */
export const GENDERS: { id: Gender; zh: string; en: string }[] = [
  { id: "female", zh: "女", en: "Female" },
  { id: "male", zh: "男", en: "Male" },
  { id: "nonbinary", zh: "非二元", en: "Non-binary" },
  { id: "private", zh: "不想说", en: "Rather not say" },
];

export function GenderPicker({ value, onChange, zh }: { value: Gender | ""; onChange(g: Gender): void; zh: boolean }) {
  return (
    <>
      <span className="field-label">{zh ? "性别" : "Gender"}</span>
      <div className="picker pf-genders" role="group" aria-label={zh ? "性别" : "Gender"}>
        {GENDERS.map((g) => (
          <button key={g.id} type="button" className="chip" aria-pressed={value === g.id} onClick={() => onChange(g.id)}>
            {zh ? g.zh : g.en}
          </button>
        ))}
      </div>
    </>
  );
}

export function AgePicker({ value, onChange, zh }: { value: Age | ""; onChange(a: Age): void; zh: boolean }) {
  return (
    <>
      <span className="field-label">{zh ? "年龄" : "Age"}</span>
      <div className="picker pf-genders" role="group" aria-label={zh ? "年龄" : "Age"}>
        {AGES.map((a) => (
          <button key={a} type="button" className="chip" aria-pressed={value === a} onClick={() => onChange(a)}>
            {ageWords(a, zh)}
          </button>
        ))}
      </div>
    </>
  );
}

/** `kept`: told before, so it's only shown: a birthday is told once. */
export function BirthdayPicker({ value, kept, onChange, zh }: { value: string; kept?: boolean; onChange(b: string): void; zh: boolean }) {
  if (kept)
    return (
      <>
        <span className="field-label">{zh ? "生日" : "Birthday"}</span>
        <p className="pf-kept">{zh ? `${birthdayWords(value, zh)}（填过就不能改了）` : `${birthdayWords(value, zh)} (told once, it stays)`}</p>
      </>
    );
  // (a month picked and no day yet: "03-")
  const [m, d] = value.split("-");
  const set = (month: string, day: string) => {
    if (!month) return onChange("");
    const fits = day && Number(day) <= daysIn(Number(month));
    onChange(fits ? birthday(Number(month), Number(day)) : `${month}-`);
  };
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
  const name = (x: string) => (zh ? `${Number(x)} 月` : new Intl.DateTimeFormat("en-CA", { month: "long", timeZone: "UTC" }).format(Date.UTC(2024, Number(x) - 1, 1)));
  return (
    <>
      <span className="field-label">{zh ? "生日（不填也行）" : "Birthday (if you like)"}</span>
      <div className="pf-birthday">
        <select className="field" value={m} onChange={(e) => set(e.target.value, d ?? "")} aria-label={zh ? "几月" : "Month"}>
          <option value="">{zh ? "几月" : "Month"}</option>
          {months.map((x) => (
            <option key={x} value={x}>
              {name(x)}
            </option>
          ))}
        </select>
        <select className="field" value={d ?? ""} disabled={!m} onChange={(e) => set(m, e.target.value)} aria-label={zh ? "几号" : "Day"}>
          <option value="">{zh ? "几号" : "Day"}</option>
          {Array.from({ length: daysIn(Number(m) || 1) }, (_, i) => String(i + 1).padStart(2, "0")).map((x) => (
            <option key={x} value={x}>
              {zh ? `${Number(x)} 号` : Number(x)}
            </option>
          ))}
        </select>
      </div>
      <p className="hint pf-hint">{zh ? "填了就不能改。生日那个月送你一个月会员。" : "Told once, it stays. Your birthday month brings a month's membership."}</p>
    </>
  );
}
/** picked whole, or not at all: a month without its day is neither */
export const birthdayDone = (b: string) => !b || !b.endsWith("-");
