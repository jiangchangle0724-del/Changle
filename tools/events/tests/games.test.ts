// A home game's name in Chinese (src/games.ts), on the titles Ticketmaster, Showpass and the PNE gave
// in December 2026.
import { describe, expect, it } from "vitest";
import { gameInChinese } from "../src/games";

describe("a game's name in Chinese", () => {
  it("says the sport and both teams", () => {
    expect(gameInChinese("Vancouver Canucks vs. Los Angeles Kings")).toBe("冰球赛：温哥华加人队对阵洛杉矶国王队");
    expect(gameInChinese("Vancouver Canucks vs. Tampa Bay Lightning")).toBe("冰球赛：温哥华加人队对阵坦帕湾闪电队");
    expect(gameInChinese("Vancouver Canucks vs. Montréal Canadiens")).toBe("冰球赛：温哥华加人队对阵蒙特利尔加拿大人队");
    expect(gameInChinese("Vancouver Canucks vs St Louis Blues")).toBe("冰球赛：温哥华加人队对阵圣路易斯蓝调队");
    expect(gameInChinese("BC Lions v. Calgary Stampeders")).toBe("橄榄球赛：卑诗雄狮队对阵 Calgary Stampeders");
  });

  it("leaves a team's own name where no Chinese one is in use", () => {
    expect(gameInChinese("Abbotsford Canucks vs. Henderson Silver Knights")).toBe("冰球赛：阿伯茨福德加人队对阵 Henderson Silver Knights");
    expect(gameInChinese("Vancouver Giants vs. Kelowna Rockets")).toBe("冰球赛：温哥华巨人队对阵 Kelowna Rockets");
    expect(gameInChinese("Vancouver Goldeneyes vs. Seattle Torrent")).toBe("女子冰球赛：Vancouver Goldeneyes 对阵 Seattle Torrent");
    expect(gameInChinese("Langley Rivermen vs. Chilliwack Chiefs")).toBe("冰球赛：Langley Rivermen 对阵 Chilliwack Chiefs");
    expect(gameInChinese("Vancouver Whitecaps FC vs. Seattle Sounders FC")).toBe("足球赛：温哥华白帽队对阵 Seattle Sounders FC");
  });

  it("keeps what the seller adds", () => {
    expect(gameInChinese("Vancouver Canucks vs. Calgary Flames - Lunar New Year Night")).toBe("冰球赛：温哥华加人队对阵卡尔加里火焰队 - Lunar New Year Night");
    expect(gameInChinese("Vancouver Canucks vs. Calgary Flames (Rescheduled from Dec. 3)")).toBe("冰球赛：温哥华加人队对阵卡尔加里火焰队 (Rescheduled from Dec. 3)");
  });

  it("is only for the teams at home here", () => {
    for (const title of ["Coyote vs. Acme", "Sea Spray vs. Black Fish", "Bloodfeud: Stand-up vs Improv", "Richmond Sockeyes v. Chilliwack Jets", "SFU Men's Basketball vs Seattle Pacific", "Vancouver Canucks Open Practice", "Seattle Kraken vs. Vancouver Canucks", ""])
      expect(gameInChinese(title)).toBeNull();
  });
});
