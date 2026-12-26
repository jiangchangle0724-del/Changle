/**
 * How the Chinese characters in our song lists are typed (Dec 22): a syllable, then the characters it
 * writes. So a song is found the way a KTV's own screen finds it: 告白气球 by gbqq, gaobaiqiqiu, or
 * gao bai. Made from the names in data/songs.ts and data/djSongs.ts with pinyin-pro, which reads a
 * character by the words around it (快乐 le, 音乐 yue: those few are under both). One that isn't here
 * isn't found this way; by its name it still is.
 */
const TABLE = "a阿啊嗄ai爱艾埃哀暧an安暗岸按俺案ao傲拗奥ba把霸八吧巴爸bai拜白百佰摆柏掰败呗ban半板斑版班搬伴般绊坂bang膀棒邦浜bao豹堡宝抱薄保包爆报暴bei悲北辈杯被贝背蓓倍碑备ben奔本beng蹦崩bi比彼笔碧闭壁璧必避逼bian边变遍便変biao表标飙bie别鳖bin宾斌bing冰并病丙兵饼秉氷bo玻搏播伯波博啵泊bu不布部步卜哺补歩ca擦cai猜才彩菜蔡踩采财can餐璨残灿蚕cang舱藏沧苍cao操草曹ce册侧测cen岑ceng曾层cha茶差插叉刹查chai钗chan缠蝉chang唱长场常畅偿敞昌chao朝潮巢抄超焯che车彻chen尘晨陈衬沉辰臣cheng城称承成丞程乘橙诚澄乗chi吃迟痴翅池持赤敕耻chong虫宠重崇冲chou愁抽丑仇chu出触除初处楚chuan传串船川穿chuang窗创床闯chui吹槌chun春纯淳蠢唇椿ci次刺此瓷慈词辞糍赐茨cong聪从葱匆丛cui崔璀催翠cun存村吋cuo错蹉da达大打答搭dai带大代戴待袋歹贷帯黛dan但弹丹单蛋淡胆诞担dang当荡铛党dao到道岛刀稻倒祷盗稲de的德得deng等灯登邓凳di滴底弟低地第迪帝敌𬱖睇笛狄dian电巅店点癫典惦颠殿diao调掉刁die蝶畳ding定顶丁叮dong洞动东懂冬董冻栋dou都斗豆兜窦du毒杜都独渡度妒读赌duan断段短dui队对堆碓dun敦顿duo堕朵多哆e恶额鳄饿悪鹅en恩er儿二尔而耳贰fa法发罚乏発髪fan反饭凡帆烦翻范繁返犯番fang方放房防芳坊仿fei肺飞啡非费菲妃肥扉fen芬分愤粉份奋焚feng风疯凤奉烽峰蜂枫讽锋封冯逢fou否fu福夫赋蜉付浮符褔父馥复服富腐伏ga旮gai丐该盖改gan柑干甘赶肝敢感橄gang港钢刚冈纲岗gao高告搞糕羔ge个歌搁隔割格阁哥革gei给gen跟根geng更耿gong功公共工恭供宫攻gou够狗构购苟沟gu故鼓古孤谷姑辜顾骨gua挂瓜guai怪乖guan馆关管冠惯观灌棺贯観関guang光广広gui瑰桂规归贵鬼龟闺轨帰gun滚棍guo国果过郭裹ha哈hai还海孩害骸han寒涵汉韩含翰晗瀚喊憾hang行航hao好豪号浩毫郝昊灏he河荷合和盒何呵赫喝贺hei黑嗨嘿hen很狠痕恨heng恒横hong虹红宏洪鸿hou后候厚喉猴逅hu虎湖乎狐互忽瑚蝴户呼胡护糊琥hua花话华滑化桦画嬅哗划huai怀坏壊huan还欢缓唤换幻患环奂huang黄皇凰谎徨荒簧hui灰回会挥慧惠悔汇蕙辉绘毁晖恵彗hun魂婚荤混huo霍火活或惑伙祸ji记纪吉极机击济继寂几基季际及忌圾己集级羁计即迹犄棘鸡积脊急技激稽祭伎jia甲家假佳嘉加价驾嫁架岬夹jian件见间建健剑简贱渐茧肩键箭减翦剪煎尖坚菅缄jiang江姜强将降酱讲蒋桨jiao脚叫娇角教交轿觉焦骄较胶礁椒jie杰界解结借节劫接姐婕街揭戒睫玠诫阶介截jin近金今尽进矜锦劲紧禁晋襟津斤jing经静晶睛鲸镜京精敬景惊靖菁荆井境経警径jiu旧九揪酒久就救玖疚ju剧橘炬局俱句巨据居拒惧具距菊举驹juan卷娟鹃jue倔角爵觉绝决抉诀覚jun军君俊钧浚ka卡咖喀kai开凯楷恺kan看冚kang康抗kao靠ke克颗渴可刻课客壳科珂keng铿kong空孔恐kou口扣ku库哭苦枯裤酷kua夸kuai快块筷kuan宽款kuang狂况kui傀葵kun昆坤困kuo阔la拉啦垃旯辣lai来赖莱lan岚蓝兰阑烂榄澜懒缆lang浪狼郎朗螂lao老烙姥劳le了乐嘞勒楽lei儡泪类肋雷蕾涙leng冷li理礼璃隶里利李离丽狸力莉骊黎立粒鲤梨励笠豊喱lia俩lian恋炼练脸联链连莲敛帘梿涟廉liang良亮两梁谅靓凉liao了聊lie猎烈裂列猟lin林临淋琳麟拎鳞ling灵令龄零另玲铃凌领羚翎岭绫霊liu刘留流六柳榴溜瑠long龙隆泷笼滝lou楼漏lu路卢露鹿庐鹭鲁录luan乱lun轮伦论纶luo螺落罗裸络洛骆lv履旅缕绿率侣吕律ma吗骂马妈嘛麻玛码mai麦脉迈卖买埋man满漫慢曼蛮蔓満mang盲忙芒mao毛冒猫帽茅茂昴me么mei玫没美眉每梅妹昧袂men们门闷meng梦孟蒙蜢儚檬盟mi密靡秘迷蜜咪弥米糸mian面绵眠棉冕勉免miao妙秒渺喵描mie灭咩min民敏ming明名命铭鸣mo没魔摩寞默末模陌莫沫黙茉漠mou某mu目木暮模牧墓姆慕幕母沐na拿那哪纳娜雫nai乃妳奈奶nan喃男难楠南娚nang囊nao闹恼脑瑙ne呢nei内neng能ni你尼妮逆匿泥拟倪nian年念黏撚廿niang娘酿嬢niao鸟nie乜涅nin您ning宁凝柠niu牛纽nong浓农nu奴怒努nuan暖nuo挪诺糯nv女o噢ou欧偶鸥pa怕趴爬杷帕pai派排牌拍pan盼叛潘畔盘pang胖旁彷pao跑泡抛pei配佩沛陪呸珮peng朋蓬彭碰篷pi披皮批匹劈枇pian偏骗片piao飘漂票嫖pin贫品频拚拼ping平瓶凭苹萍评po婆破坡pu朴普谱葡仆qi起奇七齐气乞其祈期旗琪骑启棋器泣栖绮弃淇妻契凄企気汽崎鳍斉qia恰qian前千潜牵浅钱倩谦缱欠纤qiang蔷强锵呛墙跄qiao桥巧悄窍俏乔qie切且茄怯qin秦琴亲勤沁芹寝檎qing请情轻青清庆晴蜻倾顷qiong穷qiu球秋丘求qu区去曲屈取駆quan全圈拳绻荃泉券que雀却阙鹊缺阕qun群ran然燃染rang让rao扰re热惹ren人仁任刃认reng仍ri日rong容戎荣蓉融栄绒rou柔肉ru入如乳汝茹ruan软阮rui瑞蕊芮ruo若弱sa洒撒萨sai赛san三伞散sang桑sao骚se色sen森seng僧sha啥杀沙傻砂纱煞莎shan山闪珊删衫善姗shang伤上商裳尚殇赏shao少烧韶she舍社舌shen什身神深绅燊伸蜃申沈sheng盛声生升圣胜剩省shi失世士事十时是石驶市实视始师诗使拾识式释室屎氏湿狮逝食饰誓実势shou手瘦兽收受首守寿獣shu束舒熟树叔属书淑数术输暑梳墅shua唰耍shuai帅甩衰shuang双爽霜shui水谁睡shun瞬顺shuo说烁硕朔si四似死思斯司私丝肆鸶厮song颂宋嵩送松su苏宿素俗诉suan算酸sui岁碎随隧歳sun孙损suo娑所索锁缩ta他她塔踏蹋tai太台态汰泰tan弹叹谈谭滩坦探tang堂塘汤唐淌糖棠倘tao涛桃套逃陶韬讨淘萄te特teng疼腾藤ti替体题提梯啼tian天田甜畑tiao跳调条tie铁帖鉄贴ting婷听停亭庭蜓廷霆艇町聴厅tong痛童彤同桶通瞳tou头透偷投tu突途图涂屠図土tuan团団tui退蜕tuo拖托陀脱妥驼佗拓wa娃袜瓦蛙wai外wan晚万玩顽完弯婉挽湾菀丸wang忘王往望汪网妄亡旺惘wei威未味惟薇尾为微伟猬唯卫围苇玮位维纬危蔚违巍韦魏喂谓慰伪委炜wen问雯文吻温纹汶闻稳weng瓮wo我握窝涡wu无乌物午五唔舞吴伍骛雾悟误屋勿污吾武务xi稀喜兮嘻习系嬉西隙夕希惜吸蜥戏细汐洗悉袭席唏囍熹xia下夏侠霞xian先咁贤限线弦现险仙献鲜娴険纤xiang湘想向像响巷相享翔香项乡祥象郷xiao潇小晓笑逍消宵霄孝效校肖萧咲xie些写鞋谢携邪协蟹屑邂xin新信心馨辛欣昕忻xing幸行星性醒兴姓形型杏xiong胸兄熊雄匈xiu修羞秀袖xu徐旭许需续序绪虚嘘须xuan宣炫悬轩选旋萱漩玄璇xue雪血学薛xun寻勋迅旬巡ya涯亚鸦雅呀丫崖哑牙娅yan烟颜沿言衍眼演燕艳盐验岩延艶雁胭燄炎妍験研彦yang仰样烊洋阳杨漾氧鸯恙羊様yao薬曜瑶要遥夭摇药腰尧谣耀妖姚ye夜耶叶也野爷页液业yi一以义异已逸忆意衣遗易依驿翊伊艺乙翼怡呓蜴壹议奕移医宜疑仪谊亿倚漪溢椅駅yin音印因阴银隐引吟饮殷姻尹ying赢迎英影应萤莹颖硬莺樱荧桜鹰映yong用永泳勇拥咏涌踊you由有友游蝣又忧幽宥右佑油邮犹诱优悠yu宇遇雨喻语与娱渝鱼钰于玉愚愈羽余育豫寓屿予郁欲逾狱浴渔瑜预域庾yuan元远愿原袁园院源冤圆缘员鸳怨苑円縁渕yue月乐岳约悦越跃粤玥yun云韵运芸允陨伝za咋zai在再灾仔载栽zan咱赞暂zang葬zao燥早糟澡造ze则责择泽沢zen怎zeng赠憎zha眨扎炸渣zhai债宅zhan战詹站占栈盏展zhang长张掌章障丈蟑zhao找召照赵罩沼zhe这蔗者着折哲喆zhen真震阵珍枕针甄镇贞臻振姫侦zheng正拯证郑症睁征蒸筝争整zhi挚之支只直知志致至智执质止值汁纸指芷制职芝祗脂治痣zhong中种重忠仲钟终众衷zhou周洲宙粥州咒舟昼zhu主逐著柱诛祝茱住朱注煮烛珠驻助渚竹zhuan传转专転zhuang庄状装撞壮zhui追坠椎zhuo着桌灼濯卓zi子自字姿姊滋紫兹籽梓资髭zong纵总宗踪zou走奏zu足族祖租卒阻zuan钻zui罪最嘴醉酔zun尊鳟zuo座做作左昨";

