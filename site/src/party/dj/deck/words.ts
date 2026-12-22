/**
 * 打碟 · DJ Booth: the words the phones and the big screen share, in both languages.
 */
import { Activity, AudioLines, AudioWaveform, Binary, Bomb, Disc, Disc2, Megaphone, OctagonPause, Repeat2, Rewind, Siren, Undo2, Waves, Wind, Zap, type LucideIcon } from "lucide-react";
import type { T } from "../../../i18n";
import { MIX_FX, type MixFx, type PadId } from "../../../shared/dj/types";

const t = (zh: string, en: string): T => ({ zh, en });

export const PADS: Record<PadId, { name: T; icon: LucideIcon; what: T }> = {
  echo: { name: t("回声", "Echo"), icon: Repeat2, what: t("一小节的回声", "A bar of echo") },
  sweep: { name: t("扫频", "Sweep"), icon: AudioWaveform, what: t("闷下去再亮起来", "Muffled, then open again") },
  horn: { name: t("气笛", "Air horn"), icon: Megaphone, what: t("夜店气笛，嘟嘟嘟", "Air horn blasts") },
  brake: { name: t("刹车", "Brake"), icon: OctagonPause, what: t("音乐停一下，下一小节回来", "The music stops, back on the next bar") },
  siren: { name: t("警笛", "Siren"), icon: Siren, what: t("两拍的警笛声", "Two beats of siren") },
  laser: { name: t("激光", "Laser"), icon: Zap, what: t("啾啾啾三下", "Three laser zaps") },
  scratch: { name: t("搓碟", "Scratch"), icon: Disc2, what: t("把音乐来回搓一拍", "Scratches the music for a beat") },
  rewind: { name: t("倒带", "Rewind"), icon: Rewind, what: t("音乐往回倒，下一小节接回来", "The music spins back, back on the next bar") },
  vinyl: { name: t("黑胶", "Vinyl"), icon: Disc, what: t("两小节老唱片的味道：噼啪声，声音变暗", "Two bars of an old record: crackle, a darker sound") },
  bassdrop: { name: t("低音炸弹", "Bass drop"), icon: Bomb, what: t("一声往下沉的低音轰", "A sub boom diving down") },
  reverse: { name: t("反向镲", "Reverse"), icon: Undo2, what: t("倒放的镲片，两拍涨上去", "A crash played backwards, swelling for two beats") },
  whistle: { name: t("口哨", "Whistle"), icon: Wind, what: t("桑巴口哨，嘀嘀嘀", "A samba whistle") },
};

/** The mixer's effects. */
export const MIX_EFFECTS: Record<MixFx, { name: T; icon: LucideIcon; what: T }> = {
  pump: { name: t("泵感", "Pump"), icon: Activity, what: t("每一拍往下压一下再弹回来", "Ducks on every beat and swells back") },
  gate: { name: t("切片", "Gate"), icon: AudioLines, what: t("按十六分音符切成一段一段", "Chops the music into sixteenths") },
  flange: { name: t("镶边", "Flanger"), icon: Waves, what: t("像飞机飞过的扫频", "A jet plane's sweep") },
  crush: { name: t("低保真", "Lo-fi"), icon: Binary, what: t("8-bit 那种颗粒感", "Gritty, like 8-bit") },
};

/** Someone at the mixer, in a line: "Amy · 泵感 开", "Amy · 混音台复位" (`data`: the effect's index and on, or -1: the reset). */
export function mixSaid(who: string, data: number[] | undefined, zh: boolean): string {
  const [i = -1, on = 0] = data ?? [];
  const f = MIX_FX[i];
  if (!f) return zh ? `${who} · 混音台复位` : `${who} · mixer reset`;
  const name = zh ? MIX_EFFECTS[f].name.zh : MIX_EFFECTS[f].name.en;
  return zh ? `${who} · ${name} ${on ? "开" : "关"}` : `${who} · ${name} ${on ? "on" : "off"}`;
}

/** A song asked for, named: the artist and title the song list gives, or what its player typed; null when it's hidden from this screen. */
export function songName(r: { text: string | null; artist?: string }, zh: boolean): string | null {
  if (r.text === null) return null;
  if (zh) return `${r.artist ? `${r.artist} ` : ""}《${r.text}》`;
  return r.artist ? `${r.text} (${r.artist})` : `"${r.text}"`;
}

/** 歌单空了自动续歌 (Dec 2): whose a song the speaker picked is; one of the DJ's list for tonight (DJ 配歌, Dec 21) */
export const AUTO_BY = t("DJ 猜你喜欢", "The DJ's pick");
const PLAN_BY = t("DJ 配的", "The DJ's list");
export const djBy = (r: { plan?: true }, zh: boolean) => (zh ? (r.plan ? PLAN_BY : AUTO_BY).zh : (r.plan ? PLAN_BY : AUTO_BY).en);

/** 唱歌模式 (Dec 2): the cheers a phone sends the singer, in CHEER's order, by their toys (the big screen flies them) */
export const CHEERS = ["clap", "fire", "heart", "popper"] as const;

/** 唱歌模式 (Dec 2) beside a song in the line: who sings it. */
export const singTag = (who: string, zh: boolean) => (zh ? `${who} 来唱` : `${who} sings`);

/** 点给谁 (Dec 2) beside a song in the line: "点给 Ben", "给 Ben 的生日歌". */
export function giftTag(r: { to?: string; bday?: true }, zh: boolean): string {
  if (r.bday) return zh ? `${r.to ? `给 ${r.to} 的` : ""}生日歌` : `${r.to ? `${r.to}'s` : "A"} birthday song`;
  return r.to ? (zh ? `点给 ${r.to}` : `For ${r.to}`) : "";
}
