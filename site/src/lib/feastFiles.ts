/** Written by scripts/feast_songs/make.py: each feast's songs, in the order they stand there. `calm`: for mornings and late at night. */
export type Recorded = { id: string; zh: string; en: string; calm: boolean; file: string; secs: number };
export const XMAS_FILES: Recorded[] = [
  { id: "wewish", zh: "圣诞快乐歌", en: "We Wish You a Merry Christmas", calm: false, file: "/sounds/xmas/wewish-19cc22fa.mp3", secs: 54.915261 },
  { id: "deck", zh: "装点厅堂", en: "Deck the Halls", calm: false, file: "/sounds/xmas/deck-7d06cafe.mp3", secs: 57.857143 },
  { id: "joyworld", zh: "普世欢腾", en: "Joy to the World", calm: false, file: "/sounds/xmas/joyworld-37ad14eb.mp3", secs: 61.05263 },
  { id: "angels", zh: "天使歌唱在高天", en: "Angels We Have Heard on High", calm: false, file: "/sounds/xmas/angels-a83435cb.mp3", secs: 66.885238 },
  { id: "jolly", zh: "圣尼古拉老爷爷", en: "Jolly Old Saint Nicholas", calm: false, file: "/sounds/xmas/jolly-276f9b0e.mp3", secs: 62.307687 },
  { id: "silent", zh: "平安夜", en: "Silent Night", calm: true, file: "/sounds/xmas/silent-bd37407d.mp3", secs: 67.2 },
  { id: "tannenbaum", zh: "圣诞树", en: "O Christmas Tree", calm: true, file: "/sounds/xmas/tannenbaum-04f03f63.mp3", secs: 58.461542 },
  { id: "noel", zh: "牧人闻信", en: "The First Noel", calm: true, file: "/sounds/xmas/noel-19504114.mp3", secs: 69.677415 },
  { id: "godrest", zh: "天赐欢乐", en: "God Rest Ye Merry, Gentlemen", calm: true, file: "/sounds/xmas/godrest-1221718e.mp3", secs: 60.0 },
];
export const NEWYEAR_FILES: Recorded[] = [
  { id: "auld", zh: "友谊地久天长", en: "Auld Lang Syne", calm: false, file: "/sounds/newyear/auld-5550289f.mp3", secs: 56.949161 },
  { id: "radetzky", zh: "拉德茨基进行曲", en: "Radetzky March", calm: false, file: "/sounds/newyear/radetzky-a07ed57c.mp3", secs: 58.909093 },
  { id: "danube", zh: "蓝色多瑙河", en: "The Blue Danube", calm: false, file: "/sounds/newyear/danube-6a557a3b.mp3", secs: 75.789478 },
  { id: "brindisi", zh: "饮酒歌", en: "Libiamo", calm: false, file: "/sounds/newyear/brindisi-1e245323.mp3", secs: 64.347823 },
  { id: "tritsch", zh: "闲聊波尔卡", en: "Tritsch-Tratsch Polka", calm: false, file: "/sounds/newyear/tritsch-4551405d.mp3", secs: 42.739728 },
  { id: "saints", zh: "圣徒进行曲", en: "When the Saints Go Marching In", calm: false, file: "/sounds/newyear/saints-80cc1d67.mp3", secs: 60.0 },
  { id: "skaters", zh: "溜冰圆舞曲", en: "The Skaters' Waltz", calm: false, file: "/sounds/newyear/skaters-419370b3.mp3", secs: 60.0 },
  { id: "auldslow", zh: "友谊地久天长（慢）", en: "Auld Lang Syne, slowly", calm: true, file: "/sounds/newyear/auldslow-59c39206.mp3", secs: 63.52941 },
  { id: "entertainer", zh: "演艺人", en: "The Entertainer", calm: true, file: "/sounds/newyear/entertainer-acbb1396.mp3", secs: 65.714286 },
  { id: "morning", zh: "清晨", en: "Morning Mood", calm: true, file: "/sounds/newyear/morning-46f8cf2e.mp3", secs: 53.793107 },
  { id: "canon", zh: "卡农", en: "Canon in D", calm: true, file: "/sounds/newyear/canon-543c0fac.mp3", secs: 58.064512 },
];
export const CNY_FILES: Recorded[] = [
  { id: "goldsnake", zh: "金蛇狂舞", en: "Dance of the Golden Snake", calm: false, file: "/sounds/cny/goldsnake-6d746cb0.mp3", secs: 58.181814 },
  { id: "thunder", zh: "旱天雷", en: "Thunder in a Dry Season", calm: false, file: "/sounds/cny/thunder-ab0d0776.mp3", secs: 60.869569 },
  { id: "fengyang", zh: "凤阳花鼓", en: "The Flower Drum of Fengyang", calm: false, file: "/sounds/cny/fengyang-4f23dd81.mp3", secs: 64.918027 },
  { id: "bride", zh: "迎亲", en: "The Bride Comes by", calm: false, file: "/sounds/cny/bride-ad8d1c20.mp3", secs: 57.857143 },
  { id: "visit", zh: "拜年", en: "A New Year's Visit", calm: false, file: "/sounds/cny/visit-41f50d5c.mp3", secs: 50.4 },
  { id: "babeats", zh: "老八板", en: "Eight Beats", calm: true, file: "/sounds/cny/babeats-a14197bc.mp3", secs: 65.714286 },
  { id: "bamboo", zh: "紫竹调", en: "Purple Bamboo", calm: true, file: "/sounds/cny/bamboo-18fca75e.mp3", secs: 61.621633 },
  { id: "jasmineslow", zh: "茉莉花（慢）", en: "Jasmine Flower, slowly", calm: true, file: "/sounds/cny/jasmineslow-1cd48c90.mp3", secs: 61.714286 },
  { id: "musicbox", zh: "新年好（八音盒）", en: "Happy New Year, on a music box", calm: true, file: "/sounds/cny/musicbox-f3090bab.mp3", secs: 46.956531 },
];
