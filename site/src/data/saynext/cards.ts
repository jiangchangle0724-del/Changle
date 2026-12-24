/**
 * 接得上's own cards (Dec 24), each language its own: kinds of words to take turns at in Chinese, and in English
 * things for Last Letter and ways into a chain of compounds. `say` is a handful of answers, shown once the fuse is out.
 */
export type Shape = { name: string; tip: string; say: string };

/** 叠词: ABB first and most often, then its cousins */
export const SHAPES: Shape[] = [
  { name: "ABB", tip: "像「绿油油」", say: "红彤彤 黑漆漆 白花花 金灿灿 胖乎乎 笑嘻嘻 热腾腾 冷冰冰" },
  { name: "ABB，说颜色", tip: "像「绿油油」", say: "红彤彤 黑乎乎 白茫茫 金灿灿 黄澄澄 绿莹莹 灰蒙蒙 红艳艳" },
  { name: "ABB，说吃的", tip: "像「香喷喷」", say: "甜滋滋 辣乎乎 酸溜溜 热腾腾 脆生生 油腻腻 黏糊糊 咸津津" },
  { name: "ABB，说一个人", tip: "像「胖乎乎」", say: "傻乎乎 懒洋洋 笑眯眯 气呼呼 凶巴巴 美滋滋 文绉绉 慢吞吞" },
  { name: "ABB，说天气和地方", tip: "像「雾蒙蒙」", say: "暖洋洋 冷飕飕 湿漉漉 空荡荡 静悄悄 亮堂堂 阴森森 光秃秃" },
  { name: "AABB", tip: "像「高高兴兴」", say: "干干净净 马马虎虎 大大方方 热热闹闹 漂漂亮亮 吞吞吐吐 婆婆妈妈 风风火火" },
  { name: "AABC", tip: "像「津津有味」", say: "井井有条 念念不忘 滔滔不绝 跃跃欲试 洋洋得意 步步高升 依依不舍 蒸蒸日上" },
  { name: "ABCC", tip: "像「小心翼翼」", say: "得意洋洋 大名鼎鼎 气喘吁吁 众目睽睽 生机勃勃 可怜巴巴 风度翩翩 金光闪闪" },
  { name: "ABAC", tip: "像「一心一意」", say: "百发百中 自言自语 大手大脚 不三不四 有说有笑 十全十美 无忧无虑 多才多艺" },
  { name: "ABAB", tip: "像「研究研究」", say: "考虑考虑 商量商量 打扮打扮 收拾收拾 热闹热闹 休息休息 认识认识 学习学习" },
  { name: "「一」开头的成语", tip: "像「一帆风顺」", say: "一马当先 一见钟情 一鸣惊人 一毛不拔 一清二楚 一刀两断 一石二鸟 一无所有" },
  { name: "带数字的成语", tip: "像「七上八下」", say: "三心二意 四面八方 五湖四海 十全十美 百里挑一 千军万马 九牛一毛 六神无主" },
  { name: "带动物的成语", tip: "像「画蛇添足」", say: "守株待兔 对牛弹琴 虎头蛇尾 狗急跳墙 井底之蛙 亡羊补牢 鸡飞蛋打 马到成功" },
  { name: "「不…不…」", tip: "像「不三不四」", say: "不知不觉 不慌不忙 不大不小 不伦不类 不紧不慢 不明不白 不折不扣 不冷不热" },
  { name: "「有…有…」", tip: "像「有说有笑」", say: "有头有脸 有板有眼 有血有肉 有吃有喝 有来有往 有声有色 有情有义 有始有终" },
  { name: "带「大」和「小」的词", tip: "像「大材小用」", say: "大同小异 小题大做 大街小巷 大惊小怪 大呼小叫 因小失大 以小见大 大事化小" },
  { name: "带「东」「西」「南」「北」的词", tip: "像「东张西望」", say: "南辕北辙 声东击西 走南闯北 天南地北 东拼西凑 南腔北调 东奔西跑 南来北往" },
  { name: "带身体部位的成语", tip: "像「手忙脚乱」", say: "眉开眼笑 目瞪口呆 口是心非 头重脚轻 愁眉苦脸 耳聪目明 大手大脚 肝胆相照" },
];

