# 真心话大冒险 · 世界各地的玩法和出处

题在 `site/src/data/truthWorld.ts`（2026-12-26，Steve：「可以再加世界上各个国家不同文化的玩法并且标明是哪个国家的」）：现在 334 张，100 个国家，真心话 88、大冒险 230、悄悄话 16，三档尺度都有。

其中 174 张是 2027-01-01 加的（Steve：「再多加一些增进友谊温暖的…可以是来自各个国家的也可以来一些网上比较火的…动作类的题库，或者一些国家或者文化传统类的行为」）：27 个新国家，29 张「网上很火」的，70 张是走心的（`warm`，卡片上有颗爱心），其余大多是要动起来的大冒险。

## 怎么写

- 一张卡两段，中间一条虚线。上面小字：哪个国家、当地叫什么、当地人怎么玩（`why`）。下面大字：现在你要做什么（`zh`、`en`），单独念出来也听得懂。数据里两段用 `|` 隔开写在一行。
- 只写当地人真的在做的事。不拿哪个国家开玩笑，不写跟信仰有关的，不写当地人不愿意被拿来玩的（毛利人的哈卡舞）。没有一张给台湾、香港、西藏单独标成一个国家。
- 惩罚只落在抽到卡的人身上。温和的不提喝酒，碰人也只是轻轻碰一下。要喝的都有一份给「自己定惩罚」的桌子用的说法（`custom` 是要做的事，`dry` 是上面那段）。
- 国家叫什么、用哪面旗，跟国王游戏的 `kingWorld.ts` 一样（测试盯着）。国旗在 `site/public/art/flags/`，circle-flags 2.8.3，缺的从同一个版本里拿。
- 新的加在自己那一类的最后：牌用位置记，2000 起（`truthFestive.ts` 的 `cardAt`），插在中间会让正在玩的桌子拿错牌。
- 网上火的玩法不算国家：`LANDS.online`，写「网上很火」，邮票是我们自己画的（`flags/online.svg`），`countries()` 和结算上的国旗都不数它。上面小字说清楚网上怎么玩，不写是谁发起的，不放别人的名字和商标。
- 加之前先查，查不到就不写。

## 查过的

跟国王游戏重的那些（德国碰杯、哥伦比亚圣诞前的打赌、瑞士奶酪火锅、法国的「范妮」、哈萨克斯坦追姑娘、巴布亚新几内亚转头、加纳的 Ampe、柬埔寨抛围巾球、巴基斯坦讲价的牛奶、拉脱维亚蕨花、罗马尼亚小枕头、俄罗斯小猫、波兰「苦啊」、巴西水果沙拉、丹麦敲杯子跺脚），出处在 [king-world.md](king-world.md)。

| 哪里 | 是什么 | 查过的地方 |
| --- | --- | --- |
| 摩洛哥 | 伊米勒希勒的相亲集市：不说心，说「你抓住了我的肝」 | 2026-12-25 搜过 |
| 卢森堡 | Bretzelsonndeg：男生送椒盐卷饼，复活节收到彩蛋还是空篮子 | 2026-12-25 搜过 |
| 冰岛 | Bóndadagur：男主人穿一条裤腿，单脚绕房子跳 | 2026-12-25 搜过 |
| 尼日利亚伊博人 | 新娘端着酒在人群里找新郎 | 2026-12-25 搜过 |
| 尼日尔 | 沃达贝男人化妆、瞪眼、露牙，让女人选 | 2026-12-25 搜过 |
| 印度 | Joota chupai：藏新郎的鞋，给了钱才还 | 2026-12-25 搜过 |
| 芬兰 | 背老婆世界锦标赛 | 2026-12-25 搜过 |
| 韩国 | 巧克力棒游戏 | 2026-12-25 搜过 |
| 阿塞拜疆 | 上门提亲，茶是甜的就是答应（有一处说法正好相反，按多数写） | https://en.wikipedia.org/wiki/Azerbaijani_tea_culture 、https://www.azernews.az/culture/53450.html |
| 爱尔兰 | 利斯敦瓦纳的说媒节；老媒人的本子，两只手按上去、闭眼想着爱情，半年内结婚 | https://www.irishtimes.com/ireland/2023/02/12/irelands-last-surviving-traditional-match-maker-fears-he-may-be-the-last 、https://www.cbsnews.com/news/ireland-matchmaker-lisdoonvarna-willie-daly/ |
| 乌兹别克斯坦 | Askiya：当众斗嘴，不伤对方的面子 | https://www.advantour.com/uzbekistan/culture/intangible-cultural-heritage-unesco.htm |

没列的是大家都知道的（泼水节、十二颗葡萄、野球拳、林波舞……），或者只是一支舞的名字。

2027-01-01 那一批查过的：