let map: Map<string, string[]> | null = null;
const syllables = new Set<string>();
/** the syllables a character is read as (none: it is not one of these) */
export function waysOf(c: string): readonly string[] {
  if (!map) {
    map = new Map();
    for (const [, syllable, chars] of TABLE.matchAll(/([a-z]+)([^a-z]+)/g)) {
      syllables.add(syllable);
      for (const x of chars) map.set(x, [...(map.get(x) ?? []), syllable]);
    }
  }
  return map.get(c) ?? [];
}

const HAN = /\p{Script=Han}/u;

/** a whole syllable, as one is written (qing, but not qin of qing, nor my) */
export const isSyllable = (letters: string) => {
  waysOf("a");
  return syllables.has(letters);
};

/**
 * Whether the letters typed are a name's, from its start: each character by its first letter or its
 * whole syllable, the last by as much of it as is typed yet. 2: the whole name, 1: how it starts, 0: no.
 * `letters`: small ones, nothing between them, two at least (or `least`). `name`: folded as for any search (no spaces, no marks).
 */
export function typedAs(letters: string, name: string, least = 2): 0 | 1 | 2 {
  if (letters.length < least || !letters || !HAN.test(name)) return 0;
  // (most of ten thousand names don't even begin with the first letter)
  const one = name[0];
  if (HAN.test(one) ? !waysOf(one).some((w) => w[0] === letters[0]) : one !== letters[0]) return 0;
  const cs = Array.from(name);
  const from = (i: number, at: number): 0 | 1 | 2 => {
    if (at === letters.length) return i === cs.length ? 2 : 1;
    if (i === cs.length) return 0;
    const got: (0 | 1 | 2)[] = [0];
    for (const way of HAN.test(cs[i]) ? waysOf(cs[i]) : [cs[i]]) {
      if (way.startsWith(letters.slice(at))) got.push(i === cs.length - 1 ? 2 : 1);
      else if (letters.startsWith(way, at)) got.push(from(i + 1, at + way.length));
      if (way.length > 1 && way[0] === letters[at]) got.push(from(i + 1, at + 1));
    }
    return Math.max(...got) as 0 | 1 | 2;
  };
  return from(0, 0);
}
