import { Camera, Sparkles, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import type { Choices } from "../shared/draw";
import { useStore } from "../store";
import { isBirthday, type Age } from "../shared/profile";
import type { Gender } from "./AccountContext";
import { AgePicker, birthdayDone, BirthdayPicker, GenderPicker } from "./AboutYou";
import { Avatar, AV_COLORS } from "./Avatar";
import { AvatarMaker, type Drawn } from "./avatar/Maker";
import { useToast } from "../ui/Toast";

/** What a profile shows as its face: the AI-drawn anime figure, a photo, or neither (the first letter). */
export type FaceKind = "anime" | "photo" | "none";

/** The maker's first "draw me as" from the profile's gender (every choice stays open to everyone). */
const styleFor = (g: Gender | ""): string => (g === "female" ? "f" : g === "male" ? "m" : g === "nonbinary" ? "x" : "keep");

export type ProfileValues = { name: string; phone: string; city: string; gender: Gender | ""; bio: string; ac: number; age: Age | ""; birthday: string };

const CITIES = ["Vancouver", "Burnaby", "Richmond", "Surrey", "Coquitlam", "North Vancouver", "New Westminster", "Victoria", "Toronto", "Calgary", "Montreal", "Seattle", "Beijing", "Shanghai", "Shenzhen", "Guangzhou", "Hong Kong", "Taipei"];

/** Square-crop a photo to 320px JPEG, small enough to keep and quick to load. */
export async function toAvatarBlob(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    const sy = (img.naturalHeight - side) / 2;
    const c = document.createElement("canvas");
    c.width = c.height = 320;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, side, side, 0, 0, 320, 320);
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/jpeg", 0.86));
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 编辑资料, on /me. (Signing up asks less: SignUpForm.tsx.) */
export function ProfileForm({
  initial,
  show,
  figure,
  hasFigure,
  choices,
  uid,
  av,
  busy,
  error,
  onFigure,
  onUseFigure,
  onPhoto,
  onRemovePhoto,
  onSubmit,
}: {
  initial: ProfileValues;
  /** the face others see */
  show: FaceKind;
  /** the anime figure while it's the face: its round crop and the whole picture */
  figure?: { round: string; full: string } | null;
  /** there is a figure, kept while a photo shows (switching back is one tap) */
  hasFigure?: boolean;
  /** what was picked for it */
  choices?: Choices | null;
  uid?: string;
  av?: number;
  busy?: boolean;
  error?: string;
  /** a drawing chosen in the maker, to show from now on */
  onFigure: (d: Drawn) => void;
  /** show the figure you have again, instead of the photo */
  onUseFigure: () => void;
  onPhoto: (b: Blob) => void;
  onRemovePhoto?: () => void;
  onSubmit: (v: ProfileValues) => void;
}) {
  const { lang } = useStore();
  const zh = lang === "zh";
  const [making, setMaking] = useState(false);
  const toast = useToast();
  const [v, setV] = useState<ProfileValues>(initial);
  const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<ProfileValues>) => setV((x) => ({ ...x, ...p }));

  // what's still needed, said next to the button instead of a button that just won't work
  const digits = (v.phone.match(/\d/g) ?? []).length;
  const missing = [
    !v.name.trim() && (zh ? "昵称" : "your name"),
    digits > 0 && digits < 7 && (zh ? "手机号没写完" : "the rest of the phone number"),
    !v.gender && (zh ? "性别" : "a gender option"),
    !birthdayDone(v.birthday) && (zh ? "生日是几号" : "the day of your birthday"),
  ].filter(Boolean) as string[];
  const valid = missing.length === 0;

  return (
    <form
      className="profile-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !busy) onSubmit(v);
      }}
    >
      <div className="pf-face" style={{ ["--av" as string]: AV_COLORS[v.ac % AV_COLORS.length] } as React.CSSProperties}>
        <button
          type="button"
          className="pf-photo"
          onClick={() => (show === "photo" ? file.current?.click() : setMaking(true))}
          aria-label={show === "photo" ? (zh ? "换照片" : "Change photo") : figure ? (zh ? "重画动漫头像" : "Redraw your anime avatar") : zh ? "AI 画动漫头像" : "Draw an anime avatar"}
        >
          {show === "anime" && figure ? (
            <img src={figure.round} alt="" className="avatar" style={{ width: 92, height: 92 }} />
          ) : (
            <Avatar uid={show === "photo" ? uid : undefined} name={v.name || "?"} av={show === "photo" ? av : 0} ac={v.ac} size={92} />
          )}
          <span className="pf-cam">{show === "photo" ? <Camera size={16} /> : <Sparkles size={16} />}</span>
        </button>
        <div className="pf-face-side">
          <div className="seg seg-sm pf-kind" role="group" aria-label={zh ? "头像用哪个" : "Which face to show"}>
            <button type="button" aria-pressed={show === "anime"} onClick={() => (show !== "anime" && hasFigure ? onUseFigure() : setMaking(true))}>
              <Sparkles size={14} />
              {zh ? "动漫头像" : "Anime"}
            </button>
            <button type="button" aria-pressed={show === "photo"} onClick={() => file.current?.click()}>
              <Camera size={14} />
              {zh ? "真照片" : "Photo"}
            </button>
          </div>
          <span className="field-label">{zh ? "头像底色" : "Backdrop"}</span>
          <div className="swatches">
            {AV_COLORS.slice(0, 10).map((c, i) => (
              <button key={c} type="button" className={`av-swatch ${v.ac === i ? "is-on" : ""}`} style={{ background: c }} onClick={() => set({ ac: i })} aria-label={`${zh ? "底色" : "Backdrop"} ${i + 1}`} aria-pressed={v.ac === i} />
            ))}
          </div>
          {show !== "none" && onRemovePhoto && (
            <button type="button" className="link-btn" onClick={onRemovePhoto}>
              <Trash2 size={13} /> {zh ? "不用头像" : "No avatar"}
            </button>
          )}
        </div>
        <input
          ref={file}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void toAvatarBlob(f).then(onPhoto).catch(() => toast(zh ? "没成功，再试一次" : "That didn't go through. Try again"));
          }}
        />
        <AvatarMaker
          open={making}
          figureUrl={show === "anime" ? figure?.full : null}
          choices={choices}
          backdrop={v.ac}
          style={styleFor(v.gender)}
          onClose={() => setMaking(false)}
          onDone={(d) => {
            setMaking(false);
            // (the drawing's backdrop is the avatar color from now on)
            set({ ac: d.choices.backdrop });
            onFigure(d);
          }}
        />
      </div>

      <label className="field-label" htmlFor="pf-name">
        {zh ? "昵称" : "Name"}
      </label>
      <div className="field">
        <input id="pf-name" value={v.name} onChange={(e) => set({ name: e.target.value })} maxLength={20} autoComplete="nickname" placeholder={zh ? "大家怎么叫你" : "What friends call you"} />
      </div>

      <AgePicker value={v.age} onChange={(age) => set({ age })} zh={zh} />
      <GenderPicker value={v.gender} onChange={(gender) => set({ gender })} zh={zh} />
      <BirthdayPicker value={v.birthday} kept={isBirthday(initial.birthday)} onChange={(b) => set({ birthday: b })} zh={zh} />

      <label className="field-label" htmlFor="pf-city">
        {zh ? "城市（不填也行）" : "City (if you like)"}
      </label>
      <div className="field">
        <input id="pf-city" value={v.city} onChange={(e) => set({ city: e.target.value })} maxLength={40} list="pf-cities" autoComplete="address-level2" placeholder={zh ? "比如：Vancouver" : "e.g. Vancouver"} />
        <datalist id="pf-cities">
          {CITIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>

      <label className="field-label" htmlFor="pf-phone">
        {zh ? "手机号（不填也行）" : "Phone (if you like)"}
      </label>
      <div className="field">
        <input id="pf-phone" value={v.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={24} inputMode="tel" autoComplete="tel" placeholder="+1 604 555 0123" />
      </div>

      <label className="field-label" htmlFor="pf-bio">
        {zh ? "简介（不填也行）" : "Bio (if you like)"}
      </label>
      <div className="field">
        <textarea id="pf-bio" rows={3} value={v.bio} onChange={(e) => set({ bio: e.target.value })} maxLength={200} placeholder={zh ? "爱好、酒量、拿手游戏……" : "What you're into, your go-to drink, your best game…"} />
      </div>

      <p className="hint pf-privacy">{zh ? "邮箱、手机号、年龄和生日只有你自己看得到。昵称、头像、城市、性别和简介会显示在你的主页上。" : "Only you can see your email, phone, age and birthday. Your name, photo, city, gender and bio show on your page."}</p>
      {error && <p className="form-error">{error}</p>}
      {!valid && <p className="hint">{zh ? `还差：${missing.join("、")}` : `Still needed: ${missing.join(", ")}`}</p>}
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!valid || busy}>
        {busy ? (zh ? "保存中" : "Saving") : zh ? "保存" : "Save"}
      </button>
    </form>
  );
}
