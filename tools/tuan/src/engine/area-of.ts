// Which of the areas (areas.ts) a place is in, as people here write one: a city's name in either language, a
// neighbourhood's, a station's, or a postal code's first three characters. For a merchant's pickup point (T138), whose
// area is what buyers look for one by: typed as "本拿比 Metrotown", it needn't be picked from a list as well.
import { areas } from "./areas";

type AreaId = (typeof areas)[number]["id"];

/**
 * The more exact first: "Oakridge" is in Vancouver West, whatever else is said of it; a city before the middle of one
 * ("列治文市中心"). A street that runs through two of them (Kingsway, Hastings) says nothing by itself.
 */
export const NAMES: [AreaId, RegExp][] = [
  ["new-westminster", /新西敏|二埠|\bnew west(?:minster)?|queensborough|sapperton|22nd st/i],
  ["tri-cities", /高[贵貴]林|三[联聯]市|[满滿]地[宝寶]|coquitlam|port ?moody|\bpoco\b|tri-?cit(?:y|ies)|burquitlam|suter brook|newport village|henderson pl/i],
  ["surrey-delta", /素里|三角洲|白石|surrey|\bdelta\b|white rock|guildford|newton|whalley|fleetwood|cloverdale|ladner|tsawwassen|king george|central city|scott road|scottsdale|strawberry hill|morgan crossing/i],
  ["langley", /[兰蘭]里|langley|willowbrook|walnut grove|aldergrove|murrayville/i],
  ["north-shore", /北[温溫](?:哥[华華])?|西[温溫](?:哥[华華])?|北岸|north ?van(?:couver)?|west ?van(?:couver)?|north shore|lonsdale|park royal|lynn valley|deep cove|ambleside|dundarave|edgemont/i],
  ["burnaby", /本[拿那]比|burnaby|metrotown|[铁鐵]道[镇鎮]|[丽麗]晶[广廣][场場]|crystal mall|brentwood|lougheed|edmonds|highgate|royal oak|gilmore|holdom|\bsfu\b/i],
  ["richmond", /列治文|richmond|aberdeen|[时時]代坊|lansdowne|brighouse|steveston|[渔漁]人[码碼][头頭]|bridgeport|capstan|yaohan|八佰伴|[帝][国國]中心|parker place|no\.? ?[1-6] r(?:oa)?d\b/i],
  ["downtown", /(?:[温溫]哥[华華])?市中心|downtown|\bdt\b|yaletown|gastown|coal harbour|robson|west end/i],
  ["vancouver-east", /[温溫][东東]|[东東][温溫]|[温溫]哥[华華][东東]|east ?van|vancouver east|commercial dr|fraser st|victoria dr|joyce|collingwood|mount pleasant|main st|renfrew|killarney|champlain|river district/i],
  ["vancouver-west", /[温溫]西|[温溫]哥[华華]西|vancouver west|\bubc\b|大[学學][区區]|kerrisdale|oakridge|marpole|dunbar|point grey|kitsilano|\bkits\b|granville island|arbutus|shaughnessy|king edward|marine gateway|langara|olympic village/i],
];

/** Postal codes: their first three characters. */
const CODES: [AreaId, RegExp][] = [
  ["burnaby", /^(?:V5[A-CEGHJ]|V3N)/],
  ["richmond", /^(?:V6[V-Y]|V7[A-CE])/],
  ["downtown", /^(?:V6[BCEGZ]|V7[XY])/],
  ["vancouver-east", /^(?:V5[K-NPRSTVWX]|V6A)/],
  ["vancouver-west", /^(?:V5[YZ]|V6[HJ-NPR-T])/],
  ["north-shore", /^V7[GHJ-NPR-TVW]/],
  ["tri-cities", /^V3[BCEHJK]/],
  ["new-westminster", /^V3[LM]/],
  ["langley", /^(?:V1M|V2[YZ]|V3A|V4W)/],
  ["surrey-delta", /^(?:V3[RSTVWXZ]|V4[ABCEGKLMNP])/],
];
const CODE = /\b(V\d[A-Z])\s?\d[A-Z]\d\b/i;

/** The area `place` is in, or undefined where it doesn't say. A postal code says best; then whatever name it has. */
export function areaOf(place: string): AreaId | undefined {
  const code = CODE.exec(place)?.[1].toUpperCase();
  return (code && CODES.find(([, is]) => is.test(code))?.[0]) || NAMES.find(([, is]) => is.test(place))?.[0];
}
