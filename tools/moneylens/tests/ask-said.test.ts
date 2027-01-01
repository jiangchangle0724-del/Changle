/**
 * A thousand more ways of asking, as people say them in Mandarin, in Cantonese and in English. They were written down in nine lists
 * before any of them was tried, and each was read beside its answer before it was put here by what it asks for. What a
 * question is understood as must not change when words are added for others. Every shop, name and amount here is
 * invented, but for the names of shops and services that the app knows by name (dictionary.ts).
 */
import assert from "node:assert/strict";
import test from "node:test";
import { ask } from "../src/app/ask";
import { fillDemo } from "../src/app/demo";
import { openLedger } from "../src/app/relationships";
import { MemoryCache } from "../src/vault/memory";
import { testVault } from "./vaulthelp";

const SAID: readonly (readonly [string, readonly string[]])[] = [
  ["total", [
    "最近三个月外食多少", "手续费花了多少", "花在宠物上多少", "圣诞那周花了多少", "上周末花了多少", "Boxing Day 花了多少", "今天花了多少", "今年一共赚了多少", "how much did I spend on Christmas", "last weekend spending", "cash withdrawals this month",
    "how much did I spend at restaurants last month", "工作日花多少", "去年这个时候花了多少", "过年花了多少", "春节花了多少", "万圣节花了多少", "元旦花了多少", "情人节花了多少", "暑假花了多少", "寒假花了多少", "100 块以上的消费", "没分类的有多少", "还有多少没分类", "信用卡花了多少",
    "用信用卡花了多少", "利息一共多少", "手续费有多少", "被收了什么费", "旅行花了多少", "车花了多少钱", "养车花了多少", "打车花了多少", "孩子花了多少", "给家里花了多少", "礼物花了多少", "今年买衣服花了多少", "网购花了多少", "亚马逊花了多少", "how much did I spend over the holidays",
    "Black Friday purchases", "Boxing Day purchases", "Halloween spending", "summer spending", "how much did I spend same time last year", "how much cash did I take out", "bank fees this year",
    "interest paid", "how am I doing", "summary of this month", "sum up last month", "这个月怎么样", "上个月怎么样", "我这个月表现如何", "今年怎么样", "十一月的花费", "这礼拜花了多少", "我昨天晚上花了多少钱", "今年夏天旅行花了多少", "上半年花了多少", "第四季度花了多少",
    "打车这个月花了多少", "加油上个月花了多少", "停车费今年多少", "Costco 今年花了多少", "超过两百块的消费", "买菜和外食加起来多少", "除了房租我花了多少", "不算房租和订阅花了多少", "这个月进账多少", "上个月工资多少", "年终奖多少", "信用卡这个月刷了多少", "现金花了多少钱", "春节红包发了多少", "过去一年花在衣服上多少",
    "给宠物花了多少", "看病花了多少", "帮我看看这个月的账", "给我讲讲这个月", "这个月情况如何", "how much did I blow on takeout this month", "total spending last quarter", "what did I spend in the first half of the year",
    "how much have I spent at Costco this year", "groceries plus dining last month", "spending excluding rent", "how much did I make this month", "how much interest did I earn this year",
    "how much did I put on my credit card this month", "cash spending", "purchases in US dollars", "how much on clothes in the past year", "vet bills", "doctor and dentist costs",
    "walk me through this month", "how was my month", "what did I spend the week before Christmas", "前几天花了多少", "大前天花了多少钱", "10 月份的外卖钱", "国庆那几天花了多少", "双十一花了多少钱", "上个月在超市花了多少钱", "超市总共花了多少", "水费多少",
    "买药花了多少", "加一次油多少钱", "奶茶喝了多少钱", "平安夜花了多少", "除夕花了多少", "房租加水电一共多少", "基本开销多少", "上个月转出去多少", "这个月手续费", "有没有年费", "spent today", "spend this week so far", "what did I spend last Friday",
    "spending on Christmas Eve", "Christmas gifts total", "how much did groceries cost me in December", "how much rent have I paid this year", "am I on track this month", "income this year so far",
    "how much did I transfer out", "how much interest have I paid", "are there any fees", "travel spending this summer", "Uber total this year", "how much on coffee and bubble tea",
    "Amazon orders this month", "这个月外食花了多少钱了", "我这个月在吃的上面花了多少", "这周买菜了吗", "上个月电费是多少", "去年一共花了多少", "今年到现在花了多少", "年初到现在花了多少", "从九月到现在花了多少", "九月到十一月花了多少", "上个季度外食多少", "这个月花了多少买衣服", "昨天一共花了多少",
    "近半年花了多少", "过去三十天花了多少", "这几天花了多少", "今年工资一共多少", "公司给我发了多少钱", "我在超市花了多少", "今年交了多少税", "今年捐了多少钱", "看牙花了多少", "打的花咗几多", "今个月使咗几多钱", "上个月食饭使咗几多", "把十一月的账单列出来",
    "how much have I spent so far this month", "how much did I spend on food this week", "how much did I get paid in November", "how much did I earn this year", "what's my income this year",
    "how much did I spend between Nov 1 and Nov 15", "spending from October to December", "how much rent did I pay in 2026", "how much did I spend on transit", "how much on uber this month",
    "how much did I spend on utilities last month", "how much is uncategorized", "我上个月花了多少钱呀", "能不能告诉我这个月花了多少", "想看一下我这周的开销", "我这个月吃喝玩乐花了多少", "这个月到现在为止花了多少", "这个月已经花掉多少了", "半年来花了多少", "圣诞购物花了多少",
    "圣诞礼物花了多少钱", "跨年那天花了多少", "上个长周末花了多少", "咖啡喝掉我多少钱", "出去吃和买菜各多少", "养一辆车要多少钱", "除了工资还有什么收入", "上个月除了工资还进了多少钱", "谁给我打过钱", "朋友还了我多少钱", "药费今年花了多少", "上周五花了多少", "十二月中旬花了多少", "上旬花了多少", "在网上买东西花了多少",
    "用支票账户付了多少", "这张信用卡这个月花了多少", "今年利息拿了多少", "今年总结", "给我一份月度报告", "hey how much did i spend last month", "hmm what about groceries", "can you tell me how much I spent this week",
    "I want to see my spending this month", "what's the damage this month", "how much went to food in november", "how much money went out last month", "how much came in last month",
    "what did christmas cost me", "how much did I spend on gifts", "long weekend spending", "what came out of my account today", "what came out yesterday", "income other than salary",
    "how much have friends paid me back", "what did I do last Friday", "how much did I spend on the 15th", "first week of December spending", "last two weeks of November",
    "how much did I spend with my credit card in December", "how much interest did my savings make", "monthly report", "is it a good month", "这个月喝咖啡花了多少", "上个月最后一周花了多少", "十一月第一周花了多少", "圣诞前后花了多少",
    "今年春节花了多少", "最近六个月的收入", "年收入多少", "水电网一共多少", "有没有保险", "存款利息多少", "我的消费水平怎么样", "酒花了多少", "烟花了多少", "化妆品花了多少", "书花了多少", "游戏花了多少", "电影票花了多少", "演唱会花了多少", "滑雪花了多少", "how'd I do this month",
    "spending so far", "total for november", "november total", "groceries november", "dining last 3 months", "coffee this year", "am I doing ok", "前年花了多少", "我一共交过多少房租", "有没有人给我转钱", "我给别人转了多少",
    "国外消费多少", "美金花了多少", "上个月的总结", "去年总结", "吃的花了多少", "what did I spend two years ago", "how much do I spend online", "total rent paid", "did I pay rent this month",
    "how much interest have I earned", "how much did I send to people", "foreign spending", "how much for the weekend", "last month's summary", "2026 in review", "这礼拜吃饭花了多少钱", "我11月总共刷了多少卡",
    "停车花了多少", "有没有手续费", "给家里转了多少", "how much on food this week", "what'd I spend last Friday", "how much went on my card in November", "parking this year", "gas last month", "gifts this December",
    "did I pay any fees", "interest earned this year", "算算十二月一共花了多少", "T&T 这个月花了多少", "星巴克一共花了多少", "买衣服花了多少", "看电影花了多少钱", "这个季度花了多少", "十二月收入多少", "昨天花钱了吗", "前天花了多少", "总结一下我这个月", "给我看看十二月的账",
    "what's my total for December", "how's my spending looking", "how much did I spend at Costco", "T&T this month", "how much on clothes this year", "the month before last",
    "this quarter's spending", "did I spend anything yesterday", "spending on New Year's Day", "summarize my month",
  ]],
  ["count", [
    "超过 100 的有几笔", "有多少笔流水", "这个月喝了几杯奶茶", "这个月点了几次外卖", "50 块以下的有多少笔", "没有分类的有几笔", "how many times did I order delivery last month", "how many uncategorized transactions", "今年看了几次电影",
    "how many paycheques did I get this year", "how many times did I eat out last month", "多少笔没分类", "上个月在外面吃了几顿", "一百块以上的消费有几笔", "上个月取了几次现金", "how many times did I withdraw cash", "上个月一共喝了几杯咖啡",
    "今年旅游花了几次", "50 到 100 之间的有几笔", "how many purchases between 50 and 100", "去 Costco 几次了", "上个月在星巴克喝了几次", "这个月叫了几次外卖",
    "how many times did I go to Starbucks",
  ]],
  ["average", [
    "平均一天花多少", "周末平均花多少", "一个月通勤多少钱", "我每天大概花多少", "平均一周买菜花多少", "买菜一次平均多少", "一个月外食几次", "手机费一个月多少", "保险一年交多少", "Netflix 每个月多少钱", "健身房一个月多少", "average grocery trip",
    "how much do I spend on average per day excluding rent", "一年的电费要多少", "话费多少钱一个月", "理发一般多少钱", "喝咖啡一个月要花多少钱", "我一周喝几次咖啡", "我一个月能挣多少", "生活费一个月多少", "average monthly grocery bill",
    "how much do I usually spend on gas", "how much is a haircut on average", "what's my monthly income", "annual fees", "我每个月大概花多少", "平均每个月花多少在吃上", "平均每天花多少钱吃饭", "正常一个月花多少", "超市一个月要花多少",
    "这个月每天花多少", "过去一年每个月花多少", "what's my average monthly spending", "average spend per month on groceries", "what do I spend on average eating out per week", "how much money do I make",
    "how much do I spend per coffee", "average daily spend this month", "monthly spending for groceries", "周末一般花多少", "每个月奶茶花多少", "房租水电一起一个月多少", "车子一个月花多少", "外食预算设多少合适", "视频会员一个月多少",
    "how much do I usually spend on weekends", "what do I normally spend on groceries", "what's my monthly rent", "我平时一天吃饭花多少", "每次买菜大概多少", "我的月收入", "保险多少钱一年", "average salary", "avg grocery bill",
    "how much did I spend per day in November", "what's my burn rate", "how much is my cost of living", "how much do I need per month", "我每个月在网上买东西花多少", "家里的开销一个月多少", "水电煤一个月多少", "我一年要交多少保险",
    "我在超市平均每次花多少", "一杯咖啡平均多少钱", "坐车一个月多少钱", "how much is my insurance a year", "average grocery trip cost", "how much is a coffee on average", "咱们家一个月开销多少", "外卖一周叫几次", "我一天大概花多少", "除去房租我一个月花多少",
    "前三个月平均花多少", "how much do I spend a month excluding rent",
  ]],
  ["yearly", [
    "水电费一年多少", "订阅一年花多少", "how much do my subscriptions cost per year", "how much is my rent per year", "会员一年多少钱", "how much do memberships cost me yearly",
  ]],
  ["trend", [
    "水电费涨了没有", "花销趋势", "monthly breakdown", "show income by month", "graph my spending", "spending by month", "油钱涨了吗", "超市东西是不是变贵了", "is my spending going up",
    "are my groceries getting more expensive", "rent history", "salary history", "水电费涨了吗", "最近三个月花的越来越多吗", "has my phone bill gone up", "每个月花多少的趋势", "近半年的支出走势", "monthly spending trend",
  ]],
  ["compare", [
    "交通费比上个月多吗", "这个月和上个月比", "我花得多吗", "compare October and November", "spending this year vs last year", "上个月外食比平时多多少", "这个月买菜比上个月少吗", "周末和平时哪个花得多", "上周比这周多吗", "电费这个月比上个月多吗", "T&T 和 Costco 比哪个花得多",
    "外食比上个月多了多少", "今年和去年比多花了多少", "和上周比呢", "Costco vs T&T", "more or less than last year", "compared to last week", "did I spend more on groceries or dining",
    "how much did I spend in October vs November", "在家吃和在外面吃哪个贵", "grocery spending compared to last month", "how much at restaurants vs groceries", "十月份比九月份多花了多少", "外食算多吗",
    "how does this month compare to last", "how does December look compared to November", "did I spend less this month", "did I spend more on groceries this month", "do I eat out a lot",
    "spending on weekends vs weekdays", "is my hydro bill higher than usual", "12月花了多少钱，和11月比呢", "这个月花得比上个月多还是少", "买菜和外食哪个多", "how much more am I spending on food than last month",
    "how am I doing compared to last month", "did I do better this month", "信用卡和支票账户哪个花得多", "比去年省了吗", "今年比去年省了多少", "november vs october", "debit vs credit spending", "weekend vs weekday", "花得多不多",
    "今年工资比去年多吗", "这个月电费比上个月高吗", "打车多还是坐公交多", "uber vs transit", "weekends or weekdays, which costs more", "去年十二月和今年十二月比", "跟上个月比怎么样", "上半年和下半年哪个花得多", "compared to last month how am I doing",
    "first half vs second half of the year",
  ]],
  ["why", [
    "上个月为什么花这么多", "what changed this month", "哪一类涨得最多", "哪些地方花得比平时多", "为什么外食这么多", "which category grew the most", "where am I spending more than usual", "why is eating out so high", "我最近花钱是不是太多了",
    "我是不是花太多了", "外食是不是太多了", "最近有没有什么变化", "why was November so expensive", "why did I spend more this month", "what categories went up", "最近外卖是不是点太多了", "钱怎么花得这么快", "我上个月是怎么花掉这么多的", "这个月哪里花多了",
    "我是不是喝太多咖啡了", "为什么上个月花得少", "am I drinking too much coffee", "why was last month cheaper", "我上个月是不是花太多了", "最近钱怎么少得这么快",
  ]],
  ["where", [
    "上个月哪类花得最多", "what did I spend the most on this year", "最大的支出是什么", "钱花哪儿了", "钱都去哪了", "我的钱去哪儿了", "我最喜欢去哪家餐厅", "最常吃的是哪家", "我的支出主要在哪些方面", "我的消费习惯怎么样", "favourite restaurant",
    "what are my spending habits", "spending by category", "衣食住行各花多少", "which restaurant do I go to most", "今年最大的开销是什么", "我花钱最多的三个地方", "去得最多的店", "最近去过哪些餐厅", "去过哪些超市", "上个星期去哪里吃了", "按类别看这个月",
    "按店铺看外食", "what's my biggest category", "top 5 categories", "spending by store", "breakdown of dining", "最近哪家店去得最多", "which shop do I visit the most", "what's eating my money",
    "where's all my money going", "咖啡去得最多的是哪家", "我一般去哪买菜", "where did it all go", "most visited restaurant", "今年花最多的是哪方面", "what do I spend most on", "钱都花哪了", "花最多的三家店", "上周末在哪吃的", "top 3 stores",
    "我都把钱花在什么地方了", "上个月最大的开支是什么", "what's eating up my money",
  ]],
  ["extreme", [
    "订阅里最贵的是哪个", "what's my most expensive subscription", "最贵的一天", "今年哪个月花得最少", "今年最贵的一笔", "what day did I spend the most last month", "largest purchases this year", "最贵的一次外食", "最贵的三笔", "前十笔最大的支出",
    "这个月有几笔大额", "top 10 expenses", "three biggest purchases last month", "how much was my biggest purchase", "when was my most expensive day this month", "给我看看大额支出", "今年花得最狠的是哪个月", "哪个月收入最高",
    "今年收入最高的月份", "most I've ever spent in a day", "what's my biggest monthly bill", "which store did I spend the most at", "where do I eat out most", "biggest paycheque", "一次买菜花最多是多少", "买菜最贵的一次",
    "biggest purchases in the last 3 months", "which subscription costs the most", "what's my biggest expense", "most I've spent on a meal", "what was my cheapest month", "哪个月最省", "哪个月最能花",
    "我在哪家超市花得最多", "最贵的一家餐厅是哪个", "最大的三笔收入", "where do I buy groceries the most", "what's the most expensive restaurant I've been to", "three largest deposits", "哪张卡用得最多", "单笔最大的支出", "最近一次大额消费",
    "biggest expense this year", "smallest expense", "most expensive meal", "cheapest grocery store", "which card do I use most", "我最近一次大额支出", "上个月最贵的三笔", "最贵的一次购物",
    "what was my last big purchase", "top three purchases last month", "哪张卡这个月刷得最多", "花得最狠的一天", "最便宜的一次外卖", "my worst day", "超市花最多的是哪家", "最大的三笔支出", "今年最贵的东西是什么",
  ]],
  ["list", [
    "有没有重复扣款", "昨天花了什么", "前天买了什么", "黑色星期五买了什么", "50 到 100 之间的", "在亚马逊买了什么", "最近买了什么", "今天买了什么", "purchases over $100", "美元消费有哪些", "我有没有被重复扣费", "transactions under $20", "any double charges",
    "把没分类的找出来", "列出十二月所有的外食", "12 月 24 号买了什么", "投资了多少", "last 5 transactions", "recent transactions", "show my last purchases", "everything over $500", "purchases between $50 and $100",
    "what was that $72 charge", "what's the $9.50 charge", "单笔超过 50 的外食", "20 块以下的有哪些", "给我看看外食的明细", "显示所有超过 100 的消费", "what did I spend money on last week", "show me all my dining transactions",
    "list everything over $100 in November", "what did I buy on December 14", "what happened on December 1", "did I get a refund", "how much did I transfer to savings", "find duplicate charges",
    "有没有刷两次的", "哪些还没分类", "最近三笔消费", "昨天刷了哪些", "12月15号买了什么", "50块左右的有哪些", "正好 72 块的那笔是什么", "am I being charged twice", "what haven't I categorized", "last three purchases", "万圣节买了什么", "去年这时候我在花什么钱",
    "除了工资我还有别的收入吗", "退款有哪些", "哪些是重复的", "any duplicates", "上礼拜五花了啥", "黑五买了什么", "超过两百的有哪些", "没分类的有哪些", "what did I buy on Black Friday", "any duplicate charges", "purchases over 200",
    "what's uncategorized", "where did I eat last weekend", "三百块以上的有哪些", "有没有扣了两次的", "anything over 300", "charged twice", "show me December",
  ]],
  ["latest", [
    "上次加油是什么时候", "when did I last buy gas", "最近一笔是什么", "上次去 Costco 花了多少", "这个月工资到了吗", "利息收入多少", "GST 退税多少", "牛奶金到了吗", "last time I went to Costco", "did I get paid yet",
    "how much GST credit did I get", "how long since I last went to Costco", "what did I buy at Costco last time", "最近一次看电影是哪天", "税后收入多少", "上次还信用卡是什么时候", "信用卡还了多少", "政府补助多少", "碳税补贴到了吗",
    "did my rent go through", "has rent been paid", "when did I last pay rent", "what's the last thing I bought", "what did I buy last", "when was my last paycheque", "水电费上次交是什么时候", "房租交了吗",
    "水电费交了没", "工资到账了吗", "上次发工资是哪天", "上次发了多少工资", "上次剪头发多少钱", "how much was my last paycheck", "did my paycheck come in", "is rent paid", "when did I last eat out", "最近一次交房租是哪天", "储蓄账户利息多少",
    "did rent come out", "工资是哪天发的", "last salary", "上次去超市是哪天", "多久没去健身房了", "我有多久没加油了", "这个月的房租交了没有", "工资发了没", "我的工资是多少", "利息有多少", "when was the last time I went to the grocery store",
    "how long since I got gas", "what's my salary", "other income", "上次交水电是哪天", "政府补贴有多少", "when did I last pay hydro", "工资发了多少", "how much was my last paycheque",
  ]],
  ["first", [
    "first time I went to Costco",
  ]],
  ["every", [
    "我几天买一次菜", "去 Costco 的频率", "how often do I buy groceries", "剪头发多久一次", "多久加一次油", "买菜频率", "一般多久买一次菜", "how often do I go grocery shopping", "how often do I order delivery",
  ]],
  ["share", [
    "饭钱占多少", "房租占我工资的多少", "吃饭占总支出的比例", "外食占了生活费多少", "吃饭占我花销的多少", "房租占工资多少", "what percent of my spending is food", "how much of my pay goes to rent",
  ]],
  ["rise", [
    "did any subscription go up in price", "网费涨价了吗", "did my internet bill go up", "did anything go up in price", "工资涨了没", "did my pay go up", "subscriptions that went up in price",
  ]],
  ["fresh", [
    "最近新增了什么订阅", "new subscriptions this month", "上个月新开了什么会员", "any new subscriptions",
  ]],
  ["newShops", [
    "any new charges this month",
  ]],
  ["recurring", [
    "how much is rent", "what are my subscriptions", "固定支出多少", "哪些是每个月都扣的", "有没有忘了取消的订阅", "哪些订阅还在扣", "how much is my phone bill", "what am I paying for every month",
    "subscriptions I forgot to cancel", "gym membership cost", "给我看看所有订阅", "list my recurring bills", "一个月最低要多少钱", "我一个月至少要花多少", "我的订阅一共多少钱一个月", "哪个订阅最没用", "有哪些会员", "会员费多少",
    "do I have any unused subscriptions", "我的固定开支有哪些", "每个月雷打不动要付的", "有什么自动续费的", "what are my fixed costs", "how much are my bills each month", "所有账单加起来一个月多少", "subscriptions total",
    "cancel subscriptions", "我每个月固定要付多少钱", "一个月固定支出大概多少", "我订了什么会员", "how much are my fixed costs", "what do I pay every month", "which memberships do I have", "订阅一共多少钱一个月",
    "total subscriptions per month",
  ]],
  ["kept", [
    "how much do I save each month", "上个月存了多少", "今年存了多少", "收入和支出分别多少", "我存下来多少", "储蓄率是多少", "每个月能存下多少", "这个月还能存多少", "照这样下去年底能存多少", "income vs expenses", "how much am I saving",
    "what's my savings rate this year", "what percentage of my income do I save", "哪个月存钱最少", "存了多少钱了", "which month did I save the most", "收入多少支出多少", "我每个月赚的够花吗", "这个月是赚了还是亏了", "这个月收支平衡吗",
    "这个月入不敷出吗", "这个月能不能存下钱", "存钱存得怎么样", "今年能存多少", "how much have I saved this year", "how much can I save a month", "am I spending more than I earn", "am I living within my means",
    "did I make more than I spent last month", "what's my net income this month", "比上个月多存了多少", "存钱最多的是哪个月", "我今年赚了多少花了多少", "今年平均每个月存多少", "how much did I save in November",
    "what month did I save the least", "这个月结余", "上月结余多少", "今年结余", "哪个月结余最多", "net savings this year", "savings rate", "今年存下来多少", "savings this year", "how much have I put away this year",
    "今年赚的和花的差多少", "income minus spending this year",
  ]],
  ["have", [
    "我还剩多少钱", "存款多少", "我有多少存款", "总资产", "支票账户余额", "所有账户加起来多少钱", "我的净资产涨了吗", "chequing balance", "total across all accounts", "has my net worth gone up", "钱存在哪里", "哪个账户钱最多", "储蓄账户有多少",
    "which account has the most money", "how much is in savings", "还有钱吗", "我有多少钱在储蓄账户", "哪个账户钱最少", "我仲有几多钱", "how much do I have saved", "how much money do I have in total",
    "what's in my chequing account", "net worth", "how much cash do I have", "我现在有多少存款", "我名下有多少钱", "这半年存款涨了多少", "资产有没有变多", "how much money do I have right now",
    "how much did I have at the end of November", "am I richer than last month", "我有几张卡", "我有几个账户", "balance", "balances", "how many accounts do I have", "how much on my credit card", "净资产多少",
    "where is my money", "我存款有多少了", "总共有多少钱", "how much do I have in total",
  ]],
  ["owe", [
    "我的信用卡要还多少", "还欠银行多少钱", "how much debt do I have", "信用卡要还的有多少", "欠银行多少钱", "how much credit card debt do I have", "信用卡这个月要还多少", "信用卡欠了多少", "我总共欠多少钱",
    "how much do I owe on my credit card this month", "total debt", "我还欠多少", "what do I owe on my credit card",
  ]],
  ["left", [
    "这周还能花多少", "我能买 2000 块的电脑吗", "can I afford a $2000 laptop", "how much can I spend per day until payday", "能不能买 iPhone", "买 1500 的手机可以吗", "今天还能花多少", "我还能花多少钱", "what's my daily budget",
    "how much can I spend today", "how much can I spend this weekend", "能不能买车", "钱够用吗", "我这个月还能花吗", "今天能花多少", "周末能花多少", "can I still spend this month", "能不能买个 $500 的手机", "一天能花多少",
    "can I afford a $500 phone", "这个月能剩多少", "how much will I have left this month",
  ]],
  ["then", [
    "月底会剩多少", "够不够付房租", "发工资前还能花多少", "我的钱够花到下次发工资吗", "下个月房租够不够", "what will I have left at the end of the month", "还有多少钱可以用到月底", "can I afford rent next month",
    "do I have enough to pay my credit card", "房租会不会扣失败", "卡里的钱够不够交房租", "下个月的房租够不够", "够不够花到月底", "do I have enough money", "will I make it to the end of the month", "够付房租吗", "我的钱够花到月底吗",
  ]],
  ["bills", [
    "下个月要付多少", "这周有什么要付的", "明天要扣什么", "下周要付什么账单", "房租什么时候交", "when does Netflix renew", "what do I owe next week", "when is my rent due", "下周有没有大笔支出", "年费什么时候扣", "保险什么时候扣", "下一笔扣款是什么", "今天会扣钱吗",
    "what comes out tomorrow", "what's coming out of my account this week", "when do I pay my phone bill", "下一笔要扣的是什么", "下一笔账单是多少", "接下来一周要付多少", "这个月还有哪些要付", "还有什么账单没付", "any bills due this week",
    "what's due tomorrow", "下个月房租什么时候扣", "下个月一共要交多少钱", "最近要扣哪些钱", "这周会扣钱吗", "有没有快到期的会员", "哪些订阅下个月要扣", "when do I pay rent", "what's my next bill", "when's my next subscription charge",
    "which subscriptions renew next month", "房租是几号", "手机费是几号扣", "下周有什么钱要扣", "这个月还要付多少房租", "next rent payment", "upcoming bills", "bills this month", "网费哪天扣", "这个月还有什么要付", "下周要付什么",
    "what's left to pay this month", "Netflix 什么时候扣钱", "手机费哪天扣", "when does Netflix charge me",
  ]],
  ["payday", [
    "工资什么时候发", "离发工资还有几天", "工资什么时候到", "哪天发工资", "when's payday", "when does the child benefit come", "到发工资还能花多少", "GST 什么时候发", "利息什么时候到", "几时出粮", "when is my next paycheck", "每个月几号发工资",
    "下个月工资什么时候到", "next payday", "下次发工资哪天", "when do I get paid next", "what day do I get paid",
  ]],
  ["card", [
    "信用卡最低还多少", "minimum payment on my card", "下个月信用卡要还多少", "信用卡账单多少", "how much is my credit card bill", "信用卡最晚哪天还", "when do I have to pay my card", "信用卡是几号还", "下一个要还的是哪张卡", "最低还款是多少",
    "which card is due next", "minimum payment",
  ]],
  ["statements", [
    "信用卡账单哪天出",
  ]],
  ["budget", [
    "这个月外食超预算了吗", "这个月花超了吗", "外食预算还剩多少", "预算用了多少", "买菜预算还有多少", "超预算的有哪些", "budget status", "which budgets am I over", "what's left in my grocery budget", "我这个月吃饭的钱够不够", "超市预算超了吗", "这个月预算还剩几成",
    "预算怎么样了", "did I go over budget on groceries", "am I over budget on dining", "how much is left in my dining budget", "预算还够吗", "这个月预算超没超", "哪些预算快用完了", "what's my dining budget",
    "how much of my budget is left", "我这个月是不是又超了", "上个月有没有超支", "哪些预算超了", "购物预算还剩多少", "am I overspending", "did I overspend last month", "which budgets are blown", "shopping budget left",
    "我的预算还剩多少", "外食预算超了没", "购物还能花多少", "did I overspend this month", "is my eating out budget blown",
  ]],
  ["overMonths", [
    "今年有哪个月超预算",
  ]],
  ["goals", [
    "存钱目标还差多少", "离买房目标还差多少", "how much more until my goal", "离目标还有多远", "目标什么时候能达到", "什么时候能存够买房的钱", "am I on track for my goal", "when will I reach my goal", "how long until I reach my goal",
    "旅游基金存到多少了", "目标完成了多少", "我离目标还有多远", "要存多少才能达标", "按现在的速度几时能达到目标", "买房还差多少", "目标完成得怎么样", "离目标还要多久", "goal progress", "我离目标还差多少", "how far am I from my goal",
  ]],
  ["saveup", [
    "存够两万还要多久", "how long to save $10000", "年底能存到三万吗",
  ]],
  ["runway", [
    "how long would my money last", "钱还够用几天", "我能不能辞职", "不上班能撑多久", "如果不工作能活多久", "what would happen if I lost my job", "can I afford to quit",
  ]],
  ["save", [
    "不必要的开销有哪些", "where can I save", "what should I cut", "how do I spend less on food", "有哪些钱是可以不花的", "外食能不能少点", "最浪费钱的是什么", "哪些钱可以不花",
  ]],
  ["findings", [
    "unusual spending", "有没有奇怪的扣款", "我该担心什么", "any weird charges", "should I be worried", "有没有我不认识的扣款", "有没有多扣我钱", "有没有被乱收费", "有没有什么好消息", "give me good news", "what should I watch out for",
    "有什么异常", "anything suspicious", "有没有不认识的消费", "anything I don't recognize", "weird charges",
  ]],
  ["waiting", [
    "谁欠我钱", "退货的钱到了没", "who owes me money", "has my refund arrived", "朋友欠我多少钱", "报销到了没有", "退的货款收到了吗", "how much do my friends owe me", "谁还没还我钱", "别人欠我多少", "我垫了多少钱", "AA 的钱都收回来了吗", "有多少钱还没报销",
    "who hasn't paid me back", "how much am I owed", "还有谁没还钱", "报销的钱回来了没", "朋友欠我多少",
  ]],
  ["trips", [
    "how many trips did I take this year", "上次旅行花了多少", "去年去了哪些地方", "去托菲诺花了多少", "when did I go to Whistler", "最贵的一次旅行", "去惠斯勒待了几天", "how much was my trip to Tofino", "where did I travel this year", "在托菲诺吃饭花了多少",
  ]],
  ["tax", [
    "报税要准备什么", "可以抵税的有哪些", "医药费可以报税吗", "今年的房租可以报税吗", "can I write off my rent", "when are taxes due", "今年的税什么时候报", "报税能退多少", "报税还差什么", "今年能退多少税", "医药费能抵税吗", "what's missing for my taxes",
    "how much will I get back in taxes", "can I claim medical expenses", "T4 什么时候出", "房租可以抵税吗",
  ]],
  ["quiet", [
    "days without spending", "no spend days", "how many days did I spend nothing", "no spend days this month",
  ]],
  ["inside", [
    "零食花了多少",
  ]],
  ["blind", [
    "去年挣了多少", "how much did I earn last year", "is my salary higher than last year",
  ]],
];

test("hundreds of everyday ways of asking, each understood for what it asks", async () => {
  const today = "2026-12-31", store = await openLedger(await testVault(), new MemoryCache());
  fillDemo(store, today);
  const wrong = SAID.flatMap(([want, list]) => list.flatMap((q) => {
    const r = ask(q, store, today), got = r.status === "answer" ? r.intent : r.status === "told" ? r.told.about : r.status;
    return got === want ? [] : [[q, want, got]];
  }));
  assert.deepEqual(wrong, []);
});
