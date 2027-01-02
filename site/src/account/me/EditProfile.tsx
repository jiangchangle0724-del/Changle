import { Camera, Crown, Lock, RefreshCw, Shirt, Sparkles } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { API } from "../../config";
import type { Lang } from "../../i18n";
import { api } from "../../lib/api";
import { initialOf } from "../../lib/people";
import { sfx } from "../../lib/sfx";
import { go } from "../../router";
import { isBirthday } from "../../shared/profile";
import { Button } from "../../ui/Button";
import { Sheet } from "../../ui/Sheet";
import { Switch } from "../../ui/Switch";
import { useToast } from "../../ui/Toast";
import { AgePicker, birthdayDone, BirthdayPicker, GenderPicker } from "../AboutYou";
import type { Gender, SelfUser } from "../AccountContext";
import { AV_COLORS, Avatar } from "../Avatar";
import { AvatarMaker } from "../avatar/Maker";
import { figureBody, toAvatarBlob } from "../avatar/pics";
import { ForMembers } from "./ForMembers";

type Face = "toy" | "anime" | "photo" | "none";
const styleFor = (g: Gender): string => (g === "female" ? "f" : g === "male" ? "m" : g === "nonbinary" ? "x" : "keep");
const CITIES = ["Vancouver", "Burnaby", "Richmond", "Surrey", "Coquitlam", "North Vancouver", "New Westminster", "Victoria", "Toronto", "Calgary", "Montreal", "Seattle", "Beijing", "Shanghai", "Shenzhen", "Guangzhou", "Hong Kong", "Taipei"];

/**
 * 编辑资料. First which face people see (a tap switches it there and then; the others are kept), then
 * the few lines about you: what your page shows, then what only you see. Only the name has to be there.
 */
