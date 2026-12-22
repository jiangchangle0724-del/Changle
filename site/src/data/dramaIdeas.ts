import type { T } from "../i18n";
import type { DramaLevel } from "./dramaKit";

/**
 * 戏精大赏 · 现编一出: ideas to throw in with one tap, for a table that can't think of any. Each is half a
 * story already: something that has gone wrong, for the writer to find who did it. `hot` ones are for
 * a spicy table; `grown`, not for one with children (全家模式).
 */
export type Idea = T & { hot?: boolean; grown?: boolean };

const i = (zh: string, en: string, more: Pick<Idea, "hot" | "grown"> = {}): Idea => ({ zh, en, ...more });

export const IDEAS: Idea[] = [
  i("老板年会掉了假发", "The boss's wig fell off at the party"),
  i("猫突然会说话了", "The cat has started talking"),
  i("相亲对象带来了全家人", "The blind date brought the whole family", { grown: true }),
  i("群里发错了语音", "A voice message in the wrong group chat"),
  i("外星人来吃火锅", "Aliens turned up for hot pot"),
  i("奶奶中了彩票不肯说", "Grandma won the lottery and won't say"),
  i("婚礼蛋糕被咬了一口", "Someone bit the wedding cake"),
  i("一只龙虾越狱了", "A lobster has escaped"),
  i("邻居半夜吹唢呐", "The neighbour plays the suona at midnight"),
  i("快递里是一只活鸭子", "There was a live duck in the parcel"),
  i("最后一个小笼包不见了", "The last soup dumpling is gone"),
  i("皇上迷上了网购", "The emperor is hooked on online shopping"),
  i("全家都在装睡", "The whole family is pretending to be asleep"),
  i("会说话的马桶", "A toilet that talks back"),
  i("滑雪场停电了", "A power cut at the ski hill"),
  i("一只浣熊拿走了车钥匙", "A raccoon has the car keys"),
  i("老师突然来家访", "The teacher dropped in unannounced"),
  i("机器人管家要辞职", "The robot butler is quitting"),
  i("合照里多了一个人", "There's one extra person in the photo"),
  i("谁把空调开到了三十度", "Who set the thermostat to thirty?"),
  i("寿星不记得自己几岁", "The birthday star forgot their age"),
  i("奶茶里吃出一枚戒指", "There was a ring in the bubble tea"),
  i("健身教练偷吃炸鸡", "The trainer was caught with fried chicken"),
  i("广场舞抢地盘", "A turf war over the dance square"),
  i("圣诞老人走错了门", "Santa got the wrong house"),
  i("无人机送错了外卖", "The drone delivered someone else's dinner"),
  i("导游自己也迷路了", "The tour guide is lost too"),
  i("一箱会发光的饺子", "A box of glowing dumplings"),
  i("没人点的那首歌自己响了", "A song nobody picked started playing"),
  i("搬家公司搬错了房子", "The movers emptied the wrong house"),
  i("爸爸的菜谱被卖了", "Someone sold Dad's secret recipe"),
  i("全公司的椅子都不见了", "Every chair in the office is gone"),
  i("沙发底下有一支口红", "There's a lipstick under the sofa", { hot: true }),
  i("前任坐在主桌", "The ex is at the head table", { hot: true }),
  i("两个陌生人穿了情侣装", "Two strangers in matching couple shirts", { hot: true }),
  i("一条「到家了吗」", "One text: “Home safe?”", { hot: true }),
  i("两口子拿错了对方的手机", "The couple picked up each other's phones", { hot: true }),
  i("求婚戒指有两枚", "There are two engagement rings", { hot: true }),
  i("闺蜜早就认识新郎", "The bestie already knew the groom", { hot: true }),
  i("酒店寄来了会员积分", "Hotel points nobody can explain", { hot: true }),
  i("车载蓝牙放出了一段语音", "The car speakers played a private voice message", { hot: true }),
  i("同一天来了两个男朋友", "Two boyfriends, one birthday", { hot: true }),
];

/** What this table may be offered: a spicy one gets the spicy ones first. */
export function ideasFor(level: DramaLevel, family: boolean): Idea[] {
  if (family) return IDEAS.filter((x) => !x.hot && !x.grown);
  return level === "spicy" ? [...IDEAS.filter((x) => x.hot), ...IDEAS.filter((x) => !x.hot)] : IDEAS.filter((x) => !x.hot);
}