| 哪里 | 是什么 | 查过的地方 |
| --- | --- | --- |
| 阿根廷 | 7 月 20 日朋友节；2005 年打爆了手机网络 | https://wikiwand.com/en/Friendship_Day 、https://buenosairesherald.com/what-to-do-in-argentina/with-a-little-help-from-my-friends-celebrate-friendship-day-in-buenos-aires |
| 加拿大 | 卑诗省的道歉法；东部生日往鼻子上抹黄油 | https://wiki.ubc.ca/Documentation:Torts/Apologies 、https://bcombudsperson.ca/assets/media/OMB_Apologies.pdf 、https://www.mentalfloss.com/article/52335/7-birthday-traditions-around-world |
| 韩国 | 拉钩以后盖章、复印；「夸奖监狱」 | https://en.wikipedia.org/wiki/Pinky_swear 、https://sublearn.com/learn/ko/phrases/ko-1256 、https://www.instiz.net/name_enter/59535845 |
| 葡萄牙 | 波尔图圣若昂之夜的塑料锤；saudade | https://www.practiceportuguese.com/blog/1413384/ 、https://porto.pt/en/news/saint_john_s_festival_celebrates_culture_and_tradition_in_the_city_of_porto |
| 肯尼亚、卢旺达 | Harambee，大家一起拉；Umuganda，每月最后一个星期六 | https://en.wikipedia.org/wiki/Communal_work |
| 南非祖鲁人 | Sawubona「我看见你了」，回「我在」 | https://www.lionsroar.com//ubuntu-i-am-because-we-are/ |
| 加纳 | Sankofa，回头去拿的鸟 | https://www.pulse.com.gh/story/eanings-2025051813092417604 |
| 威尔士、巴西、法国 | cwtch、cafuné、retrouvailles | https://www.fluentu.com/blog/untranslatable-words/ |
| 瑞典、丹麦、西班牙 | fika、hygge、sobremesa | https://www.theschooloflife.com/article/untranslatable-words 、https://blog.openl.io/12-untranslatable-words/ 、https://blog.remitly.com/lifestyle-culture/beautiful-words-that-dont-translate |
| 阿尔巴尼亚 | besa，答应了就做到 | https://www.theintrepidguide.com/?p=14500 |
| 匈牙利 | 生日拉耳垂 | https://gulfnews.com/the-kurator/dare/birthday-traditions-from-around-the-world-1.1620166337790 |
| 津巴布韦、马来西亚 | 拍手问好；握完手把手放心口 | https://afar.com/magazine/beyond-the-handshake-how-people-greet-each-other-around-the-world |
| 利比里亚 | 响指握手 | https://bestlifeonline.com/unique-greetings-around-the-world/ |
| 德国 | Topfschlagen，蒙眼敲锅 | https://www.goethe.de/ins/ph/en/m/kul/mag/21345318.html |
| 荷兰 | Spijkerpoepen，钉子进瓶口 | https://dutchreview.com/?p=98048 |
| 哈萨克斯坦 | 撒糖（shashu）；好消息的礼（suyinshi） | https://www.gov.kz/article/64578?lang=en 、https://qazaqculture.com/en/cultural-objects/3f514f26-f079-41e9-bbd6-246e535fd0a0 |
| 乌兹别克斯坦 | 出门前咬一口、留着等人回来的饼 | https://www.advantour.com/us/uzbekistan/uzbek-food/uzbek-bread.htm |
| 波黑 | 托盘上多放的咖啡杯 | https://balkandiskurs.com/en/2022/02/10/mirisni-napitak |
| 约旦 | 有事相求，咖啡先不碰 | https://eng-archive.aawsat.com/?p=55266752 、https://matadornetwork.com/notebook/coffee-with-bedouins-jordan/ |
| 巴西 | 六月舞会的「有蛇！」「骗你的！」 | https://www.preparaenem.com/amp/folclore/quadrilha.htm |
| 亚美尼亚 | Tsavt tanem，让我替你疼 | https://armenianweekly.com/?p=57121 |
| 土耳其 | 送别时往车后泼水 | https://www.dailysabah.com/life/2019/06/10/superstitions-busted-throwing-water-after-a-farewell |
| 芬兰 | 10 月 13 日失败日 | https://theculturetrip.com/europe/finland/articles/why-finland-has-a-national-day-of-failure |
| 立陶宛 | 对岸共和国（Užupis）的宪法 | https://www.onetravel.com/going-places/?p=98880331 、https://lithuania.lt/news/life-and-work-in-lithuania/10-fun-facts-about-lithuania/ |
| 网上 | 我们听着不评判；嫌疑人；把手机传给；对上眼了；是真是假；含水憋笑 | https://knowyourmeme.com/memes/we-listen-we-dont-judge-challenge 、https://www.distractify.com/p/suspect-trend-tiktok 、https://knowyourmeme.com/memes/pass-the-phone-challenge-passing-the-phone-to 、https://www.elitedaily.com/p/tiktoks-viral-eye-to-eye-challenge-is-a-wholesome-game-to-play-with-your-bffs-72489416 、https://dailydot.com/tiktok-lying-challenge-explained 、https://www.upworthy.com/?p=220087 |

这一批没列的同样是大家都知道的（人浪、打纸驴、广播体操、舞狮、金缮、三十六个问题、科目三……），没有逐条去搜。

查不到、所以没写或者改了说法的：刚果（金）的婚礼不许笑（来源对不上是哪个刚果，换成了英国王宫的卫兵）；韩国交杯的「第二式、第三式」（查不到哪一式算第几，改成「不止一种」）；日本联谊结束时写名字（那是相亲派对）。查到了也没写的：瑞典大学生宿舍区晚上开窗大喊（有一种说法跟一个学生的自杀有关）；跟信仰有关的。
