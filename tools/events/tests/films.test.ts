// Films by the names Chinese moviegoers know (src/films.ts), on what the AI wrote of the cinemas' lists
// on 24 December 2026.
import { describe, expect, it } from "vitest";
import { filmInChinese, stageWords, withFilmName } from "../src/films";

const at = (source: string, title: string, titleZh: string | null, summaryZh: string | null = null, category: "arts" | "shows" | "concerts" = "arts") => {
  const e = withFilmName(source, category, { title, titleZh, summaryZh });
  return [e.titleZh, e.summaryZh];
};

describe("a film's name in Chinese", () => {
  it("is the one it's known by, however the cinema writes its title", () => {
    expect(filmInChinese("THE SHiNiNG")).toBe("闪灵");
    expect(filmInChinese("Monty Python’s The Meaning of Life")).toBe("人生七部曲");
    expect(filmInChinese("The Double Life of Véronique")).toBe("两生花");
    expect(filmInChinese("Dune: Part Three (Presented in 70mm)")).toBe("沙丘3");
    expect(filmInChinese("When Harry Met Sally...")).toBe("当哈利遇到莎莉");
    expect(filmInChinese("Three Colors: Blue")).toBe("蓝白红三部曲之蓝");
    expect(filmInChinese("That Day, on the Beach")).toBe("海滩的一天");
    expect(filmInChinese("Fatherland")).toBeNull();
  });

  it("replaces what the AI made up; a film not written down keeps its own name, never a guess", () => {
    expect(at("rio-theatre", "The Muppet Christmas Carol", "《睡魔圣诞颂歌》电影放映", "在 Rio Theatre 观看《The Muppet Christmas Carol》电影。")).toEqual(["《布偶圣诞颂歌》电影放映", "在 Rio Theatre 观看《布偶圣诞颂歌》电影。"]);
    expect(at("rio-theatre", "Fatherland", "《父亲》电影放映", "在 Rio Theatre 观看电影《Fatherland》。")).toEqual(["《Fatherland》电影放映", "在 Rio Theatre 观看电影《Fatherland》。"]);
    expect(at("park-theatre", "Dune: Part Three (Presented in 70mm)", "《沙丘：第三部分》70mm 电影放映")).toEqual(["《沙丘3》70mm 电影放映", null]);
    expect(at("rio-theatre", "The Big Lebowski", "The Big Lebowski 电影放映", "在 Rio Theatre 观看电影《谋杀绿脚趾》。")).toEqual(["《谋杀绿脚趾》电影放映", "在 Rio Theatre 观看电影《谋杀绿脚趾》。"]);
    expect(at("viff", "5 Centimeters Per Second (Live Action)", "《秒速五厘米》真人版")).toEqual(["《秒速5厘米》真人版", null]);
    // another's film night
    expect(at("bpl", "Special Film Screening: The Muppet Christmas Carol (1992)", "特别电影放映：《睡魔圣诞颂歌》(1992)")).toEqual(["特别电影放映：《布偶圣诞颂歌》(1992)", null]);
  });

  it("leaves alone what isn't a film, and what has no Chinese yet", () => {
    expect(at("rio-theatre", "Kevin McDonald Superstar (A Rock Opera)", "Kevin McDonald Superstar 摇滚歌剧", "名为《Superstar》的摇滚歌剧。", "shows")).toEqual(["Kevin McDonald Superstar 摇滚歌剧", "名为《Superstar》的摇滚歌剧。"]);
    expect(at("ticketmaster", "Elf: The Musical", "《Elf: The Musical》音乐剧", null, "shows")).toEqual(["《Elf: The Musical》音乐剧", null]);
    expect(at("cinematheque", "L’innocente", null)).toEqual([null, null]);
  });
});

describe("three words of the stage", () => {
  it("a panto is no mime, sketch comedy isn't drawn, burlesque isn't a strip show", () => {
    expect(stageWords("充满笑声的圣诞主题哑剧演出。", "Jack and the Beanstalk")).toBe("充满笑声的圣诞主题童话喜剧演出。");
    expect(stageWords("Kevin McDonald：即兴到素描喜剧工作坊", "From Improv to Sketch Comedy Workshop")).toBe("Kevin McDonald：即兴到短喜剧工作坊");
    expect(stageWords("角色素描实验室：素描喜剧", "Character Sketch Lab: Sketch Comedy")).toBe("角色短剧实验室：短喜剧");
    expect(stageWords("跨年脱衣舞表演秀。", "The Cheesecake Burlesque Revue")).toBe("跨年艳舞表演秀。");
    expect(stageWords("街头哑剧。", "Mime in the Park")).toBe("街头哑剧。");
    expect(stageWords("咖啡馆素描与社交聚会", "Sketching at a café")).toBe("咖啡馆素描与社交聚会");
  });
});
