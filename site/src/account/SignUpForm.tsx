import { useState } from "react";
import type { Age } from "../shared/profile";
import { useStore } from "../store";
import type { Gender } from "./AccountContext";
import { AgePicker, birthdayDone, BirthdayPicker, GenderPicker } from "./AboutYou";
import { MemberPerks } from "./MemberPerks";

export type SignUpValues = { name: string; age: Age | ""; gender: Gender | ""; birthday: string };

/** The last step of signing up: a name, an age, a gender, a birthday if they like. A face, a city and the rest can come later, on /me. */
export function SignUpForm({ email, name, busy, error, onSubmit }: { email: string; name: string; busy?: boolean; error?: string; onSubmit(v: SignUpValues): void }) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [v, setV] = useState<SignUpValues>({ name, age: "", gender: "", birthday: "" });
  const set = (p: Partial<SignUpValues>) => setV((x) => ({ ...x, ...p }));
  // what's still needed, said by the button instead of a button that just won't work
  const missing = [!v.name.trim() && (zh ? "昵称" : "a name"), !v.age && (zh ? "年龄" : "your age"), !v.gender && (zh ? "性别" : "a gender option"), !birthdayDone(v.birthday) && (zh ? "生日是几号" : "the day of your birthday")].filter(Boolean) as string[];
  const started = !!(v.age || v.gender || v.birthday);
  return (
    <form
      className="profile-form signup"
      onSubmit={(e) => {
        e.preventDefault();
        if (!missing.length && !busy) onSubmit(v);
      }}
    >
      <p className="signin-lead">{zh ? `${email} 验证好了。再说说你是谁。` : `${email} checks out. Now, who are you?`}</p>
      <label className="field-label" htmlFor="su-name">
        {zh ? "昵称" : "Name"}
      </label>
      <div className="field">
        <input id="su-name" value={v.name} onChange={(e) => set({ name: e.target.value })} maxLength={20} autoComplete="nickname" placeholder={zh ? "大家怎么叫你" : "What friends call you"} />
      </div>
      <AgePicker value={v.age} onChange={(age) => set({ age })} zh={zh} />
      <GenderPicker value={v.gender} onChange={(gender) => set({ gender })} zh={zh} />
      <BirthdayPicker value={v.birthday} onChange={(b) => set({ birthday: b })} zh={zh} />
      <MemberPerks zh={zh} />
      {error && <p className="form-error">{error}</p>}
      {started && missing.length > 0 && <p className="hint">{zh ? `还差：${missing.join("、")}` : `Still needed: ${missing.join(", ")}`}</p>}
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={missing.length > 0 || busy}>
        {busy ? (zh ? "保存中" : "Saving") : zh ? "我满 19 岁，完成注册" : "I'm 19 or older. Sign me up"}
      </button>
      <p className="hint pf-privacy">
        {zh ? "年龄、生日和邮箱只有你自己看得到。注册就是同意" : "Only you can see your age, birthday and email. Signing up means you agree to the "}
        <a href="/terms" target="_blank" rel="noopener">
          {zh ? "使用规则" : "rules"}
        </a>
        {zh ? "和" : " and the "}
        <a href="/privacy" target="_blank" rel="noopener">
          {zh ? "隐私说明" : "privacy note"}
        </a>
        {zh ? "。" : "."}
      </p>
    </form>
  );
}