export function EditProfile({ open, onClose, me, setMe, lang }: { open: boolean; onClose: () => void; me: SelfUser; setMe: (u: SelfUser) => void; lang: Lang }) {
  const zh = lang === "zh";
  const toast = useToast();
  const [v, setV] = useState(() => valuesOf(me));
  const [busy, setBusy] = useState(false);
  const [faces, setFaces] = useState<{ toy: string | null; anime: string | null }>({ toy: null, anime: null });
  const [making, setMaking] = useState(false);
  const [club, setClub] = useState(false);
  const [turning, setTurning] = useState<Face | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const set = (p: Partial<typeof v>) => setV((x) => ({ ...x, ...p }));
  const face: Face = me.face ?? "none";

  // opened again: what's on the account, not what was typed last time and never saved
  useEffect(() => {
    if (!open) return;
    setV(valuesOf(me));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (!open || (!me.toy && !me.hasFigure)) return;
    let off = false;
    api<{ toy: string | null; anime: string | null }>("/me/faces").then((f) => !off && setFaces(f), () => {});
    return () => {
      off = true;
    };
  }, [open, me.av, me.toy, me.hasFigure]);

  const turn = async (to: Face, ask: () => Promise<{ user: SelfUser }>) => {
    if (turning) return;
    setTurning(to);
    try {
      setMe((await ask()).user);
      sfx.pop();
    } catch {
      toast(zh ? "没换过来，再试一次" : "That didn't switch. Try again", { tone: "danger" });
    } finally {
      setTurning(null);
    }
  };
  const toMaker = () => {
    onClose();
    // (the sheet takes its own step off the history first)
    window.setTimeout(() => go({ kind: "toy" }), 60);
  };
  // (a drawing of theirs from before is still theirs to show; a new one is a member's)
  const draw = () => (me.draws === false ? setClub(true) : setMaking(true));
  const pick = (f: Face) => {
    if (f === "toy") return me.toy && face !== "toy" ? void turn(f, () => api("/me/toy/use", { method: "POST", body: {} })) : toMaker();
    if (f === "anime") return me.hasFigure && face !== "anime" ? void turn(f, () => api("/me/figure/use", { method: "POST", body: {} })) : draw();
    if (f === "photo") return file.current?.click();
    if (face !== "none") void turn(f, () => api("/me/avatar", { method: "DELETE" }));
  };

  const save = async () => {
    setBusy(true);
    try {
      const d = await api<{ user: SelfUser }>("/me", { method: "PUT", body: v });
      setMe(d.user);
      sfx.correct();
      onClose();
    } catch {
      toast(zh ? "没保存上，检查一下网络再试" : "Couldn't save. Check your connection and try again", { tone: "danger" });
    } finally {
      setBusy(false);
    }
  };

  const color = AV_COLORS[v.ac % AV_COLORS.length];
  const phoneOk = !v.phone.trim() || (v.phone.match(/\d/g) ?? []).length >= 7;
  // (a picture that doesn't come: their letter, as everywhere else)
  const now = <Avatar key={me.av} uid={me.id} name={me.name} av={me.av} ac={me.ac} size={74} />;
  const choice = (id: Face, label: string, pic: ReactNode) => (
    <button type="button" role="radio" aria-checked={face === id} className={`fc${turning === id ? " is-turning" : ""}`} onClick={() => pick(id)}>
      <span className="fc-pic" aria-hidden="true">{pic}</span>
      <span className="fc-name">
        {id === "anime" && me.draws === false && !me.hasFigure && <Crown aria-label={zh ? "会员" : "Members"} />}
        {label}
      </span>
    </button>
  );
  const again: Record<Face, { icon: typeof Shirt; words: string } | null> = {
    toy: { icon: Shirt, words: zh ? "给公仔换装" : "Dress your Mini" },
    anime: { icon: RefreshCw, words: zh ? "重新画一张" : "Draw it again" },
    photo: { icon: Camera, words: zh ? "换一张照片" : "Change the photo" },
    none: null,
  };
  const more = again[face];
  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        lang={lang}
        title={zh ? "编辑资料" : "Edit profile"}
        gel={color}
        footer={
          <Button block busy={busy} disabled={!v.name.trim() || !phoneOk || !birthdayDone(v.birthday)} onClick={() => void save()}>
            {zh ? "保存" : "Save"}
          </Button>
        }
      >
        <div className="edit" style={{ "--av": color } as CSSProperties}>
          <div className="fc-row" role="radiogroup" aria-label={zh ? "大家看到你哪张脸" : "Which face people see"}>
            {choice("toy", zh ? "公仔" : "Mini", face === "toy" ? now : faces.toy ? <img src={faces.toy} alt="" /> : <Shirt aria-hidden="true" />)}
            {choice("anime", zh ? "动漫" : "Anime", face === "anime" ? now : faces.anime ? <img src={faces.anime} alt="" /> : <Sparkles aria-hidden="true" />)}
            {choice("photo", zh ? "照片" : "Photo", face === "photo" ? now : <Camera aria-hidden="true" />)}
            {choice("none", zh ? "名字" : "Initial", <b>{initialOf(v.name || "?")}</b>)}
          </div>
          {more && (
            <div className="fc-more">
              <Button size="sm" tone="quiet" icon={more.icon} onClick={() => (face === "toy" ? toMaker() : face === "anime" ? draw() : file.current?.click())}>
                {more.words}
              </Button>
            </div>
          )}
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void turn("photo", async () => api("/me/avatar", { method: "PUT", raw: await toAvatarBlob(f), type: "image/jpeg" }));
            }}
          />

          <span className="field-label" id="ed-color">
            {zh ? "你的颜色" : "Your colour"}
          </span>
          <div className="edit-colors" role="radiogroup" aria-labelledby="ed-color">
            {AV_COLORS.slice(0, 10).map((c, i) => (
              <button key={c} type="button" role="radio" className="toy-swatch" aria-checked={v.ac === i} aria-label={`${zh ? "颜色" : "Colour"} ${i + 1}`} onClick={() => (sfx.tap(), set({ ac: i }))}>
                <i style={{ background: c }} />
              </button>
            ))}
          </div>

          <label className="field-label" htmlFor="ed-name">
            {zh ? "昵称" : "Name"}
          </label>
          <div className="field">
            <input id="ed-name" value={v.name} onChange={(e) => set({ name: e.target.value })} maxLength={20} autoComplete="nickname" placeholder={zh ? "大家怎么叫你" : "What friends call you"} />
          </div>

          <label className="field-label" htmlFor="ed-bio">
            {zh ? "一句话介绍" : "A line about you"}
          </label>
          <div className="field">
            <textarea id="ed-bio" rows={2} value={v.bio} onChange={(e) => set({ bio: e.target.value })} maxLength={200} placeholder={zh ? "爱好、酒量、拿手游戏……" : "What you're into, your go-to drink, your best game…"} />
          </div>

          <label className="field-label" htmlFor="ed-city">
            {zh ? "城市" : "City"}
            <small>{zh ? "选填" : "optional"}</small>
          </label>
          <div className="field">
            <input id="ed-city" value={v.city} onChange={(e) => set({ city: e.target.value })} maxLength={40} list="ed-cities" autoComplete="address-level2" placeholder={zh ? "比如 Vancouver" : "Vancouver, say"} />
            <datalist id="ed-cities">
              {CITIES.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>

          <GenderPicker value={v.gender} onChange={(gender) => (sfx.tap(), set({ gender }))} zh={zh} />

          {/* the rest no other player is shown: said once, over all of it */}
          <h3 className="edit-own">
            <Lock size={15} aria-hidden="true" />
            {zh ? "下面这些，别的玩家看不到" : "Other players don't see these"}
          </h3>
          <AgePicker value={v.age} onChange={(age) => (sfx.tap(), set({ age }))} zh={zh} />
          <BirthdayPicker value={v.birthday} kept={isBirthday(me.birthday)} onChange={(birthday) => set({ birthday })} zh={zh} />
          <label className="field-label" htmlFor="ed-phone">
            {zh ? "手机号" : "Phone"}
            <small>{zh ? "选填" : "optional"}</small>
          </label>
          <div className="field">
            <input id="ed-phone" value={v.phone} onChange={(e) => set({ phone: e.target.value })} maxLength={24} inputMode="tel" autoComplete="tel" placeholder="+1 604 555 0123" />
          </div>
          {!phoneOk && <p className="form-error">{zh ? "这个号码不对，改一下或者清空" : "That number doesn't look right. Fix it or clear it"}</p>}
          <div className="edit-findable">
            <Switch on={v.findable} block onChange={(findable) => (sfx.tap(), set({ findable }))}>
              {zh ? "朋友能用邮箱或手机号加我" : "Friends can add me by email or phone"}
            </Switch>
            <small>{zh ? "知道你邮箱或手机号的人能发好友请求，看不到它们是不是你的，要你通过才加上。" : "Whoever knows them can send a request. They never learn whether you're here until you say yes."}</small>
          </div>
        </div>
        <AvatarMaker
          open={making}
          figureUrl={face === "anime" ? `${API}/figure/${me.id}?v=${me.av}` : null}
          choices={me.choices}
          backdrop={v.ac}
          style={styleFor(me.gender)}
          onClose={() => setMaking(false)}
          onDone={(d) => {
            setMaking(false);
            set({ ac: d.choices.backdrop });
            void turn("anime", async () => api("/me/figure", { method: "PUT", body: await figureBody(d) }));
          }}
        />
      </Sheet>
      <ForMembers open={club} onClose={() => setClub(false)} lang={lang} />
    </>
  );
}
const valuesOf = (me: SelfUser) => ({ name: me.name, phone: me.phone, city: me.city, gender: me.gender, bio: me.bio, ac: me.ac, age: me.age ?? "", birthday: me.birthday ?? "", findable: me.findable !== false });
