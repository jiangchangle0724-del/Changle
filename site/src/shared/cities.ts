/**
 * The world clock's cities: where they are, and what they're called. The rooms server asks for their
 * weather by the same table (worker/sky.ts), so it lives here, among what both of them build from.
 * 约时间 is built on its own and keeps a copy of the names and zones, for the votes that start from the
 * clock (tools/when/src/engine/cities.ts): a city added here goes in there too, and its tests say so.
 */

/**
 * `at`: latitude and longitude, for its sun (tools/clock/sky.ts) and its weather; `scene`: whose picture
 * stands in its window (tools/clock/scenes.ts), its own when left out; `whole`: a country and not a
 * city, so it has a time but no weather.
 */
export type City = { id: string; tz: string; zh: string; en: string; at: [number, number]; scene?: string; whole?: true };

export const CITIES: City[] = [
  { id: "vancouver", tz: "America/Vancouver", zh: "温哥华", en: "Vancouver", at: [49.28, -123.12] },
  { id: "toronto", tz: "America/Toronto", zh: "多伦多", en: "Toronto", at: [43.65, -79.38] },
  { id: "paris", tz: "Europe/Paris", zh: "巴黎", en: "Paris", at: [48.86, 2.35] },
  { id: "china", tz: "Asia/Shanghai", zh: "中国", en: "China", at: [39.9, 116.4], scene: "beijing", whole: true },
  { id: "london", tz: "Europe/London", zh: "伦敦", en: "London", at: [51.51, -0.13] },
  { id: "tokyo", tz: "Asia/Tokyo", zh: "东京", en: "Tokyo", at: [35.68, 139.69] },
  { id: "sydney", tz: "Australia/Sydney", zh: "悉尼", en: "Sydney", at: [-33.87, 151.21] },
  { id: "newyork", tz: "America/New_York", zh: "纽约", en: "New York", at: [40.71, -74.01] },
  { id: "losangeles", tz: "America/Los_Angeles", zh: "洛杉矶", en: "Los Angeles", at: [34.05, -118.24] },
  { id: "seattle", tz: "America/Los_Angeles", zh: "西雅图", en: "Seattle", at: [47.61, -122.33] },
  { id: "calgary", tz: "America/Edmonton", zh: "卡尔加里", en: "Calgary", at: [51.05, -114.07] },
  { id: "montreal", tz: "America/Toronto", zh: "蒙特利尔", en: "Montreal", at: [45.5, -73.57] },
  { id: "halifax", tz: "America/Halifax", zh: "哈利法克斯", en: "Halifax", at: [44.65, -63.57] },
  { id: "hongkong", tz: "Asia/Hong_Kong", zh: "香港", en: "Hong Kong", at: [22.32, 114.17] },
  { id: "taipei", tz: "Asia/Taipei", zh: "台北", en: "Taipei", at: [25.03, 121.57] },
  { id: "singapore", tz: "Asia/Singapore", zh: "新加坡", en: "Singapore", at: [1.35, 103.82] },
  { id: "seoul", tz: "Asia/Seoul", zh: "首尔", en: "Seoul", at: [37.57, 126.98] },
  { id: "bangkok", tz: "Asia/Bangkok", zh: "曼谷", en: "Bangkok", at: [13.76, 100.5] },
  { id: "delhi", tz: "Asia/Kolkata", zh: "新德里", en: "New Delhi", at: [28.61, 77.21] },
  { id: "dubai", tz: "Asia/Dubai", zh: "迪拜", en: "Dubai", at: [25.2, 55.27] },
  { id: "moscow", tz: "Europe/Moscow", zh: "莫斯科", en: "Moscow", at: [55.75, 37.62] },
  { id: "berlin", tz: "Europe/Berlin", zh: "柏林", en: "Berlin", at: [52.52, 13.41] },
  { id: "madrid", tz: "Europe/Madrid", zh: "马德里", en: "Madrid", at: [40.42, -3.7] },
  { id: "rome", tz: "Europe/Rome", zh: "罗马", en: "Rome", at: [41.9, 12.5] },
  { id: "auckland", tz: "Pacific/Auckland", zh: "奥克兰", en: "Auckland", at: [-36.85, 174.76] },
  { id: "honolulu", tz: "Pacific/Honolulu", zh: "檀香山", en: "Honolulu", at: [21.31, -157.86] },
  { id: "mexicocity", tz: "America/Mexico_City", zh: "墨西哥城", en: "Mexico City", at: [19.43, -99.13] },
  { id: "saopaulo", tz: "America/Sao_Paulo", zh: "圣保罗", en: "São Paulo", at: [-23.55, -46.63] },
  // since 2026-12-22: where people here come from, and more of the places they call
  { id: "beijing", tz: "Asia/Shanghai", zh: "北京", en: "Beijing", at: [39.9, 116.4] },
  { id: "shanghai", tz: "Asia/Shanghai", zh: "上海", en: "Shanghai", at: [31.23, 121.47] },
  { id: "guangzhou", tz: "Asia/Shanghai", zh: "广州", en: "Guangzhou", at: [23.13, 113.26] },
  { id: "shenzhen", tz: "Asia/Shanghai", zh: "深圳", en: "Shenzhen", at: [22.54, 114.06] },
  { id: "chengdu", tz: "Asia/Shanghai", zh: "成都", en: "Chengdu", at: [30.57, 104.07] },
  { id: "edmonton", tz: "America/Edmonton", zh: "埃德蒙顿", en: "Edmonton", at: [53.55, -113.49] },
  { id: "winnipeg", tz: "America/Winnipeg", zh: "温尼伯", en: "Winnipeg", at: [49.9, -97.14] },
  { id: "ottawa", tz: "America/Toronto", zh: "渥太华", en: "Ottawa", at: [45.42, -75.7] },
  { id: "sanfrancisco", tz: "America/Los_Angeles", zh: "旧金山", en: "San Francisco", at: [37.77, -122.42] },
  { id: "chicago", tz: "America/Chicago", zh: "芝加哥", en: "Chicago", at: [41.88, -87.63] },
  { id: "kualalumpur", tz: "Asia/Kuala_Lumpur", zh: "吉隆坡", en: "Kuala Lumpur", at: [3.14, 101.69] },
  { id: "melbourne", tz: "Australia/Melbourne", zh: "墨尔本", en: "Melbourne", at: [-37.81, 144.96] },
  { id: "istanbul", tz: "Europe/Istanbul", zh: "伊斯坦布尔", en: "Istanbul", at: [41.01, 28.98] },
  { id: "cairo", tz: "Africa/Cairo", zh: "开罗", en: "Cairo", at: [30.04, 31.24] },
  { id: "athens", tz: "Europe/Athens", zh: "雅典", en: "Athens", at: [37.98, 23.73] },
  { id: "amsterdam", tz: "Europe/Amsterdam", zh: "阿姆斯特丹", en: "Amsterdam", at: [52.37, 4.9] },
  // since 2026-12-22, for the weather outside the window: where people's families in China live
  { id: "chongqing", tz: "Asia/Shanghai", zh: "重庆", en: "Chongqing", at: [29.56, 106.55] },
  { id: "wuhan", tz: "Asia/Shanghai", zh: "武汉", en: "Wuhan", at: [30.59, 114.31] },
  { id: "hangzhou", tz: "Asia/Shanghai", zh: "杭州", en: "Hangzhou", at: [30.27, 120.15] },
  { id: "nanjing", tz: "Asia/Shanghai", zh: "南京", en: "Nanjing", at: [32.06, 118.8] },
  { id: "xian", tz: "Asia/Shanghai", zh: "西安", en: "Xi'an", at: [34.34, 108.94] },
  { id: "tianjin", tz: "Asia/Shanghai", zh: "天津", en: "Tianjin", at: [39.08, 117.2] },
  { id: "suzhou", tz: "Asia/Shanghai", zh: "苏州", en: "Suzhou", at: [31.3, 120.59] },
  { id: "changsha", tz: "Asia/Shanghai", zh: "长沙", en: "Changsha", at: [28.23, 112.94] },
  { id: "zhengzhou", tz: "Asia/Shanghai", zh: "郑州", en: "Zhengzhou", at: [34.75, 113.62] },
  { id: "qingdao", tz: "Asia/Shanghai", zh: "青岛", en: "Qingdao", at: [36.07, 120.38] },
  { id: "dalian", tz: "Asia/Shanghai", zh: "大连", en: "Dalian", at: [38.91, 121.61] },
  { id: "shenyang", tz: "Asia/Shanghai", zh: "沈阳", en: "Shenyang", at: [41.8, 123.43] },
  { id: "harbin", tz: "Asia/Shanghai", zh: "哈尔滨", en: "Harbin", at: [45.8, 126.53] },
  { id: "fuzhou", tz: "Asia/Shanghai", zh: "福州", en: "Fuzhou", at: [26.07, 119.3] },
  { id: "xiamen", tz: "Asia/Shanghai", zh: "厦门", en: "Xiamen", at: [24.48, 118.09] },
  { id: "kunming", tz: "Asia/Shanghai", zh: "昆明", en: "Kunming", at: [25.04, 102.71] },
  { id: "jinan", tz: "Asia/Shanghai", zh: "济南", en: "Jinan", at: [36.65, 117] },
  { id: "changchun", tz: "Asia/Shanghai", zh: "长春", en: "Changchun", at: [43.88, 125.32] },
  { id: "nanning", tz: "Asia/Shanghai", zh: "南宁", en: "Nanning", at: [22.82, 108.32] },
  { id: "hefei", tz: "Asia/Shanghai", zh: "合肥", en: "Hefei", at: [31.82, 117.23] },
  { id: "nanchang", tz: "Asia/Shanghai", zh: "南昌", en: "Nanchang", at: [28.68, 115.86] },
  { id: "taiyuan", tz: "Asia/Shanghai", zh: "太原", en: "Taiyuan", at: [37.87, 112.55] },
  { id: "shijiazhuang", tz: "Asia/Shanghai", zh: "石家庄", en: "Shijiazhuang", at: [38.04, 114.51] },
  { id: "guiyang", tz: "Asia/Shanghai", zh: "贵阳", en: "Guiyang", at: [26.65, 106.63] },
  { id: "haikou", tz: "Asia/Shanghai", zh: "海口", en: "Haikou", at: [20.04, 110.2] },
  { id: "lanzhou", tz: "Asia/Shanghai", zh: "兰州", en: "Lanzhou", at: [36.06, 103.83] },
  { id: "hohhot", tz: "Asia/Shanghai", zh: "呼和浩特", en: "Hohhot", at: [40.84, 111.75] },
  { id: "urumqi", tz: "Asia/Shanghai", zh: "乌鲁木齐", en: "Urumqi", at: [43.83, 87.62] },
  { id: "yinchuan", tz: "Asia/Shanghai", zh: "银川", en: "Yinchuan", at: [38.49, 106.23] },
  { id: "xining", tz: "Asia/Shanghai", zh: "西宁", en: "Xining", at: [36.62, 101.78] },
  { id: "lhasa", tz: "Asia/Shanghai", zh: "拉萨", en: "Lhasa", at: [29.65, 91.14] },
  { id: "macau", tz: "Asia/Macau", zh: "澳门", en: "Macau", at: [22.2, 113.54] },
  { id: "kaohsiung", tz: "Asia/Taipei", zh: "高雄", en: "Kaohsiung", at: [22.63, 120.3] },
];

export const CITY_BY_ID = Object.fromEntries(CITIES.map((c) => [c.id, c])) as Record<string, City>;
