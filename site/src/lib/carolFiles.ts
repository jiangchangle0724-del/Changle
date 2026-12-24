/** Written by scripts/xmas_songs/make.py: the carols, in the order they were made. `calm`: for mornings and late at night. */
export type Carol = { id: string; zh: string; en: string; calm: boolean; file: string; secs: number };
export const CAROL_FILES: Carol[] = [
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
