// A category from an event's own name (src/kind.ts), for the ones nobody gave one: the names are
// the published list's on 10 December 2026, where 42 events had no category.
import { describe, expect, it } from "vitest";
import { kindFromChinese, kindFromName, withName } from "../src/kind";
import { placeShown, placeText } from "../src/quality";

describe("an event nobody gave a category", () => {
  it("gets the one its name says", () => {
    const said = (title: string) => kindFromName(title);
    expect(said("Happy Hour Comedy")).toBe("shows");
    expect(said("Student Showcase - Stand Up 3 Showcase")).toBe("shows");
    expect(said("That's Gay! Comedy")).toBe("shows");
    expect(said("Holiday Sing-Along")).toBe("shows");
    expect(said("Magic! at the Evergreen")).toBe("shows");
    expect(said("The Vancouver Rock Choir")).toBe("shows");
    expect(said("Vancouver Giants vs. Victoria Royals")).toBe("outdoors");
    expect(said("vs. Cowichan Valley Capitals")).toBe("outdoors");
    expect(said("home game #9... Dec 18, 2026 vs Richmond (rescheduled to this date)")).toBe("outdoors");
    expect(said("ALO CF PACIFIC CENTRE: ALO RUNNERS CLUB")).toBe("outdoors");
    expect(said("BADASS BITCHES ( 80'S TRIBUTE )")).toBe("concerts");
    expect(said("Uptown Merry Market")).toBe("festivals");
    expect(said("[Social] Holiday Season Dim Sum")).toBe("food");
    expect(said("Christmas Eve Buffet at the Pier")).toBe("food");
    expect(said("圣诞自助餐")).toBe("food");
    expect(said("Advanced Knitting & Crocheting Circle")).toBe("arts");
    expect(said("Chinese Couplets Study Club 對聯學會")).toBe("arts");
    expect(said("Reading Club - Bring whatever your reading!")).toBe("arts");
    expect(said("FREE English & Japanese Language Exchange Sunday")).toBe("social");
    expect(said("社会人限定日本人ミートアップ")).toBe("social");
    expect(said("Frog and Toad Puppet Show and Let's Sing for the Holidays")).toBe("family");
    // a show before a game's "vs", for children before everything
    expect(said("Bloodfeud: Stand-up vs Improv")).toBe("shows");
    expect(said("Family Board Game Night")).toBe("family");
    expect(said("周末亲子手工市集")).toBe("family");
    expect(said("圣诞市集")).toBe("festivals");
  });

  it("or the one its Chinese name says, when its own name is a band's or says nothing", () => {
    const said = (title: string, titleZh: string | null) => withName(null, title, null, titleZh);
    expect(said("SHIELD / BRYNA MAEVE", "SHIELD / BRYNA MAEVE 音乐演出")).toBe("concerts");
    expect(said("JM6", "JM6 爵士乐现场")).toBe("concerts");
    expect(said("SPEAK OF THE DEVIL / WITCHY SISTERS", "SPEAK OF THE DEVIL / WITCHY SISTERS 演出")).toBe("concerts");
    expect(said("Wiggle Time", "Wiggle Time 律动时间")).toBe("family");
    expect(said("Open Mic", "脱口秀开放麦")).toBe("shows");
    expect(said("🎍 Open English Conversation – New Year’s Day Special", "元旦英语对话专场")).toBe("social");
    expect(said("Scrabble Club", "Scrabble 拼字游戏俱乐部")).toBe("social");
    expect(said("Reading and Critiquing Session", "阅读与评论环节")).toBe("arts");
    expect(said("FLAMES @ STEELERS", "FLAMES @ STEELERS 冰球比赛")).toBe("outdoors");
    expect(said("MAN U VIEWING PARTY - THURSDAY JAN 7TH - 1PM", "曼联足球观赛派对")).toBe("social");
    expect(said("New Year’s Eve Three Course Menu", "跨年三道菜晚宴")).toBe("food");
    // its own name first
    expect(said("Happy Hour Comedy", "欢乐时光音乐演出")).toBe("shows");
    // help and services stay without; so does one with no Chinese yet
    for (const zh of ["老年人技术辅导", "新移民安置服务", "移动图书馆", "青少年大使项目", "Imagination Station 创意站"]) expect(kindFromChinese(zh)).toBeNull();
    expect(said("JM6", null)).toBeNull();
    // one that has a category keeps it
    expect(withName("food", "New Year’s Eve Gala", "ai", "跨年音乐演出")).toBe("food");
  });

  it("stays without when its name doesn't say: a class, a clinic, help, a bare name", () => {
    for (const title of [
      "Citizenship Preparation Workshop (In Person)",
      "Canada Revenue Agency & Service Canada: Drop-in Clinic",
      "Tech Help",
      "Smartphone Tips and Tricks",
      "Video Editing 102: Colour Grading and Effects",
      "Digitization Orientation",
      "Library Champions Project",
      "42nd Street",
      "TIME WARP",
      "Christmas At Fezziwig's",
      "Details To Follow: Office Holiday",
      "Winter Discovery Days",
    ])
      expect(kindFromName(title), title).toBeNull();
  });

  it("one that has a category keeps it, whatever its name says", () => {
    expect(withName("arts", "Swan Lake from the Paris Ballet")).toBe("arts");
    expect(withName("social", "Holiday Party with Live Music")).toBe("social");
    expect(withName("arts", "Family Art Workshop")).toBe("arts");
    expect(withName(null, "Holiday Party with Live Music")).toBe("concerts");
    expect(withName(null, "Tech Help")).toBeNull();
  });

  it("a story time filed elsewhere, by its source's labels or the AI, is for families; Steve's own choice stays", () => {
    expect(withName("arts", "Family Storytime", "ai")).toBe("family");
    expect(withName("arts", "Babytime", "ai")).toBe("family");
    // Richmond's library: its own labels read as 文化展览 (10 December 2026)
    expect(withName("arts", "Family Storytime", null)).toBe("family");
    expect(withName("arts", "Family Storytime", "steve")).toBe("arts");
    expect(withName("arts", "Author Talk: Stories of Food", "ai")).toBe("arts");
    expect(withName("arts", "Author Talk: Stories of Food", null)).toBe("arts");
  });
});

