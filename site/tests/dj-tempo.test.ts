/*
 * 打碟: how fast each of our songs goes (src/shared/dj/tempos.ts), for the TV's dancer, its lights and the phones' pulse: nearly every one has a number
 * that can be; a slow song is danced to slowly, a party's isn't, a children's isn't a club's; the rooms server answers with them, asking nobody. Another
 * song's, from a catalogue: a very fast one is taken for the slow song it mostly is (src/party/dj/tempo/song.ts). Another version of one of ours (its
 * KTV version, a concert, another upload) is known by its title and channel, and goes as ours does (src/shared/dj/ours.ts).
 * Run with `npx tsx tests/dj-tempo.test.ts`
 */
import { DJ_SONGS } from "../src/data/djSongs";
import { versionOf } from "../src/shared/dj/ours";
import { tempoOf } from "../src/shared/dj/tempos";
import { youtube } from "../worker/youtube";

let failed = 0;
function ok(cond: unknown, msg: string) {
  if (cond) console.log("ok  ", msg);
  else {
    failed++;
    console.log("FAIL", msg);
  }
}

{
  const has = DJ_SONGS.map((s) => ({ s, t: tempoOf(s[0]) }));
  const none = has.filter((x) => !x.t);
  ok(none.length <= DJ_SONGS.length * 0.03, `${has.length - none.length} of our ${has.length} songs have their tempo (not: ${none.map((x) => x.s[1]).join(", ") || "none"}; a new one's is counted and added there)`);
  const odd = has.filter((x) => x.t && !(x.t.bpm >= 50 && x.t.bpm <= 176 && ["sweet", "party", "club"].includes(x.t.look)));
  ok(!odd.length, `each one that can be, with what it is to dance to (${odd.map((x) => `${x.s[1]} ${x.t!.bpm}`).join(", ") || "all"})`);
  const kinds = (x: (typeof has)[number]) => x.s[3].split(" ");
  ok(has.every((x) => !x.t || !kinds(x).includes("slow") || x.t.look === "sweet"), "a slow song is danced to slowly");
  ok(has.every((x) => !x.t || kinds(x).includes("slow") || !(kinds(x).includes("party") || kinds(x).includes("kpop")) || x.t.look !== "sweet"), "a party's isn't");
  ok(has.every((x) => !x.t || !kinds(x).includes("kids") || x.t.look !== "club"), "and a children's song isn't a club's");
  ok(tempoOf("notOneOfUrs") === null, "one that isn't ours: none");
  const apt = DJ_SONGS.find((s) => s[1] === "APT.")!;
  const was = globalThis.fetch;
  let asked = 0;
  globalThis.fetch = (() => {
    asked++;
    throw new Error("no");
  }) as unknown as typeof fetch;
  const res = await youtube("/yt/bpm", new URL(`https://rooms.changle.ca/api/yt/bpm?id=${apt[0]}`), {}, { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext);
  globalThis.fetch = was;
  const said = (await res!.json()) as { bpm: number; look: string };
  ok(said.bpm === 149 && said.look === "club" && !asked && /max-age=86400/.test(res!.headers.get("Cache-Control") ?? ""), `the rooms server answers for one of ours, asking nobody (APT.: ${JSON.stringify(said)})`);
}

/* ---- another version of one of ours, by its title and its channel ---- */
{
  const is = (title: string, channel: string, want: string | null) => {
    const v = versionOf(title, channel);
    return (v ? `${v[1]} / ${v[2]}` : null) === want ? null : `${title} | ${channel}: ${v ? `${v[1]} / ${v[2]}` : "none"}, not ${want ?? "none"}`;
  };
  const known = [
    // (as YouTube has them)
    is("周杰倫 Jay Chou【晴天 Sunny Day】-Official Music Video", "周杰倫 Jay Chou", "晴天 / 周杰伦"),
    is("Jay Chou 周杰倫【本草綱目Chinese Herbal Manual】 Official Music Video [4K]", "杰威爾歌詞MV頻道JVR Lyric MV", "本草纲目 / 周杰伦"),
    is("周杰倫 Jay Chou【楓Maple Leaf 】-Official Music Video", "周杰倫 Jay Chou", "枫 / 周杰伦"),
    is("倔強", "Mayday - Topic", "倔强 / 五月天"),
    is("最佳損友", "Eason Chan - Topic", "最佳损友 / 陈奕迅"),
    is("陳奕迅 Eason Chan《十年(國) [OT : 明年今日]》[Official MV]", "英皇娛樂 eeg music", "十年 / 陈奕迅"),
    is("葉蒨文 Sally Yeh -《瀟灑走一回》Official MV (國) (華視連續劇《京城四少》片頭曲)", "Timeless Music Hong Kong天碟", "潇洒走一回 / 叶倩文"),
    is("陶喆 David Tao - 今天妳要嫁給我 Marry Me Today feat. 蔡依林 Jolin Tsai (官方完整版MV)", "Timeless Music", "今天你要嫁给我 / 陶喆"),
    is("a-ha - Take On Me (Official Video) [4K]", "a-ha", "Take On Me / a-ha"),
    is("BTS (방탄소년단) 'Dynamite' Official MV", "HYBE LABELS", "Dynamite / BTS"),
    is("Taio Cruz - Dynamite (Official UK Version)", "TaioCruzVEVO", "Dynamite / Taio Cruz"),
    is("“Golden” Official Lyric Video | KPop Demon Hunters | Sony Animation", "Sony Pictures Animation", "Golden / HUNTR/X"),
    // (made to be sung to: with who sings it, and with the name alone)
    is("鄧紫棋 - 泡沫 (KTV版) 伴奏", "KTV伴唱", "泡沫 / 邓紫棋"),
    is("邓紫棋 泡沫 Pinyin Karaoke 拼音卡拉OK伴奏 KTV with Pinyin Lyrics", "Jwee Karaoke Music", "泡沫 / 邓紫棋"),
    is("[HD1080P] G.E.M. 鄧紫棋 - 泡沫 無人聲版 (5.1 Dolby pro surround KTV) (港K)", "AvrilcRy", "泡沫 / 邓紫棋"),
    is("【我彈你唱】《突然好想你》 五月天｜吉他伴奏 KTV伴奏｜簡單好唱＋高清歌詞字幕", "我彈你唱", "突然好想你 / 五月天"),
    is("Mark Ronson ft. Bruno Mars - Uptown Funk (Karaoke Version)", "Sing King", "Uptown Funk / Mark Ronson"),
    is("後來 KTV 伴奏 字幕", "卡拉OK伴唱", "后来 / 刘若英"),
    is("Ed Sheeran - Shape of You (Karaoke Version)", "Sing King", "Shape of You / Ed Sheeran"),
  ].filter(Boolean);
  ok(!known.length, `a video of one of our songs is known for it (${known.join("; ") || "all of them"})`);
  const not = [
    // (at another tempo, or many songs; somebody else's song of that name; a name inside another word; nobody's)
    is("周杰倫 - 晴天 (DJ版)", "DJ音乐", null),
    is("Ed Sheeran - Shape of You (Galantis Remix)", "Ed Sheeran", null),
    is("晴天 周杰伦 (加速版 sped up)", "", null),
    is("周杰伦歌曲合集 晴天 七里香 稻香", "华语音乐", null),
    is("朋友 - 譚詠麟 KTV 伴奏", "KTV伴唱", null),
    is("唯一 (伴奏) 鄧紫棋 (Karaoke 純音樂)", "Karaoke", null),
    is("五月天《突然好想你》DJL3版 KTV 导唱字幕 （备有伴奏视频）", "海歌", null),
    is("Let's Stay Together - Al Green | Karaoke Version | KaraFun", "KaraFun Karaoke", null),
    is("晴天", "某某翻唱", null),
    is("Aquarius Good Days", "Somebody", null),
    is("", "", null),
  ].filter(Boolean);
  ok(!not.length, `and nothing else is (${not.join("; ") || "none"})`);
  // (our own titles the plain ways they're written)
  const plain = DJ_SONGS.filter((s) => tempoOf(s[0])).filter((s) => {
    const [, t, a] = s;
    return [`${a} - ${t}`, `${t} (${a}) KTV`, `【${t}】${a} Live`].some((x) => versionOf(x, "Somebody")?.[1] !== t);
  });
  ok(plain.length <= 6, `nearly all of our ${DJ_SONGS.length} by name and singer (not: ${plain.map((s) => `${s[1]} / ${s[2]}`).join(", ") || "none"})`);

  const was = globalThis.fetch;
  const asked: string[] = [];
  globalThis.fetch = (async (u: string | URL) => {
    asked.push(new URL(String(u)).hostname);
    return new Response(JSON.stringify({ title: "劉若英 René Liu【後來 Later】演唱會版 Live", author_name: "滾石唱片 ROCK RECORDS" }), { status: 200 });
  }) as unknown as typeof fetch;
  (globalThis as { caches?: unknown }).caches = { default: { match: async () => undefined, put: async () => {} } };
  const res = await youtube("/yt/bpm", new URL("https://rooms.changle.ca/api/yt/bpm?id=notOneOfUrs"), {}, { waitUntil() {}, passThroughOnException() {} } as unknown as ExecutionContext);
  globalThis.fetch = was;
  const said = (await res!.json()) as { bpm: number; look: string; near?: boolean };
  ok(said.bpm === 74.8 && said.look === "sweet" && said.near === true && asked.join() === "www.youtube.com", `the rooms server says a concert's 后来 goes about as ours does, and asks no catalogue (${JSON.stringify(said)})`);
}

console.log(failed ? `\n${failed} failed` : "\nall passed");
process.exit(failed ? 1 : 0);
