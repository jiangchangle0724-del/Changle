import type { Dress } from "./dramaSets";

/**
 * 朗读: where every reading is set, what its reader wears and its music (Steve on Dec 24: 「也设计与情景相关的背景音乐和音效」).
 * The rules read this, so it's in the rooms server too and stays small: the places, the sounds that come with the words and
 * the lights are in dramaReadStaging.ts, which only the screens fetch.
 *
 * One line a piece:
 *   id | the set | the costume | music
 * - the set: a picture of public/drama (a story's by its id, `classic-...`, `kind-...`, or the bare `stage`)
 * - the costume: one of dramaSets.ts's (`DRESSES`)
 * - music: `sad>mischief@13` turns into the second as the 13th line begins, where the piece itself turns
 *
 * tests/drama-stage.test.ts checks that every reading has a line here and one there.
 */
const SETS = `
zh-cry-first-love | solo-parents-evening | young man | tender>sad@7
zh-cry-graduation | classic-en-et-phone-home | young man | tender>sad@9
zh-cry-ex-message | kr-drama-finale-spoiler | ex | sad>mischief@13
zh-deadpan-crazy-thursday | classic-zh-journey-west-queen | minister | erhu>epic@11
zh-deadpan-nonsense | family-mom-phone-locked | office worker | quirky
zh-deadpan-versailles | classic-en-crazy-stupid-love-photoshopped | rich lady | bossa
zh-breakup-essay | classic-en-friends-on-a-break | ex | sad>melodrama@9
zh-breakup-gym-card | solo-live-workout | coach | sad>bossa@11
zh-breakup-family-chat | cn-family-chat-photo | young man | sad>festive@10
zh-court-sick-leave | solo-royal-decree | minister | palace>mischief@12
zh-court-palace-trash | palace-left-handed-consort | queen | palace>suspense@9
zh-court-friday-decree | kind-palace | emperor | palace>festive@11
zh-anchor-home-news | solo-weather-report | host | news>corporate@4
zh-anchor-office-wildlife | classic-en-lion-king-pride-rock | detective | safari
zh-anchor-noodle-doc | love-noodle-review | photographer | erhu>tender@9
zh-rant-parcel | cn-singles-day-parcels | young man | mischief>tender@11
zh-rant-monday-roar | classic-zh-romance-in-the-rain-quarrel | office worker | melodrama>epic@9
zh-rant-left-on-read | solo-birthday-call | young woman | suspense>tender@11
zh-melo-ceo | kind-office | boss | noir>romance@12
zh-melo-crisps | classic-zh-first-half-divorce | young woman | melodrama>tender@13
zh-melo-mary-sue | classic-en-mean-girls-pink | queen | romance>mischief@10
zh-sell-brick | show-livestream-sales | host | showtime
zh-sell-slippers | cn-singles-day-parcels | host | showtime>funk@7
zh-sell-roommate | show-couple-account-single | host | showtime
zh-sorry-yogurt | office-fridge-label | singer | elegy>mischief@10
zh-sorry-wrong-chat | office-recalled-message | office worker | suspense>mischief@12
zh-sorry-spoiler | kr-drama-finale-spoiler | young man | sad>mischief@11
zh-voice-dubbed | eu-nonna-sauce | grandpa | waltz>melodrama@11
zh-voice-recital-takeout | show-talent-mute | courier | tender>epic@7
zh-voice-crosstalk | classic-zh-flirting-scholar-couplets | minister | folk
zh-deep-moon | kind-love | young man | tender>romance@10
zh-deep-vows | love-who-objected | groom | wedding
zh-deep-parents | family-mom-phone-locked | young woman | tender
zh-deep-friend | love-time-capsule-letter | young woman | tender>romance@9
zh-deep-future | solo-birthday-call | young man | tender
zh-cry-letter-to-the-other-woman | classic-zh-home-temptation-wardrobe | rich lady | melodrama>jazz@8
zh-deadpan-player-schedule | office-shared-screen-babe | boss | corporate>suspense@11
zh-breakup-streaming-account | kr-drama-finale-spoiler | young woman | whodunit>jazz@11
zh-court-the-emperors-cousin | classic-zh-zhenhuan-blood-test | queen | suspense>palace@10
zh-anchor-five-girlfriends-hot-pot | office-hot-pot-both-spicy | host | whodunit>action@8
zh-rant-the-ex-liked-it | classic-zh-lurk-fake-couple | young woman | suspense>mischief@12
zh-melodrama-last-night | solo-job-interview | boss | noir>melodrama@10
zh-melodrama-five-million-cheque | classic-zh-nothing-but-thirty-showdown | singer | melodrama>jazz@7
zh-sell-anti-cheating-kit | show-livestream-sales | host | showtime>suspense@10
zh-sorry-fixing-her-router | solo-ceo-press | tech | suspense>jazz@6
zh-voice-sat-nav-to-the-ex | love-anniversary-gift | tech | noir>suspense@11
zh-deep-so-what-are-we | classic-en-bridget-jones-fight | young woman | sad>funk@13

en-cry-employee-month | show-awards-envelope | singer | tender>showtime@12
en-cry-best-man | solo-best-man-speech | best man | wedding>tender@8
en-cry-first-car | family-new-car-scratch | young man | tender
en-deadpan-linkedin | office-shared-screen-babe | office worker | corporate
en-deadpan-chair | love-who-objected | young man | wedding>mischief@5
en-deadpan-goose | classic-en-forrest-gump-run | office worker | quirky>epic@9
en-breakup-hr-text | office-recalled-message | teacher | corporate>romance@12
en-breakup-gym | solo-live-workout | coach | sad>bossa@5
en-breakup-villain-era | classic-zh-infernal-affairs-rooftop | vampire | sad>heist@5
en-court-fridge | classic-en-princess-bride-inigo | magician | celtic>epic@7
en-court-laundry | stage | magician | waltz>elegy@6
en-court-victorian-chat | crime-manor-recording | rich lady | waltz>mischief@13
en-anchor-trailer | classic-en-empire-your-father | detective | suspense>epic@5
en-anchor-roommate | classic-en-friends-on-a-break | detective | safari>suspense@6
en-anchor-mum-shopping | crime-costco-massage-chair | host | sport
en-rant-birthday-chat | love-two-boyfriends-one-birthday | birthday star | mischief>sad@12
en-rant-self-checkout | classic-zh-love-not-blind-mall | office worker | corporate
en-rant-reply-all | office-printer-cats | office worker | corporate>action@7
en-melo-dentist | classic-en-graduate-mrs-robinson | rich lady | melodrama>romance@13
en-melo-holiday-movie | eu-christmas-market-cashbox | ex | christmas>romance@9
en-melo-towels | show-villa-two-kisses | singer | melodrama
en-sell-spoon | show-cooking-score | chef | showtime
en-sell-tap-water | show-the-top-tipper | stylist | funk
en-sell-cozy-studio | classic-en-friends-pivot | boss | bossa>spooky@11
en-sorry-notes-app | office-fridge-label | young man | sad>mischief@10
en-sorry-mid | show-couple-account-single | young man | sad>mischief@11
en-sorry-karaoke | show-karaoke-skip | singer | sad>club@12
en-voice-slam-order | show-talent-mute | detective | jazz
en-voice-radio-battery | crime-manor-recording | host | news>suspense@3
en-voice-gen-alpha | family-camp-snacks | kid | magic>funk@9
en-deep-car-confession | love-anniversary-gift | young man | tender>romance@9
en-deep-vows | love-wedding-plus-one | bride | wedding
en-deep-parents | family-mom-phone-locked | young woman | tender
en-deep-toast | love-two-boyfriends-one-birthday | young woman | tender
en-deep-forty | solo-birthday-call | young woman | tender
en-cry-drunk-voicemail | classic-en-fatal-attraction-ignored | ex | sad>jazz@12
en-deadpan-dating-terms | office-boardroom-earring | judge | corporate
en-breakup-situationship-resignation | solo-job-interview | teacher | corporate>jazz@10
en-court-queens-proclamation | classic-en-princess-bride-inigo | queen | celtic>epic@6
en-anchor-nightclub-documentary | love-ktv-dedication | detective | safari
en-rant-ex-engaged | classic-en-friends-on-a-break | young woman | tender>action@8
en-melodrama-evil-twin | show-villa-two-kisses | captain | melodrama>showtime@13
en-melodrama-reunion-special | show-reunion-cue | singer | whodunit>funk@12
en-sell-ex-b-gone | solo-livestream-shampoo | host | showtime
en-sorry-notes-app-cabin | crime-chalet-ransom | singer | sad>jazz@5
en-voice-villa-narrator | show-villa-two-kisses | host | island>suspense@8
en-deep-i-object | love-who-objected | best man | tender>mischief@8

both-cry-wifi | classic-en-et-phone-home | tech | romance>sad@7
both-cry-friday | office-missing-bonus | office worker | romance>sad@9
both-cry-aircon | kr-drama-finale-spoiler | young man | tender>sad@9
both-deadpan-robot-vacuum | family-mom-phone-locked | cleaner | quirky>suspense@8
both-deadpan-speed-dating | love-three-blind-dates | groom | bossa>romance@9
both-deadpan-smart-fridge | office-fridge-label | chef | quirky>suspense@6
both-breakup-alarm | classic-en-et-phone-home | young man | sad>mischief@11
both-breakup-phone | classic-en-friends-on-a-break | young woman | sad>mischief@10
both-breakup-hairdresser | solo-livestream-shampoo | stylist | romance>melodrama@5
both-court-cat | palace-dowager-cricket | eunuch | palace
both-court-pay-rise | solo-royal-decree | minister | palace>mischief@12
both-court-dog-birthday | kind-palace | emperor | palace>festive@2
both-anchor-mood-forecast | solo-weather-report | host | news>corporate@2
both-anchor-cat-doc | classic-en-lion-king-pride-rock | detective | safari
both-anchor-cookies | office-fridge-label | detective | news>whodunit@3
both-rant-printer | office-secret-reference | office worker | mischief>romance@11
both-rant-flatpack | cn-singles-day-parcels | dad | quirky>epic@10
both-rant-parking | family-new-car-scratch | dad | corporate>action@6
both-melo-noodles | classic-en-crazy-stupid-love-photoshopped | boss | noir>romance@4
both-melo-amnesia | classic-zh-lurk-fake-couple | mummy | melodrama>mischief@13
both-melo-airport | love-hotel-welcome-back | young man | action>romance@7
both-sell-air | show-livestream-sales | host | showtime
both-sell-mystery-box | show-secret-sponsor | magician | magic>showtime@9
both-sell-sofa | classic-en-friends-pivot | young man | quirky
both-sorry-cake | ph-noche-buena-flan | kid | suspense>tender@10
both-sorry-dog-vet | classic-en-forrest-gump-run | young woman | sad>tender@11
both-sorry-plant | office-money-tree | young man | elegy>tender@9
both-voice-shopping-poem | show-talent-mute | detective | epic
both-voice-satnav | love-anniversary-gift | tech | corporate>sad@9
both-voice-captain | office-skytrain-laptop | captain | corporate
both-deep-train | office-skytrain-laptop | office worker | tender>romance@10
both-deep-golden | love-who-objected | grandpa | waltz>wedding@12
both-deep-parents | cn-family-chat-photo | young man | lullaby>tender@8
both-deep-far-friend | crime-night-market-recipe | young woman | tender
both-deep-past-self | solo-birthday-call | young man | tender>romance@9
both-cry-his-hoodie | classic-zh-home-temptation-wardrobe | young man | sad>bossa@12
both-deadpan-read-receipt-report | office-shared-screen-babe | teacher | corporate>suspense@10
both-breakup-you-up | classic-en-fatal-attraction-ignored | young woman | sad>funk@10
both-court-the-royal-bed | palace-left-handed-consort | emperor | palace>mischief@13
both-anchor-first-date-forecast | solo-weather-report | host | news>bossa@2
both-rant-story-viewer | classic-en-friends-on-a-break | ex | suspense>mischief@12
both-melodrama-walk-home | classic-en-bridget-jones-fight | singer | sad>epic@9
both-melodrama-wrong-group-chat | cn-family-chat-photo | young woman | suspense>wedding@12
both-sell-morning-after-kit | show-livestream-sales | host | funk
both-sorry-to-my-roommate | office-fridge-label | young man | suspense>jazz@6
both-voice-airport-announcement | love-hotel-welcome-back | stylist | corporate>sad@5
both-deep-the-match | kind-love | young man | romance>sad@9
`;

export type ReadScene = {
  /** its picture in public/drama */
  set: string;
  /** what the reader wears */
  dress: Dress;
  tune: [string, string];
  /** the line its music turns on (from 1; 0: it doesn't) */
  turn: number;
};

const TURN = /@(\d+)$/;

function read(line: string): [string, ReadScene] {
  const [id, set, dress, music] = line.split("|").map((x) => x.trim());
  const [t1, t2] = music.replace(TURN, "").split(">");
  return [id, { set: /^(classic-|kind-|stage$)/.test(set) ? set : `scene-${set}`, dress: dress as Dress, tune: [t1, t2 ?? t1], turn: Number(TURN.exec(music)?.[1] ?? 0) }];
}

let sets: ReadonlyMap<string, ReadScene> | null = null;
/** Every reading's set, costume and music, by its id. */
export const readSets = () => (sets ??= new Map(SETS.split("\n").filter((l) => l.includes("|")).map(read)));