describe("a night out a seller files under food or the outdoors", () => {
  it("is what its name says (Eventbrite, 24 December 2026); a tasting, a buffet and a hike stay", () => {
    expect(withName("food", "VIP Thursdays FREE Entry Guest List", "rule")).toBe("nightlife");
    expect(withName("food", "The Real NYE COUNTDOWN Drag Show", "rule")).toBe("shows");
    expect(withName("food", "Karaoke Wednesdays at Mangos", "rule")).toBe("social");
    expect(withName("outdoors", "New Years Eve Cruise Party 2027", "rule")).toBe("nightlife");
    expect(withName("food", "Dinner with Santa – Christmas Dinner Cruise", "rule")).toBe("food");
    expect(withName("food", "Christmas Day Buffet", "rule")).toBe("food");
    expect(withName("outdoors", "Snowshoe & Stand-Up Comedy", "rule")).toBe("outdoors");
    // the AI read more than the name, and Steve chose
    expect(withName("food", "Karaoke & Hot Pot Night", "ai")).toBe("food");
    expect(withName("food", "Karaoke & Hot Pot Night", "steve")).toBe("food");
  });

  it("on the stage by its source's label, a class or a game by its name (30 December 2026)", () => {
    expect(withName("shows", "2-Day Introduction to Life Drawing - 18+", "rule")).toBe("arts");
    expect(withName("shows", "CHARCUTERIE BOARD - Pottery Handbuilding Workshop - JAN 9", "rule")).toBe("arts");
    expect(withName("shows", "'Joyful January' - Opening Reception", "rule")).toBe("arts");
    expect(withName("shows", "Sanctuary Dungeons & Dragons (D&D)", "rule")).toBe("social");
    // a show is one, and so is what its name says nothing of, or something else on a stage
    for (const t of ["NYE at TIC", "Choral Evensong", "National Theatre Live: Les Liaisons Dangereuses", "Paint Night Improv", "A Family Christmas Carol"]) expect(withName("shows", t, "rule")).toBe("shows");
    expect(withName("shows", "The Drawing Room", "ai")).toBe("shows");
  });

  it("what begins at nine or later and says nothing is a night out", () => {
    const late = (title: string, titleZh: string | null, start: string) => withName(null, title, null, titleZh, start);
    expect(late("REAL LOVE", "REAL LOVE", "2027-01-09T22:00:00-07:00")).toBe("nightlife");
    expect(late("Roxy Rush", "Roxy Rush 返校派对", "2027-01-07T21:00:00-07:00")).toBe("nightlife");
    expect(late("Saturna & Friends at SUBculture Saturdays", "SUBculture Saturdays: Saturna 与好友演出", "2027-01-09T21:30:00-07:00")).toBe("nightlife");
    expect(late("Open Mic", "脱口秀开放麦", "2027-01-07T21:00:00-07:00")).toBe("shows");
    for (const start of ["2027-01-11T19:30:00-07:00", "2027-01-11", "2027-01-11T00:30:00-07:00"]) expect(late("Emergence", null, start)).toBeNull();
  });

  it("and more of what the Chinese name says", () => {
    const said = (title: string, titleZh: string) => withName(null, title, null, titleZh);
    expect(said("Teen Colouring Club", "青少年涂色俱乐部")).toBe("arts");
    expect(said("Tiny Night", "微型绘画之夜")).toBe("arts");
    expect(said("Medieval, Medievalism, and Manga", "中世纪、中世纪主义与漫画讲座")).toBe("arts");
    expect(said("Health Talk with Dr Handford", "Handford 医生的健康讲座")).toBeNull();
    expect(said("Books and Blocks", "Books and Blocks 书籍与积木")).toBe("family");
    expect(said("Dairy Barn Day Pass", "EcoFarm Discovery Centre 入场券")).toBe("family");
    expect(said("[+19] Gaymers @ Numbers Cabaret", "Gaymers 游戏社交聚会")).toBe("social");
    expect(said("【FREE】No-Gi Brazilian Jiu-Jitsu", "免费 No-Gi 巴西柔术体验课")).toBe("outdoors");
    expect(said("Neal Ryan Performance", "Neal Ryan 现场表演")).toBe("concerts");
    expect(said("Caulfield School of Dance: Preview Show", "Caulfield School of Dance 预览演出")).toBe("shows");
  });

  it("a jigsaw called jazz is no concert", () => {
    expect(kindFromName("Christmas Break Fun - Jigsaw Puzzle Jazz!")).toBe("social");
  });
});