/** Last Letter: what everybody has to stay with, and the word it starts from */
export const LETTER_THINGS: { name: string; first: string; say: string }[] = [
  { name: "Animals", first: "tiger", say: "rabbit, turtle, elephant, toad, donkey, yak, kangaroo, otter" },
  { name: "Food", first: "pasta", say: "apple, egg, garlic, cheese, eggplant, taco, onion, nuts" },
  { name: "Cities and countries", first: "Vancouver", say: "Rome, Egypt, Toronto, Oslo, Oman, Norway, York, Kenya" },
  { name: "Things in a kitchen", first: "spoon", say: "napkin, noodles, sink, kettle, egg timer, rice cooker, rack, knife" },
  { name: "Things you can wear", first: "scarf", say: "flip-flops, shirt, tie, earrings, socks, sandals, sweater, robe" },
  { name: "Jobs", first: "doctor", say: "ranger, reporter, roofer, realtor, rapper, reverend, DJ, judge" },
  { name: "First names", first: "Kevin", say: "Nora, Alex, Xavier, Ryan, Nick, Karen, Naomi, Isaac" },
  { name: "Things at the beach", first: "sand", say: "dog, gull, lifeguard, dive mask, kite, eel, lemonade, earplugs" },
  { name: "Verbs", first: "dance", say: "eat, tell, laugh, hug, give, end, drink, kick" },
  { name: "Movies and shows", first: "Titanic", say: "Cars, Shrek, Klaus, Seinfeld, Dune, Elf, Friends, Snatch" },
  { name: "Brands", first: "IKEA", say: "Apple, Epson, Nike, eBay, Yahoo, Oreo, Old Navy, YouTube" },
  { name: "Things in a bathroom", first: "towel", say: "lotion, nail file, eyeliner, razor, rubber duck, kids' shampoo, ointment, toothpaste" },
  { name: "Sports and games", first: "tennis", say: "soccer, rugby, yoga, archery, yahtzee, equestrian, netball, luge" },
  { name: "Things that are loud", first: "drum", say: "motorcycle, engine, elephant, train, neighbour, rocket, trumpet, thunder" },
  { name: "Anything you can pack", first: "socks", say: "shampoo, oranges, sunscreen, notebook, keys, shoes, snacks, sleeping bag" },
  { name: "Any word at all", first: "party", say: "yellow, window, water, river, rain, night, tree, eagle" },
  { name: "Any word, five letters or more", first: "winter", say: "rabbit, train, night, tomato, orange, eager, robot, tiger" },
  { name: "Adjectives", first: "happy", say: "yellow, wild, dull, lazy, young, good, dirty, yummy" },
];

/** Word Chain: each compound starts with the word the last one ended on */
export const CHAINS = [
  "rainbow, bow tie, tie break, breakfast, fast food, food court, courthouse, houseboat",
  "sunflower, flowerpot, pot roast, roast beef, beefcake, cakewalk, walkway, wayside",
  "snowball, ballroom, room key, keycard, cardboard, board game, game show, showtime",
  "fireman, manhole, hole punch, punch line, line dance, dance floor, floorboard, boardwalk",
  "honeymoon, moonlight, lighthouse, housework, workbook, bookcase, case study, study hall",
  "toothbrush, brush fire, firework, workshop, shoplift, lift off, offside, sidekick",
  "basketball, ball game, game night, nightclub, club sandwich, sandwich board, boardroom, room service",
  "popcorn, cornfield, field trip, trip wire, wire mesh, mesh bag, bagpipe, pipeline",
  "birthday, daydream, dream team, teamwork, workout, outside, side dish, dishwasher",
  "hot dog, doghouse, house party, party hat, hat trick, trick question, question time, time machine",
  "ice cream, cream cheese, cheesecake, cake pop, pop star, starfish, fish tank, tank top",
  "backpack, pack rat, rat race, race car, car wash, washroom, room key, keyboard",
  "football, ball girl, girl band, bandstand, standoff, offside, sideshow, showroom",
  "coffee table, tablecloth, cloth bag, bag lunch, lunch box, box office, office chair, chairlift",
  "airport, port wine, wine glass, glass door, doorbell, bell pepper, pepper spray, spray paint",
  "eyeball, ball pit, pit stop, stop sign, sign language, language school, school bus, bus stop",
  "sandcastle, castle wall, wallpaper, paper plane, plane ticket, ticket booth, booth seat, seat belt",
  "grandmother, motherland, landlord, Lord Mayor, mayor's office, office party, party trick, trick shot",
  "cupcake, cake stand, stand-up, uptown, town house, house plant, plant pot, potluck",
  "superman, mankind, kind heart, heartbeat, beatbox, box set, setback, backyard",
  "maple leaf, leaf pile, pile up, upstage, stage door, doorstep, stepladder, ladder truck",
  "pancake, cake mix, mixtape, tape deck, deck chair, chairman, man cave, cave bear",
  "thunderstorm, storm cloud, cloud nine, nine to five, five star, star sign, signpost, postcard",
  "handshake, shakedown, downtown, town hall, hallway, waypoint, pointless, less is more",
];