describe("a venue or an address that names no place", () => {
  it("isn't shown: a dash, question marks, TBA", () => {
    expect(["-", "???", " — ", "TBA", "tbd", "N/A", "To be announced", "待定", "", null].map(placeText)).toEqual(Array(10).fill(null));
    expect(placeText("Stanley Park")).toBe("Stanley Park");
    expect(placeText("610 Pipeline Rd")).toBe("610 Pipeline Rd");
    expect(placeText("本那比中央公园")).toBe("本那比中央公园");
    expect(placeText("TBA Gallery")).toBe("TBA Gallery");
  });

  it("the name on one line, the street on the next (26 December 2026)", () => {
    const shown = (venue: string | null, address: string | null) => Object.values(placeShown(venue, address));
    expect(shown("Amelia Douglas Gallery, Fourth Floor North, Douglas College, 700 Royal Ave., New Westminster", "700 Royal Avenue, New Westminster, BC V3M 5Z5")).toEqual(["Amelia Douglas Gallery, Fourth Floor North, Douglas College", "700 Royal Avenue, New Westminster, BC V3M 5Z5"]);
    expect(shown("Studio 5, 927 Granville Street, Vancouver", null)).toEqual(["Studio 5", "927 Granville Street, Vancouver"]);
    expect(shown("501 Denman Street, Vancouver, BC, Canada", "501 Denman Street")).toEqual(["501 Denman Street", "501 Denman Street"]);
    expect(shown("The Cabinet | Room 4390 – SFU School for the Contemporary Arts", "The Cabinet | Room 4390 – SFU School for the Contemporary Arts, 149 W. Hastings St., Vancouver")).toEqual(["The Cabinet | Room 4390 – SFU School for the Contemporary Arts", "149 W. Hastings St., Vancouver"]);
    expect(shown("1240 Thurlow St", "1240 Thurlow Street, Vancouver, BC V6E 1M8")).toEqual(["1240 Thurlow Street", "1240 Thurlow Street, Vancouver, BC V6E 1M8"]);
    expect(shown("War Memorial Gymnasium", "War Memorial Gymnasium, Vancouver, BC")).toEqual(["War Memorial Gymnasium", null]);
    expect(shown("Pot Spot Studio, Gore Avenue, Vancouver, BC, Canada", "721 Gore Avenue")).toEqual(["Pot Spot Studio, Gore Avenue", "721 Gore Avenue"]);
    expect(shown("West Gym, Burnaby, BC", null)).toEqual(["West Gym", null]);
    // as they are: a room, a floor, a name with a number in it, a place with no street
    for (const [venue, address] of [["Vancouver Art Gallery · 2nd Floor", "750 Hornby Street"], ["Arena 5 at the ARENAS at Langley Events Centre", "7888 200 Street"], ["Hall 2, Level 1", null], ["4940 No. 3 Road · Unit 304", "4940 No. 3 Road"], ["Stanley Park", null], [null, "610 Pipeline Rd"]] as const) expect(shown(venue, address)).toEqual([venue, address]);
    expect(shown("???", "-")).toEqual([null, null]);
  });
});
