// 温村好物 · Van Finds (it was 跟一单 · Count Me In until 2026-11-29): the server. One Worker at changle.ca/tuan, with its own D1 database.
//
// The pages (one file for all of them, src/client; what each shows is decided on the phone):
//   /tuan/                                    home, which search engines may list (/tuan and
//                                             /tuan/preview, where it was before it was on the site's Tools tab, lead here)
//   /tuan/t/<id>                              a group buy, with its name in the page's title
//   /tuan/s/<shop>                            a shop: who they are, their goods and group buys (search engines may list
//                                             one that's shown on home)
//   /tuan/sell                                开店: why and how to open a shop here, with films of it at work (src/client/ui/Sell.tsx); search engines may list it
//   /tuan/sitemap.xml                         the shops search engines may list, and the 开店 page (the site's robots.txt points here)
//   /tuan/o/<code>                            an order
//   /tuan/my/apply                            asking to open a shop, a step at a time (src/client/ui/Apply.tsx)
//   /tuan/my/owner/weekly                     the weekly Xiaohongshu roundup for the site owner
//   /tuan/my, /tuan/my/t/<id>                 a merchant's home (where an account without a shop asks for one, and the
//                                             site's owner answers), and one group buy's orders and sheets
//   /tuan/my/new/<shop>, /tuan/my/t/<id>/edit starting a group buy in a shop, and changing one
//   /tuan/my/s/<shop>                         what a shop says about itself, for its own people to change
//   /tuan/assets/…                            the script, the styles and the fonts: plain files
//   /tuan/assets/media/…                      the 开店 page's films, a piece at a time as a phone asks (src/server/media.ts)
// The API (the shapes are in src/api.ts). Anyone, no sign-in:
//   GET  /tuan/api/home                       home and 商家: the group buys open now at the shops shown there, those shops, and the first of all their goods
//   GET  /tuan/api/goods                      全部商品: every good that can be had now at the shops shown, a page at a time (?kind=, ?from=<how many before it>; and home's ?day=, ?area=, ?method=)
//   GET  /tuan/api/offers/<id>                a group buy: the goods, what's left, who's in
//   GET  /tuan/api/shops/<slug>               a shop and its group buys
//   GET  /tuan/api/shops/<slug>/screen        店里的大屏: how its tables stand, the numbers called and those that wait (src/engine/screen.ts)
//   POST /tuan/api/offers/<id>/orders         place an order (拼单: { from } the public name of the order whose link it came from)
//   POST /tuan/api/offers/<id>/presents       送礼物: wrap one to give by its link ({ to: { name, words, wrap }, door } and an order without when and where): nothing is ordered yet (src/engine/present.ts)
//   POST /tuan/api/offers/<id>/parties        一起点: start an order several people fill ({ name, lines }; x-key: the key this phone made for it): src/engine/party.ts
//   GET  /tuan/api/parties/<token>            who's in it and what they picked; once it's an order, what each one's part comes to (x-since: only if it has changed)
//   POST /tuan/api/parties/<token>            one's own part, put in or changed ({ name, lines }; none: taken out); …/end, …/out, …/paid: what whoever started it does
//   GET  /tuan/api/presents/<token>           what's in it, never what it cost; its giver's phone (x-key) sees how it stands, whoever took it (x-tail) their ticket
//   POST /tuan/api/presents/<token>           whoever it's for takes it ({ name, phone, how, pickupId | ruleId, address, slot, note }): an order now; …/open: unwrapped; …/back: its giver takes it back (x-key); …/push: tell the giver's phone
//   POST /tuan/api/offers/<id>/push           开团提醒我: tell this phone when a group buy put up ahead opens ({ do, sub, lang }), or not any more (src/engine/opens.ts)
//   GET  /tuan/api/offers/<id>/opens.ics      加到日历: its opening as a calendar file (?lang=en), while it's still to open
//   GET  /tuan/api/shops/<slug>/pickup.ics    …and when something's to be picked up there (?at=&end=, or ?day=; ?point=): T110
//   GET  /tuan/api/offers/<id>/invites/<ref>  拼单: whose link to the group buy this is (kept short), and how many ordered from it
//   GET  /tuan/api/offers/<id>/goods/<item>/near 类似商品 · 为你推荐: other shops' goods like it, the promoted ones first (src/engine/near.ts)
//   POST /tuan/api/offers/<id>/goods/<item>/questions 商品问答: ask about a good ({ words, asker }); its page's GET says what's answered (?asker=: and this phone's own)
//   POST /tuan/api/orders/<code>/answers      商品问答: its buyer answers a question about one of its goods (x-tail), once it's in their hands
//   GET  /tuan/api/orders/<code>              the buyer's own order (the phone number's last four digits in the x-tail header)
//   POST /tuan/api/orders/<code>              the buyer changes it (x-tail), while the group buy is open
//   POST /tuan/api/orders/<code>/cancel       the buyer cancels it (x-tail), while the group buy is open
//   POST /tuan/api/orders/<code>/review       the buyer reviews it (x-tail), once it's in their hands; once (src/engine/review.ts)
//   POST /tuan/api/orders/<code>/photos       a picture for that review (x-tail), before it goes in: its two copies as a form (src/server/photos.ts)
//   POST /tuan/api/orders/<code>/report       告诉温村好物 (T201): its shop is silent, or something else is wrong with it (x-tail; { why, words, reach }), for the site's owner
//   POST /tuan/api/shops/<slug>/report        告诉温村好物: something's wrong with a shop, or a good of it ({ why, words, reach, good? }), for the site's owner alone (src/engine/reports.ts)
//   POST /tuan/api/orders/<code>/issue        订单有问题: its buyer says what went wrong (x-tail; { kind, items, words, photos }), once, within two weeks of having it (src/engine/issue.ts)
//   POST /tuan/api/orders/<code>/issue/photos a picture of what went wrong (x-tail), before the problem goes in
//   GET  /tuan/api/orders/<code>/talk         订单留言: what's written on it (x-tail), and it's seen; POST: write ({ ready } or { words, photos }; src/engine/talk.ts)
//   POST /tuan/api/orders/<code>/pictures     a picture for a message (T162), kept until it's sent; GET …/<id>, …/<id>/s: one of them, to its buyer (x-tail) or its shop's people
//   POST /tuan/api/orders/<code>/here         我到了: a pickup's buyer is at the pickup point (x-tail; { note }: how to find them), and its shop's phones ring (src/engine/here.ts)
//   GET  /tuan/api/shops/<slug>/reviews       more of a shop's reviews, older than ?before=<ms> (?photos=1: those with pictures; ?sort=helpful&skip=<n>: the most helpful first)
//   POST /tuan/api/reviews/<ref>/helpful      有用: this phone says a review helped it, or takes that back ({ voter, on })
//   POST /tuan/api/orders/account             the orders of the account signed in on this phone (x-account), for it to keep with its own; its own ({ orders: [{ code, tail }] }) that are nobody's yet join them
//   POST /tuan/api/orders/mine                this phone's orders ({ orders: [{ code, tail }] }, 30 at most), where each stands
//   POST /tuan/api/shops/push                 上新提醒: tell this phone what's new at the shops it kept ({ do, sub, lang, shops: [slug] }, 30 at most), or not any more
//   POST /tuan/api/foryou                     为你推荐: goods this phone may like ({ orders: [{ code, tail }], shops: [slug], goods: [{ offerId, itemId }] })
//   POST /tuan/api/coupons/look               the coupons this phone claimed ({ offers: [{ offerId, codes }] }, 40 at most), as they stand
//   GET  /tuan/api/search/also?q=             goods listed under other words for the search
// A merchant, signed in with their changle.ca account (src/server/who.ts):
//   GET  /tuan/api/my                         their shops and group buys (the owner: also the applications to answer)
//   GET, POST /tuan/api/my/take/<key>         帮人开店: a shop got ready for somebody (src/engine/give.ts), as they look it over and take it; its page's GET shows it to whoever has the link (?take=<key>)
//   POST /tuan/api/my/apply                   ask to open a shop, or send the asking again, changed (src/engine/apply.ts)
//   POST /tuan/api/my/shops/<slug>/ai-bulk    count draft use and record interest once per shop
//   POST /tuan/api/my/shops/<slug>/ai/item    suggest listing text from a photo of the goods
//   POST /tuan/api/my/shops/<slug>/photos     a picture of the goods, its two copies as a form (src/server/photos.ts)
//   GET  /tuan/api/my/shops/<slug>/pictures   加照片: its goods without a picture, wherever it sells them; POST { pictures: [{ name, photo }] } gives them theirs (src/server/pictures.ts)
//   POST /tuan/api/my/shops/<slug>/store      its own goods, to order any day: the id of the ones there are, or of new empty ones
//   GET  /tuan/api/my/shops/<slug>/reviews    all of a shop's reviews, to answer them (taken down ones too)
//   GET  /tuan/api/my/shops/<slug>/customers  顾客名单: its customers, each number once (src/server/store.ts customersOf)
//   GET  /tuan/api/owner/tasks                open work for the owner, oldest first (?cursor=)
//   GET  /tuan/api/owner/permits              卫生许可核实: the shops with health permits, the unchecked first; POST /owner/permits/<slug> checks one ({ checked, at: the statement read })
//   GET  /tuan/api/owner/faults               出错的地方: what broke on people's phones and on the server, the last seven days (POST /tuan/api/oops tells of one)
//   GET  /tuan/api/owner/reports              告诉温村好物 (T201): what buyers told of shops, still to be looked at; POST …/<id> { do: close | stop | open }: done with it, its shop stopped, or put back
//   GET  /tuan/api/owner/promos               站长 · 推广: what every shop promotes, in either place, and what came of it; POST { place, offerId, name } takes one down
//   GET  /tuan/api/owner/growth               站长 · 增长: whole-tool counts by week or month (?by=)
//   GET  /tuan/api/my/shops/<slug>/report     销售报表: a day, week or month at a time (?by=), against the stretch before, and the goods sold (src/engine/report.ts)
//   GET  /tuan/api/my/shops/<slug>/orders     订单: its orders of the last 30 days from all its group buys, on one list (src/engine/desk.ts); helpers too
//   GET  /tuan/api/my/shops/<slug>/write      记一单: the lists an order made somewhere else can be written into (src/engine/write.ts); helpers too
//   GET  /tuan/api/my/shops/<slug>/run        送货路线: what's to be brought to people's doors, and the round this account has on (src/engine/run.ts); POST { codes } sets off, in that order; helpers too
//   POST /tuan/api/my/shops/<slug>/run/<id>   a door done with, put last, left for another day or taken back; those to go in another order; the round ended
//   GET  /tuan/api/my/shops/<slug>/top        推广: what it has at the front of 为你推荐 (热门 15, src/server/top.ts) and may put there; POST { offerId, itemId, days } puts one there, POST …/top/off { offerId, name, days } takes it down. With ?at=near, under other shops' goods like it
//   GET  /tuan/api/my/shops/<slug>/payments   收款对账: its orders of the last 90 days, to match the bank's notices against on the phone (src/engine/reconcile.ts); helpers too
//   POST /tuan/api/my/shops/<slug>/customers 顾客备注和标签: a customer's { phone, note, tags } (src/engine/customers.ts)
//   GET  /tuan/api/my/shops/<slug>/questions  商品问答: its questions, each with every answer (src/engine/questions.ts)
//   POST /tuan/api/my/questions/<id>          answer one ({ answer }, "" takes it away), or hide it ({ hidden }); /my/answers/<id> hides an answer
//   GET  /tuan/api/my/shops/<slug>/gifts      商家发券: who each choice reaches, the sendings; POST sends one ({ key?, who, phones?, off, min, days, note })
//   POST /tuan/api/my/reviews/<code>          answer a review ({ reply }); the site's owner also takes one down ({ hidden })
//   GET  /tuan/api/my/shops/<slug>            what a shop says about itself
//   POST /tuan/api/my/shops/<slug>            change it: name, kind, a line under its name, about, contact, how to pay, permit, how its page is dressed, whether home shows it (not its address, who runs it, or whether it's live)
//   POST /tuan/api/my/shops/<slug>/offers     start a group buy
//   GET,POST /tuan/api/my/shops/<slug>/helpers 店员权限: list helpers, add, remove or change rights
//   GET  /tuan/api/my/offers/<id>             every order in it, and the sheets (src/engine/summary.ts)
//   POST /tuan/api/my/offers/<id>             open it, close it, say the goods are in (a line on when and where) or take that back; opennow: 定时开团, open one put up ahead now; weekly: 每周都开, whether the next comes by itself and when (src/engine/rolls.ts)
//   POST /tuan/api/my/offers/<id>/orders      订单批量操作: one move on many of its orders ({ do: confirm | paid | picked, codes })
//   POST /tuan/api/my/offers/<id>/write       记一单: one written down, once a key ({ key, lines, name, phone, how, …, less, paid, handed })
//   GET  /tuan/api/my/offers/<id>/write       贴名单: who's in it already, by name and what's in it, for a roster pasted again (src/engine/chain-read.ts)
//   GET  /tuan/api/my/offers/<id>/doc         the group buy as its document, each part under its id (to change it, or to start the next one from)
//   POST /tuan/api/my/offers/<id>/doc         change it: the whole document again (src/engine/edit.ts)
//   POST /tuan/api/my/orders/<code>           confirm, mark paid or handed over, cancel, weigh
//   POST /tuan/api/my/orders/<code>/issue     订单有问题: answer its problem ({ reply, refund, closed }: words, cents given back or null, settled or not)
//   GET  /tuan/api/my/orders/<code>/steps     订单动态: what happened to it, when, and who did it (src/engine/timeline.ts)
//   GET  /tuan/api/my/orders/<code>/talk      订单留言: what's written on it, and it's seen; POST: write to its buyer
//   POST /tuan/api/my/orders/<code>/pictures  a picture for a message to its buyer (T162), kept until it's sent
// The site's owner:
//   POST /tuan/api/admin/shops                set a shop up, or change one
//   POST /tuan/api/admin/applications/<shop>  answer an application: let the shop in, send it back, or say no
//   POST /tuan/api/admin/gives                帮人开店: get a shop ready for somebody ({ name, kind }); /admin/gives/<shop> makes its link anew
// Merchant posts:
//   POST /tuan/api/my/shops/<slug>/ai/xhs     write a Xiaohongshu post from the sheet and its template
//   GET, POST /tuan/api/my/shops/<slug>/words what the shop wrote, in the other language: its list, and its own wording for one (T82)
import { WorkerEntrypoint } from "cloudflare:workers";
import { readStampTerms, STAMP_CODE } from "../engine/stamps";
import { readInviteTerms } from "../engine/invite";
import { otherNames, plainOf, seeker } from "../engine/alike";
import { inPieces, withoutEnd } from "../engine/pieces";
import { readAnnouncement } from "../engine/announce";
import { readCustomerNote, type CustomerNote } from "../engine/customers";
import { inHandsAt, issueShut, readIssue, readIssueAnswer, type Issue } from "../engine/issue";
import { hushed, readTalk, TALK_A_DAY, TALK_KEPT, TALK_UNTICKED, talkOpen, type Said, type TalkNote, type TalkSide, type TalkState } from "../engine/talk";
import { HERE_NOTE_MAX, hereRings, hereShut } from "../engine/here";
import { timelineOf, type StepKind } from "../engine/timeline";
import { ASKER_RE, ASKS_PER_NETWORK, ORDER_QUESTIONS, QUESTION_ID_RE, QUESTIONS_KEPT, readAnswer, readQuestion } from "../engine/questions";
import { GIFT_CODE, GIFT_SENDS_A_DAY, giftUntil, readGift } from "../engine/gifts";
import { KEY_HEADER, SINCE_HEADER, TAIL_HEADER, type ApiError, type AwayPage, type Same, type CodeCheck, type ApiErrorCode, type CouponsPage, type ForYouPage, type GoodsPage, type GoodTalk, type HomePage, type NearPage, type LookPage, type Made, type NewsPage, type MineCard, type MinePage, type Moved, type MyHome, type MyOfferDoc, type MyOfferPage, type MyReview, type MyShopPage, type OfferPage, type OrderPage, type PartyMove, type PartyPage, type PushActed, type PushKey, type PushState, type ReviewsPage, type SearchPage, type SeatsPage, type ShopGood, type ShopPage, type StampView, type GiftView, type GiftsPage, type HelpfulState, type HelpersPage, type InviteCard, type CustomersPage, type ReportPage, type GrowthPage, type DeskPage, type RunOrder, type RunPage, type PaymentsPage, type PublicQuestion, type PublicReview, type VisitSaid, type QuestionsPage, type AmountChange, type CheckedPayment, type BulkMoved, type StepsPage, type TalkPage, type AlsoPage, type BadgeMark, type PermitCheck, type BoardMoved, type BoardPage, type BookingCard, type BookingPage, type BookingNow, type LinePage, type LineMoved, type CustomCard, type CustomOffer, type CustomPage, type CustomSetup, type CustomsPage, type MyCustomsPage, type ShopCustom, type ShopCustomPage, type BookingSetup, type BookPage, type ScreenPage, type FloorSales, type MyShop, type ShopFloor, type MyBookingsPage, type Worded, type WordsPage, type CodesSetup, type TablePage, type WantMoved, type AccountOrders, type TopPage, type TopPut, type PromoNews, type NewcomersPage, type TakePage, type StockPage, type CostPage, type PicturesPage, type WaitState, type PresentPage } from "../api";
import { BASE } from "../base";
import { appliedNotice, decidedNotice, readApplication, readDecision, type NewApplication } from "../engine/apply";
import { changedFields, planEdit, type Used } from "../engine/edit";
import { looksPersonal } from "../engine/personal";
import { GIVE_LENGTH, GIVE_RE, ITEM_RE, makeCode, OFFER_LENGTH, OFFER_RE, ORDER_LENGTH, ORDER_RE, PARTY_LENGTH, PARTY_RE, PHOTO_RE, PRESENT_LENGTH, PRESENT_RE, SLUG_RE, SPOT_RE, tidyOrderCode } from "../engine/ids";
import { KEEPS, readHas } from "../engine/has";
import { buyerPage, buyerScript, merchantRoute, USUAL_PAGES } from "../engine/routes";
import { GIVE_MS, GIVES_MAX, readGive, takenNotice, yoursNotice, type Give } from "../engine/give";
import { hotRanks, repeatShare } from "../engine/hot";
import { CODE_RE, codeDeal, spendSteps, typedCode } from "../engine/deals";
import { dollars, finalGoods, lineAmount, MILLI, QTY_MAX, WEIGHT_MAX } from "../engine/money";
import { isArea, type PickupFilter, type PickupMatch } from "../engine/areas";
import { hadOn, perDay, timesFor } from "../engine/days";
import { slotOf, weekdayOf } from "../engine/slots";
import { priceAt } from "../engine/sale";
import { ARRIVED_NOTE_MAX, ITEMS_MAX } from "../engine/offer";
import { waitedFor, wakingMinutes } from "../engine/answers";
import { awayLeft, isAway, readAway } from "../engine/away";
import { DOOR_DAYS, DOOR_MAX } from "../engine/place";
import { bookedPlaces, type BookedOrder, isLinkKey, isOpen, KEY_RE, leftOf, linkKey, LINES_MAX, NOTE_MAX, onSale, orderLimits, priceCart, quoteOf, sameQuote, takeGoods, takeOrder, taxesOn, TRACK_MAX, without, type Refused } from "../engine/order";
import { paidMessage, talkMessage, runMessage, seatMessage, shopBookingMessage, shopCustomMessage, customMessage, bookingMessage, lineMessage, shopLineMessage, shopTableMessage, actedMessage, byDay, hereMessage, issueAnswerMessage, issueMessage, joinMessage, newOrderMessage, orderMessage, presentMessage, PUSH_SENDS_MAX, questionMessage, readLang, readSub, type OrderEvent } from "../engine/push";
import { labelAt } from "../engine/quote";
import { phoneDigits, phoneKey, TAIL_RE, tailOf } from "../engine/phone";
import { hadOf, partyState, partyUntil, PARTY_PEOPLE, readPart, sharesOf, wholeOf, withPart, type Part, type PartLine } from "../engine/party";
import { askedOf, comesFor, PRESENT_NAME, presentRef, presentState, presentUntil, PRESENTS_PER_PHONE, readTo, type PresentTo } from "../engine/present";
import { goodTaxes, readTip } from "../engine/tax";
import { readShort, shorten, shortNote, type Shelf } from "../engine/short";
import { vancouverHour, vancouverDay, vancouverTime } from "../engine/time";
import { pickedDays, PLACES, type AdPlace } from "../engine/top";
import { photosOf, readLook } from "../engine/look";
import { readReview, REPLY_MAX, reviewGoods, REVIEWS_PAGE, REVIEWS_SHOWN, reviewShut, shortName, starsOf, VISIT_LEAST_MS, visitShut, type VisitKind } from "../engine/review";
import { readEmail, readShop, readShopWords } from "../engine/shop";
import { amountChanged, dueOf, grossOf, owesBack, summarize } from "../engine/summary";
import { asCompared, cleanLine, cleanLines } from "../engine/text";
import { revOf, revOfAccount, shopPasts, type ShopPast } from "./past";
import { expireStanding, stands } from "./standing";
import { askedLang, inLang, langOf, WORD_MAX } from "../engine/words";
import { suggestSlug } from "../engine/slug";
import { fullName, SOURCES, weighed, type DeliveryRule, type Item, type OfferBook, type Order, type Shop, type Source } from "../engine/types";
import { awayOf, cardOf, offerPage, orderPage, paceIn, stateOf } from "../engine/view";
import { buyerBadges, healthOf, shopBadges } from "../engine/badges";
import { opensAhead, opensIcs, OPENS_PER_OFFER } from "../engine/opens";
import { nextTimes, nextTitle, readWeekly, ROLL_WITHIN, weeklyOut } from "../engine/rolls";
import { DESK_MAX, deskOrder } from "../engine/desk";
import { placeOf } from "../engine/route";
import { moveRun, readRunMove, RUN_MAX, runOver, settledRun, standsAt, startRun, toGo, type Run } from "../engine/run";
import { pickupIcs } from "../engine/ics";
import { pulseSince } from "../engine/pulse";
import { CLERK, RIGHTS, can, given, lookOrder, maskName, maskPhone, merchantOrder, helperShut, readRights, rightForMove, strangersPage, type Right } from "../engine/helpers";
import { readEvents } from "../engine/events";
import { growthOf } from "../engine/growth";
import { reportFrom, reportOf, reportSince, stretchesOf } from "../engine/report";
import { due, floorNow, floorOf, sampleFloor, type FloorRow } from "../engine/floor";
import { homeRow } from "../engine/foryou";
import { bump, giveBack, networkOf, sha256, tailKey, take, tried, used } from "./gate";
import { together } from "./together";
import { doorOf as whereFrom, mayPass, sealed, tooFast } from "../../../../site/worker/guard";
import { isRobot, isShutOut } from "../../../../site/worker/trapsTool";
import { doorOf } from "./mail";
import { describeItem, LISTING_MODEL, searchTerms, writeXhs } from "./claude";
import { SHOP_KINDS } from "../engine/types";
import { XHS_BODY_MAX, XHS_GOODS, XHS_TITLE_MAX, type XhsInput } from "../engine/xhs";
import { contactHint, type AiItem, type AiXhs, type FaultsPage, type ReportsPage, type WhoIsIn, type WritePage, type Wrote } from "../api";
import { copiesOf, customPhotoKey, dropTalkPhotos, talkPhotoKey, mediumFits, photoId, photoKey, issuePhotoKey, readCapped, serveIssuePhoto, servePhoto, servePrivate, MEDIUM_MAX, type PhotoType } from "./photos";
import { serveMedia } from "./media";
import { flush, notify, notifyReviews } from "./notify";
import { actPass, askReviews, askVisits, dropSub, keepGoodSub, keepOpenSub, keepShopSub, keepSub, pushKeys, readActPass, remindBack, remindOpens, remindSlots, sendPushes, tellGifts, subsOf, KEEPERS_PER_RUN, tellKeepers, tellMornings, tellShopKeepers, testHostOf, announceArrival, tellArrived, REVIEW_PHONES_PER_RUN, type PushKind } from "./push";
import { goodsTogether, samplesDue, soldBefore, waysTogether } from "../engine/samples";
import { writeOrder } from "../engine/write";
import { everIn, keepWritten, listsToWrite, whoIsIn } from "./write";
import { clearDemoVisits, freshenDemos, freshenSamples, freshenTalk, samplesSold } from "./demo";
import { addTalk, answeredOf, clearTalks, clearUnsent, hasPicture, keepPicture, sawPaid, sawTalk, talkOf, talkPageOf, talksOfOffer, unsentPictures } from "./talks";
import { clearDemoBookings, newestOf, takenAtShops, bookingByCode, bookingByKey, bookingsBetween, bookingsByCodes, bookingsSoon, boardsToday, broughtOf, changeBooking, countsOf, floorHoursOf, floorRowsOf, heldOf, insertBooking, lastStay, markBookingsTold, pastOf, ownPlanOf, planAt, planOf, savePlan, stayOf, toComeOf, type BoardToday } from "./bookings";
import { callOff, clearParties, insertParty, keepParts, partyAt, partyByKey, partyKept, type Party } from "./parties";
import { insertPresent, presentAt, presentBack, presentByKey, presentsWaiting, presentOpened, presentTaken, clearPresents, type Present, type PresentOrder } from "./presents";
import { giveAt, givesOf, givesWaiting, insertGive, renewGive, sawGive, takeGive } from "./give";
import { costOrder, readCosts } from "../engine/cost";
import { isOut, readChanges, stockOrder } from "../engine/stock";
import { readPictured } from "../engine/pictures";
import { addSeat, dropSeats, expireSeats, markSeats, seatsAt, seatsByToken, shopsWaitedAt, wireSeat, type SeatRow } from "./seats";
import { bareGoods, putPictures } from "./pictures";
import { costGoods, costsIn, setCosts } from "./costs";
import { addWait, dropWait, expireWaits, fillDaily, goodStands, letGo, phonesWaiting, setStock, stillWaits, stockOf, tellBack, wireWait } from "./stock";
import { addNote, changeCustom, clearDemoCustoms, customByCode, customByKey, customPlanAt, customPlanOf, customsBring, customsByCodes, customShops, customsOf, customsToBring, customDaysOf, customGoodsOf, customSums, insertCustom, insertWritten, keepCustomPhoto, notesOf, openAtShop, openOf, customPhotosOf, ownCustomPlanOf, saveCustomPlan, sawCustom, shopPhotos, takenDays, theirPhotos, THE_THING, type KeptCustom } from "./customs";
import { bookingNotice, customNotice, paidNotice, reportNotice } from "../engine/notice";
import { paidAnew, type Paid } from "../engine/pay";
import { aboutWait, aheadOf, exampleAhead, exampleCalls, exampleWait, lineDay, lineHolds, lineOpen, lineOver, lineRef, moveWaiter, noWait, readLineMove, readWaiter, SAMPLE_NO, sampleLine, waitingFor, type Waiter } from "../engine/line";
import { callsOf, sampleCalls, waitingNos } from "../engine/screen";
import { readSeatWanted, sampleSeats, seatCounts, seatHour, seatsFree, seatsToTell, seatUntil } from "../engine/seats";
import { changeWaiter, clearDemoLine, lineOf, lineSums, takeNumber, toldNext, waiterByCode, waiterByKey } from "./line";
import { MARK_LENGTH, moveWant, readCodes, readWant, readWantMove, sampleBrought, sampleWants, spotIn, spotRef, stayAt, WANT_MS, type At, type TableCodes, type TableWant } from "../engine/table";
import { addWant, carryWants, clearWants, codesOf, saveCodes, settleWant, wantById, wantsAt, wantsOf, wantSums } from "./table";
import { CUSTOM_SENT_MAX, customDays, customFrom, customOver, customOwed, customPhotos, customRef, customSaid, customToBring, CUSTOMS_PER_PHONE, exampleMove, moveCustom, readCustom, readCustomMove, readCustomNote, readCustomPlan, readWritten, refCustom, type CustomChange, type CustomMove, type CustomPlan } from "../engine/custom";
import { besides, billOf, boardDays, BOOKING_CLOSE_MAX, BOOKING_REMIND, BOOKING_REMIND_BOOKED, bookingDays, bookingIcs, bookingPrice, bookingRef, BOOKINGS_PER_PHONE, dayNow, dayOf, heldBy, labelOf, mayChangeBooking, momentOf, moveBooking, openAt, readBooking, readBookingPlan, readMove, readOwnBooking, roomOf, sampleBookings, samplePast, spareNow, standing, stretchOf, waitsFor, withExtras, type Booking, type BookingMove, type BookingPlan, type Held, type Past, type Room } from "../engine/booking";
import { ensureSchema, reading } from "./schema";
import { anyMissed, expireFaults, faultsOf, missed, saveFaults, saveMissed } from "./faults";
import { closeReport, expireReports, keepReport, reportsOf, stopShop } from "./reports";
import { readReport } from "../engine/reports";
import { browserOf, readFault } from "../engine/faults";
import { goodWords, keepOwnWord, sayDue, sayWords, shopWords, wordsDue, wordsOn } from "./words";
import {
  applicationAt,
  before,
  cancelOrder,
  gaveBack,
  shortOrder,
  decideApplication,
  hasPhoto, noteMedium, photoMedium, photosWithoutMedium, ownsPhoto, takeAiUse, monthlyAiUses, itemSections, recordAiBulk, aiBulkCounts,
  homeBook, goodsInTurn, kindsSelling, shopTurns, GOODS_PAGE, pickupAvailability,
  insertApplication,
  readDailies, readMeals, readOnDays, readPacks, readTaxed,
  offerByKey,
  insertOrder,
  keepAccount,
  claimOrders,
  forgetAccount,
  isMember,
  keepPhoto,
  loadBook,
  markNoticed,
  markHere,
  seeHere,
  markOrder,
  noteAnswers,
  markPayments,
  membersOf,
  offerHead,
  openApplicationOf,
  openApplications,
  orderByCode,
  orderByKey,
  ordersOf,
  ordersOfAccount,
  ordersBring,
  toBring,
  ownersSince,
  replaceOrder,
  resendApplication,
  ordersIn,
  rosterOf,
  runsOrAsked,
  saveEdit,
  saveShop,
  updateShop,
  saveShopLook,
  saveShopWords,
  sawOwner,
  setOfferStatus,
  openNow,
  remindersOf,
  memberByOffer,
  memberBySlug,
  memberRole,
  helpersOf,
  fullMembers,
  addHelper,
  changeHelper,
  goodsOf,
  saleGoods,
  insertStore,
  offerFaces,
  storeAt,
  storeOf,
  storeWays,
  repeatsOf,
  addReview,
  allReviews,
  answerReview,
  hideReview,
  reviewOf,
  visitsReviewed,
  publicReview,
  type Reviewed,
  inviterOf,
  invitesOf,
  nameOfOrder,
  reviewSums,
  goodTalk,
  forYouGoods,
  lookCoupons,
  heldFor,
  slotsTaken,
  lookGoods,
  shopNews,
  codeUses,
  findGoods, cachedTerms, saveTerms, expireTerms,
  listedGoods,
  sumsOf,
  shopReviews,
  mineCards,
  markReviewsNoticed,
  knownPhotos,
  noteReviewPhoto,
  noteIssuePhoto,
  sentForIssue,
  promoChoice,
  sealedTo,
  sentForReview,
  setShopListed,
  setShopSummary,
  setShopStamps,
  setShopInvite,
  setShopNotice,
  rewardInvite,
  inviteGiftsOf,
  customersOf,
  notesAbout,
  deskOrdersOf,
  ownerTasks, growthRowsOf, expireEvents, saveEvents, eventCounts, newcomersOf,
  reportDaysOf,
  reportCostsOf,
  reportGoodsOf,
  reportSourcesOf,
  payOrdersOf,
  isCustomer,
  setCustomerNote,
  addIssue,
  answerIssue,
  issuesOfOffer,
  orderIssue,
  noteStep,
  stepsOf,
  addQuestion,
  goodQuestions,
  orderQuestions,
  answerAsBuyer,
  shopQuestions,
  answerAsShop,
  hideAsked,
  stampsOf,
  soldCounts,
  repeatOf,
  giftsOf,
  helpfulReviews,
  voteHelpful,
  giftBuyers,
  sendGifts,
  giftReply,
  sendsSince,
  giftBatches,
  shopSummary,
  shopBySlug,
  shopById,
  listedShops,
  shopListed,
  shopOffers,
  shopsOf,
  usedOf,
  weighOrder,
  buyerFactsOf,
  checkPermits,
  permitsToCheck,
  pointAddress,
  pointDoorOf,
  pointDoors,
  duringAway,
  setShopAway,
  shopDoorOf,
  shopFactsOf,
} from "./store";
import { cameAfter, keepNew, onNow, readAreas, readNew, rollOffers, seriesFrom, setWeekly, whyHeld } from "./rolls";
import { beginRun, expireRuns, mayBeOut, roundsAt, runsOn, runsWith, runsWithMade, saveRun, someGoods } from "./runs";
import { nearGoods } from "./near";
import { countBest, dropPromo, expireTop, homeTop, noteTopSale, promoNews, promosPage, putUp, takeDown, topPage } from "./top";
import { buyerToken, lookSlug, orderDoor, tokenOf, whoIs, type Asked, type Who } from "./who";
import { settleAccount } from "./whose";

/** The most an order's body may be, and a whole group buy's. */
const ORDER_BODY_MAX = 16_000;
// (this phone's orders at most, for its 我的 page)
const MINE_MAX = 30;
// (a review or an answer: a few hundred characters)
const REVIEW_BODY_MAX = 4_000;
/** A phone's ask to be told (a subscription is a few hundred characters). */
const PUSH_BODY_MAX = 4_000;
/** A shop's people whose phones hear of its new orders. */
const MEMBERS_PUSHED = 5;
/** A shop's own goods on its page, how many at most; on home, of the first so many shops' cards, a few on each (T77). */
const STORE_GOODS_MAX = 48;
const HOME_STORES_MAX = 16;
const HOME_GOODS_EACH = 3;
/** 限时特价 on home: the goods on sale looked at, a few a group buy, and the most sent (a good's options are one tile there). */
const HOME_SALES_LOOKED = 60;
const HOME_SALES_EACH = 4;
const HOME_SALES_MAX = 24;
const OFFER_BODY_MAX = 200_000;
/** What one network may do in a day: orders sent, wrong tries at orders, sessions that are nobody's. */
const ORDERS_PER_NETWORK = 300;
const WRONG_PER_NETWORK = 30;
const SIGNINS_PER_NETWORK = 60;
/** Wrong tries at one order in a day, from anywhere, before it stops answering until tomorrow. */
const WRONG_PER_ORDER = 30;
/** Sends of an application one network may make in a day (sending one again counts), and the new applications the whole tool takes in a day. */
const APPLY_PER_NETWORK = 10;
/** 告诉温村好物 (T201): how many a network may send in a day, and how many of a day's the owner is mailed of. */
const REPORTS_PER_NETWORK = 6;
const REPORTS_MAILED = 5;
const APPLY_PER_DAY = 30;
const APPLY_ALL = "apply:all";
/** A new application is mailed to the owners seen here in the last half year, two at most. */
const OWNERS_TOLD = 2;
const OWNER_SEEN_MS = 183 * 86_400_000;
/** The applications the owner's home lists. */
const APPLICATIONS_LISTED = 30;
/** New pictures one shop may send in a day, and the whole tool (two KV writes each: the free plan has 1,000 a day for the account). */
const PHOTOS_PER_SHOP = 150;
const PHOTOS_PER_DAY = 300;
/** 补上: pictures the owner's phone is given at a time to make a medium copy of. */
const MEDIUM_BATCH = 50;
/** 卫生许可核实: how many shops the owner's list shows. */
const PERMIT_CHECKS_MAX = 60;
const PHOTOS_ALL = "photo:all";

declare global {
  interface Env {
    ANTHROPIC_API_KEY?: string;
  }
}

const HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" };
/** What each answer holds, for the translations of the words in it to go with it (`worded`). */
const answered = new WeakMap<Response, unknown>();
const json = (data: unknown, status = 200) => {
  const res = new Response(JSON.stringify(data), { status, headers: HEADERS });
  answered.set(res, data);
  return res;
};
/** Answers that have those with them already (`standingFor`). */
const said = new WeakSet<object>();
/** 商家的话，两种语言 (T82, src/server/words.ts): an answer to a buyer, with the translations of what the merchant wrote in it. Without them if they can't be read. */
async function worded(db: D1Database, res: Response): Promise<Response> {
  const data = answered.get(res);
  if (!res.ok || !data || typeof data !== "object" || said.has(data)) return res;
  const saying = await wordsOn(db, data).catch(() => null);
  return saying ? json({ ...data, saying }, res.status) : res;
}

/**
 * 没变就不重读 (T104): a merchant's page looks again every few seconds, most often to find nothing new. With the count of
 * changes at its shops (`rev`, read before the rest, so what changes meanwhile is found the next time) the same as the
 * page has, that's all it's told; else the whole answer, with the count it's as of. (A page that has nothing yet is told
 * no such thing: its answer is asked for along with the count, T125.)
 */
async function onlyNew(req: Request, count: Promise<string>, read: () => Promise<Response>): Promise<Response> {
  const has = req.headers.get(SINCE_HEADER);
  if (has && has === (await count)) return json({ same: true, rev: has, now: Date.now() } satisfies Same);
  const [rev, res] = await Promise.all([count, read()]);
  const data = answered.get(res);
  return res.ok && data && typeof data === "object" ? json({ ...data, rev }, res.status) : res;
}

const STATUS: Record<ApiErrorCode, number> = {
  // not something this API takes
  payown: 403, bad: 400, again: 400, payemail: 400, vouch: 400, name: 400, phone: 400, lines: 400, empty: 400, item: 400, qty: 400, how: 400, address: 400, postcode: 400, min: 400, code: 400, codemin: 400, deal: 400,
  title: 400, closes: 400, opens: 400, email: 400, items: 400, places: 400, place: 400, slots: 400, stamps: 400, invite: 400, notice: 400, away: 400, gift: 400, giftnone: 400, giftlimit: 429, slug: 400, members: 400, declare: 400, reply: 400,
  signin: 401,
  forbidden: 403,
  notfound: 404,
  // fine as a request, but not as things stand
  codeused: 409, codeonce: 409, price: 409, slot: 400, slotfull: 409, dayfull: 409,
  // (在线预约, T80)
  kinds: 400, kindname: 400, count: 400, hours: 400, length: 400, kind: 409, time: 409, people: 400, state: 409,
  // (排队等位, T85)
  free: 409, shut: 409,
  // (桌码, T91)
  itemname: 400, itemprice: 400, out: 409, already: 409,
  // (定制, T83)
  ask: 400, choices: 400, days: 400, ways: 400, answers: 409, words: 400, day: 409, gone: 409,
  less: 400,
  // (送礼物, T158)
  to: 400, cardlink: 400, tophone: 400,
  // (一起点, T169)
  crowd: 409,
  demo: 409, closed: 409, soldout: 409, perbuyer: 409, many: 409, helper: 409, helpers: 409, full: 409, paid: 409, cancelled: 409, busy: 409, inuse: 409, sold: 409, taken: 409, applied: 409, decided: 409, given: 409, over: 409, notyet: 409, reviewed: 409, late: 409, issued: 409, photo: 400,
  limit: 429, locked: 429,
  failed: 500,
  down: 503, off: 503, ai: 502,
};
const refuse = (error: ApiErrorCode, more: Omit<ApiError, "error"> = {}) => json({ error, ...more } satisfies ApiError, STATUS[error]);
const refused = ({ error, items, min, prices }: Refused) => refuse(error, { ...(items ? { items } : {}), ...(min === undefined ? {} : { min }), ...(prices ? { prices } : {}) });

const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;

/** A JSON object sent as JSON (which another site's page can't send here), or null. */
async function body(req: Request, max: number): Promise<Record<string, unknown> | null> {
  if (!(req.headers.get("content-type") ?? "").toLowerCase().startsWith("application/json")) return null;
  if (Number(req.headers.get("content-length") ?? 0) > max) return null;
  const sent = await req.text();
  if (sent.length > max) return null;
  try {
    const value: unknown = JSON.parse(sent);
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** A part of an address as it was typed ("K7M 2PQ" arrives as "K7M%202PQ"). */
function unescaped(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

/** Sent by one of this site's own pages (or by no page at all: a browser always says which page is sending). */
function sameSite(req: Request, url: URL): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === url.host;
  } catch {
    return false;
  }
}

/** A group buy the public may see: drafts are their merchant's alone. */
/** A group buy as anyone may see it: not a draft, and its shop let in (one still waiting for the owner shows nothing). */
async function publicBook(db: D1Database, offerId: string): Promise<OfferBook | null> {
  const book = await loadBook(db, offerId);
  return book && book.offer.status !== "draft" && book.shop.status !== "pending" ? book : null;
}

// ---------- 商家的话，两种语言 (T82, src/server/words.ts) ----------

/** What a request that went through wrote that buyers read, by the shop it's at: its address, one of its group buys, or an order of one. null: nothing they read. */
function savedBy([a, b, c, d, e]: string[], data: unknown): { slug?: string; offer?: string; order?: string } | null {
  if (a === "admin") return b === "shops" || (b === "gives" && !c) ? { slug: (data as { id?: string } | undefined)?.id } : b === "applications" ? { slug: c } : null;
  if (a === "my" && b === "take") return { slug: (data as { id?: string } | undefined)?.id };
  if (a === "my" && b === "shops") return !d || d === "offers" || d === "store" || d === "gifts" || ((d === "booking" || d === "codes" || d === "custom" || d === "away") && !e) ? { slug: c } : null;
  if (a === "my" && b === "offers") return !d || d === "doc" ? { offer: c } : null;
  if (a === "my" && b === "reviews") return { order: c };
  if (a === "orders" && (c === "review" || c === "answers")) return { order: b };
  return null;
}
/** Its words are due, and said right after (what a run can't get to, the ten minutes' round does). */
async function sayAfter(env: Env, { slug, offer, order }: NonNullable<ReturnType<typeof savedBy>>): Promise<void> {
  const db = env.DB;
  const row = await (slug
    ? db.prepare("SELECT id FROM shops WHERE slug = ?").bind(slug)
    : offer
      ? db.prepare("SELECT shop_id AS id FROM offers WHERE id = ?").bind(offer)
      : db.prepare("SELECT f.shop_id AS id FROM orders o JOIN offers f ON f.id = o.offer_id WHERE o.code = ?").bind(tidyOrderCode(order ?? ""))
  ).first<{ id: string }>();
  if (!row) return;
  const now = Date.now();
  await wordsDue(db, row.id, now);
  await sayWords(env, row.id, now);
}

/** A shop's own list of what it wrote and what's shown in its place (GET), and its own wording for one (POST: "" goes back to the translation). */
async function myWords(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const here = await atShop(db, who, slug, "page", "goods");
  if (here instanceof Response) return here;
  const { shop } = here;
  if (req.method === "POST") {
    const input = await body(req, 20_000);
    if (typeof input?.text !== "string" || typeof input.said !== "string" || input.said.length > WORD_MAX * 3) return refuse("bad");
    const said = input.text.includes("\n") ? cleanLines(input.said, WORD_MAX * 3) : (cleanLine(input.said, WORD_MAX * 3) ?? "");
    if (!(await keepOwnWord(db, shop.id, input.text, said, now))) return refuse("notfound");
    if (!said) await afterwards(ctx, sayWords(env, shop.id, now));
  }
  return json({ name: shop.name, on: !!env.ANTHROPIC_API_KEY, words: await shopWords(db, shop.id, now) } satisfies WordsPage);
}

// ---------- buyers ----------

function pickupFilter(url: URL): PickupFilter | undefined | "bad" {
  const day = url.searchParams.get("day") || undefined;
  const area = url.searchParams.get("area") || undefined;
  const method = url.searchParams.get("method") || undefined;
  if (area && !isArea(area)) return "bad";
  if (method !== undefined && method !== "pickup" && method !== "delivery") return "bad";
  if (day && !/^\d{4}-\d{2}-\d{2}$/.test(day)) return "bad";
  return area || method || day ? { area, method, day } : undefined;
}

/** A shop's own page. A shop the owner hasn't let in yet isn't there. */
async function seeShop(db: D1Database, slug: string, now: number, url: URL): Promise<Response> {
  const filter = pickupFilter(url);
  if (filter === "bad") return refuse("bad");
  const data = await shopData(db, slug, now, filter);
  if (data) return json(data);
  // 帮人开店 (T122): one got ready for somebody shows itself to whoever has its link, as buyers will see it
  const given = await givenHere(db, slug, url);
  if (!given) return refuse("notfound");
  if (given.until <= now) return refuse("over");
  // (?own: whoever got it ready looks at it themselves)
  if (!url.searchParams.has("own")) await sawGive(db, given.key, now);
  const waiting = await shopData(db, slug, now, filter, true);
  return waiting ? json({ ...waiting, waiting: true } satisfies ShopPage) : refuse("notfound");
}
/** The link asked with (?take=<key>), where it's this shop's and nobody has taken it yet. */
async function givenHere(db: D1Database, slug: string, url: URL): Promise<{ key: string; until: number } | null> {
  const key = url.searchParams.get("take") ?? "";
  const given = GIVE_RE.test(key) ? await giveAt(db, key) : null;
  return given?.slug === slug && given.takenBy === null ? { key, until: given.until } : null;
}

/** Use the merchant's order, with one extra row to tell whether to send a cursor. What's typed in the shop's own search is looked
 * for in what a good is called, in both languages (its translations, T82), and however it's written (T127, src/engine/alike.ts). */
async function catalogPage(db: D1Database, { id, shopId }: { id: string; shopId: string }, now: number, after = "", q = "", asked?: PickupFilter) {
  const [rows, pasts, said] = await Promise.all([goodsOf(db, [id], q ? ITEMS_MAX : STORE_GOODS_MAX + 1, now, after, undefined, asked), shopPasts(db, [shopId]), q ? goodWords(db, shopId) : null]);
  const found = seeker(q);
  const matches = said ? rows.filter((good) => found([good.name, good.variant, good.section].flatMap((one) => [one, said.get(one) ?? ""]).join(" "))) : rows;
  const goods = await withSold(db, matches.slice(0, STORE_GOODS_MAX), new Map([[id, shopId]]), pasts);
  const next = matches.length > STORE_GOODS_MAX ? goods[goods.length - 1].id : undefined;
  return { goods: goods.map(({ offerId, ...good }) => good), next };
}

/**
 * 每天最多做几份 (T156): of a shop's own goods, the ones there's only so much of a day say which of these days (the ones that can
 * be booked) have none left, and one with none left on any it's had on is out.
 */
async function byDays(db: D1Database, offerId: string, goods: ShopGood[], days: readonly string[], now: number): Promise<ShopGood[]> {
  if (!days.length || !goods.some((good) => good.aDay)) return goods;
  const held = await heldFor(db, offerId, true, now);
  return goods.map((good) => {
    if (!good.aDay) return good;
    const had = days.filter((day) => hadOn(good, weekdayOf(day)));
    const full = had.filter((day) => good.aDay! - (held.get(good.id)?.get(day) ?? 0) < good.least);
    return full.length ? { ...good, full, ...(full.length === had.length ? { left: false } : {}) } : good;
  });
}
/** The days with a time free at a list: all of them, or, where a day's asked for, that one. */
const freeAt = (available: Awaited<ReturnType<typeof pickupAvailability>>, offerId: string): string[] => {
  const slots = available.windows ? (available.windows[offerId]?.times ?? []) : [available.offers.get(offerId)?.slot];
  return slots.flatMap((slot) => (slot ? [vancouverDay(slot.at)] : []));
};

async function seeShopGoods(db: D1Database, slug: string, url: URL, now: number) {
  const after = url.searchParams.get("after") ?? "";
  const ids = url.searchParams.get("ids")?.split(",");
  if ((after && !ITEM_RE.test(after)) || (ids && (ids.length > ITEMS_MAX || ids.some(id => !ITEM_RE.test(id))))) return refuse("bad");
  const [shop, own] = await Promise.all([shopBySlug(db, slug), storeAt(db, slug)]);
  if (!shop || (shop.status === "pending" && !(await givenHere(db, slug, url)))) return refuse("notfound");
  if (!own || own.status !== "open") return refuse("notfound");
  if (ids) {
    const rows = await goodsOf(db, [own.id], ids.length, now, "", ids);
    return json({ goods: rows.map(({ offerId, ...good }) => good) });
  }
  const q = searchQuery(url);
  const filter = pickupFilter(url);
  if (filter === "bad") return refuse("bad");
  const times = pickupAvailability(db, now, filter, shop.id);
  if (filter && !(await times).offers.get(own.id)) return json({ goods: [] });
  const [available, page] = await Promise.all([times, catalogPage(db, { id: own.id, shopId: shop.id }, now, after, q, filter)]);
  const pickup = available.offers.get(own.id);
  return json({ ...page, goods: (await byDays(db, own.id, page.goods, freeAt(available, own.id), now)).map((good) => ({ ...good, pickup })) });
}

/** A shop's page, or null when there's none to show (also sent inside the page itself: `boot` in `shell`). */
async function shopData(db: D1Database, slug: string, now: number, filter?: PickupFilter, /** one still waiting too (T122), as it will be once it's open */ waiting = false): Promise<ShopPage | null> {
  const kept = await shopBySlug(db, slug);
  if (!kept || (kept.status === "pending" && !waiting)) return null;
  const shop: Shop = waiting ? { ...kept, status: "live" } : kept;
  const live = shop.status === "live";
  // (T125: what doesn't wait for anything is asked for at once. The times its goods can be had are waited for only where a
  // day, an area or a way is picked, which narrows the rest)
  const when = pickupAvailability(db, now, filter, shop.id);
  const narrow = filter ? await when : undefined;
  const groups = async () => {
    const listed = await shopOffers(db, shop.id, narrow);
    // (the ones taking orders, or put up and about to, get their first picture and goods: they're cards on the page)
    const open = listed.filter((offer) => ["open", "soon"].includes(stateOf({ shop, offer }, now))).map((offer) => offer.id);
    return { listed, faces: await offerFaces(db, open, !!filter) };
  };
  // its own goods, while they're taking orders
  const shelf = async (): Promise<ShopPage["store"]> => {
    const [own, available] = await Promise.all([storeOf(db, shop.id), when]);
    if (!own || own.status !== "open" || (filter && !available.offers.has(own.id))) return null;
    // (with how they get to the buyer, and its best sellers first: src/engine/hot.ts)
    const pickup = available.offers.get(own.id);
    const [{ goods, next }, ways] = await Promise.all([catalogPage(db, { id: own.id, shopId: shop.id }, now, "", "", filter), storeWays(db, own.id, shop.id)]);
    const hot = hotRanks(goods, ways.orders);
    // (休息几天, T112: while it's away, only what's booked for a time after it's back can be had)
    const rests = isAway(shop.away, now) && !available.windows?.[own.id]?.times?.length && !pickup?.slot;
    return { id: own.id, next, goods: (await byDays(db, own.id, goods, freeAt(available, own.id), now)).map(good => ({ ...good, pickup, hot: hot.get(good.id) })), points: ways.points, rules: ways.rules, deals: ways.deals, coupons: ways.coupons, ...(rests ? { rests } : {}) };
  };
  // 在线预约 (T80): what can be booked there, and what's taken
  const planned = live ? planOf(db, shop.id) : Promise.resolve(null);
  // what buyers say: the stars, how many, the latest
  const saying = reviewSums(db, [shop.id]);
  const [available, { listed, faces }, store, { buyers, again }, said, latest, done, booking, custom] = await Promise.all([
    when,
    groups(),
    shelf(),
    // 回头客: the share of its customers that came back, once it has enough of them
    repeatOf(db, shop.id, planned.then((plan) => !!shop.demo && !!plan?.on)),
    saying,
    shopReviews(db, shop.id, REVIEWS_SHOWN),
    // 勋章: the ones it has earned, and nothing of the numbers behind them
    shopFactsOf(db, [{ id: shop.id, createdAt: shop.createdAt ?? now, permits: shop.permits, permit: shop.permit, checkedAt: shop.checkedAt ?? null, answers: shop.answers }], now, saying),
    planned.then((plan) => (plan?.on ? bookingNow(db, shop, plan, now) : undefined)),
    // 定制 (T83): what it makes to order
    live ? customPlanOf(db, shop.id) : null,
  ]);
  const offers = listed.map((offer) => ({ pickup: available.offers.get(offer.id), id: offer.id, title: offer.title, closesAt: offer.closesAt, opensAt: opensAhead(offer, now), state: stateOf({ shop, offer }, now), photo: faces.get(offer.id)?.photo ?? null, goods: faces.get(offer.id)?.goods ?? [] }));
  const sum = said.get(shop.id);
  const reviews = { stars: starsOf(sum?.count ?? 0, sum?.total ?? 0), count: sum?.count ?? 0, shots: sum?.shots ?? 0, latest };
  const facts = done.get(shop.id);
  const badges = facts ? shopBadges(facts).filter((badge) => badge.level > 0).map(({ id, level, top }): BadgeMark => ({ id, level, top })) : [];
  return { windows: available.windows, shop: cardOf(shop, now), store, offers, reviews, again: repeatShare(buyers, again), badges, ...(booking ? { booking } : {}), ...(custom?.on ? { custom } : {}), now } satisfies ShopPage;
}

/** More of a shop's reviews: the next page, older than the last one shown. */
async function seeReviews(db: D1Database, slug: string, url: URL): Promise<Response> {
  const shop = await shopBySlug(db, slug);
  if (!shop || shop.status === "pending") return refuse("notfound");
  const before = Number(url.searchParams.get("before"));
  // (?photos=1: those with pictures only; ?sort=helpful: the most helpful first, the next page after `skip` of them)
  const shots = url.searchParams.get("photos") === "1";
  const skip = Number(url.searchParams.get("skip"));
  const reviews =
    url.searchParams.get("sort") === "helpful"
      ? await helpfulReviews(db, shop.id, REVIEWS_PAGE + 1, Number.isSafeInteger(skip) && skip > 0 ? Math.min(skip, REVIEWS_SKIP_MAX) : 0, shots)
      : await shopReviews(db, shop.id, REVIEWS_PAGE + 1, Number.isSafeInteger(before) && before > 0 ? before : undefined, shots);
  return json({ reviews: reviews.slice(0, REVIEWS_PAGE), more: reviews.length > REVIEWS_PAGE } satisfies ReviewsPage);
}

/** 有用: the most reviews a page of the most helpful skips; a phone's word for itself; the votes a network may give in a day. */
const REVIEWS_SKIP_MAX = 2000;
/** A review's public name (lower(hex(randomblob(6))), src/server/store.ts addReview); an order's, for its 拼单 link (insertOrder). */
const REVIEW_REF_RE = /^[0-9a-f]{12}$/;
const ORDER_REF_RE = /^[0-9a-f]{12}$/;
const VOTER_RE = /^[a-z0-9]{16,32}$/;
const VOTES_PER_NETWORK = 200;

/** 有用: a phone says a review helped it (or takes that back): how many have said so now. */
async function helpOne(req: Request, db: D1Database, ref: string, now: number): Promise<Response> {
  const input = await body(req, CODE_BODY_MAX);
  if (!input || typeof input.voter !== "string" || !VOTER_RE.test(input.voter) || typeof input.on !== "boolean") return refuse("bad");
  const network = `helpful:${await networkOf(req)}`;
  if ((await used(db, network, now)) >= VOTES_PER_NETWORK) return refuse("limit");
  await bump(db, network, now);
  const helpful = await voteHelpful(db, ref, input.voter, input.on, now);
  return helpful === null ? refuse("notfound") : json({ on: input.on, helpful } satisfies HelpfulState);
}

/** 拼单: a friend's link to a group buy: whose it is (kept short) and how many ordered from it; not found for one that isn't this group buy's, or whose order was cancelled. */
async function seeInvite(db: D1Database, offerId: string, ref: string): Promise<Response> {
  const inviter = await inviterOf(db, offerId, ref);
  if (!inviter) return refuse("notfound");
  const { count } = await invitesOf(db, inviter.code, 1);
  return json({ name: shortName(inviter.name), friends: count } satisfies InviteCard);
}

/** Goods a search lists; the most of what's typed it reads, and of its words. */
const SEARCH_MAX = 40;
const SEARCH_CHARS = 40;
const SEARCH_WORDS = 4;

function searchQuery(url: URL): string {
  const typed = asCompared(url.searchParams.get("q") ?? "").replace(/\s+/g, " ").trim();
  return Array.from(typed).slice(0, SEARCH_CHARS).join("").trim();
}

type Found = Awaited<ReturnType<typeof findGoods>>[number];
/** So few found that the names with what's typed in pieces are looked for as well. */
const SEARCH_FEW = 8;
/** 猪肉水饺 finds 手工猪肉白菜水饺 (T230, src/engine/pieces.ts): the database says which goods have all its characters, and of those the ones whose name has it in pieces stay. By another of its names too, where there's still nothing. */
async function piecesOfIt(db: D1Database, whole: string, now: number, had: readonly Found[], open?: Awaited<ReturnType<typeof pickupAvailability>>): Promise<Found[]> {
  const seen = new Set(had.map((good) => `${good.offerId}:${good.id}`));
  const typed = plainOf(whole);
  for (const way of [typed, ...otherNames(typed)].slice(0, 3)) {
    const run = withoutEnd(way);
    const has = inPieces(run);
    if (!has) continue;
    const found = (await findGoods(db, [...new Set(run)], run, now, SEARCH_MAX, false, open)).filter((good) => !seen.has(`${good.offerId}:${good.id}`) && has(plainOf(good.name)));
    if (found.length) return found;
  }
  return [];
}

/** Goods found by what's typed on home: taking orders now at the shops shown there (case and width set aside, as a buyer types). */
async function seeSearch(req: Request, env: Env, url: URL, now: number): Promise<Response> {
  const db = env.DB;
  const whole = searchQuery(url);
  const words = [...new Set(whole.split(" ").filter(Boolean))].slice(0, SEARCH_WORDS);
  if (!words.length) return refuse("bad");
  const filter = pickupFilter(url);
  if (filter === "bad") return refuse("bad");
  if (!(await mayPass(env.SEEKS, whereFrom(req)))) return tooFast();
  const times = pickupAvailability(db, now, filter);
  const open = filter ? await times : undefined;
  const [available, found] = await Promise.all([times, findGoods(db, words, whole, now, SEARCH_MAX + 1, true, open)]);
  if (found.length < SEARCH_FEW) found.push(...(await piecesOfIt(db, whole, now, found, open)));
  const goods = (await withSold(db, found.slice(0, SEARCH_MAX))).map((good) => ({ ...good, pickup: available.offers.get(good.offerId) }));
  return json({ goods, more: found.length > SEARCH_MAX } satisfies SearchPage);
}

/** Goods one look may ask for: as many as a phone keeps. */
const LOOK_MAX = 60;

/** Goods this phone kept, as they stand now: what they cost, whether they can be had; null for one that's gone. */
async function seeKept(req: Request, db: D1Database, now: number): Promise<Response> {
  const input = await body(req, REVIEW_BODY_MAX);
  const asked = Array.isArray(input?.goods) ? (input.goods as unknown[]) : null;
  if (!asked || asked.length > LOOK_MAX) return refuse("bad");
  const wanted: { offerId: string; itemId: string }[] = [];
  for (const one of asked) {
    const raw = one && typeof one === "object" ? (one as Record<string, unknown>) : {};
    if (typeof raw.offerId !== "string" || !OFFER_RE.test(raw.offerId) || typeof raw.itemId !== "string" || !ITEM_RE.test(raw.itemId)) return refuse("bad");
    wanted.push({ offerId: raw.offerId, itemId: raw.itemId });
  }
  const found = await lookGoods(db, wanted, now);
  return json({ goods: wanted.map((good) => found.get(`${good.offerId}:${good.itemId}`) ?? null) } satisfies LookPage);
}

/** The group buys a phone's coupons may be asked of at once, and the codes of each (as many as it keeps: src/client/api.ts claimCoupon). */
const COUPON_OFFERS_MAX = 40;
const COUPON_CODES_MAX = 10;

/** The coupons this phone claimed (我的券), as they stand now. */
async function seeCoupons(req: Request, db: D1Database, now: number): Promise<Response> {
  const input = await body(req, REVIEW_BODY_MAX);
  const asked = Array.isArray(input?.offers) ? (input.offers as unknown[]) : null;
  if (!asked || asked.length > COUPON_OFFERS_MAX) return refuse("bad");
  const wanted: { offerId: string; codes: string[] }[] = [];
  for (const one of asked) {
    const raw = one && typeof one === "object" ? (one as Record<string, unknown>) : {};
    const codes = Array.isArray(raw.codes) ? (raw.codes as unknown[]) : null;
    if (typeof raw.offerId !== "string" || !OFFER_RE.test(raw.offerId) || !codes || codes.length > COUPON_CODES_MAX || !codes.every((code): code is string => typeof code === "string" && CODE_RE.test(code))) return refuse("bad");
    if (!wanted.some((was) => was.offerId === raw.offerId)) wanted.push({ offerId: raw.offerId, codes });
  }
  return json({ offers: await lookCoupons(db, wanted, now) } satisfies CouponsPage);
}

/** What's new at shops a phone kept: the last week's goods and group buys (src/server/store.ts shopNews). */
async function seeNews(req: Request, db: D1Database, now: number): Promise<Response> {
  const input = await body(req, REVIEW_BODY_MAX);
  const slugs = Array.isArray(input?.slugs) ? (input.slugs as unknown[]) : null;
  if (!slugs || slugs.length > NEWS_SHOPS_MAX || !slugs.every((slug): slug is string => typeof slug === "string" && SLUG_RE.test(slug))) return refuse("bad");
  return json({ shops: await shopNews(db, [...new Set(slugs)], now - NEWS_MS, now) } satisfies NewsPage);
}
/** The shops a phone may ask about at once (as many as it keeps), and how far back is new: a week. */
const NEWS_SHOPS_MAX = 30;
const NEWS_MS = 7 * 86_400_000;

/** What's the same for everybody who asks, as it stands (src/server/standing.ts), with the translations of the words in it. */
async function standingFor<T extends object>(env: Env, name: string, now: number, work: () => Promise<T>): Promise<T> {
  const data = await stands(env.DB, name, now, env.VERSION?.id ?? "", async () => {
    const made = await work();
    const saying = await wordsOn(env.DB, made).catch(() => null);
    return saying ? { ...made, saying } : made;
  });
  said.add(data);
  return data;
}
/** Home as it stands, by this moment's clock. */
async function homeNow(env: Env, now: number): Promise<HomePage> {
  const home = { ...(await standingFor(env, "home", now, () => homeData(env.DB, now))), now };
  said.add(home);
  return home;
}

/** The tool's home: what's open now, at the shops that are shown there. By a day, an area or a way it's put together for whoever asks, and a network may ask for so many of those. */
async function seeHome(req: Request, env: Env, now: number, url: URL): Promise<Response> {
  const filter = pickupFilter(url);
  if (filter === "bad") return refuse("bad");
  const weekly = url.searchParams.get("weekly") === "1";
  if (!filter && !weekly) return json(await homeNow(env, now));
  return (await mayPass(env.SEEKS, whereFrom(req))) ? json(await homeData(env.DB, now, filter, weekly)) : tooFast();
}

/** 已售: goods (each with its group buy) with how many orders at their shop have had them (`whose`, `pasts`: as soldCounts, src/server/store.ts). */
async function withSold<T extends { offerId: string; name: string }>(db: D1Database, goods: T[], whose?: ReadonlyMap<string, string>, pasts?: ReadonlyMap<string, ShopPast>): Promise<(T & { ordered: number })[]> {
  const sold = await soldCounts(db, goods, whose, pasts);
  return goods.map((good) => ({ ...good, ordered: sold.get(`${good.offerId}\n${good.name}`) ?? 0 }));
}

/** Goods a phone names, by their ids: those that look like one. */
const idsIn = (input: unknown): string[] => (Array.isArray(input) ? input.filter((id): id is string => typeof id === "string" && ITEM_RE.test(id)).slice(0, LINES_MAX) : []);

/** Home: what's open now (also sent inside the page itself). */
async function homeData(db: D1Database, now: number, filter?: PickupFilter, weekly = false): Promise<HomePage> {
  // (T125: what doesn't wait for anything is asked for at once, so home is four trips to the database and not fourteen. The
  // times goods can be had are waited for only where a day, an area or a way is picked, which narrows the rest)
  const when = pickupAvailability(db, now, filter);
  const narrow = filter ? await when : undefined;
  const shelves = async () => {
    const { stores, turns, ...book } = await homeBook(db, now, when, narrow, weekly);
    // (each shop's card shows a few of its own goods: the ones with a picture that can be had, for the first shops on the page)
    const shown = stores.slice(0, HOME_STORES_MAX);
    const [goods, pasts, first, kinds] = await Promise.all([
      goodsOf(db, shown.map((store) => store.id), HOME_STORES_MAX * STORE_GOODS_MAX, now),
      shopPasts(db, turns.map((turn) => turn.id)),
      // 全部商品, its first page (T129): the rest is asked for as it's scrolled to (seeGoods)
      weekly ? null : goodsInTurn(db, turns, now, 0, narrow),
      weekly ? [] : kindsSelling(db, turns, now, narrow),
    ]);
    const shopOfStore = new Map(shown.map((store) => [store.id, { slug: store.slug, name: store.name }]));
    const few = fewEach(goods.filter((good) => good.photo && good.left && (!filter?.day || hadOn(good, weekdayOf(filter.day)))), HOME_GOODS_EACH);
    // (已售: how many orders have had each)
    const sold = await withSold(db, few, new Map(shown.map((store) => [store.id, store.shopId])), pasts);
    const all = first && { goods: await withSold(db, first.goods, first.whose, pasts), ...pageOf(first.total, 0), kinds };
    return { book, all, goods: sold.map(({ detail, ...good }) => ({ ...good, shop: shopOfStore.get(good.offerId) ?? { slug: "", name: "" } })) };
  };
  // (限时特价: what's on sale now, a few a group buy, the soonest to end first)
  const bargains = async () => {
    const few = fewEach(await saleGoods(db, now, HOME_SALES_LOOKED, narrow), HOME_SALES_EACH).slice(0, HOME_SALES_MAX);
    return withSold(db, few);
  };
  const [available, { book, all, goods: sold }, onSale, booked, makers, top] = await Promise.all([
    when, shelves(), bargains(), takenAtShops(db, now, 30 * 60_000), customShops(db),
    // what stands at the front of 为你推荐 (热门 15, src/server/top.ts): with the whole of home, not a part of it; home stands without it
    filter || weekly ? null : homeTop(db, now).catch((e) => (missed("top", e), null)),
  ]);
  const goods = sold.map((good) => ({ ...good, pickup: available.offers.get(good.offerId) }));
  const sales = onSale.map((good) => ({ ...good, pickup: available.offers.get(good.offerId) }));
  // (在线预约, T80: which shops take bookings, and how many tables each has free this minute)
  const books = new Map(booked.map(({ slug, shopId, demo, plan, taken }) => {
    const made = demo && plan.live ? besides(sampleBookings(plan, shopId, dayNow(plan, now), now), taken, plan.shared > 0) : [];
    const held = [...taken, ...made].map((one) => heldBy(one, now)).filter((one): one is Held => one !== null);
    return [slug, { unit: plan.unit, free: plan.live && openAt(plan, now).open ? spareNow(plan, held, now).free : null }];
  }));
  return { ...(top ? { top } : {}), windows: available.windows, ...book, shops: book.shops.map((shop) => (books.has(shop.slug) || makers.has(shop.slug) ? { ...shop, ...(books.has(shop.slug) ? { books: books.get(shop.slug) } : {}), ...(makers.has(shop.slug) ? { makes: makers.get(shop.slug)!.kinds.map((kind) => kind.name) } : {}) } : shop)), goods, sales, ...(all ? { all: { ...all, goods: all.goods.map((good) => ({ ...good, pickup: available.offers.get(good.offerId) })) } } : {}), now } satisfies HomePage;
}

/** Where a page of 全部商品 that starts at `from` leaves off. */
const pageOf = (total: number, from: number): Pick<GoodsPage, "total" | "next"> => ({ total, ...(from + GOODS_PAGE < total ? { next: from + GOODS_PAGE } : {}) });
/** The most a page may start after: nobody scrolls past so many, and what comes before it is read each time. */
const GOODS_FROM_MAX = 5000;
/** 全部商品 on home (T129), a later page of it, or the first of one kind of shop's: goods in the shops' turn (goodsInTurn). */
async function seeGoods(req: Request, env: Env, url: URL, now: number): Promise<Response> {
  const filter = pickupFilter(url);
  const kind = url.searchParams.get("kind");
  const start = url.searchParams.get("from") ?? "0";
  if (filter === "bad" || (kind !== null && !(SHOP_KINDS as readonly string[]).includes(kind)) || !/^\d{1,4}$/.test(start) || Number(start) > GOODS_FROM_MAX) return refuse("bad");
  const from = Number(start);
  // (a page starts where the one before it left off: those stand, as home does. Any other is put together for whoever asks)
  if (!filter && from % GOODS_PAGE === 0) return json(await standingFor(env, `goods ${kind ?? ""} ${from}`, now, () => goodsPage(env.DB, now, kind, from)));
  return (await mayPass(env.SEEKS, whereFrom(req))) ? json(await goodsPage(env.DB, now, kind, from, filter)) : tooFast();
}
async function goodsPage(db: D1Database, now: number, kind: string | null, from: number, filter?: PickupFilter): Promise<GoodsPage> {
  const when = pickupAvailability(db, now, filter);
  const narrow = filter ? await when : undefined;
  const turns = (await shopTurns(db, now, narrow)).filter((turn) => !kind || turn.kind === kind);
  const [available, page] = await Promise.all([when, goodsInTurn(db, turns, now, from, narrow)]);
  const goods = (await withSold(db, page.goods, page.whose)).map((good) => ({ ...good, pickup: available.offers.get(good.offerId) }));
  return { goods, ...pageOf(page.total, from) };
}

/** A few goods of each group buy, in their order (a good's options count as one good: home shows them as one tile). */
function fewEach<T extends { offerId: string; id: string; name: string; variant: string }>(goods: T[], each: number): T[] {
  const named = new Map<string, Set<string>>();
  return goods.filter((good) => {
    const names = named.get(good.offerId) ?? new Set<string>();
    named.set(good.offerId, names);
    const one = good.variant ? good.name : `#${good.id}`;
    if (names.has(one)) return true;
    if (names.size >= each) return false;
    names.add(one);
    return true;
  });
}

/** A shop's own goods: the ones there are, or a new, empty one (not taking orders yet) for it to fill. */
/** 商家发券: the sendings a shop's people see; a coupon's id (lower(hex(randomblob(8))), src/server/store.ts sendGifts). */
const GIFT_BATCHES_SHOWN = 10;
const GIFT_ID_RE = /^[0-9a-f]{16}$/;
/** 集点卡 and 店铺券: the code of the earlier order a phone shows, as the order says it (as pages before 店铺券 sent it, too). */
const proofOf = (input: Record<string, unknown>): string | null => {
  const raw = typeof input.proof === "string" ? input.proof : typeof input.stampProof === "string" ? input.stampProof : null;
  return raw === null ? null : tidyOrderCode(raw);
};

/** 商家发券: the shop's buyers each choice of who reaches, its latest sendings, and how many more it may make today. */
async function myGifts(db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "customers");
  if (here instanceof Response) return here;
  const { shop: found } = here;
  return json(await giftsPage(db, found, now));
}

async function giftsPage(db: D1Database, found: Shop, now: number): Promise<GiftsPage> {
  const [buyers, batches, sends, invites] = await Promise.all([giftBuyers(db, found.id, now), giftBatches(db, found.id, GIFT_BATCHES_SHOWN), sendsSince(db, found.id, vancouverTime(vancouverDay(now), 0, 0)), inviteGiftsOf(db, found.id)]);
  return { buyers, batches, left: Math.max(0, GIFT_SENDS_A_DAY - sends), invites };
}

/** 商家发券: a coupon to each of the buyers chosen (a live shop's people only, a few times a day). */
async function sendMyGifts(req: Request, db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "customers");
  if (here instanceof Response) return here;
  const { shop } = here;
  if (shop.status !== "live") return refuse("forbidden");
  const input = await body(req, REVIEW_BODY_MAX);
  const key = input?.key;
  if (key !== undefined && (typeof key !== "string" || !KEY_RE.test(key))) return refuse("bad");
  const batch = key ? `key:${key}` : makeCode(rand, 12, true);
  const previous = key && await giftReply(db, shop.id, batch);
  if (previous) return json(previous);
  const terms = readGift(input);
  if (terms === "bad") return refuse("gift");
  const sent = await sendGifts(db, shop.id, batch, terms, giftUntil(now, terms.days), now);
  if (sent === "limit") return refuse("giftlimit");
  if (sent === "none") return refuse("giftnone");
  const page = await giftsPage(db, shop, now);
  return json(key ? await giftReply(db, shop.id, batch, page) : page);
}

/** 顾客名单: the most customers a shop's list shows (the latest first). */
const CUSTOMERS_SHOWN = 500;
/** 销售报表: the goods listed, at most. */
const REPORT_GOODS = 50;
/** 记一单: orders a shop may write down in a day. */
const WRITTEN_A_DAY = 400;
/** 收款对账: how far back, and how many, of a shop's orders a payment is matched against. */
const PAY_DAYS = 90;
const PAY_ORDERS_MAX = 3000;

/** 顾客备注和标签: a customer's note and tags, by their number's last ten digits; only a number with an order at the shop. */
async function noteCustomer(req: Request, db: D1Database, who: Who, slug: string, legacyKey: string | undefined, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "customers");
  if (here instanceof Response) return here;
  const { shop } = here;
  const input = await body(req, REVIEW_BODY_MAX);
  const key = legacyKey ?? input?.phone;
  if (typeof key !== "string" || !/^\d{10}$/.test(key)) return refuse("bad");
  const note = readCustomerNote(input);
  if (note === "bad") return refuse("bad");
  if (!(await isCustomer(db, shop.id, key))) return refuse("notfound");
  await setCustomerNote(db, shop.id, key, note, now);
  return json(note satisfies CustomerNote);
}

/** 商品问答: the most questions a shop's desk shows (the latest first). */
const QUESTIONS_SHOWN = 100;

/** 商品问答: a shop's questions, for its own people. */
async function myQuestions(db: D1Database, who: Who, slug: string): Promise<Response> {
  const here = await atShop(db, who, slug, "talk");
  if (here instanceof Response) return here;
  const { shop } = here;
  return json({ questions: await shopQuestions(db, shop.id, QUESTIONS_SHOWN) } satisfies QuestionsPage);
}

/** 商品问答: the shop answers one of its questions ({ answer }: "" takes it away), or hides it or one of its answers ({ hidden }, { answer: id, hidden }); its desk again. */
async function moveAsked(req: Request, db: D1Database, who: Who, kind: "question" | "answer", id: string, now: number): Promise<Response> {
  const row = await db
    .prepare(kind === "question" ? "SELECT shop_id FROM questions WHERE id = ?" : "SELECT q.shop_id FROM answers a JOIN questions q ON q.id = a.question_id WHERE a.id = ?")
    .bind(id)
    .first<{ shop_id: string }>();
  if (!row) return refuse("notfound");
  if (!(await may(db, who, row.shop_id, "talk"))) return refuse((await isMember(db, row.shop_id, who.email)) ? "forbidden" : "notfound");
  const input = await body(req, REVIEW_BODY_MAX);
  if (!input) return refuse("bad");
  if (kind === "question" && "answer" in input) {
    if (typeof input.answer !== "string") return refuse("bad");
    const words = input.answer.trim() ? readAnswer(input.answer) : "";
    if (words === "bad") return refuse("bad");
    await answerAsShop(db, id, row.shop_id, words, now);
  }
  if ("hidden" in input) {
    if (typeof input.hidden !== "boolean") return refuse("bad");
    await hideAsked(db, kind, id, row.shop_id, input.hidden);
  }
  return json({ questions: await shopQuestions(db, row.shop_id, QUESTIONS_SHOWN) } satisfies QuestionsPage);
}

/** 顾客名单: a shop's customers, for its own people. */
async function myCustomers(db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "customers");
  if (here instanceof Response) return here;
  const { shop } = here;
  return json({ name: shop.name, ...(await customersOf(db, shop.id, now, CUSTOMERS_SHOWN)) } satisfies CustomersPage);
}

/**
 * 收款对账: a shop's orders of the last PAY_DAYS days, as matching bank notices against them needs
 * (src/engine/reconcile.ts): its people, helpers too, since marking orders paid is theirs as well.
 * The notices themselves are read on the phone and never sent here.
 */
async function myPayments(db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const at = await atShop(db, who, slug, "handle");
  if (at instanceof Response) return at;
  const { shop, member } = at;
  const orders = await payOrdersOf(db, shop.id, now - PAY_DAYS * 86_400_000, PAY_ORDERS_MAX);
  for (const order of orders) if (who.look) order.name = maskName(order.name);
  else if (!can(member.rights, "customers")) order.name = "";
  return json({ name: shop.name, orders, now } satisfies PaymentsPage);
}

/** 商家后台 · 订单 (T81): every order of the last 30 days on one list, whatever group buy it came in; a name only for those who may see the shop's customers. */
async function myDesk(req: Request, db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const at = await atShop(db, who, slug, "handle");
  if (at instanceof Response) return at;
  const { shop, member } = at;
  return who.look ? deskOf(db, shop, who, member, now) : onlyNew(req, revOf(db, shop.id), () => deskOf(db, shop, who, member, now));
}
async function deskOf(db: D1Database, shop: Shop, who: Who, { role, rights }: NonNullable<Awaited<ReturnType<typeof roleAt>>>, now: number): Promise<Response> {
  const [{ orders, more, offers, issues, said, claimed, places }, runs, made] = await Promise.all([deskOrdersOf(db, shop.id, pulseSince(now), DESK_MAX), runsOn(db, shop.id, now), who.look ? 0 : customsBring(db, shop.id, vancouverDay(now))]);
  return json({
    name: shop.name,
    offers: Object.fromEntries(offers.map((offer) => [offer.id, offer.kind === "store" ? "" : offer.title])),
    quiet: offers.filter((offer) => offer.roster !== "names").map((offer) => offer.id),
    paid: { pay: shop.pay, pays: shop.pays },
    orders: orders.map((order: BookedOrder) => {
      const place = places.get(order.pickupId ?? order.ruleId ?? "") ?? null;
      const kind = order.rule?.kind ?? place?.kind;
      const wrote = said.get(order.code);
      const seen = who.look ? lookOrder(order, kind) : merchantOrder(order, role, rights, kind);
      const { name = "", note, to, party } = seen;
      return deskOrder(order, { name, note, to, party, ...(who.look ? { tail: tailOf(seen.phone ?? "") } : {}) }, issues.has(order.code), place, wrote && who.look && !order.sample ? hushed(wrote) : wrote, claimed.get(order.code));
    }),
    ...(runs.length ? { runs: runs.map((run) => ({ ...howFar(run), mine: run.account === who.id })) } : {}),
    ...(made ? { made } : {}),
    more, rights, now,
  } satisfies DeskPage);
}

// ---------- 送货路线 (T115): a round of deliveries (src/engine/run.ts), kept by src/server/runs.ts ----------

/** What's to be brought, on one page, at the most. */
const RUN_SHOWN = 100;
type Member = NonNullable<Awaited<ReturnType<typeof roleAt>>>;
/** A round as the shop's others see it. */
const howFar = (run: Run) => ({ who: run.who, gone: run.stops.length - toGo(run).length, of: run.stops.length });

/** What a round may hold: goods, and what was made to order (T118), those of `codes` too whatever became of them; and where it's likely to start. (An example shop's are made up by the page that plays them.) */
async function runLoad(db: D1Database, shop: Shop, who: Who, codes: readonly string[], now: number) {
  const refs = codes.flatMap((code) => refCustom(code) ?? []);
  const [load, customs, plan] = await Promise.all([
    toBring(db, shop.id, codes.filter((code) => refCustom(code) === null), pulseSince(now), RUN_SHOWN),
    who.look ? [] : customsToBring(db, shop.id, vancouverDay(now), refs, RUN_SHOWN),
    customPlanOf(db, shop.id, now),
  ]);
  const door = plan?.exact ? await shopDoorOf(db, shop.id, "custom") : "";
  return { ...load, customs, kinds: plan?.on ? plan.kinds.map((kind) => kind.name) : [], from: [...load.from, ...(plan?.pickup && plan.address ? [door, plan.address].filter(Boolean).map((address) => ({ name: plan.address, address })) : [])] };
}
/** What's to be brought and the rounds that are on; `id`: the one this phone has open, over or not. */
async function runPage(db: D1Database, shop: Shop, who: Who, { role, rights }: Member, now: number, id = ""): Promise<Response> {
  const on = await runsOn(db, shop.id, now, id);
  const mine = who.look ? undefined : (on.find((run) => run.id === id && run.account === who.id) ?? on.find((run) => run.account === who.id));
  const { orders, offers, from, fresh, customs, kinds } = await runLoad(db, shop, who, mine?.stops.map((stop) => stop.code) ?? [], now);
  // (what was handed over or called off elsewhere meanwhile isn't gone to)
  const settled = mine && settledRun(mine, new Map([
    ...orders.map((order) => [order.code, { pickedAt: order.pickedAt, gone: order.status === "cancelled" }] as const),
    ...customs.map((one) => [customRef(one.code), { pickedAt: one.status === "done" ? one.updatedAt : null, gone: one.status === "cancelled" }] as const),
  ]), now);
  if (mine && settled !== mine) await saveRun(db, settled!, mine.rev);
  // (each by the first of what's said of it that says where: its door, its address, its name)
  const starts = new Map<string, RunPage["from"][number]>();
  for (const { name, address } of from) {
    const place = starts.has(name) ? null : placeOf(address);
    if (place) starts.set(name, { name, ...place });
  }
  return json({
    name: shop.name,
    orders: [...customs.map((one): RunOrder => ({
      // 定制 (T118): the day is what was promised, no hours; what's left of its price is taken at the door
      code: customRef(one.code), made: { day: one.day }, offerId: "", seq: 0, rev: one.rev, name: role === "full" || can(rights, "customers") ? one.name : "", phone: one.phone, address: one.address, note: "", area: "",
      slotAt: null, slotEnd: null, due: customOwed(one), weigh: false, paidAt: one.paidAt, pickedAt: one.status === "done" ? one.updatedAt : null, gone: one.status === "cancelled",
      here: one.status === "ready" || one.status === "done", lines: [{ name: customSaid(one), unit: "each", qty: MILLI }],
    })), ...orders.map((order: BookedOrder): RunOrder => {
      const kind = order.rule?.kind ?? "area";
      const seen = who.look ? lookOrder(order, kind) : merchantOrder(order, role, rights, kind);
      const { name = "", phone = "", to } = seen;
      return {
        code: order.code, offerId: order.offerId, seq: order.seq, rev: order.rev, ...comesFor({ name, phone, to }), ...(to ? { gift: { from: name, phone, words: to.words } } : {}), address: seen.address ?? "", note: askedOf(seen), area: order.rule?.label ?? "",
        slotAt: order.slotAt ?? null, slotEnd: order.slotEnd ?? null, due: dueOf(order), weigh: order.final === null, paidAt: order.paidAt, pickedAt: order.pickedAt, gone: order.status === "cancelled",
        here: offers.get(order.offerId)?.here ?? true, lines: order.lines.map(({ name, unit, qty, actual }) => ({ name, unit, qty: actual ?? qty })),
      };
    })],
    offers: Object.fromEntries([...offers].map(([offerId, { title }]) => [offerId, title])),
    from: [...starts.values()],
    run: settled ? { id: settled.id, who: settled.who, startedAt: settled.startedAt, endedAt: settled.endedAt, stops: settled.stops } : null,
    others: on.filter((run) => run !== mine && !runOver(run, now)).map((run) => ({ ...howFar(run), codes: toGo(run).map((stop) => stop.code) })),
    ...(who.look ? { goods: await someGoods(db, shop.id), kinds } : {}),
    fresh, rights, now,
  } satisfies RunPage);
}
async function myRun(db: D1Database, who: Who, slug: string, url: URL, now: number): Promise<Response> {
  const at = await atShop(db, who, slug, "handle");
  const id = url.searchParams.get("run") ?? "";
  return at instanceof Response ? at : runPage(db, at.shop, who, at.member, now, RUN_ID_RE.test(id) ? id : "");
}
const RUN_ID_RE = /^[a-z0-9]{12}$/;

/** Phones of whoever waits hear where it is: each order its own word. */
async function tellRun(env: Env, shop: string, told: readonly { event: "out" | "next" | "there"; code: string; ahead: number }[], now: number): Promise<void> {
  if (!told.length) return;
  const byCode = new Map(told.map((one) => [one.code, one]));
  const subs = await subsOf(env.DB, "order", [...byCode.keys()]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: runMessage(byCode.get(sub.ref)!.event, sub.lang, { shop, ...byCode.get(sub.ref)! }) })), now, true);
}

/** Setting off, with these ({ codes }), in this order. */
async function startMyRun(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, ORDER_BODY_MAX);
  const codes = Array.isArray(input?.codes) ? (input.codes as unknown[]).filter((code): code is string => typeof code === "string" && ORDER_RE.test(refCustom(code) ?? code)) : [];
  if (!codes.length || codes.length > RUN_MAX || codes.length !== (input!.codes as unknown[]).length || new Set(codes).size !== codes.length) return refuse("bad");
  const at = await atShop(db, who, slug, "handle");
  if (at instanceof Response) return at;
  const { shop, member } = at;
  const [on, { orders, customs }] = await Promise.all([runsOn(db, shop.id, now), runLoad(db, shop, who, [], now)]);
  // (one round at a time each; and nobody's door twice: it's read again as it stands)
  const free = new Set([...orders.map((order) => order.code), ...customs.map((one) => customRef(one.code))]);
  for (const run of on) for (const stop of toGo(run)) free.delete(stop.code);
  if (on.some((run) => run.account === who.id) || !codes.every((code) => free.has(code))) return refuse("busy");
  const run = startRun(makeCode(rand, 12, true), nameOf(who), codes, now);
  await beginRun(db, shop.id, who.id, run, nameOf(who));
  if (!shop.demo) await afterwards(ctx, tellRun(env, shop.name, codes.map((code, ahead) => ({ event: "out" as const, code, ahead })), now));
  return runPage(db, shop, who, member, now, run.id);
}

/** A door gone to, or one of the round's other moves (src/engine/run.ts RunMove). What it means for the order goes with it. */
async function moveMyRun(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, slug: string, id: string, now: number): Promise<Response> {
  const db = env.DB;
  const move = readRunMove(await body(req, ORDER_BODY_MAX));
  if (!move) return refuse("bad");
  const at = await atShop(db, who, slug, "handle");
  if (at instanceof Response) return at;
  const { shop, member } = at;
  for (let tries = 0; tries < 2; tries++) {
    const run = (await runsOn(db, shop.id, now, id)).find((one) => one.id === id);
    if (!run || run.account !== who.id) return refuse("notfound");
    const next = moveRun(run, move, now);
    if (!next) return refuse("state");
    // (sent again, as a phone back from where there's no signal does: it's done already)
    if (next === run) return runPage(db, shop, who, member, now, id);
    const was = "code" in move ? run.stops.find((stop) => stop.code === move.code)! : null;
    const made = was && refCustom(was.code);
    if (made && (move.do === "done" || (move.do === "undo" && was.state === "done"))) {
      // 定制 (T118): theirs, with what was left of its price; or both taken back
      const one = await customByCode(db, made);
      if (!one || one.shopId !== shop.id) return refuse("notfound");
      const on = move.do === "done";
      const paid = move.do === "done" ? move.paid !== undefined : was.paid === true;
      if (move.do === "done" && move.paid !== undefined && one.paidAt === null && move.paid !== customOwed(one)) return refuse("price");
      const handed = on === (one.status === "done") ? {} : moveCustom(one, { do: on ? "done" : "back" }, "shop", now);
      if (typeof handed === "string") return refuse(handed);
      const change: CustomChange = { ...handed, ...(paid && (one.paidAt === null) === on ? { paidAt: on ? now : null } : {}) };
      if (Object.keys(change).length && !(await changeCustom(db, one, change, "shop", now))) continue;
    } else if (was && (move.do === "done" || (move.do === "undo" && was.state === "done"))) {
      const order = await orderByCode(db, was.code);
      const book = order && (await loadBook(db, order.offerId));
      if (!order || !book || book.shop.id !== shop.id) return refuse("notfound");
      const on = move.do === "done";
      const paid = move.do === "done" ? move.paid !== undefined : was.paid === true;
      if (paid && (order.paidAt === null) === on && order.status !== "cancelled") {
        // (it came to something else meanwhile: said, before any money is written down)
        if (move.do === "done" && move.paid !== dueOf(order)) return refuse("price");
        const marked = await markPayments(db, shop.id, order.offerId, [{ code: order.code, expectedRev: order.rev, expectedDue: dueOf(order) }], on, now, nameOf(who));
        if (!marked.has(order.code)) continue;
      }
      const fresh = paid ? await orderByCode(db, order.code) : order;
      const got = fresh && (await applyMove(env, ctx, book, fresh, { do: "picked", on }, now, nameOf(who), []));
      if (typeof got === "string") return refuse(got);
      if (!got) continue;
    }
    if (!(await saveRun(db, next, run.rev))) continue;
    const [before, after] = [toGo(run)[0], toGo(next)[0]];
    const told: { event: "next" | "there"; code: string; ahead: number }[] = [
      ...(move.do === "done" ? [{ event: "there" as const, code: move.code, ahead: 0 }] : []),
      ...(move.do !== "undo" && move.do !== "end" && after && after.code !== before?.code ? [{ event: "next" as const, code: after.code, ahead: 0 }] : []),
    ];
    if (!shop.demo) await afterwards(ctx, tellRun(env, shop.name, told, now));
    return runPage(db, shop, who, member, now, id);
  }
  return refuse("busy");
}

/**
 * 销售报表 (src/engine/report.ts): a shop's orders added up a day at a time in the database, from the
 * stretch before the report's periods on; then the report, a day, week or month at a time (?by=),
 * and its goods. Requires the numbers right.
 */
async function myReport(db: D1Database, who: Who, slug: string, url: URL, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "numbers");
  if (here instanceof Response) return here;
  const { shop } = here;
  const asked = url.searchParams.get("by") ?? "week";
  if (asked !== "day" && asked !== "week" && asked !== "month") return refuse("bad");
  const [since, from] = [reportSince(asked, now), reportFrom(asked, now)];
  // (定制, T84: a cake agreed on is a sale like any other, on the day of the yes)
  const [days, made, sold, costs, cakes, sources, floor, samples] = await Promise.all([
    reportDaysOf(db, shop.id, since), customDaysOf(db, shop.id, since), reportGoodsOf(db, shop.id, from, REPORT_GOODS), reportCostsOf(db, shop.id, from), customGoodsOf(db, shop.id, from, REPORT_GOODS), reportSourcesOf(db, shop.id, from), floorSales(db, shop, asked, now), shop.demo ? samplesSold(db, shop.id) : [],
  ]);
  // (示例店, T145: what an example shop sold before this week is made up, of its samples over again)
  const past = soldBefore(shop.id, samples, vancouverDay(since), vancouverDay(from), now);
  return json({
    name: shop.name,
    report: reportOf([...days, ...made, ...past.days], asked, now, [...costs, ...past.costs], sold.lacks),
    goods: goodsTogether([...sold.goods, ...cakes, ...past.goods]).slice(0, REPORT_GOODS),
    ...(sold.lackIn ? { lackIn: sold.lackIn } : {}),
    sources: waysTogether([...sources, ...past.sources]),
    ...(floor ? { floor } : {}),
    ...(shop.demo ? { demo: true as const } : {}),
    now,
  } satisfies ReportPage);
}

async function myStore(db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "goods");
  if (here instanceof Response) return here;
  const { shop } = here;
  // (T108: a shop still waiting for the site's owner fills its shelf meanwhile, as it writes a group buy: nobody sees either until it's let in)
  return json({ id: await insertStore(db, shop.id, makeCode(rand, OFFER_LENGTH, true), now) } satisfies Made);
}

async function seeOffer(db: D1Database, offerId: string, now: number): Promise<Response> {
  const data = await offerData(db, offerId, now);
  return data ? json(data) : refuse("notfound");
}

/** A group buy's page, or null when there's none (also sent inside the page itself); `book` where it's been read already. */
async function offerData(db: D1Database, offerId: string, now: number, read?: OfferBook | null): Promise<OfferPage | null> {
  const book = read === undefined ? await publicBook(db, offerId) : read;
  if (!book) return null;
  // (a coupon that can be used up says so: its uses counted only then)
  const counted = book.deals.some((deal) => deal.kind === "code" && deal.shown && deal.uses !== null);
  const listed = book.offer.roster !== "off";
  const [roster, orders, uses, taken, sold, held] = await Promise.all([
    listed ? rosterOf(db, offerId) : [],
    ordersIn(db, offerId),
    counted ? codeUses(db, offerId) : {},
    book.offer.slots ? slotsTaken(db, offerId, now) : new Map<number, number>(),
    // (已售: each item's name, at its shop)
    soldCounts(db, book.items.map((item) => ({ offerId, name: item.name })), new Map([[offerId, book.shop.id]])),
    // (每天最多做几份, T156: what's left on each day)
    heldFor(db, offerId, book.items.some(perDay), now),
  ]);
  const next = await nextOf(db, book, now);
  return { ...offerPage(book, roster, now, uses, taken, new Map(book.items.map((item) => [item.name, sold.get(`${offerId}\n${item.name}`) ?? 0])), orders, held), ...(next && { next }) } satisfies OfferPage;
}

/** 下一团 (T154): for a group buy that has closed, the one of its series that's on (or up, and still to open); or, where it comes every week and isn't up yet, when it will be. */
async function nextOf(db: D1Database, book: OfferBook, now: number): Promise<OfferPage["next"] | null> {
  const { offer, shop } = book;
  if (stateOf(book, now) !== "closed" || !offer.series) return null;
  const on = await onNow(db, offer.series, offer.id, now);
  if (on) return { id: on.id, closesAt: on.closesAt, opensAt: opensAhead(on, now) };
  if (!offer.weekly || now < offer.closesAt || now >= offer.closesAt + ROLL_WITHIN || shop.demo || (await whyHeld(db, offer.id, offer.weekly)) === "quiet") return null;
  const { closesAt, opensAt } = nextTimes(offer.closesAt, offer.weekly, now, shop.away);
  return { id: null, closesAt, opensAt };
}

/**
 * What a page shows, sent inside the page itself, so it's drawn whole the moment it opens rather
 * than after it asks (Steve 2026-12-02: the pages as quick as an app's). Only what the API gives
 * anyone; a page it can't be worked out for asks as before.
 */
async function bootOf(db: D1Database, what: () => Promise<{ path: string; data: unknown } | null>, where: string): Promise<{ path: string; data: unknown } | undefined> {
  try {
    const boot = await what();
    if (!boot) return undefined;
    // (what the merchant wrote, in the other language too: as the API's own answer has it)
    const saying = boot.data && typeof boot.data === "object" && !said.has(boot.data) ? await wordsOn(db, boot.data).catch(() => null) : null;
    return saying ? { ...boot, data: { ...(boot.data as object), saying } } : boot;
  } catch (e) {
    missed(`boot ${where}`, e, errorKind(e));
    return undefined;
  }
}

/** 类似商品 · 为你推荐 (T175, src/server/near.ts), under a good: other shops' goods, as home's tiles say them. */
async function seeNear(db: D1Database, offerId: string, itemId: string, now: number): Promise<Response> {
  const near = await nearGoods(db, offerId, itemId, now);
  if (!near) return refuse("notfound");
  const goods = await withSold(db, [...near.ads, ...near.rest]);
  return json({ ...near, ads: goods.slice(0, near.ads.length), rest: goods.slice(near.ads.length) } satisfies NearPage);
}

/** The latest reviews a good's page shows, and of those with pictures (大家晒的图). */
const GOOD_REVIEWS = 6;
const GOOD_SHOTS = 12;

/** What a good's own page shows besides its group buy: what buyers who had it say, and the shop's stars. */
async function seeGood(db: D1Database, url: URL, offerId: string, itemId: string): Promise<Response> {
  const book = await publicBook(db, offerId);
  const item = book?.items.find((one) => one.id === itemId);
  if (!book || !item) return refuse("notfound");
  // (商品问答: ?asker=, this phone's word for itself: its own questions too, waiting)
  const asker = url.searchParams.get("asker") ?? "";
  const [talk, sums, asked] = await Promise.all([goodTalk(db, book.shop.id, item.name, GOOD_REVIEWS, GOOD_SHOTS), reviewSums(db, [book.shop.id]), goodQuestions(db, book.shop.id, item.name, ASKER_RE.test(asker) ? asker : "", QUESTIONS_KEPT)]);
  const { stars, reviews: count } = sumsOf(sums.get(book.shop.id));
  return json({ stars, count, reviews: talk.reviews, shots: talk.shots, shotCount: talk.shotCount, questions: asked.questions, questionCount: asked.count } satisfies GoodTalk);
}

/** 商品问答: a phone asks about a good (a few a day from one network); the shop's people that asked to be told are, at once. */
async function askOne(req: Request, env: Env, ctx: ExecutionContext | undefined, offerId: string, itemId: string, now: number): Promise<Response> {
  const db = env.DB;
  const book = await publicBook(db, offerId);
  if (book?.shop.demo) return refuse("demo");
  const input = readQuestion(await body(req, CODE_BODY_MAX));
  if (input === "bad") return refuse("bad");
  const network = `ask:${await networkOf(req)}`;
  if ((await used(db, network, now)) >= ASKS_PER_NETWORK) return refuse("limit");
  const item = book?.items.find((one) => one.id === itemId);
  if (!book || !item) return refuse("notfound");
  await bump(db, network, now);
  const question = await addQuestion(db, book.shop.id, item.name, input.words, input.asker, now);
  await afterwards(ctx, tellAsked(env, book.shop, question.id, item.name, input.words, now));
  return json(question satisfies PublicQuestion, 201);
}

/**
 * 告诉温村好物 (T201): something's wrong with a shop, with a good of it, or with an order it's silent on. Kept for the site's owner, who's
 * mailed of the day's first few (what it's about, and never who told). The shop hears nothing of it.
 */
async function tellSite(req: Request, env: Env, ctx: ExecutionContext | undefined, shop: Shop, order: string, now: number): Promise<Response> {
  const db = env.DB;
  if (shop.demo) return refuse("demo");
  const sent = await body(req, REVIEW_BODY_MAX);
  const report = sent && readReport(sent);
  if (!report) return refuse("bad");
  if ((await bump(db, `report:${await networkOf(req)}`, now)) > REPORTS_PER_NETWORK) return refuse("limit");
  const [offerId, itemId] = typeof sent.good === "string" ? sent.good.split(".") : [];
  const book = offerId && OFFER_RE.test(offerId) ? await publicBook(db, offerId) : null;
  const item = book?.shop.id === shop.id ? book.items.find((one) => one.id === itemId) : undefined;
  const kept = await keepReport(db, makeCode(rand, 12, true), { shopId: shop.id, order, ...(item ? { good: fullName(item), goodRef: `${offerId}.${item.id}` } : {}) }, report, now);
  if (kept && (await bump(db, "report:mailed", now)) <= REPORTS_MAILED)
    await afterwards(ctx, ownersSince(db, now - OWNER_SEEN_MS, OWNERS_TOLD).then((owners) => mailEach(env, owners, reportNotice(shop.name, report.why, item ? fullName(item) : ""), "/my/owner")));
  return json({ ok: true }, 201);
}

/** 商品问答: the phones of a shop's people that asked to be told hear of a question. */
async function tellAsked(env: Env, shop: Shop, id: string, good: string, words: string, now: number): Promise<void> {
  const subs = await subsOf(env.DB, "merchant", await membersOf(env.DB, shop.id, MEMBERS_PUSHED));
  await sendPushes(env, subs.map((sub) => ({ sub, message: questionMessage(sub.lang, id, shop.slug, good, words) })), now);
}

/** 商品问答: a buyer answers, from their order once it's in their hands, a question about one of its goods; their order's page again. */
async function answerMine(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  const why = reviewReady(found.order, now);
  if (why) return refuse(why);
  const input = await body(req, REVIEW_BODY_MAX);
  const words = readAnswer(input?.words);
  if (typeof input?.question !== "string" || !QUESTION_ID_RE.test(input.question) || words === "bad") return refuse("bad");
  if (!(await answerAsBuyer(db, input.question, found.order.code, shortName(found.order.name), words, now))) return refuse("notfound");
  return json((await withOwn(db, found.book, found.order, now)) satisfies OrderPage);
}

/** 订单动态: something that happened to an order is kept (by its buyer: `name` null); a step that can't be kept doesn't undo what happened. */
async function stepped(db: D1Database, code: string, kind: StepKind, name: string | null, now: number, note = ""): Promise<void> {
  await noteStep(db, code, kind, name, now, note).catch((e) => missed("order step", e, [code, kind, e]));
}
/**
 * 推广: what this shop has at the front of 为你推荐 (热门 15) or under goods like its own (`place`), and putting one of its goods
 * there ({ offerId, itemId, days }) or taking it down again ({ offerId, name, days }, to …/off). For whoever may change what
 * the shop sells.
 */
async function myTop(req: Request, db: D1Database, who: Who, slug: string, place: AdPlace, off: boolean, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "goods");
  if (here instanceof Response) return here;
  const { shop } = here;
  const page = async () => topPage(db, { ...shop, listed: await shopListed(db, shop.id) }, who, place, now);
  if (req.method === "GET") return json((await page()) satisfies TopPage);
  const input = await body(req, 2000);
  const days = pickedDays(input?.days, vancouverDay(now));
  if (!input || !days || typeof input.offerId !== "string" || !OFFER_RE.test(input.offerId)) return refuse("bad");
  if (off) {
    if (typeof input.name !== "string") return refuse("bad");
    await takeDown(db, shop, place, input.offerId, input.name, days, now);
    return json((await page()) satisfies TopPage);
  }
  if (shop.demo) return refuse("demo");
  const before = await page();
  if (before.why) return refuse("forbidden");
  const good = before.goods.find((one) => one.offerId === input.offerId && one.id === input.itemId);
  if (!good) return refuse("item");
  // (休息几天: a place on a day it isn't to be had would stand empty)
  const shut = good.rests ? days.filter((day) => isAway(shop.away, now, day)) : [];
  const { got, full } = await putUp(db, shop, who, place, good.offerId, good.name, days.filter((day) => !shut.includes(day)), now);
  if (!got.length) return refuse("full");
  return json({ page: await page(), got, full: [...full, ...shut].sort() } satisfies TopPut);
}

/** 今天's word on what the shop promotes (T183), for whoever may promote. */
async function myPromoted(db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "goods");
  if (here instanceof Response) return here;
  return json((await promoNews(db, { ...here.shop, listed: await shopListed(db, here.shop.id) }, now)) satisfies PromoNews);
}

/** 记一单 (T146): the lists an order may be written into, for whoever handles the shop's orders. (Its codes aren't said: they'd have to be typed.) */
async function writeLists(db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const at = await atShop(db, who, slug, "handle");
  if (at instanceof Response) return at;
  const books = await listsToWrite(db, at.shop.id, now);
  return json({ books: books.map((book) => ({ ...book, deals: spendSteps(book.deals) })), now } satisfies WritePage);
}
/** …and one of them written down: checked and priced here as it was on the page, kept once however often it's sent. */
async function writeDown(req: Request, db: D1Database, who: Who, offerId: string, now: number): Promise<Response> {
  const [first, helping] = await Promise.all([loadBook(db, offerId), who.look || who.owner ? null : memberByOffer(db, offerId, who.email)]);
  if (!first) return refuse("notfound");
  const member = helping ?? (who.look || who.owner ? await roleAt(db, who, first.shop.id) : null);
  if (!member || !can(member.rights, "handle") || first.offer.status === "draft") return refuse("forbidden");
  const input = await body(req, ORDER_BODY_MAX);
  if (Array.isArray(input?.lines) && input.lines.length > LINES_MAX) return refuse("lines");
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  const kept = async (code: string, status: number) => {
    const order = await orderByCode(db, code);
    // (as the list has it: a name only for those who may see the shop's customers)
    return order ? json({ order: deskOrder(order, { name: can(member.rights, "customers") ? order.name : "", note: order.note }, false), ...(status === 200 && { again: true }) } satisfies Wrote, status) : refuse("busy");
  };
  const had = await orderByKey(db, offerId, input.key);
  if (had) return kept(had.code, 200);
  if ((await bump(db, `write:${first.shop.id}`, now)) > WRITTEN_A_DAY) return refuse("limit");
  for (let tries = 0; tries < 3; tries++) {
    const book = tries ? await loadBook(db, offerId) : first;
    if (!book) return refuse("notfound");
    const read = writeOrder(input, book, now);
    if (!read.ok) return refused(read);
    const code = makeCode(rand, ORDER_LENGTH);
    if (await keepWritten(db, offerId, input.key, read, code, nameOf(who), orderLimits(book.offer.kind, now).max, now, !!book.shop.demo)) return kept(code, 201);
    // (it's there already, sent twice at once; or something ran out a moment ago, which the next look says)
    const twin = await orderByKey(db, offerId, input.key);
    if (twin) return kept(twin.code, 200);
  }
  return refuse((orderLimits(first.offer.kind, now).max ?? Infinity) <= (await everIn(db, offerId)) ? "full" : "busy");
}

/** 贴名单 (T147): who's in it already. */
async function writtenIn(db: D1Database, who: Who, offerId: string, now: number): Promise<Response> {
  const book = await loadBook(db, offerId);
  if (!book) return refuse("notfound");
  const member = await roleAt(db, who, book.shop.id);
  if (!member || !can(member.rights, "handle")) return refuse("forbidden");
  return json({ in: can(member.rights, "customers") && !who.look ? await whoIsIn(db, book.offer, now) : [] } satisfies WhoIsIn);
}

/** One of a shop's people as a step names them: their name, else their email. */
const nameOf = (who: Who): string => who.name.trim() || who.email;

async function placeOrder(req: Request, env: Env, ctx: ExecutionContext | undefined, offerId: string, now: number): Promise<Response> {
  const db = env.DB;
  const initial = await publicBook(db, offerId);
  // 示例店 (T72): anyone may order there to see how it goes; nobody is told, and the shop's own people place its samples
  const sample = !!initial?.shop.demo && (await ownPeople(req, env, ctx, initial.shop.id, now));
  // 下单先登录 (Steve, 2026-12-22): whose account it's placed from (nobody's at an example shop: it's only to see how it goes)
  const account = initial?.shop.demo ? null : await buyerOf(req, env, ctx, now);
  if (account instanceof Response) return account;
  // Up to 60 named lines and their discounts. Keep the original limit on the rest.
  const input = await body(req, ORDER_BODY_MAX * 6);
  if (Array.isArray(input?.lines) && input.lines.length > LINES_MAX) return refuse("lines");
  if (input && JSON.stringify({ ...input, quote: undefined }).length > ORDER_BODY_MAX) return refuse("bad");
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key) || isLinkKey(input.key)) return refuse("bad");
  const net = await networkOf(req);
  if ((await bump(db, `order:${net}`, now)) > ORDERS_PER_NETWORK) return refuse("limit");
  const phone = phoneDigits(input.phone);
  // (a code is guessed at no faster here than at checkout's check)
  const typed = typedCode(input.code);
  if (typed !== null && (await used(db, `code:${net}`, now)) >= WRONG_PER_NETWORK) return refuse("limit");
  // 送礼物 (T158): for somebody else, when and where said here by whoever gives it
  const to = input.to === undefined || input.to === null ? null : readTo(input.to);
  if (to && !to.ok) return refuse(to.error);
  // 一起点 (T169): everybody's goods, for the phone that started it to order, once
  const filled = input.party === undefined || input.party === null ? null : await partyAsked(db, offerId, input.party);
  if (filled instanceof Response) return filled;
  const placed = await putIn(env, ctx, offerId, { ...(input as PlacedInput), ...(filled && { key: linkKey("party", filled.token) }) }, {
    initial, net, sample, to: to && { ...to.to, took: false, note: "" }, party: filled,
    whose: account && { id: account.id, own: async (shopId) => account.owner || (await memberRole(db, shopId, account.email)) !== null },
  }, now);
  return placed instanceof Response ? placed : json(placed.page satisfies OrderPage, placed.fresh ? 201 : 200);
}

type PlacedInput = Record<string, unknown> & { key: string };
interface Placing {
  /** the group buy, as it was read a moment ago */
  initial: OfferBook | null;
  net: string;
  sample: boolean;
  /** the account it's placed from, if any; and whether that's one of the shop's own people */
  whose: { id: string; own: (shopId: string) => Promise<boolean> } | null;
  to: PresentTo | null;
  /** 一起点 (T169): the ones who filled it, as they were read a moment ago */
  party?: Party | null;
}
/** An order put in, with everybody told who should be; what's wrong with it, as the phone hears it, else. */
async function putIn(env: Env, ctx: ExecutionContext | undefined, offerId: string, input: PlacedInput, { initial, net, sample, whose, to, party = null }: Placing, now: number): Promise<{ page: OrderPage; fresh: boolean } | Response> {
  const db = env.DB;
  const phone = phoneDigits(input.phone);
  const typed = typedCode(input.code);

  // Keep the original request digest with its key in the same insert, even if the order is later edited.
  // Object member order doesn't matter. Arrays keep their order.
  const contents = JSON.stringify(input, (_, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]]))
      : value);
  const storedKey = `${input.key}:${await sha256(contents)}`;

  for (let tries = 0; tries < 3; tries++) {
    const book = tries === 0 ? initial : await publicBook(db, offerId);
    if (!book) return refuse("notfound");
    // (集点卡 and 店铺券: theirs go to a phone that holds an earlier order of this number at the shop, by its code)
    const kept = typed === STAMP_CODE || typed === GIFT_CODE ? proofOf(input) : null;
    const gift = typed === GIFT_CODE && typeof input.gift === "string" && GIFT_ID_RE.test(input.gift) ? input.gift : null;
    const limits = orderLimits(book.offer.kind, now);
    // Both as of one moment (one trip, T125): the same order sent twice at once may just have taken the last coupon.
    const reads = together(db);
    const [{ had, ever, stamp }, again] = await Promise.all([before(reads, offerId, limits, phone && phoneKey(phone), null, typed, kept, gift ? { id: gift, now } : null, book.items.some(perDay), now), orderByKey(reads, offerId, input.key)]);
    if (again) {
      // A legacy key has no digest to verify. Never return an unverified order.
      if (again.client_key !== storedKey) return refuse("inuse");
      const order = await orderByCode(db, again.code);
      return order ? { page: await withOwn(db, book, order, now), fresh: false } : refuse("busy");
    }
    // (一起点, T169: what they all want as it is now, whatever the page showed: what that comes to is asked about below)
    const filled = party && tries ? await partyAt(db, party.token) : party;
    if (party && (!filled || filled.orderCode || filled.overAt !== null)) return refuse(filled?.orderCode ? "inuse" : "over");
    const asks = filled ? { ...input, lines: wholeOf(filled.parts).filter(({ itemId }) => book.items.some((item) => item.id === itemId)) } : input;
    // (送礼物, T158: how much one number may have was looked at as it was wrapped)
    const taken = takeOrder(asks, book, now, to?.took ? { ...had, orders: 0, items: new Map() } : had);
    if (!taken.ok && taken.error === "code") await bump(db, `code:${net}`, now);
    if (!taken.ok) return refused(taken);
    // Cached checkouts omit quote. An explicit null or incomplete quote still needs confirmation.
    if (Object.hasOwn(input, "quote")) {
      const newQuote = quoteOf(taken);
      if (!sameQuote(input.quote, newQuote)) return json({ error: "quote", oldQuote: input.quote, newQuote }, 409);
    }
    if (limits.max !== null && ever >= limits.max) return refuse("full");
    // (拼单: placed from a friend's link, it keeps whose it was; a link of one's own, or a wrong one, is let go)
    const inviter = typeof input.from === "string" && ORDER_REF_RE.test(input.from) ? await inviterOf(db, offerId, input.from) : null;
    const invitedBy = inviter && inviter.phoneKey !== taken.phoneKey ? inviter.code : null;
    // (订单从哪来: one of the ways there are, or none)
    const source = typeof input.source === "string" && (SOURCES as readonly string[]).includes(input.source) ? (input.source as Source) : null;

    const code = makeCode(rand, ORDER_LENGTH);
    // (a code's uses are kept to as the order goes in: two orders at once can't both have its last)
    const { inserted, first } = await insertOrder(db, offerId, storedKey, taken, code, limits, now, taken.dealCode ? codeDeal(book.deals, taken.dealCode) : null, book.offer.slots?.cap ?? 0, taken.dealCode === STAMP_CODE ? stamp : null, taken.dealCode === GIFT_CODE ? gift : null, invitedBy, source, book, sample, to, filled && partyKept(filled));
    if (inserted) {
      const noted = async () => {
        // (its account's too, to be found from any phone signed in to it; without that it's still an order)
        // (热门 15: one of the shop's own people isn't somebody who wanted it)
        if (whose) await keepAccount(db, code, whose.id, await whose.own(book.shop.id)).catch((e) => missed("order account", e, [code, e]));
        // (and the goods in it that came of 热门 15, or of standing under one like them, as the phone says)
        for (const [place, ids] of [["home", idsIn(input.top)], ["near", idsIn(input.near)]] as const) if (ids.length) await noteTopSale(db, place, code, ids, now).catch((e) => missed("top sale", e, [code, e]));
      };
      // the merchant is told by mail, after the buyer has their answer; a mail that fails doesn't fail the order
      // (an example shop's orders tell nobody)
      const told = book.shop.demo ? Promise.resolve() : notify(env, offerId, now).then(() => undefined, (e) => missed("notice", e));
      if (ctx) ctx.waitUntil(told);
      else await told;
      // (none of these waits for another, T125)
      const [order] = await Promise.all([orderByCode(db, code), stepped(db, code, "placed", null, now), noted()]);
      if (order) {
        // (and the phones of the shop's people that asked are told at once, the same way; and the friend's whose link it was)
        if (!book.shop.demo) await afterwards(ctx, tellMerchants(env, book, order, now, first));
        if (invitedBy && !book.shop.demo) await afterwards(ctx, tellInviter(env, book, invitedBy, order, now));
        return { page: await withOwn(db, book, order, now), fresh: true };
      }
    }
    // it didn't go in (something ran out a moment ago, or it arrived twice at once): read again and say which
  }
  return refuse("busy");
}

/** Whose sign-in a buyer's phone sent along, if any (one that's no longer good is counted, for the network it came from). */
async function accountOf(req: Request, env: Env, ctx: ExecutionContext | undefined, now: number): Promise<Asked | null> {
  const token = buyerToken(req);
  if (!token) return null;
  const network = `signin:${await networkOf(req)}`;
  const asked = await whoIs(token, env, ctx, async () => (await used(env.DB, network, now)) < SIGNINS_PER_NETWORK);
  if (!asked.ok && asked.error === "signin") await bump(env.DB, network, now);
  return asked;
}

/**
 * The account an order is placed from, or null: nobody is signed in on this phone, and the owner lets
 * them order so. A sign-in that's no longer good, or none, is refused only while an order asks for one.
 */
async function buyerOf(req: Request, env: Env, ctx: ExecutionContext | undefined, now: number): Promise<Who | null | Response> {
  const asked = await accountOf(req, env, ctx, now);
  if (asked?.ok) return asked.who;
  // (the rooms server not answering never costs a shop an order)
  if (asked?.error === "down") return null;
  return (await orderDoor(env)) ? refuse("signin") : null;
}

/**
 * The orders placed from the account signed in on this phone, for the phone to keep with its own. The ones it holds
 * already (each with its last four) that are nobody's yet, placed before it signed in, become the account's too.
 */
async function seeAccountOrders(req: Request, env: Env, ctx: ExecutionContext | undefined, now: number): Promise<Response> {
  const asked = await accountOf(req, env, ctx, now);
  if (!asked?.ok) return refuse(asked?.error ?? "signin");
  const input = await body(req, REVIEW_BODY_MAX);
  const mine = Array.isArray(input?.orders) ? (input.orders as unknown[]) : null;
  if (!mine || mine.length > MINE_MAX) return refuse("bad");
  const held = mine.length ? await ordersHeld(req, env.DB, mine, now) : [];
  if (held instanceof Response) return held;
  if (held.length) await claimOrders(env.DB, held.map((card) => card.code), asked.who.id);
  const orders = await ordersOfAccount(env.DB, asked.who.id, MINE_MAX);
  return json({ orders: orders.map(({ phone, ...order }) => ({ ...order, tail: tailOf(phone) })) } satisfies AccountOrders);
}

// ---------- 送礼物 (T158): a gift given by its link (src/engine/present.ts, src/server/presents.ts) ----------

/** The areas and the post a gift may go by: what its goods come to enough for, where its giver pays for that. */
const presentRules = (book: OfferBook, goods: number, door: boolean): DeliveryRule[] => (door ? book.rules.filter((rule) => goods >= rule.min) : []);

/** One is wrapped: nothing is ordered yet. Checked as an order is, when and where aside. */
async function wrapPresent(req: Request, env: Env, ctx: ExecutionContext | undefined, offerId: string, now: number): Promise<Response> {
  const db = env.DB;
  const book = await publicBook(db, offerId);
  if (!book) return refuse("notfound");
  // 下单先登录: as for an order (nobody's at an example shop)
  const account = book.shop.demo ? null : await buyerOf(req, env, ctx, now);
  if (account instanceof Response) return account;
  const input = await body(req, ORDER_BODY_MAX);
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  const net = await networkOf(req);
  if ((await bump(db, `order:${net}`, now)) > ORDERS_PER_NETWORK) return refuse("limit");
  const giver = async (one: Present, status: number) => {
    const page = await presentPage(db, one, "giver", now);
    return page ? json(page satisfies PresentPage, status) : refuse("notfound");
  };
  const again = await presentByKey(db, input.key);
  if (again) return again.offerId === offerId ? giver(again, 200) : refuse("inuse");
  const to = readTo(input.to);
  if (!to.ok) return refuse(to.error);
  const typed = typedCode(input.code);
  if (typed !== null && (await used(db, `code:${net}`, now)) >= WRONG_PER_NETWORK) return refuse("limit");
  const phone = phoneDigits(input.phone);
  const proof = typed === STAMP_CODE || typed === GIFT_CODE ? proofOf(input) : null;
  const coupon = typed === GIFT_CODE && typeof input.gift === "string" && GIFT_ID_RE.test(input.gift) ? input.gift : null;
  const [{ had }, waiting] = await Promise.all([before(db, offerId, orderLimits(book.offer.kind, now), phone && phoneKey(phone), null, typed, proof, coupon ? { id: coupon, now } : null, false, now), presentsWaiting(db, offerId, phone ?? "", now)]);
  if (waiting.n >= PRESENTS_PER_PHONE) return refuse("many");
  // (its own orders are no reason not to give one; what it gave that's still to be taken counts toward 每人限购, so nobody unwraps what they can't have)
  const taken = takeGoods(input, book, now, { ...had, orders: 0, items: new Map([...had.items, ...waiting.items].map(([id]) => [id, (had.items.get(id) ?? 0) + (waiting.items.get(id) ?? 0)])) });
  if (!taken.ok) {
    if (taken.error === "code") await bump(db, `code:${net}`, now);
    return refused(taken);
  }
  const { basics, tax } = taken;
  const tip = readTip(input.tip, tax, basics.goods - basics.off);
  if (tip === "bad") return refuse("bad");
  const door = input.door === true;
  if (!book.points.length && !presentRules(book, basics.goods, door).length) return refuse("how");
  const { gst, pst } = taxesOn(basics, tax, 0);
  const kept: PresentOrder = {
    name: basics.name, phone: basics.phone, wechat: basics.wechat, note: basics.note,
    lines: basics.lines.map(({ itemId, qty }) => ({ itemId, qty })),
    // (what it comes to as it's wrapped, to say so; it's charged as it stands once it's taken)
    about: basics.goods - basics.off + gst + pst + tip,
    ...(tip ? { tip } : {}),
    ...(basics.dealCode ? { code: basics.dealCode, ...(proof ? { proof } : {}), ...(coupon ? { gift: coupon } : {}) } : {}),
    ...(typeof input.source === "string" && (SOURCES as readonly string[]).includes(input.source) ? { source: input.source } : {}),
    top: idsIn(input.top), near: idsIn(input.near),
  };
  const own = !!account && (account.owner || (await memberRole(db, book.shop.id, account.email)) !== null);
  const token = makeCode(rand, PRESENT_LENGTH, true);
  await insertPresent(db, { token, key: input.key, offerId, account: account?.id ?? null, own, input: kept, giver: basics.name, toName: to.to.name, words: to.to.words, wrap: to.wrap, door }, now);
  // (sent twice at once, it's the first)
  const one = await presentByKey(db, input.key);
  return one ? giver(one, 201) : refuse("busy");
}

/** Who asks after a gift: its giver's phone, by the key it made; whoever took it, by their number's last four; or anybody with its link. */
async function presentFor(req: Request, db: D1Database, one: Present, now: number): Promise<"giver" | "taker" | null | Response> {
  if (req.headers.get(KEY_HEADER) === one.key) return "giver";
  const tail = req.headers.get(TAIL_HEADER);
  if (!tail || !one.orderCode) return null;
  const network = `find:${await networkOf(req)}`;
  const [tries, order] = await Promise.all([tried(db, "presents", network, [[one.orderCode, tail]], WRONG_PER_NETWORK, now), orderByCode(db, one.orderCode)]);
  if ((tries.get(network) ?? 0) >= WRONG_PER_NETWORK) return refuse("limit");
  const error = checkTail(tries, one.orderCode, tail, order?.to?.phone);
  return error ? refuse(error) : "taker";
}

/** A gift's page, as whoever asks may see it: what's in it, never what it cost. */
async function presentPage(db: D1Database, one: Present, as: "giver" | "taker" | null, now: number): Promise<PresentPage | null> {
  const [book, order] = await Promise.all([loadBook(db, one.offerId), one.orderCode ? orderByCode(db, one.orderCode) : null]);
  if (!book) return null;
  const { shop, offer } = book;
  const { wechat, phone, email, instagram, color, logo } = shop.look;
  const until = presentUntil(one.createdAt, offer.kind === "group" ? offer.closesAt : null);
  const state = presentState(one, until, now);
  const items = new Map(book.items.map((item) => [item.id, item]));
  const goods = order
    ? order.lines.map(({ itemId, name, unit, qty }) => ({ name, unit, qty, photo: items.get(itemId)?.photo ?? null }))
    : one.input.lines.flatMap(({ itemId, qty }) => {
        const item = items.get(itemId);
        return item ? [{ name: fullName(item), unit: item.unit, qty, photo: item.photo }] : [];
      });
  // (still to be taken: can it be, just now? A code used up meanwhile doesn't stop it)
  const priced = state === "wrapped" ? takeGoods({ ...one.input, code: "" }, book, now) : null;
  const can = priced?.ok && as !== "giver" ? await offerData(db, offer.id, now, book) : null;
  const wants = new Map(one.input.lines.map(({ itemId, qty }) => [itemId, qty]));
  const mine = order && as === "taker" ? await withOwn(db, book, order, now) : null;
  return {
    token: one.token, state, from: one.giver, to: one.toName, words: one.words, wrap: one.wrap, until, goods,
    shop: { slug: shop.slug, name: shop.name, demo: !!shop.demo, color, logo, ...(wechat || phone || email || instagram ? { look: { wechat, phone, email, instagram } } : {}) },
    offer: { id: offer.id, kind: offer.kind },
    ...(can && priced?.ok
      ? {
          take: {
            points: can.points,
            rules: presentRules(book, priced.basics.goods, one.door).map(({ id, kind, label, hours }) => ({ id, kind, label, hours })),
            slots: can.slots && timesFor(can.slots, can.items.flatMap((item) => (wants.has(item.id) ? [{ ...item, want: wants.get(item.id) }] : []))),
          },
        }
      : {}),
    ...(priced && !priced.ok ? { trouble: priced.error === "closed" ? ("closed" as const) : ("soldout" as const) } : {}),
    ...(mine && order
      ? {
          ticket: {
            code: order.code, seq: order.seq, status: order.status, how: order.how, post: mine.rule?.kind === "post", address: order.address, slot: mine.order.slot, track: order.track, picked: order.pickedAt !== null,
            name: order.to?.name ?? one.toName, point: mine.point, rule: mine.rule && { label: mine.rule.label, hours: mine.rule.hours }, arrived: offer.arrived,
            ...(mine.door === undefined ? {} : { door: mine.door }), ...(mine.run ? { run: mine.run } : {}),
          },
        }
      : {}),
    ...(as === "giver"
      ? { mine: { openedAt: one.openedAt, takenAt: one.takenAt, goods: typeof one.input.about === "number" ? one.input.about : 0, order: order && { code: order.code, tail: tailOf(order.phone) } } }
      : {}),
    now,
  };
}

async function seePresent(req: Request, db: D1Database, token: string, now: number): Promise<Response> {
  const one = await presentAt(db, token);
  if (!one) return refuse("notfound");
  const as = await presentFor(req, db, one, now);
  if (as instanceof Response) return as;
  const page = await presentPage(db, one, as, now);
  return page ? json(page satisfies PresentPage) : refuse("notfound");
}

/** Unwrapped (`open`), or taken back by its giver (`back`: only while nobody has taken it). */
async function movePresent(req: Request, db: D1Database, token: string, move: "open" | "back", now: number): Promise<Response> {
  const one = await presentAt(db, token);
  if (!one) return refuse("notfound");
  const giver = req.headers.get(KEY_HEADER) === one.key;
  if (move === "back") {
    if (!giver) return refuse("forbidden");
    if (!(await presentBack(db, token, now))) return refuse("taken");
  } else if (!giver && one.backAt === null) await presentOpened(db, token, now);
  return seePresent(req, db, token, now);
}

/** Taken by whoever it's for, who says when and where: from here on it's an order, its giver's to pay, and both are told. */
async function takePresent(req: Request, env: Env, ctx: ExecutionContext | undefined, token: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, ORDER_BODY_MAX);
  if (!input) return refuse("bad");
  const net = await networkOf(req);
  if ((await bump(db, `order:${net}`, now)) > ORDERS_PER_NETWORK) return refuse("limit");
  const one = await presentAt(db, token);
  const book = one && (await publicBook(db, one.offerId));
  if (!one || !book) return refuse("notfound");
  const state = presentState(one, presentUntil(one.createdAt, book.offer.kind === "group" ? book.offer.closesAt : null), now);
  if (state !== "wrapped") return refuse(state === "taken" ? "taken" : "over");
  const name = cleanLine(input.name, PRESENT_NAME);
  const phone = phoneDigits(input.phone);
  if (!name) return refuse("name");
  if (!phone) return refuse("phone");
  if (input.how === "delivery" && !one.door) return refuse("how");
  const { how, pickupId, ruleId, address, slot } = input;
  const { about: _about, ...order } = one.input;
  const put = (code: unknown) =>
    putIn(env, ctx, one.offerId, { ...order, code, key: linkKey("present", token), how, pickupId, ruleId, address, slot }, {
      initial: book, net, sample: false, whose: one.account ? { id: one.account, own: async () => one.own } : null,
      to: { name, phone, words: one.words, took: true, note: cleanLines(input.note, NOTE_MAX) },
    }, now);
  let placed = await put(order.code);
  // (its coupon was used up, or withdrawn, while it lay there: that's no reason for them not to have it)
  if (placed instanceof Response && order.code && ((await placed.clone().json()) as ApiError).error.startsWith("code")) placed = await put("");
  if (placed instanceof Response) return ((await placed.clone().json()) as ApiError).error === "inuse" ? refuse("taken") : placed;
  const { code } = placed.page.order;
  const made = await orderByCode(db, code);
  // (its link was sent on, and two took it at once: whoever was first has it. One who sent it twice has it too)
  if (made?.to?.phone !== phone || made.to.name !== name) return refuse("taken");
  if (placed.fresh || !(await presentAt(db, token))?.orderCode) await presentTaken(db, token, code, presentRef(token), now);
  if (placed.fresh && !book.shop.demo) await afterwards(ctx, tellGiver(env, book, made, now));
  const fresh = await presentAt(db, token);
  const page = fresh && (await presentPage(db, fresh, "taker", now));
  return page ? json(page satisfies PresentPage, 201) : refuse("busy");
}
/** The giver's phones that asked: it's been taken. */
async function tellGiver(env: Env, book: OfferBook, order: Order, now: number): Promise<void> {
  const subs = await subsOf(env.DB, "order", [order.code]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: presentMessage(sub.lang, book, order.code, shortName(order.to?.name ?? "")) })), now);
}
/** 收下了就告诉我: the giver's phone hears once it's taken (and of its order after that, as its own page would have it). */
async function presentPush(req: Request, env: Env, token: string, now: number): Promise<Response> {
  const one = await presentAt(env.DB, token);
  if (!one || req.headers.get(KEY_HEADER) !== one.key) return refuse("notfound");
  const book = await loadBook(env.DB, one.offerId);
  return book?.shop.demo ? refuse("demo") : pushSwitch(req, env, "order", one.orderCode ?? presentRef(token), now);
}

// ---------- 一起点 (T169): one order several people fill (src/engine/party.ts, src/server/parties.ts) ----------

const PART_BODY_MAX = 8_000;
/** How often a day one network may start one or change what's in one: everybody at an office is on the same. */
const PARTS_PER_NETWORK = 500;
/** Somebody else changed it just then: read again, so many times. */
const PART_TRIES = 6;

/** The key the phone that asks made for it, or "". */
const partKey = (req: Request): string => {
  const key = req.headers.get(KEY_HEADER) ?? "";
  return KEY_RE.test(key) ? key : "";
};
const openTill = (one: Party, { kind, closesAt }: OfferBook["offer"]): number => partyUntil(one.createdAt, kind === "group" ? closesAt : null);

/** The one an order is placed for, by the phone that started it; else why not. */
async function partyAsked(db: D1Database, offerId: string, asked: unknown): Promise<Party | Response> {
  const { token, key } = (asked ?? {}) as Record<string, unknown>;
  if (typeof token !== "string" || !PARTY_RE.test(token)) return refuse("bad");
  const one = await partyAt(db, token);
  if (!one || one.offerId !== offerId || one.key !== key) return refuse("notfound");
  return one.overAt === null ? one : refuse("over");
}

/** Why so much of these can't go in beside what the others have, or null. */
function partTrouble(book: OfferBook, mine: readonly PartLine[], others: readonly Part[]): Response | null {
  const items = new Map(book.items.map((item) => [item.id, item]));
  const theirs = new Map(wholeOf(others).map(({ itemId, qty }) => [itemId, qty]));
  const short: { id: string; left: number }[] = [];
  let gone = false;
  for (const { itemId, qty } of mine) {
    const item = items.get(itemId);
    if (!item) return refuse("item");
    if (qty % item.step !== 0 || qty < item.least) return refuse("qty");
    // (one order, so one buyer's limit)
    const [stock, limit] = [leftOf(item) ?? QTY_MAX, item.perBuyer ?? QTY_MAX];
    const left = Math.min(stock, limit) - (theirs.get(itemId) ?? 0);
    if (qty <= left) continue;
    short.push({ id: itemId, left: Math.max(0, left) });
    gone ||= stock <= limit;
  }
  return short.length ? refuse(gone ? "soldout" : "perbuyer", { items: short }) : null;
}

/** 示例店: no friends come along there, so two made-up ones have picked something already (its page says they are). */
function madeUp(book: OfferBook): Part[] {
  const goods = book.items.filter((item) => !weighed(item.unit) && item.price > 0 && item.case === null && (leftOf(item) ?? QTY_MAX) >= 4 * item.least);
  const some = (...at: number[]): PartLine[] => [...new Set(at.map((n) => goods[n % goods.length]))].map((item) => ({ itemId: item.id, qty: item.least }));
  return goods.length ? [{ name: "小李", lines: some(1, 3) }, { name: "Amy", lines: some(2) }].map((one) => ({ ...one, id: makeCode(rand, 4, true), who: makeCode(rand, 20) })) : [];
}

/** One is started, with the part of whoever does (it may be empty still). */
async function startParty(req: Request, db: D1Database, offerId: string, now: number): Promise<Response> {
  const key = partKey(req);
  const [book, input] = await Promise.all([publicBook(db, offerId), body(req, PART_BODY_MAX)]);
  if (!book) return refuse("notfound");
  const read = readPart(input);
  if (!key || !read.ok) return refuse(read.ok ? "bad" : read.error);
  if ((await bump(db, `party:${await networkOf(req)}`, now)) > PARTS_PER_NETWORK) return refuse("limit");
  const again = await partyByKey(db, key);
  if (!again) {
    if (stateOf(book, now) !== "open") return refuse("closed");
    const trouble = partTrouble(book, read.lines, []);
    if (trouble) return trouble;
    const parts: Part[] = [{ id: makeCode(rand, 4, true), who: key, name: read.name, lines: read.lines }, ...(book.shop.demo ? madeUp(book) : [])];
    await insertParty(db, { token: makeCode(rand, PARTY_LENGTH, true), key, offerId, parts }, now);
  } else if (again.offerId !== offerId) return refuse("inuse");
  // (sent twice at once, it's the first)
  const one = again ?? (await partyByKey(db, key));
  const page = one && (await partyPage(db, one, key, now));
  return page ? json(page satisfies PartyPage, again ? 200 : 201) : refuse("busy");
}

/** One as whoever asks may see it. */
async function partyPage(db: D1Database, one: Party, key: string, now: number): Promise<PartyPage | null> {
  const [book, order] = await Promise.all([loadBook(db, one.offerId), one.orderCode ? (orderByCode(db, one.orderCode) as Promise<BookedOrder | null>) : null]);
  if (!book) return null;
  const { shop, offer } = book;
  const until = openTill(one, offer);
  const state = partyState(one, until, now);
  const items = new Map(book.items.map((item) => [item.id, { ...item, price: priceAt(item, now) }]));
  const photoOf = (id: string) => items.get(id)?.photo ?? null;
  const mine = key ? one.parts.find((part) => part.who === key) : undefined;
  const host = one.key === key;
  const head = {
    token: one.token, rev: partyRev(one), state, until,
    shop: { slug: shop.slug, name: shop.name, demo: !!shop.demo, color: shop.look.color, logo: shop.look.logo },
    offer: { id: offer.id, kind: offer.kind, title: offer.title, photo: book.items.find((item) => item.photo)?.photo ?? shop.look.cover },
    me: mine ? { id: mine.id, host } : null,
    now,
  };
  if (order) {
    const had = hadOf(order.lines, one.parts);
    const shares = sharesOf(order, one.parts);
    const point = order.how === "pickup" ? (order.point ?? book.points.find((p) => p.id === order.pickupId)) : undefined;
    const rule = order.how === "delivery" ? (order.rule ?? book.rules.find((r) => r.id === order.ruleId)) : undefined;
    return {
      ...head,
      parts: one.parts.map(({ id, name, paid }, n) => ({
        id, name, goods: had[n].map((line) => ({ ...line, photo: photoOf(line.itemId) })), sum: shares[n].goods, share: shares[n],
        ...(n && (host || id === mine?.id) ? { paid: paid === true } : {}),
      })),
      goods: shares.reduce((sum, share) => sum + share.goods, 0), off: order.off, pieces: order.pieces, estimate: order.final === null,
      order: {
        seq: order.seq, status: order.status, how: order.how, slot: slotOf(order), track: order.track, picked: order.pickedAt !== null, post: rule?.kind === "post",
        place: point?.name ?? rule?.label ?? "", address: point?.address ?? "", hours: point?.hours ?? rule?.hours ?? "", arrived: offer.arrived, total: dueOf(order),
        ...(host ? { mine: { code: order.code, tail: tailOf(order.phone) } } : {}),
      },
    };
  }
  const whole = wholeOf(one.parts);
  const short = new Set(whole.filter(({ itemId, qty }) => qty > (items.has(itemId) ? (leftOf(items.get(itemId)!) ?? QTY_MAX) : 0)).map(({ itemId }) => itemId));
  // (哪几天有, T155: somebody's Tuesday dumplings beside somebody's Saturday cake. Better said here than at its checkout)
  const can = state === "open" && offer.slots && whole.length ? await offerData(db, offer.id, now, book) : null;
  const wants = new Map(whole.map(({ itemId, qty }) => [itemId, qty]));
  const apart = !!can?.slots?.length && !timesFor(can.slots, can.items.flatMap((item) => (wants.has(item.id) ? [{ ...item, want: wants.get(item.id) }] : []))).length;
  const { goods, left, total, pieces, estimate } = priceCart([...items.values()], Object.fromEntries(whole.map(({ itemId, qty }) => [itemId, qty])), spendSteps(book.deals));
  return {
    ...head,
    parts: one.parts.map(({ id, name, lines }) => {
      const theirs = lines.flatMap(({ itemId, qty }) => {
        const item = items.get(itemId);
        return item ? [{ itemId, name: fullName(item), unit: item.unit, qty, amount: lineAmount(item.price, qty), photo: item.photo, ...(short.has(itemId) ? { short: true as const } : {}) }] : [];
      });
      return { id, name, goods: theirs, sum: theirs.reduce((sum, { amount }) => sum + amount, 0) };
    }),
    goods, off: goods - total, pieces, estimate,
    ...(state === "open" ? { more: { deals: spendSteps(book.deals), left } } : {}),
    ...(state === "open" && stateOf(book, now) !== "open" ? { trouble: "closed" as const } : short.size ? { trouble: "soldout" as const } : apart ? { trouble: "days" as const } : {}),
  };
}
/** What it's at: its own changes, and its order's. */
const partyRev = ({ rev, orderRev }: Party): string => `${rev}.${orderRev ?? ""}`;

async function seeParty(req: Request, db: D1Database, token: string, now: number): Promise<Response> {
  const one = await partyAt(db, token);
  if (!one) return refuse("notfound");
  // (looked at again and again while it's open: nothing has changed most of the time, and that's one row to read)
  const has = req.headers.get(SINCE_HEADER);
  if (has && has === partyRev(one)) return json({ same: true, rev: has, now } satisfies Same);
  const page = await partyPage(db, one, partKey(req), now);
  return page ? json(page satisfies PartyPage) : refuse("notfound");
}

/** A change to one still being filled (`change`: its parts from now on, or why not), made again on what's there if somebody was quicker. */
async function partChanged(db: D1Database, token: string, key: string, now: number, change: (one: Party, book: OfferBook) => Part[] | Response): Promise<Response> {
  for (let tries = 0; tries < PART_TRIES; tries++) {
    const one = await partyAt(db, token);
    const book = one && (await publicBook(db, one.offerId));
    if (!one || !book) return refuse("notfound");
    const state = partyState(one, openTill(one, book.offer), now);
    if (state !== "open") return refuse(state === "ordered" ? "taken" : "over");
    const parts = change(one, book);
    if (parts instanceof Response) return parts;
    if (!(await keepParts(db, one, parts))) continue;
    const page = await partyPage(db, { ...one, parts, rev: one.rev + 1 }, key, now);
    return page ? json(page satisfies PartyPage) : refuse("notfound");
  }
  return refuse("busy");
}

/** One's own part: put in, changed, or taken out. */
async function putPart(req: Request, db: D1Database, token: string, now: number): Promise<Response> {
  const key = partKey(req);
  const read = readPart(await body(req, PART_BODY_MAX));
  if (!key || !read.ok) return refuse(read.ok ? "bad" : read.error);
  if ((await bump(db, `party:${await networkOf(req)}`, now)) > PARTS_PER_NETWORK) return refuse("limit");
  const { name, lines } = read;
  return partChanged(db, token, key, now, (one, book) => {
    const parts = withPart(one.parts, { id: makeCode(rand, 4, true), who: key, name, lines });
    if (parts.length > PARTY_PEOPLE) return refuse("crowd");
    if (lines.length && stateOf(book, now) !== "open") return refuse("closed");
    return partTrouble(book, lines, one.parts.filter((part) => part.who !== key)) ?? (wholeOf(parts).length > LINES_MAX ? refuse("lines") : parts);
  });
}

/** What whoever started it does: calls it off, takes somebody's part out, says they've had somebody's money. */
async function moveParty(req: Request, db: D1Database, token: string, move: PartyMove, now: number): Promise<Response> {
  const key = partKey(req);
  const [one, input] = await Promise.all([partyAt(db, token), body(req, PART_BODY_MAX)]);
  if (!one) return refuse("notfound");
  if (!key || one.key !== key) return refuse("forbidden");
  const at = one.parts.findIndex((part) => part.id === input?.id);
  if (move !== "end" && at < 1) return refuse("bad");
  if (move === "out") return partChanged(db, token, key, now, ({ parts }) => parts.filter((part, n) => !n || part.id !== input?.id));
  if (move === "paid" && one.orderCode === null) return refuse("notyet");
  const ticked = (part: Part): Part => {
    const { paid: _was, ...rest } = part;
    return input?.on === true ? { ...rest, paid: true } : rest;
  };
  if (move === "end" ? !(await callOff(db, token, now)) : !(await keepParts(db, one, one.parts.map((part, n) => (n === at ? ticked(part) : part)), false))) return refuse(move === "end" ? "taken" : "busy");
  const after = await partyAt(db, token);
  const page = after && (await partyPage(db, after, key, now));
  return page ? json(page satisfies PartyPage) : refuse("notfound");
}

/** The most a code check's body may be. */
const CODE_BODY_MAX = 1000;

/**
 * A code a buyer typed at checkout: what it takes off, from how much goods, if the group buy has it
 * and it has uses left (for this phone number too, where it's given). The order itself is checked
 * again as it's placed. Wrong codes are counted, for the network they come from.
 */
async function checkCode(req: Request, db: D1Database, offerId: string, now: number): Promise<Response> {
  const input = await body(req, CODE_BODY_MAX);
  const typed = typedCode(input?.code);
  if (typed === null) return refuse("bad");
  const network = `code:${await networkOf(req)}`;
  // (counted before it's looked at, so that many at once are counted like any others; a right one isn't a wrong try)
  if (!(await take(db, network, WRONG_PER_NETWORK, now))) return refuse("limit");
  const book = await publicBook(db, offerId);
  const deal = book && codeDeal(book.deals, typed);
  if (!book || deal) await giveBack(db, network, now);
  if (!book) return refuse("notfound");
  if (!deal) return refuse("code");
  const phone = phoneDigits(input?.phone);
  const { had } = await before(db, offerId, orderLimits(book.offer.kind, now), phone ? phoneKey(phone) : null, null, deal.code);
  const uses = had.code ?? { used: 0, mine: 0 };
  if (deal.uses !== null && uses.used >= deal.uses) return refuse("codeused");
  if (deal.once && phone && uses.mine > 0) return refuse("codeonce");
  return json({ code: deal.code, off: deal.off, percent: deal.percent, min: deal.min } satisfies CodeCheck);
}

/** Why these four digits don't open it, or null when they do. (`tries`: how many wrong ones there had been before this one: `tried`, which has counted this one too. A code that was never given out locks like any other, so a lock never says whether it was.) */
function checkTail(tries: ReadonlyMap<string, number>, code: string, tail: string, phone: string | undefined): "locked" | "notfound" | null {
  if (ORDER_RE.test(code) && (tries.get(tailKey(code)) ?? 0) >= WRONG_PER_ORDER) return "locked";
  return phone && TAIL_RE.test(tail) && tail === tailOf(phone) ? null : "notfound";
}

/**
 * A buyer's own order: its code and the last four digits of the phone number it was placed with.
 * A wrong code and a wrong number are answered alike. Wrong tries are counted, for the network
 * they come from and for the order they're aimed at.
 *
 * 你的单，只认你的账号 (T174): one that was placed from an account (`sealedTo`) is that account's. The code and four digits, which
 * the shop's people have too and a friend may be given, open only a look at it (`look`: `hidden`, to be shown as `strangersPage`).
 */
async function findMine(req: Request, env: Env, ctx: ExecutionContext | undefined, codeText: string, now: number, look = false): Promise<{ book: OfferBook; order: Order; hidden: OrderPage["hidden"] } | Response> {
  const db = env.DB;
  const network = `find:${await networkOf(req)}`;
  const code = tidyOrderCode(codeText);
  const tail = req.headers.get(TAIL_HEADER) ?? "";
  const valid = ORDER_RE.test(code);
  // (all of it asked for at once, T125: nothing of it is said before both counts have been looked at)
  const [tries, order, book, account] = await Promise.all([
    tried(db, "orders", network, [[code, tail]], WRONG_PER_NETWORK, now), valid ? orderByCode(db, code) : null, valid ? loadBook(db, { order: code }) : null, valid ? sealedTo(db, code) : null,
  ]);
  if ((tries.get(network) ?? 0) >= WRONG_PER_NETWORK) return refuse("limit");
  const error = checkTail(tries, code, tail, order?.phone);
  if (error || !order || !book) return refuse(error ?? "notfound");
  const asked = account === null ? null : await accountOf(req, env, ctx, now);
  if (account === null || (asked?.ok && asked.who.id === account)) return { book, order, hidden: undefined };
  const why = asked?.ok ? "forbidden" : (asked?.error ?? "signin");
  if (!look) return refuse(why);
  return { book, order, hidden: why === "forbidden" ? "other" : why === "signin" ? "out" : "busy" };
}

/** Why a buyer may not change or cancel their order themselves, or null when they may. */
function shut(book: OfferBook, order: Order, now: number): ApiErrorCode | null {
  if (order.status === "cancelled") return "cancelled";
  // A scale correction invalidates the amount, but keeps the original paid lock.
  if (order.paidAt !== null || amountChanged(order) || order.pickedAt !== null) return "paid";
  return onSale(book, now) ? null : "closed";
}

async function reread(db: D1Database, order: Order): Promise<{ book: OfferBook; order: Order } | null> {
  const [book, fresh] = await Promise.all([loadBook(db, order.offerId), orderByCode(db, order.code)]);
  return book && fresh ? { book, order: fresh } : null;
}

async function seeOrder(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const found = await findMine(req, env, ctx, code, now, true);
  return found instanceof Response ? found : json((await withOwn(env.DB, found.book, found.order, now, found.hidden)) satisfies OrderPage);
}

/** 拼单: the names an order's page shows of the friends who ordered from its link (the latest). */
const INVITES_SHOWN = 6;

function reviewReady(order: Order, now: number) {
  const start = inHandsAt(order);
  return reviewShut({ status: order.status, pickedAt: start !== null && start <= now ? start : null });
}

// ---------- 门牌 (T111): where exactly, told only to whoever the shop said yes to ----------

/** A ticket nobody ticked off stops saying it so long after its time. */
const DOOR_FOR = DOOR_DAYS * 86_400_000;
/** What a ticket says of it: itself once the shop has said yes (`told`), "" while its word is still to come (`waits`: there's one, told then), else nothing. Read only for a ticket that may say it. */
async function doorSaid(told: boolean, waits: boolean, read: () => Promise<string>): Promise<{ door?: string }> {
  const door = told || waits ? await read() : "";
  return door ? { door: told ? door : "" } : {};
}
/** What a shop's settings say it is now: as sent, or as it was where a page from before it was asked sent them. */
const doorSent = async (db: D1Database, shopId: string, what: "custom" | "booking", input: Record<string, unknown> | null): Promise<string> =>
  input?.door === undefined ? shopDoorOf(db, shopId, what) : cleanLines(input.door, DOOR_MAX);

/**
 * A buyer's own order with their review of it and whether they may write one now; and 拼单: the
 * friends who ordered from its link, and whose link it came from (names kept short).
 */
async function withOwn(db: D1Database, book: OfferBook, order: BookedOrder, now: number, hidden?: OrderPage["hidden"]): Promise<OrderPage> {
  // (门牌, T111: only while it's still to be picked up)
  const { offer, points } = book;
  const point = order.how === "pickup" && order.pickedAt === null ? points.find((one) => one.id === order.pickupId) : undefined;
  const toCome = !!point?.exact && now < Math.max(order.createdAt, order.slotEnd ?? 0, offer.kind === "store" ? 0 : offer.closesAt) + DOOR_FOR;
  const [review, invites, inviter, asked, issue, door, talk, runs] = await Promise.all([
    reviewOf(db, { order: order.code }),
    invitesOf(db, order.code, INVITES_SHOWN),
    order.invitedBy ? nameOfOrder(db, order.invitedBy) : null,
    reviewReady(order, now) === null ? orderQuestions(db, order.code, ORDER_QUESTIONS) : [],
    orderIssue(db, order.code),
    doorSaid(toCome && order.status === "confirmed", toCome && order.status === "new", () => pointDoorOf(db, point!.id)),
    talkOf(db, order.code, "buyer"),
    // 送货路线 (T115): on its way, and how many doors before theirs
    mayBeOut(order) ? runsWith(db, [order.code], now) : null,
  ]);
  const page = orderPage(book, order, now);
  const next = page.offer.state === "closed" ? await onNow(db, offer.series ?? "", offer.id, now) : null;
  const all: OrderPage = {
    ...page,
    order: { ...page.order, receivedAt: order.receivedAt, hereSeen: order.hereSeen },
    ...(order.point && { point: order.point }),
    ...(order.rule && { rule: order.rule }),
    ...(amountChanged(order) ? { mayChange: false, mayCancel: undefined, amountChanged: true } : {}),
    review: review && { stars: review.stars, words: review.words, reply: review.reply, photos: review.photos, at: review.at, ref: review.ref, helpful: review.helpful },
    mayReview: !review && reviewReady(order, now) === null,
    invited: { count: invites.count, names: invites.names.map(shortName), rewarded: invites.rewarded },
    joined: inviter === null ? null : shortName(inviter),
    asked,
    issue,
    mayIssue: !issue && issueShut(order, now) === null,
    // 订单留言 (T144)
    talk: { open: talkOpen(order, now), state: talk },
    // 一起点 (T169)
    ...(order.party ? { party: { token: order.party.token, people: order.party.parts.filter((part) => part.lines.length).length } } : {}),
    ...(next && opensAhead(next, now) === null ? { next: next.id } : {}),
    ...outNow(runs, order.code, now),
    ...door,
  };
  return hidden ? strangersPage(all, hidden) : all;
}

/**
 * This phone's orders, each with its phone's last four, as its 我的 page shows them: where each
 * stands. Thirty at most; one whose code or last four is wrong is left out and counted, as a wrong
 * try at it would be.
 */
async function seeMine(req: Request, db: D1Database, now: number): Promise<Response> {
  const input = await body(req, REVIEW_BODY_MAX);
  const asked = Array.isArray(input?.orders) ? (input.orders as unknown[]) : null;
  if (!asked || asked.length > MINE_MAX) return refuse("bad");
  const held = await ordersHeld(req, db, asked, now);
  if (held instanceof Response) return held;
  // 集点卡: each shop's card for each number these orders were placed with, and one of the orders that shows it's this phone's
  const pairs = new Map<string, { slug: string; phoneKey: string; tail: string; proof: string }>();
  for (const card of held) {
    const key = `${card.shop.slug} ${phoneKey(card.phone)}`;
    if (!pairs.has(key)) pairs.set(key, { slug: card.shop.slug, phoneKey: phoneKey(card.phone), tail: tailOf(card.phone), proof: card.code });
  }
  const [cards, sent, runs, told, done] = await Promise.all([
    stampsOf(db, [...pairs.values()]), giftsOf(db, [...pairs.values()], now),
    // 送货路线 (T115): the ones on their way, and how many doors before theirs
    runsWith(db, held.filter((card) => card.how === "delivery" && card.status === "confirmed" && !card.picked).map((card) => card.code), now),
    // 订单留言 (T144): the ones their shop wrote on since
    answeredOf(db, held.map((card) => card.code)),
    // 我的勋章: what these numbers have done at real shops
    buyerFactsOf(db, held.map((card) => phoneKey(card.phone))),
  ]);
  const stamps = cards.map((card): StampView => {
    const pair = pairs.get(`${card.slug} ${card.phoneKey}`)!;
    return { shop: { slug: card.slug, name: card.name }, ...card.terms, ...card.state, tail: pair.tail, proof: pair.proof };
  });
  // 店铺券: the coupons shops sent those numbers, still good and unused
  const gifts = sent.map(({ slug, name, phoneKey: key, ...gift }): GiftView => {
    const pair = pairs.get(`${slug} ${key}`)!;
    return { ...gift, shop: { slug, name }, tail: pair.tail, proof: pair.proof };
  });
  const orders = held.map(({ phone: _phone, ...card }): MineCard => ({ ...card, ...outNow(runs, card.code, now), ...(told.has(card.code) ? { told: true } : {}) })).sort((a, b) => b.createdAt - a.createdAt);
  return json({ orders, stamps, gifts, badges: buyerBadges(done) } satisfies MinePage);
}

/** The orders a phone asks of, each with its last four: the ones that hold (a wrong one is counted, as a wrong try at it would be). */
async function ordersHeld(req: Request, db: D1Database, asked: unknown[], now: number): Promise<(MineCard & { phone: string })[] | Response> {
  const network = `find:${await networkOf(req)}`;
  const wanted = new Map<string, string>();
  for (const one of asked) {
    const raw = one && typeof one === "object" ? (one as Record<string, unknown>) : {};
    const code = tidyOrderCode(typeof raw.code === "string" ? raw.code : "");
    if (ORDER_RE.test(code) && typeof raw.tail === "string" && TAIL_RE.test(raw.tail)) wanted.set(code, raw.tail);
  }
  // (asked for at once, T125: nothing of them is said before the counts have been looked at)
  const [tries, cards] = await Promise.all([tried(db, "orders", network, wanted, WRONG_PER_NETWORK, now), mineCards(db, [...wanted.keys()], now)]);
  if ((tries.get(network) ?? 0) >= WRONG_PER_NETWORK) return refuse("limit");
  const byCode = new Map(cards.map((card) => [card.code, card]));
  const mine: typeof cards = [];
  for (const [code, tail] of wanted) {
    const card = byCode.get(code);
    const error = checkTail(tries, code, tail, card?.phone);
    if (!error && card) mine.push(card);
  }
  return mine;
}

/**
 * 为你推荐 on home: what this phone remembers (its orders with their last four, as 我的 asks; the
 * shops and goods it kept) and the goods it may like now at those shops (src/engine/foryou.ts).
 */
async function seeForYou(req: Request, db: D1Database, now: number): Promise<Response> {
  const input = await body(req, REVIEW_BODY_MAX + LOOK_MAX * 40);
  const orders = Array.isArray(input?.orders) ? (input.orders as unknown[]) : [];
  const shops = Array.isArray(input?.shops) ? (input.shops as unknown[]) : [];
  const goods = Array.isArray(input?.goods) ? (input.goods as unknown[]) : [];
  if (!input || orders.length > MINE_MAX || shops.length > NEWS_SHOPS_MAX || goods.length > LOOK_MAX) return refuse("bad");
  if (!shops.every((slug): slug is string => typeof slug === "string" && SLUG_RE.test(slug))) return refuse("bad");
  const kept: { offerId: string; itemId: string }[] = [];
  for (const one of goods) {
    const raw = one && typeof one === "object" ? (one as Record<string, unknown>) : {};
    if (typeof raw.offerId !== "string" || !OFFER_RE.test(raw.offerId) || typeof raw.itemId !== "string" || !ITEM_RE.test(raw.itemId)) return refuse("bad");
    kept.push({ offerId: raw.offerId, itemId: raw.itemId });
  }
  const held = orders.length ? await ordersHeld(req, db, orders, now) : [];
  if (held instanceof Response) return held;
  return json({ goods: await withSold(db, await forYouGoods(db, { codes: held.map((card) => card.code), slugs: [...new Set(shops)], goods: kept }, now)) } satisfies ForYouPage);
}

/** The buyer reviews their order, once it's in their hands; once. Its shop's people are told by mail (src/server/notify.ts notifyReviews). */
async function reviewMine(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  if (found.book.shop.demo) return refuse("demo");
  const read = readReview(await body(req, REVIEW_BODY_MAX));
  if (!read.ok) return refuse(read.error);
  const why = reviewReady(found.order, now);
  if (why) return refuse(why);
  // (its pictures: ones its buyer sent from its order's page first)
  const { order } = found;
  if (!(await sentForReview(db, { order: order.code }, read.review.photos))) return refuse("photo");
  if (!(await addReview(db, { order: order.code, name: shortName(order.name), goods: reviewGoods(order.lines) }, found.book.shop.id, read.review, now))) return refuse("reviewed");
  await stepped(db, order.code, "reviewed", null, now, String(read.review.stars));
  await tellReviewed(env, ctx, found.book.shop.id, now);
  return json((await withOwn(db, found.book, order, now)) satisfies OrderPage, 201);
}
/** Its shop's people hear of a review, after its buyer has their answer; a mail that fails doesn't fail the review. */
async function tellReviewed(env: Env, ctx: ExecutionContext | undefined, shopId: string, now: number): Promise<void> {
  const told = notifyReviews(env, shopId, now).catch((e) => missed("review notice", e));
  if (ctx) ctx.waitUntil(told);
  else await told;
}

/** A visit by the name its review and its pushes use. */
const visitRef = (kind: VisitKind, code: string): string => (kind === "booking" ? bookingRef : customRef)(code);
/** A visit someone holds (its code and the last four of its number), its shop, and its page as it stands. */
async function findVisit(req: Request, db: D1Database, kind: VisitKind, codeText: string, now: number) {
  if (kind === "booking") {
    const found = await findBooking(req, db, codeText, now);
    return found instanceof Response ? found : { shop: found.shop, one: found.one, page: async () => ({ ...(await bookingPage(db, found.shop, found.plan, found.one, now)), ...(await saidOf(db, found.shop, kind, found.one)) }) satisfies BookingPage };
  }
  const found = await findCustom(req, db, codeText, now);
  return found instanceof Response ? found : { shop: found.shop, one: found.one, page: () => customPage(db, found.shop, found.one, now) };
}
/** Once a visit is over: its review, and whether its page may send one (T100). Never at an example shop. */
async function saidOf(db: D1Database, shop: Shop, kind: VisitKind, one: Pick<Booking, "code" | "status"> | Pick<KeptCustom, "code" | "status">): Promise<VisitSaid> {
  if (shop.demo || visitShut(one.status)) return {};
  const review = await reviewOf(db, { visit: visitRef(kind, one.code) });
  return { review: review && seenReview(review), mayReview: !review };
}
const seenReview = ({ shopId: _shop, ...review }: NonNullable<Awaited<ReturnType<typeof reviewOf>>>): PublicReview => publicReview(review);

/** Whoever booked a time, or had something made, reviews it once it's over; once, as an order's buyer does. */
async function reviewVisit(req: Request, env: Env, ctx: ExecutionContext | undefined, kind: VisitKind, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const found = await findVisit(req, db, kind, codeText, now);
  if (found instanceof Response) return found;
  const { shop, one } = found;
  if (shop.demo) return refuse("demo");
  const read = readReview(await body(req, REVIEW_BODY_MAX));
  if (!read.ok) return refuse(read.error);
  const why = visitShut(one.status);
  if (why) return refuse(why);
  const visit = visitRef(kind, one.code);
  if (!(await sentForReview(db, { visit }, read.review.photos))) return refuse("photo");
  if (!(await addReview(db, { visit, name: one.name && shortName(one.name), goods: one.what }, shop.id, read.review, now))) return refuse("reviewed");
  await tellReviewed(env, ctx, shop.id, now);
  return json(await found.page(), 201);
}
/** A picture for a visit's review, sent before it goes in, as an order's is. */
async function visitPhoto(req: Request, env: Env, kind: VisitKind, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const found = await findVisit(req, db, kind, codeText, now);
  if (found instanceof Response) return found;
  if (found.shop.demo) return refuse("demo");
  const why = visitShut(found.one.status);
  if (why) return refuse(why);
  const visit = visitRef(kind, found.one.code);
  return (await reviewOf(db, { visit })) ? refuse("reviewed") : keepReviewPhoto(req, env, found.shop.id, { visit }, now);
}

/**
 * A picture for the review of an order, sent before it goes in (评价带照片): the order's own four
 * digits, in its buyer's hands and not reviewed yet. Kept as the goods' pictures are (a new one as
 * its shop's), within the site's pictures a day, and ten a day for one order (a few tries at three);
 * noted as this order's, so its review may name it.
 */
async function reviewPhoto(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number, forIssue = false): Promise<Response> {
  const db = env.DB;
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  // (订单有问题: a picture of what went wrong is sent the same way, while a problem may be raised and none has been)
  const why = forIssue ? issueShut(found.order, now) : reviewReady(found.order, now);
  if (why) return refuse(why);
  if (forIssue ? await orderIssue(db, found.order.code) : await reviewOf(db, { order: found.order.code })) return refuse(forIssue ? "issued" : "reviewed");
  if (!forIssue) return keepReviewPhoto(req, env, found.book.shop.id, { order: found.order.code }, now);
  const copies = await copiesOf(req);
  if (!copies) return refuse("photo");
  const id = crypto.randomUUID().replaceAll("-", "");
  const gate = `iphoto:${found.order.code}`;
  if ((await used(db, gate, now)) >= REVIEW_PHOTOS_PER_ORDER || (await used(db, PHOTOS_ALL, now)) >= PHOTOS_PER_DAY) return refuse("limit");
  await bump(db, gate, now);
  await env.PHOTOS.put(issuePhotoKey(id, false), copies.large, { metadata: { type: copies.types[0] } });
  await env.PHOTOS.put(issuePhotoKey(id, true), copies.small, { metadata: { type: copies.types[1] } });
  await noteIssuePhoto(db, found.order.code, id, now);
  await bump(db, PHOTOS_ALL, now);
  return json({ id } satisfies Made, 201);
}
async function keepReviewPhoto(req: Request, env: Env, shopId: string, of: Reviewed, now: number): Promise<Response> {
  const db = env.DB;
  const copies = await copiesOf(req);
  if (!copies) return refuse("photo");
  const id = await photoId(copies.large);
  const gate = `rphoto:${"order" in of ? of.order : of.visit}`;
  if ((await used(db, gate, now)) >= REVIEW_PHOTOS_PER_ORDER || (await used(db, PHOTOS_ALL, now)) >= PHOTOS_PER_DAY) return refuse("limit");
  await bump(db, gate, now);
  if (!(await hasPhoto(db, id))) {
    await env.PHOTOS.put(photoKey(id, false), copies.large, { metadata: { type: copies.types[0] } });
    await env.PHOTOS.put(photoKey(id, true), copies.small, { metadata: { type: copies.types[1] } });
    if (copies.medium) await env.PHOTOS.put(photoKey(id, "m"), copies.medium.bytes, { metadata: { type: copies.medium.type } });
    await keepPhoto(db, id, shopId, copies.large.length + copies.small.length + (copies.medium?.bytes.length ?? 0), now, !!copies.medium);
    await bump(db, PHOTOS_ALL, now);
  }
  await noteReviewPhoto(db, of, id, now);
  return json({ id } satisfies Made, 201);
}

async function issuePicture(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, id: string, small: boolean, now: number): Promise<Response> {
  const db = env.DB;
  if (!PHOTO_RE.test(id) || !ORDER_RE.test(code)) return refuse("notfound");
  if (req.headers.has(TAIL_HEADER)) {
    const found = await findMine(req, env, ctx, code, now);
    if (found instanceof Response) return found;
  } else {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    const order = await orderByCode(db, code);
    const book = order && await loadBook(db, order.offerId);
    if (!book) return refuse("notfound");
    const member = await memberRole(db, book.shop.id, who.email);
    if (!member || !can(member.rights, "handle")) return refuse("forbidden");
  }
  const issue = await orderIssue(db, code);
  if (!issue?.photos.includes(id)) return refuse("notfound");
  return serveIssuePhoto(env, id, small, !(await sentForIssue(db, code, [id])));
}

async function promoPush(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  // (示例店: nobody is told anything about one)
  if (found.book.shop.demo) return refuse("demo");
  const input = await body(req, PUSH_BODY_MAX);
  const sub = readSub(input?.sub, testHostOf(env));
  if (!input || !sub || (input.do !== "on" && input.do !== "off" && input.do !== "check")) return refuse("bad");
  const on = await promoChoice(env.DB, found.book.shop.id, phoneKey(found.order.phone), sub, readLang(input.lang), input.do, now);
  return json({ on } satisfies PushState);
}

/** Pictures one order's review may send in a day: three, and a few more tries. */
const REVIEW_PHOTOS_PER_ORDER = 10;

/**
 * 订单有问题: a buyer says what went wrong with their order (src/engine/issue.ts): in their hands, not
 * longer than two weeks, once an order. The shop's people's phones that asked to be told hear of it;
 * the order's page again, with it.
 */
async function issueMine(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, REVIEW_BODY_MAX);
  if (!input) return refuse("bad");
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  if (found.book.shop.demo) return refuse("demo");
  const why = issueShut(found.order, now);
  if (why) return refuse(why);
  const issue = readIssue(input, found.order);
  if (issue === "bad") return refuse("bad");
  // (its pictures: ones its buyer sent from its order's page first)
  if (!(await sentForIssue(db, found.order.code, issue.photos))) return refuse("photo");
  if (!(await addIssue(db, found.order, found.book.shop.id, issue, now))) return refuse("issued");
  await stepped(db, found.order.code, "issue", null, now, issue.kind);
  await afterwards(ctx, tellIssue(env, found.book, found.order, issue, now));
  return json((await withOwn(db, found.book, found.order, now)) satisfies OrderPage, 201);
}

async function receive(db: D1Database, order: Order, now: number): Promise<Order | ApiErrorCode | null> {
  if (order.status === "cancelled") return "cancelled";
  if (!order.post || order.pickedAt === null) return "bad";
  if (order.receivedAt != null) return order;
  return (await markOrder(db, order, { receivedAt: now }, now)) ? orderByCode(db, order.code) : null;
}

async function receivedMine(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  const got = await receive(env.DB, found.order, now);
  if (!got || typeof got === "string") return refuse(got ?? "busy");
  return json(await withOwn(env.DB, found.book, got, now));
}

/**
 * 我到了: a pickup's buyer is at the pickup point (src/engine/here.ts), with a line on how to find
 * them if they like. The phones of the shop's people that asked to be told ring at once, helpers'
 * too; pressed again within two minutes with the same line, they aren't rung again. The order's page again.
 */
async function hereMine(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, CODE_BODY_MAX);
  if (!input) return refuse("bad");
  // (whoever comes for it, a friend too)
  const found = await findMine(req, env, ctx, code, now, true);
  if (found instanceof Response) return found;
  const why = hereShut(found.order);
  if (why) return refuse(why);
  const note = cleanLine(input.note ?? "", HERE_NOTE_MAX) ?? "";
  const rings = hereRings(found.order, note, now);
  if (rings && !(await markHere(db, found.order.code, note, now))) return refuse("busy");
  const fresh = await reread(db, found.order);
  if (!fresh) return refuse("notfound");
  if (rings) {
    await stepped(db, fresh.order.code, "here", null, now, note);
    await afterwards(ctx, tellHere(env, fresh.book, fresh.order, now));
  }
  return json((await withOwn(db, fresh.book, fresh.order, now, found.hidden)) satisfies OrderPage);
}

/** 我到了: the phones of a shop's people that asked to be told ring, helpers' too (handing over is theirs as well). */
async function tellHere(env: Env, book: OfferBook, order: Order, now: number): Promise<void> {
  if (book.shop.demo) return;
  const subs = await subsOf(env.DB, "merchant", await membersOf(env.DB, book.shop.id, MEMBERS_PUSHED, true));
  await sendPushes(env, subs.map((sub) => ({ sub, message: hereMessage(sub.lang, book, order) })), now, true);
}

/** 订单有问题: the phones of a shop's people that asked to be told hear of a problem. */
async function tellIssue(env: Env, book: OfferBook, order: Order, issue: Pick<Issue, "kind" | "words">, now: number): Promise<void> {
  if (book.shop.demo) return;
  const subs = await subsOf(env.DB, "merchant", await membersOf(env.DB, book.shop.id, MEMBERS_PUSHED));
  await sendPushes(env, subs.map((sub) => ({ sub, message: issueMessage(sub.lang, book, order, issue) })), now);
}

/**
 * 订单有问题: its shop's people answer an order's problem: words, what they gave back (a note: no
 * more than the order came to), settled or not; as often as they like. The buyer's phones that
 * asked to be told of the order hear of it. The problem as it stands.
 */
async function answerIssueOf(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, REVIEW_BODY_MAX);
  if (!input) return refuse("bad");
  const code = tidyOrderCode(codeText);
  const order = ORDER_RE.test(code) ? await orderByCode(db, code) : null;
  const book = order && (await loadBook(db, order.offerId));
  // Keep order codes private outside the shop.
  if (book && !(await may(db, who, book.shop.id, "cancel"))) return refuse((await isMember(db, book.shop.id, who.email)) ? "forbidden" : "notfound");
  const was = order && book ? await orderIssue(db, code) : null;
  if (!order || !book || !was) return refuse("notfound");
  // (what it gave back: no more than the order came to before anything was)
  const answer = readIssueAnswer(input, grossOf(order));
  if (answer === "bad") return refuse("bad");
  if (!(await answerIssue(db, order, answer, now))) return refuse("busy");
  // (订单动态: an answer that says something new, and the problem settled)
  if (answer.reply !== was.reply || answer.refund !== was.refund || (was.closed && !answer.closed)) await stepped(db, code, "answered", nameOf(who), now, answer.refund === null ? "" : String(answer.refund));
  if (answer.closed && !was.closed) await stepped(db, code, "settled", nameOf(who), now);
  const fresh = await orderIssue(db, code);
  if (!fresh) return refuse("notfound");
  await afterwards(ctx, tellIssueAnswer(env, book, order, fresh, now));
  return json(fresh satisfies Issue);
}

async function tellIssueAnswer(env: Env, book: OfferBook, order: Order, issue: Issue, now: number): Promise<void> {
  const subs = await subsOf(env.DB, "order", [order.code]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: issueAnswerMessage(sub.lang, book, order, issue) })), now);
}

// ---------- 订单留言 (T144): what a buyer and the shop write to each other on an order (src/engine/talk.ts, src/server/talks.ts) ----------

const talkFor = async (db: D1Database, order: Order, side: TalkSide, now: number): Promise<TalkPage> => ({ ...(await talkPageOf(db, order.code, side)), open: talkOpen(order, now), now });
/** What's written on their order, to its buyer: what the shop wrote is seen by that. */
async function seeTalk(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  const page = await talkFor(db, found.order, "buyer", now);
  await sawTalk(db, found.order.code, "buyer", now);
  return json(page satisfies TalkPage);
}
/** The other of the two is told of a message where there's nothing they haven't read, or it's been a while since the last of it. */
const TALK_AGAIN = 5 * 60_000;
const worthTelling = (was: TalkState | null, now: number): boolean => !was?.fresh || now - (was.last?.at ?? 0) > TALK_AGAIN;
/** A message from an order's buyer. An example shop answers it by itself. */
async function writeTalk(req: Request, env: Env, ctx: ExecutionContext | undefined, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const note = readTalk(await body(req, REVIEW_BODY_MAX), "buyer");
  if (!note) return refuse("bad");
  const found = await findMine(req, env, ctx, codeText, now);
  if (found instanceof Response) return found;
  const { book, order } = found;
  if (!talkOpen(order, now)) return refuse("closed");
  if (note.photos && !(await unsentPictures(db, order.code, "buyer", note.photos))) return refuse("photo");
  if ((await bump(db, `talk:${order.code}`, now)) > TALK_A_DAY) return refuse("limit");
  const was = await talkOf(db, order.code, "shop");
  if (!(await addTalk(db, order, book.shop.id, "buyer", note, now))) return refuse("limit");
  const page = await talkFor(db, order, "buyer", now);
  if (book.shop.demo) await afterwards(ctx, addTalk(db, order, book.shop.id, "shop", { ready: "demo", words: "" }, now + 1).then(() => undefined));
  else if (worthTelling(was, now)) await afterwards(ctx, tellTalk(env, book, order, note, now));
  return json(page satisfies TalkPage, 201);
}
/** An order for whoever at its shop works its orders (one that isn't theirs is answered as none at all is). */
async function talkOrder(db: D1Database, who: Who, codeText: string): Promise<{ book: OfferBook; order: Order } | Response> {
  const code = tidyOrderCode(codeText);
  const order = ORDER_RE.test(code) ? await orderByCode(db, code) : null;
  const book = order && (await loadBook(db, order.offerId));
  const member = book && (await roleAt(db, who, book.shop.id));
  if (!order || !book || !member) return refuse("notfound");
  return can(member.rights, "handle") ? { book, order } : refuse("forbidden");
}
async function shopTalk(db: D1Database, who: Who, codeText: string, now: number): Promise<Response> {
  const found = await talkOrder(db, who, codeText);
  if (found instanceof Response) return found;
  const { order } = found;
  const [page, subs] = await Promise.all([talkFor(db, order, "shop", now), subsOf(db, "order", [order.code])]);
  // (示例店的商家后台: what a visitor wrote in their own words is nobody else's to read)
  if (who.look) return json({ ...page, notes: page.notes.map((note): TalkNote => (order.sample || note.byShop || note.ready ? note : { id: note.id, ...hushed(note), hid: true })) } satisfies TalkPage);
  await sawTalk(db, order.code, "shop", now);
  return json({ ...page, hears: subs.length > 0 } satisfies TalkPage);
}
async function writeShopTalk(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const note = readTalk(await body(req, REVIEW_BODY_MAX), "shop");
  if (!note) return refuse("bad");
  const found = await talkOrder(db, who, codeText);
  if (found instanceof Response) return found;
  const { book, order } = found;
  if (!talkOpen(order, now)) return refuse("closed");
  if (note.photos && !(await unsentPictures(db, order.code, "shop", note.photos))) return refuse("photo");
  if ((await bump(db, `talk:shop:${order.code}`, now)) > TALK_A_DAY) return refuse("limit");
  const [was, subs] = await Promise.all([talkOf(db, order.code, "buyer"), subsOf(db, "order", [order.code])]);
  if (!(await addTalk(db, order, book.shop.id, "shop", note, now))) return refuse("limit");
  if (worthTelling(was, now) && subs.length) await afterwards(ctx, sendPushes(env, subs.map((sub) => ({ sub, message: talkMessage("buyer", sub.lang, book, order, note) })), now).then(() => undefined));
  return json({ ...(await talkFor(db, order, "shop", now)), hears: subs.length > 0 } satisfies TalkPage, 201);
}
/** A picture for a message on an order (T162), kept before it's sent, for the two of them alone. */
async function keepTalkPicture(req: Request, env: Env, order: Order, demo: boolean, side: TalkSide, now: number): Promise<Response> {
  const db = env.DB;
  if (!talkOpen(order, now)) return refuse("closed");
  const copies = await copiesOf(req);
  if (!copies) return refuse("photo");
  const gate = `tphoto:${side}:${order.code}`;
  if ((await used(db, gate, now)) >= TALK_PICTURES_A_DAY || (await used(db, PHOTOS_ALL, now)) >= PHOTOS_PER_DAY) return refuse("limit");
  await bump(db, gate, now);
  const id = crypto.randomUUID().replaceAll("-", "");
  const expirationTtl = demo ? DEMO_PHOTO_KEPT : TALK_PICTURE_KEPT;
  await env.PHOTOS.put(talkPhotoKey(id, false), copies.large, { metadata: { type: copies.types[0] }, expirationTtl });
  await env.PHOTOS.put(talkPhotoKey(id, true), copies.small, { metadata: { type: copies.types[1] }, expirationTtl });
  await keepPicture(db, order.code, id, side, now);
  await bump(db, PHOTOS_ALL, now);
  return json({ id } satisfies Made, 201);
}
async function talkPhoto(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  if ((await bump(env.DB, `tphotos:${await networkOf(req)}`, now)) > TALK_PICTURES_PER_NETWORK) return refuse("limit");
  return keepTalkPicture(req, env, found.order, !!found.book.shop.demo, "buyer", now);
}
async function shopTalkPhoto(req: Request, env: Env, who: Who, code: string, now: number): Promise<Response> {
  const found = await talkOrder(env.DB, who, code);
  return found instanceof Response ? found : keepTalkPicture(req, env, found.order, !!found.book.shop.demo, "shop", now);
}
/** One of them, to its buyer (their last four), or to whoever works the shop's orders (a visitor to an example shop's back office reads only what's under /my: signedIn). */
async function talkPicture(req: Request, env: Env, ctx: ExecutionContext | undefined, codeText: string, id: string, small: boolean, now: number): Promise<Response> {
  if (!PHOTO_RE.test(id)) return refuse("notfound");
  const buyer = req.headers.has(TAIL_HEADER);
  let found: { order: Order } | Response;
  if (buyer) found = await findMine(req, env, ctx, codeText, now);
  else {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    found = await talkOrder(env.DB, who, codeText);
  }
  if (found instanceof Response) return found;
  return (await hasPicture(env.DB, found.order.code, id, buyer ? "buyer" : "shop")) ? servePrivate(env, talkPhotoKey(id, small)) : refuse("notfound");
}
/** The phones of a shop's people that asked to be told hear that a buyer wrote. */
async function tellTalk(env: Env, book: OfferBook, order: Order, note: Parameters<typeof talkMessage>[4], now: number): Promise<void> {
  const subs = await subsOf(env.DB, "merchant", await membersOf(env.DB, book.shop.id, MEMBERS_PUSHED, true));
  await sendPushes(env, subs.map((sub) => ({ sub, message: talkMessage("shop", sub.lang, book, order, note) })), now);
}

/** All of a shop's reviews, for its people to answer. */
async function myReviews(db: D1Database, who: Who, slug: string): Promise<Response> {
  const here = await atShop(db, who, slug, "talk");
  if (here instanceof Response) return here;
  const { shop } = here;
  // (seen here by its people is as good as told by mail; the site's owner only looking isn't)
  const theirs = who.owner ? isMember(db, shop.id, who.email) : Promise.resolve(!who.look);
  const [reviews] = await Promise.all([allReviews(db, shop.id), theirs.then((yes) => (yes ? markReviewsNoticed(db, shop.id, Date.now()) : undefined))]);
  return json({ reviews });
}

/** Answer a review (its shop's people, the site's owner); take one down (the site's owner). */
async function answerOne(req: Request, db: D1Database, who: Who, code: string, now: number): Promise<Response> {
  const input = await body(req, REVIEW_BODY_MAX);
  if (!input) return refuse("bad");
  const review = ORDER_RE.test(code) ? await reviewOf(db, { order: code }) : REVIEW_REF_RE.test(code) ? await reviewOf(db, { ref: code }) : null;
  // (a review that isn't theirs and no review at all are answered alike)
  if (!review) return refuse("notfound");
  if (!(await may(db, who, review.shopId, "talk"))) return refuse((await isMember(db, review.shopId, who.email)) ? "forbidden" : "notfound");
  if ("hidden" in input) {
    if (!who.owner) return refuse("forbidden");
    if (typeof input.hidden !== "boolean") return refuse("bad");
    await hideReview(db, review.ref, input.hidden);
  }
  if ("reply" in input) {
    if (typeof input.reply !== "string") return refuse("bad");
    await answerReview(db, review.ref, cleanLines(input.reply, REPLY_MAX), now);
  }
  const fresh = await reviewOf(db, { ref: review.ref });
  return fresh ? json(((({ shopId: _shop, ...one }) => one)(fresh)) satisfies MyReview) : refuse("notfound");
}

async function changeOrder(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const db = env.DB;
  // Up to 60 named lines and their discounts. Keep the original limit on the rest.
  const input = await body(req, ORDER_BODY_MAX * 6);
  if (Array.isArray(input?.lines) && input.lines.length > LINES_MAX) return refuse("lines");
  if (input && JSON.stringify({ ...input, quote: undefined }).length > ORDER_BODY_MAX) return refuse("bad");
  if (!input) return refuse("bad");
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  let at: { book: OfferBook; order: Order } | null = found;
  for (let tries = 0; at && tries < 2; tries++) {
    const { book, order } = at;
    const why = shut(book, order, now);
    if (why) return refuse(why);
    // (送礼物, T158: when and where are whose it is to say; its giver may still call it off)
    if (order.to?.took) return refuse("forbidden");
    // (集点卡 and 店铺券: the order itself shows this phone holds one of the number's orders; a coupon it has stays its own)
    const typedNow = typedCode(input.code);
    const gift = typedNow === GIFT_CODE ? (typeof input.gift === "string" && GIFT_ID_RE.test(input.gift) ? input.gift : (order.giftId ?? null)) : null;
    const limits = orderLimits(book.offer.kind, order.createdAt);
    const { had } = await before(db, order.offerId, limits, phoneKey(order.phone), order.code, typedNow, order.code, gift ? { id: gift, now } : null, book.items.some(perDay), now);
    // taken again, against the group buy as it would stand without this order; the phone number stays
    const taken = takeOrder({ ...input, phone: order.phone }, without(book, order), now, { ...had, previous: order });
    if (!taken.ok) return refused(taken);
    // Cached checkouts omit quote. An explicit null or incomplete quote still needs confirmation.
    if (Object.hasOwn(input, "quote")) {
      const newQuote = quoteOf(taken);
      if (!sameQuote(input.quote, newQuote)) return json({ error: "quote", oldQuote: input.quote, newQuote }, 409);
    }
    if (await replaceOrder(db, order, taken, limits, now, book.offer.slots?.cap ?? 0, taken.dealCode === GIFT_CODE ? gift : null, book)) {
      const fresh = await orderByCode(db, order.code);
      if (fresh) {
        await stepped(db, fresh.code, "changed", null, now);
        return json((await withOwn(db, book, fresh, now)) satisfies OrderPage);
      }
    }
    at = await reread(db, order);
  }
  return at ? refuse("busy") : refuse("notfound");
}

async function cancelMine(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const found = await findMine(req, env, ctx, code, now);
  if (found instanceof Response) return found;
  let at: { book: OfferBook; order: Order } | null = found;
  for (let tries = 0; at && tries < 2; tries++) {
    const { book, order } = at;
    if (order.status === "cancelled") return json((await withOwn(db, book, order, now)) satisfies OrderPage);
    const why = shut(book, order, now);
    // (有一样没货了, T198: one its shop changed may be called off after its list has closed, too)
    if (why && !(why === "closed" && order.short)) return refuse(why);
    const done = await cancelOrder(db, order, now);
    at = await reread(db, order);
    if (done && at) {
      await stepped(db, order.code, "cancelled", null, now);
      return json((await withOwn(db, at.book, at.order, now)) satisfies OrderPage);
    }
  }
  return at ? refuse("busy") : refuse("notfound");
}

// ---------- 手机推送 (src/server/push.ts) ----------

/** A buyer's phone asks to be told of their order's moves, or not any more: opened with its four digits, as the order is. */
async function orderPush(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, now: number): Promise<Response> {
  const found = await findMine(req, env, ctx, code, now, true);
  return found instanceof Response ? found : found.book.shop.demo ? refuse("demo") : pushSwitch(req, env, "order", found.order.code, now);
}

/** On or off, for one phone: its subscription, as its browser gave it, and the language it's told in. */
async function pushSwitch(req: Request, env: Env, kind: PushKind, ref: string, now: number): Promise<Response> {
  const input = await body(req, PUSH_BODY_MAX);
  const sub = readSub(input?.sub, testHostOf(env));
  if (!input || (input.do !== "on" && input.do !== "off") || !sub) return refuse("bad");
  if (input.do === "on") await keepSub(env.DB, kind, ref, sub, readLang(input.lang), now, kind === "merchant" && typeof input.morning === "boolean" ? input.morning : undefined);
  else await dropSub(env.DB, kind, ref, sub.endpoint);
  return json({ on: input.do === "on" } satisfies PushState);
}

/**
 * 开团提醒我: a phone asks to be told when a group buy put up ahead opens, or not any more. One that
 * isn't waiting to open (it has opened, or closed) keeps nothing, and says so as off; nor one that
 * as many phones as a group buy takes have asked about already.
 */
async function opensPush(req: Request, env: Env, offerId: string, now: number): Promise<Response> {
  const input = await body(req, PUSH_BODY_MAX);
  const sub = readSub(input?.sub, testHostOf(env));
  if (!input || (input.do !== "on" && input.do !== "off") || !sub) return refuse("bad");
  const book = await publicBook(env.DB, offerId);
  if (!book) return refuse("notfound");
  // (…or one that has closed, whose next comes by itself, T154: this phone goes over to that one, src/server/rolls.ts)
  const waits = stateOf(book, now) === "soon" || (await nextOf(env.DB, book, now))?.id === null;
  const on = input.do === "on" && waits && (await remindersOf(env.DB, offerId)) < OPENS_PER_OFFER;
  if (on) await keepOpenSub(env.DB, offerId, sub, readLang(input.lang), now);
  else await dropSub(env.DB, "offer", offerId, sub.endpoint);
  return json({ on } satisfies PushState);
}

/** Asks to hear that a good is back, from one network in a day: all of them, and for one good (past that it's thanked, and not counted again). */
const WAITS_PER_NETWORK = 100;
const WAITS_PER_GOOD = 20;
const WAIT_RE = /^[0-9a-z]{20,40}$/;

/** 到货告诉我 (T126): a phone waits for a good that's sold out, or no more, or asks whether it still does (told, or back meanwhile: no). */
async function waitFor(req: Request, env: Env, offerId: string, itemId: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, PUSH_BODY_MAX);
  if (!input || (input.do !== "on" && input.do !== "off" && input.do !== "check")) return refuse("bad");
  if (input.do !== "on") {
    if (typeof input.token !== "string" || !WAIT_RE.test(input.token)) return refuse("bad");
    if (input.do === "check") return json({ on: await stillWaits(db, itemId, input.token) } satisfies WaitState);
    await dropWait(db, itemId, input.token);
    return json({ on: false } satisfies WaitState);
  }
  const sub = input.sub === undefined || input.sub === null ? null : readSub(input.sub, testHostOf(env));
  if (input.sub && !sub) return refuse("bad");
  // (noted already: where it can be told, now that its phone has said yes)
  if (input.token !== undefined) {
    if (typeof input.token !== "string" || !WAIT_RE.test(input.token) || !sub) return refuse("bad");
    return json({ on: await wireWait(db, itemId, input.token, sub, readLang(input.lang)), token: input.token } satisfies WaitState);
  }
  const stands = await goodStands(db, offerId, itemId, now);
  if (stands === "none") return refuse("notfound");
  if (stands === "shut") return refuse("closed");
  if (stands === "here") return json({ on: false, here: true } satisfies WaitState);
  const token = makeCode(rand, 24, true);
  if (stands === "example") return json({ on: true, token, demo: true } satisfies WaitState);
  const network = await networkOf(req);
  if ((await bump(db, `wait:${network}`, now)) > WAITS_PER_NETWORK) return refuse("limit");
  if ((await bump(db, `wait:${itemId}:${network}`, now)) <= WAITS_PER_GOOD) await addWait(db, itemId, token, sub, readLang(input.lang), now);
  return json({ on: true, token } satisfies WaitState, 201);
}

/** Asks to hear of a freed place, from one network in a day; what a phone waits for at once (as many as it keeps); and told in one go when somebody calls off. */
const SEATS_PER_NETWORK = 60;
const SEATS_PER_PHONE = 12;
const SEATS_AT_ONCE = 10;
/** The shops the timer looks at for those who wait, each run. */
const SEAT_SHOPS_PER_RUN = 4;

/** 有位告诉我 (T128): a phone waits for a time that's full, or no more. */
async function seatFor(req: Request, env: Env, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, PUSH_BODY_MAX);
  if (!input || (input.do !== "on" && input.do !== "off")) return refuse("bad");
  const tokens = Array.isArray(input.tokens) ? (input.tokens as unknown[]) : [];
  if (input.do === "off") {
    if (!tokens.length || tokens.length > SEATS_PER_PHONE || !tokens.every((one): one is string => typeof one === "string" && WAIT_RE.test(one))) return refuse("bad");
    await dropSeats(db, tokens);
    return json({ on: false } satisfies WaitState);
  }
  const sub = input.sub === undefined || input.sub === null ? null : readSub(input.sub, testHostOf(env));
  if (input.sub && !sub) return refuse("bad");
  // (noted already: where it can be told, now that its phone has said yes)
  if (input.token !== undefined) {
    if (typeof input.token !== "string" || !WAIT_RE.test(input.token) || !sub) return refuse("bad");
    return json({ on: await wireSeat(db, input.token, sub, readLang(input.lang)), token: input.token } satisfies WaitState);
  }
  const found = await bookable(db, slug);
  if (found instanceof Response) return found;
  const { shop, plan } = found;
  const wanted = readSeatWanted(input, plan, now);
  if (!wanted) return refuse("time");
  if (seatsFree(plan, wanted, await takenAhead(db, shop, plan, now), now)) return json({ on: false, here: true } satisfies WaitState);
  const token = makeCode(rand, 24, true);
  if (shop.demo) return json({ on: true, token, demo: true } satisfies WaitState);
  if ((await bump(db, `seat:${await networkOf(req)}`, now)) > SEATS_PER_NETWORK) return refuse("limit");
  await addSeat(db, shop.id, token, wanted, seatUntil(plan, wanted, now), sub, readLang(input.lang), now);
  return json({ on: true, token } satisfies WaitState, 201);
}
/** …and how the times it waits for stand, for 我的. */
async function seeSeats(req: Request, db: D1Database, now: number): Promise<Response> {
  const input = await body(req, PUSH_BODY_MAX);
  const tokens = Array.isArray(input?.tokens) ? (input.tokens as unknown[]) : null;
  if (!tokens || tokens.length > SEATS_PER_PHONE || !tokens.every((one): one is string => typeof one === "string" && WAIT_RE.test(one))) return refuse("bad");
  const rows = new Map((await seatsByToken(db, tokens)).map((row) => [row.token, row]));
  const shops = new Map(
    await Promise.all(
      [...new Set([...rows.values()].map((row) => row.shopId))].map(async (id): Promise<[string, ((row: SeatRow) => number | null) | null]> => {
        const [shop, plan] = await Promise.all([shopById(db, id), planOf(db, id)]);
        if (!shop || shop.status !== "live" || !plan) return [id, null];
        const held = await takenAhead(db, shop, plan, now);
        return [id, (row) => seatsFree(plan, row, held, now)];
      }),
    ),
  );
  return json({
    seats: tokens.map((token) => {
      const row = rows.get(token);
      const free = row ? (shops.get(row.shopId)?.(row) ?? null) : null;
      return free === null ? null : free > 0 ? "free" : "full";
    }),
  } satisfies SeatsPage);
}

/**
 * A place freed up: the phones that wait for a time it's in are told, the first to ask first (src/engine/seats.ts), `most`
 * in all; at one shop (somebody called off there just now), or at a few that are waited at (the timer). A time that's full
 * again since they were told, they wait for again. Returns how many were told.
 */
async function tellSeats(env: Env, now: number, most: number, shopId?: string): Promise<number> {
  const db = env.DB;
  const sends: Parameters<typeof sendPushes>[1][number][] = [];
  for (const id of shopId ? [shopId] : await shopsWaitedAt(db, now, SEAT_SHOPS_PER_RUN)) {
    const waiting = await seatsAt(db, id, now);
    if (!waiting.length) continue;
    const [shop, plan] = await Promise.all([shopById(db, id), planOf(db, id)]);
    if (!shop || shop.status !== "live" || !plan) continue;
    const held = await takenAhead(db, shop, plan, now);
    const [told, again]: string[][] = [[], []];
    const alike = new Map<string, SeatRow[]>();
    for (const row of waiting) alike.set(`${row.kind} ${row.day} ${row.at} ${row.minutes}`, [...(alike.get(`${row.kind} ${row.day} ${row.at} ${row.minutes}`) ?? []), row]);
    for (const rows of alike.values()) {
      const free = seatsFree(plan, rows[0], held, now) ?? 0;
      if (!free) again.push(...rows.filter((row) => row.toldAt !== null).map((row) => row.token));
      else if (seatHour(now, rows[0].until))
        for (const { token, sub, lang, ...wanted } of seatsToTell(rows.filter((row) => row.sub), free, now)) {
          // (one word a phone a go: it may wait for more than one of an evening's times)
          const heard = sends.some((send) => send.sub.endpoint === sub!.endpoint);
          if (!heard && sends.length >= most) break;
          told.push(token);
          if (!heard) sends.push({ sub: { ...sub!, lang, ref: token }, message: seatMessage(lang, shop, plan.kinds.find((kind) => kind.id === wanted.kind)!.name, wanted) });
        }
    }
    // (marked first: a run cut short tells no one twice)
    await markSeats(db, told, again, now);
  }
  await sendPushes(env, sends, now, true);
  return sends.length;
}
/** …at once, after what may have freed one. */
const seatsFreed = (env: Env, ctx: ExecutionContext | undefined, shop: Pick<Shop, "id" | "demo">, now: number): Promise<void> =>
  shop.demo ? Promise.resolve() : afterwards(ctx, tellSeats(env, now, SEATS_AT_ONCE, shop.id).then(() => undefined));

/** What a merchant wrote, for something the server itself says in a reader's language (a calendar's event, T103): these texts looked up, each said by what it gives. */
async function sayer(db: D1Database, lang: "zh" | "en", slug: string, texts: string[]): Promise<(text: string) => string> {
  const words = new Map(Object.entries((await wordsOn(db, { slug, texts }).catch(() => null)) ?? {}));
  return (text) => inLang(text, lang, words);
}

/** 加到日历: a group buy's opening as a calendar file (src/engine/opens.ts opensIcs), while it's still to open. */
async function opensCalendar(db: D1Database, url: URL, offerId: string, now: number): Promise<Response> {
  const book = await publicBook(db, offerId);
  const opensAt = book && stateOf(book, now) === "soon" ? opensAhead(book.offer, now) : null;
  if (!book || opensAt === null) return refuse("notfound");
  const lang = readLang(url.searchParams.get("lang"));
  const say = await sayer(db, lang, book.shop.slug, [book.offer.title, book.shop.name]);
  const event = { id: offerId, title: say(book.offer.title), shop: say(book.shop.name), opensAt, closesAt: book.offer.closesAt, url: `https://changle.ca${BASE}/t/${offerId}` };
  return new Response(opensIcs(event, lang, now), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": `inline; filename="opens-${offerId}.ics"`, "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" },
  });
}

/**
 * 收藏提醒: a phone asks to be told of the goods it kept (all at once from 我的, or one as it's kept),
 * or not any more. Each is taken as it stands now, the baseline for what's news; one not public is left out.
 */
async function goodsPush(req: Request, env: Env, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, PUSH_BODY_MAX + LOOK_MAX * 60);
  const sub = readSub(input?.sub, testHostOf(env));
  const asked = Array.isArray(input?.goods) ? (input.goods as unknown[]) : null;
  if (!input || (input.do !== "on" && input.do !== "off") || !sub || !asked || asked.length > LOOK_MAX) return refuse("bad");
  const wanted: { offerId: string; itemId: string }[] = [];
  for (const one of asked) {
    const raw = one && typeof one === "object" ? (one as Record<string, unknown>) : {};
    if (typeof raw.offerId !== "string" || !OFFER_RE.test(raw.offerId) || typeof raw.itemId !== "string" || !ITEM_RE.test(raw.itemId)) return refuse("bad");
    wanted.push({ offerId: raw.offerId, itemId: raw.itemId });
  }
  if (input.do === "off") {
    for (const { offerId, itemId } of wanted) await dropSub(db, "good", `${offerId}:${itemId}`, sub.endpoint);
    return json({ on: false, goods: wanted.length } satisfies PushState);
  }
  const looked = await lookGoods(db, wanted, now);
  const lang = readLang(input.lang);
  for (const good of looked.values()) await keepGoodSub(db, `${good.offerId}:${good.itemId}`, sub, lang, good.price, good.left, now);
  return json({ on: true, goods: looked.size } satisfies PushState);
}

/** A phone asks to be told of what's new at the shops it kept (上新提醒), or not any more: the live ones, from now on. */
async function shopsPush(req: Request, env: Env, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, PUSH_BODY_MAX + NEWS_SHOPS_MAX * 60);
  const sub = readSub(input?.sub, testHostOf(env));
  const asked = Array.isArray(input?.shops) ? (input.shops as unknown[]) : null;
  if (!input || (input.do !== "on" && input.do !== "off") || !sub || !asked || asked.length > NEWS_SHOPS_MAX || !asked.every((slug): slug is string => typeof slug === "string" && SLUG_RE.test(slug))) return refuse("bad");
  const slugs = [...new Set(asked)];
  if (input.do === "off") {
    for (const slug of slugs) await dropSub(db, "shop", slug, sub.endpoint);
    return json({ on: false, shops: slugs.length } satisfies PushState);
  }
  const live = slugs.length ? (await db.prepare(`SELECT slug FROM shops WHERE slug IN (${slugs.map(() => "?").join(", ")}) AND status = 'live'`).bind(...slugs).all<{ slug: string }>()).results.map((row) => row.slug) : [];
  const lang = readLang(input.lang);
  // (in the order asked, the last kept first: so the first kept are the ones let go past the limit)
  for (const slug of slugs.filter((one) => live.includes(one)).reverse()) await keepShopSub(db, slug, sub, lang, now);
  return json({ on: true, shops: live.length } satisfies PushState);
}

/** A phone asks to be told of all its orders at once (我的), or not any more: each with its four digits, as 我的 reads them; the ones that don't hold are left out and counted. */
async function minePush(req: Request, env: Env, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, PUSH_BODY_MAX + MINE_MAX * 60);
  const sub = readSub(input?.sub, testHostOf(env));
  const asked = Array.isArray(input?.orders) ? (input.orders as unknown[]) : null;
  if (!input || (input.do !== "on" && input.do !== "off") || !sub || !asked || asked.length > MINE_MAX) return refuse("bad");
  const held = await ordersHeld(req, db, asked, now);
  if (held instanceof Response) return held;
  const lang = readLang(input.lang);
  for (const { code } of held) {
    if (input.do === "on") await keepSub(db, "order", code, sub, lang, now);
    else await dropSub(db, "order", code, sub.endpoint);
  }
  return json({ on: input.do === "on", orders: held.length } satisfies PushState);
}

/** A new order: the phones of the shop's people that asked hear of it at once, each with a pass to confirm it from there. */
async function tellMerchants(env: Env, book: OfferBook, order: Order, now: number, first: boolean): Promise<void> {
  // (店员账号: its helpers hear of a new order too, after the ones that run it)
  const subs = await subsOf(env.DB, "merchant", await membersOf(env.DB, book.shop.id, MEMBERS_PUSHED, true));
  if (!subs.length) return;
  const keys = await pushKeys(env.DB, now);
  // Check once per account, even when it has several subscribed phones.
  const rights = new Map<string, boolean>();
  await Promise.all([...new Set(subs.map(sub => sub.ref))].map(async email => {
    const member = await memberRole(env.DB, book.shop.id, email);
    rights.set(email, !!member && can(member.rights, "handle"));
  }));
  const sends = await Promise.all(subs.map(async sub => {
    const message = newOrderMessage(sub.lang, book, order, first);
    if (rights.get(sub.ref)) {
      message.a = [{ action: "confirm", title: sub.lang === "zh" ? "确认订单" : "Confirm" }];
      message.k = await actPass(keys, { code: order.code, email: sub.ref, lang: sub.lang }, now);
    }
    return { sub, message };
  }));
  await sendPushes(env, sends, now, true);
}

/**
 * 确认订单, pressed on a new order's notification: the pass it carried says which order and whose
 * phone (still one of the shop's people); the order is confirmed as from its page (its buyer's
 * phones told), and the notification says so, or why not: already confirmed, or cancelled.
 */
async function pushAct(req: Request, env: Env, ctx: ExecutionContext | undefined, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, PUSH_BODY_MAX);
  const act = input?.do === "confirm" ? await readActPass(await pushKeys(db, now), input.pass, now) : null;
  if (!act) return refuse("bad");
  const order = await orderByCode(db, act.code);
  const book = order && (await loadBook(db, order.offerId));
  if (!order || !book) return refuse("notfound");
  const member = await memberRole(db, book.shop.id, act.email);
  if (!member) return refuse("notfound");
  if (!can(member.rights, "handle")) return refuse("forbidden");
  const said = (outcome: Parameters<typeof actedMessage>[0], latest: Order) => json(actedMessage(outcome, act.lang, book, latest) satisfies PushActed);
  if (order.status === "cancelled") return said("cancelled", order);
  if (order.status === "confirmed") return said("already", order);
  if (!(await markOrder(db, order, { status: "confirmed" }, now))) {
    // (it moved meanwhile: as it is now)
    const latest = await orderByCode(db, act.code);
    return latest ? said(latest.status === "cancelled" ? "cancelled" : "already", latest) : refuse("notfound");
  }
  const fresh = (await orderByCode(db, act.code)) ?? order;
  await stepped(db, act.code, "confirmed", act.email, now);
  await noteWaits(db, ctx, book.shop, [waitedFor(order, now)]);
  await afterwards(ctx, tellBuyer(env, book, fresh, "confirmed", now));
  return said("confirmed", fresh);
}

/** An order moved: the phones that asked to be told of it are. */
async function tellBuyer(env: Env, book: OfferBook, order: Order, event: OrderEvent, now: number): Promise<void> {
  const subs = await subsOf(env.DB, "order", [order.code]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: orderMessage(event, sub.lang, book, order) })), now);
}

/** 拼单: a friend ordered from an order's link: the phones that asked to be told of that order are. */
async function tellInviter(env: Env, book: OfferBook, code: string, friend: Order, now: number): Promise<void> {
  const subs = await subsOf(env.DB, "order", [code]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: joinMessage(sub.lang, book, code, shortName(friend.name)) })), now);
}

// ---------- merchants ----------

async function signedIn(req: Request, env: Env, ctx: ExecutionContext | undefined, now: number): Promise<Who | Response> {
  const token = tokenOf(req);
  if (!token) return refuse("signin");
  // 示例店的商家后台 (T72): a visitor looks at an example shop's back office, its pages only, and changes nothing
  const slug = lookSlug(token);
  if (slug) {
    if (req.method !== "GET" || !new URL(req.url).pathname.startsWith(`${BASE}/api/my`)) return refuse("demo");
    const shop = await shopBySlug(env.DB, slug);
    if (!shop?.demo || shop.status !== "live") return refuse("signin");
    return { id: "look", email: "", name: "", owner: false, look: shop.id };
  }
  const network = `signin:${await networkOf(req)}`;
  const asked = await whoIs(token, env, ctx, async () => (await used(env.DB, network, now)) < SIGNINS_PER_NETWORK);
  if (asked.ok) {
    // (its shops are its own, whatever its email is or was: src/server/whose.ts)
    await settleAccount(env.DB, asked.who, now);
    return asked.who;
  }
  if (asked.error === "signin") await bump(env.DB, network, now);
  return refuse(asked.error);
}

/** 示例店 (T72): whether an order comes from the shop's own people (the site's owner too), signed in on this phone. Never refuses: nobody signed in is a visitor. */
async function ownPeople(req: Request, env: Env, ctx: ExecutionContext | undefined, shopId: string, now: number): Promise<boolean> {
  const token = tokenOf(req);
  if (!token || lookSlug(token)) return false;
  const network = `signin:${await networkOf(req)}`;
  const asked = await whoIs(token, env, ctx, async () => (await used(env.DB, network, now)) < SIGNINS_PER_NETWORK);
  if (!asked.ok) return false;
  if (asked.who.owner) return true;
  return (await memberRole(env.DB, shopId, asked.who.email))?.role === "full";
}

/** 示例店的商家后台 (T72): what a visitor may see there, everything a shop's helper can but its people and its customers' details. */
const LOOK_RIGHTS: readonly Right[] = RIGHTS.filter((right) => right !== "people" && right !== "customers");

const roleAt = async (db: D1Database, who: Who, shopId: string) =>
  who.look ? (who.look === shopId ? { role: "helper" as const, rights: LOOK_RIGHTS } : null)
  : who.owner ? { role: "full" as const, rights: RIGHTS } : memberRole(db, shopId, who.email);

async function may(db: D1Database, who: Who, shopId: string, right: Right): Promise<boolean> {
  const member = await roleAt(db, who, shopId);
  return !!member && can(member.rights, right);
}
/** A shop by its address, for an account that has one of these rights there, with what else it may do; or why not. (Both asked for at once, T125.) */
async function atShop(db: D1Database, who: Who, slug: string, ...any: Right[]): Promise<{ shop: Shop; member: Member } | Response> {
  const [shop, helping] = await Promise.all([shopBySlug(db, slug), who.look || who.owner ? null : memberBySlug(db, slug, who.email)]);
  if (!shop) return refuse("notfound");
  const member = helping ?? (who.look || who.owner ? await roleAt(db, who, shop.id) : null);
  return member && any.some((right) => can(member.rights, right)) ? { shop, member } : refuse("forbidden");
}

async function myOffer(db: D1Database, who: Who, offerId: string, now: number, req?: Request): Promise<Response> {
  const [book, helping] = await Promise.all([loadBook(db, offerId), who.look || who.owner ? null : memberByOffer(db, offerId, who.email)]);
  if (!book) return refuse("notfound");
  const member = helping ?? (who.look || who.owner ? await roleAt(db, who, book.shop.id) : null);
  if (!member) return refuse("forbidden");
  const read = () => offerForShop(db, who, book, member, now);
  return who.look || !req ? read() : onlyNew(req, revOf(db, book.shop.id), read);
}
async function offerForShop(db: D1Database, who: Who, book: OfferBook, { role, rights }: NonNullable<Awaited<ReturnType<typeof roleAt>>>, now: number): Promise<Response> {
  const offerId = book.offer.id;
  const goods = can(rights, "goods");
  if (!goods && book.offer.status === "draft") return refuse("forbidden");
  // (开团提醒: counted only while it's still to open)
  const [orders, issues, reminders, talks, costs] = await Promise.all([
    ordersOf(db, offerId), issuesOfOffer(db, offerId), opensAhead(book.offer, now) === null ? 0 : remindersOf(db, offerId), can(rights, "handle") ? talksOfOffer(db, offerId) : ({} as Record<string, TalkState>),
    can(rights, "numbers") && book.offer.kind === "group" ? costsIn(db, offerId) : undefined,
    // seen here is as good as told by mail (a visitor to an example shop's back office only looks)
    who.look ? null : markNoticed(db, offerId, null),
  ]);
  const [repeats, notes, next] = await Promise.all([repeatsOf(db, offerId, orders), can(rights, "customers") ? notesAbout(db, book.shop.id, orders.map((order) => phoneKey(order.phone))) : {}, cameAfter(db, book.offer.series ?? "", offerId)]);
  // (…and of its 满减 and codes, the ones buyers see on its page: a code handed out by hand stays with those who run the shop)
  const deals = !goods ? book.deals.filter((deal) => deal.kind !== "code" || deal.shown) : book.deals;
  const kept = bookedPlaces(book, orders);
  const kindOf = (order: BookedOrder) => order.rule?.kind ?? book.rules.find((rule) => rule.id === order.ruleId)?.kind;
  const visible = orders.map((order: BookedOrder) => (who.look ? lookOrder(order, kindOf(order)) : merchantOrder(order, role, rights, kindOf(order))));
  // (示例店的商家后台: what a visitor wrote stays theirs, 订单留言)
  if (who.look) for (const { code, sample } of orders) if (!sample && talks[code]?.last) talks[code] = { ...talks[code], last: hushed(talks[code].last) };
  return json({ ...book, deals, orders: visible, repeats, notes, issues, talks, ...(costs && { costs }), ...(next ? { next } : comingOf(book, now)), reminders, role, rights, summary: summarize({ ...book, ...kept }, kept.orders), now } satisfies MyOfferPage);
}

async function startOffer(req: Request, db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "goods");
  if (here instanceof Response) return here;
  const { shop } = here;
  const input = await body(req, OFFER_BODY_MAX);
  const key = input?.key;
  if (key !== undefined && (typeof key !== "string" || !KEY_RE.test(key))) return refuse("bad");
  // Replay before checking the clock: the original group may already have closed.
  const previous = key && await offerByKey(db, shop.id, key);
  if (previous) return json({ id: previous } satisfies Made, 201);
  const read = readNew(input, now);
  if (!read.ok) return refuse(read.error, read.at === undefined ? {} : { at: read.at });
  // (再开一团, T154: the one it started from leads to this one from now on)
  const from = input?.from;
  const id = await keepNew(db, shop.id, typeof from === "string" && OFFER_RE.test(from) ? { ...read.offer, series: await seriesFrom(db, shop.id, from) } : read.offer, now, key ?? null);
  return id ? json({ id } satisfies Made, 201) : refuse("failed");
}

/** 每周都开 (T154): what the next one will be, where it comes by itself and isn't up. */
function comingOf(book: OfferBook, now: number): Pick<MyOfferPage, "coming"> {
  const { offer, shop } = book;
  if (!offer.weekly || now >= offer.closesAt + ROLL_WITHIN) return {};
  const { closesAt, opensAt } = nextTimes(offer.closesAt, offer.weekly, now, shop.away);
  return { coming: { title: nextTitle(offer.title, book.items.map((item) => item.name), offer.closesAt, closesAt), closesAt, opensAt } };
}

/** A group buy as the document it was made from, each part under its id, for its merchant to change (or to start the next one from). */
function docOf(book: OfferBook, used: Used, uses: Record<string, number>, now: number, revision: number, doors: ReadonlyMap<string, string>): MyOfferDoc {
  const { shop, offer } = book;
  return {
    revision,
    // (税, T73: what the shop charges, for each good's choice)
    shop: { slug: shop.slug, name: shop.name, kind: shop.kind, status: shop.status, ...(shop.pays?.tax ? { tax: shop.pays.tax } : {}) },
    offer: { id: offer.id, kind: offer.kind, status: offer.status, title: offer.title, note: offer.note, closesAt: offer.closesAt, opensAt: offer.opensAt ?? null, roster: offer.roster, slots: offer.slots ?? null, weekly: weeklyOut(offer.weekly) },
    items: book.items.map((item) => ({ ...item, used: used.items.has(item.id) })),
    points: book.points.map(({ exact: _exact, ...point }) => ({ ...point, door: doors.get(point.id) ?? "", used: used.points.has(point.id) })),
    rules: book.rules.map((rule) => ({ ...rule, used: used.rules.has(rule.id) })),
    deals: book.deals,
    uses,
    now,
  };
}

async function versionOf(db: D1Database, id: string) {
  return db.prepare("SELECT doc_rev, doc_fields FROM offers WHERE id = ?").bind(id).first<{ doc_rev: number; doc_fields: string }>();
}

async function myDoc(db: D1Database, who: Who, offerId: string, now: number, since?: number): Promise<Response> {
  // Read the version first. A racing edit can never attach a newer version to older goods.
  const version = await versionOf(db, offerId);
  if (!version) return refuse("notfound");
  const book = await loadBook(db, offerId);
  if (!book) return refuse("notfound");
  if (!(await may(db, who, book.shop.id, "goods"))) return refuse("forbidden");
  const [used, uses, doors] = await Promise.all([usedOf(db, offerId), codeUses(db, offerId), pointDoors(db, offerId)]);
  const current = docOf(book, used, uses, now, version.doc_rev, doors);
  if (since === undefined) return json(current);
  if (since === version.doc_rev) return refuse("busy");
  const fields: Record<string, number> = JSON.parse(version.doc_fields);
  return refuse("busy", { current, changes: Object.keys(fields).filter((key) => key !== "_versioned" && fields[key] > since) });
}

/** A merchant's change to a group buy: the whole document again, the parts that stay under their ids. */
async function saveDoc(req: Request, db: D1Database, who: Who, offerId: string, now: number): Promise<Response> {
  const version = await versionOf(db, offerId);
  if (!version) return refuse("notfound");
  const book = await loadBook(db, offerId);
  if (!book) return refuse("notfound");
  if (!(await may(db, who, book.shop.id, "goods"))) return refuse("forbidden");
  const input = await body(req, OFFER_BODY_MAX);
  // Allow legacy clients only until the first revision-aware save. Their writes still
  // advance the revision and must compare against the version read before loadBook.
  const legacy = !input || !("revision" in input);
  if (legacy && JSON.parse(version.doc_fields)._versioned) return myDoc(db, who, offerId, now, 0);
  const revision = legacy ? version.doc_rev : input.revision;
  if (typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 0) return refuse("bad");
  if (revision !== version.doc_rev) return myDoc(db, who, offerId, now, revision);
  const plan = planEdit(book, await usedOf(db, offerId), input, now);
  if (!plan.ok) return refuse(plan.error, plan.at === undefined ? {} : { at: plan.at });
  // an order came in between the reading and the writing, and it names something this would drop or outgrow
  if (!readAreas(input, plan.edit.points)) return refuse("place");
  if (!readPacks(input, plan.edit.items, book.items) || !readMeals(input, plan.edit.items, book.items) || !readTaxed(input, plan.edit.items, book.items) || !readDailies(input, plan.edit.items, book.items, book.offer.kind === "store", plan.edit.slots !== null) || !readOnDays(input, plan.edit.items, book.items, book.offer.kind === "store")) return refuse("item");
  // (门牌, T111: kept apart from its point; one not said, by a page from before it was asked, stays as it is)
  const doors = await pointDoors(db, offerId);
  for (const point of plan.edit.points) point.door ??= (point.id && doors.get(point.id)) || "";
  const changes = changedFields({ ...book, points: book.points.map((point) => ({ ...point, door: doors.get(point.id) ?? "" })) }, plan.edit);
  if (!legacy) changes.push("_versioned");
  if (!(await saveEdit(db, offerId, plan.edit, () => makeCode(rand, 10, true), now, revision, changes))) {
    return myDoc(db, who, offerId, now, revision);
  }
  return myDoc(db, who, offerId, now);
}

/** A list's shop, kind and name, for an account that may change what it sells; or why not. (Both asked for at once.) */
async function listAt(db: D1Database, who: Who, offerId: string, right: Right = "goods"): Promise<{ shopId: string; offer: StockPage["offer"] } | Response> {
  const [row, helping] = await Promise.all([
    db.prepare("SELECT shop_id, kind, title, slots FROM offers WHERE id = ?").bind(offerId).first<{ shop_id: string; kind: string; title: string; slots: string }>(),
    who.look || who.owner ? null : memberByOffer(db, offerId, who.email),
  ]);
  if (!row) return refuse("notfound");
  const member = helping ?? (who.look || who.owner ? await roleAt(db, who, row.shop_id) : null);
  return member && can(member.rights, right) ? { shopId: row.shop_id, offer: { id: offerId, kind: row.kind === "store" ? "store" : "group", title: row.title, ...(row.kind === "store" && row.slots ? { times: true as const } : {}) } } : refuse("forbidden");
}

/** 成本 (T151, src/engine/cost.ts): what a list's goods cost its shop, for those who see its numbers; and said, or changed. */
async function costsOf(req: Request, db: D1Database, who: Who, offerId: string, put: boolean, now: number): Promise<Response> {
  const here = await listAt(db, who, offerId, "numbers");
  if (here instanceof Response) return here;
  const shelf = here.offer.kind === "store";
  const read = async () => json({ offer: here.offer, ...(await costGoods(db, offerId, shelf).then(({ goods, less }) => ({ goods: costOrder(goods), less }))) } satisfies CostPage);
  if (!put) return read();
  const input = await body(req, OFFER_BODY_MAX);
  const changes = readCosts(input?.changes, new Set((await costGoods(db, offerId, true)).goods.map((good) => good.id)));
  if (!changes) return refuse("bad");
  await setCosts(db, { id: offerId, shopId: here.shopId, shelf }, changes, input?.past === true, now);
  return read();
}

/** 现在有多少 (T126): what there is of each of a list's goods now, and how many wait for it. */
async function seeStock(db: D1Database, who: Who, offerId: string): Promise<Response> {
  const [here, goods] = await Promise.all([listAt(db, who, offerId), stockOf(db, offerId)]);
  return here instanceof Response ? here : json({ offer: here.offer, goods: stockOrder(goods) } satisfies StockPage);
}

/** …as the merchant just counted it. The phones that wait for one that's back are told at once, or in the morning where it's night. */
async function countStock(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, offerId: string, now: number): Promise<Response> {
  const db = env.DB;
  const [here, before] = await Promise.all([listAt(db, who, offerId), stockOf(db, offerId)]);
  if (here instanceof Response) return here;
  const input = await body(req, OFFER_BODY_MAX);
  const changes = readChanges(input?.changes, new Map(before.map((good) => [good.id, good.step])), !!here.offer.times);
  if (!changes) return refuse("bad");
  await setStock(db, offerId, changes, now);
  const back = (await stockOf(db, offerId)).filter((good) => good.waiting && !isOut(good)).map((good) => good.id);
  await letGo(db, back);
  const [goods, phones] = await Promise.all([stockOf(db, offerId), phonesWaiting(db, back)]);
  const day = byDay(now);
  if (phones && day) await afterwards(ctx, tellBack(env, now, PUSH_SENDS_MAX, offerId).then(() => undefined));
  return json({ offer: here.offer, goods: stockOrder(goods), ...(phones ? { told: { phones, now: day } } : {}) } satisfies StockPage);
}

/** 一次加好照片 (T132): a shop's goods without a picture, and theirs put in ({ pictures }: src/server/pictures.ts). */
async function myPictures(req: Request, db: D1Database, who: Who, slug: string, put: boolean, now: number): Promise<Response> {
  const at = await atShop(db, who, slug, "goods");
  if (at instanceof Response) return at;
  if (put) {
    const pictures = readPictured((await body(req, OFFER_BODY_MAX))?.pictures);
    if (!pictures) return refuse("bad");
    if (!(await knownPhotos(db, [...new Set(pictures.map((one) => one.photo))]))) return refuse("photo");
    await putPictures(db, at.shop.id, pictures, now);
  }
  return json({ goods: await bareGoods(db, at.shop.id, now) } satisfies PicturesPage);
}

/** What a shop says about itself, for its own people to read and change. */
async function myShop(db: D1Database, who: Who, slug: string): Promise<Response> {
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop, member } = here;
  const [listed, summary, helpers, gives] = await Promise.all([
    shopListed(db, shop.id), shopSummary(db, shop.id), can(member.rights, "people") ? helpersOf(db, shop.id) : undefined, who.owner && shop.status === "pending" ? givesOf(db) : null,
  ]);
  return json({ shop: cardOf(shop, Date.now()), status: shop.status, listed, summary, stamps: shop.stamps ?? null, invite: shop.invite ?? null, notice: shop.notice ?? null, helpers, ...(helpers && giver(who, member)), ...(member.role === "full" ? {} : { helps: true as const }), ...(gives ? { give: gives.get(slug) } : {}) } satisfies MyShopPage);
}

/** 只能给自己有的 (T173): whose rights bound what's given here, for a helper; whoever runs the shop gives any. */
const giver = (who: Who, { role, rights }: Member): Pick<HelpersPage, "me"> => (role === "full" ? {} : { me: { email: who.email, rights } });

/** 店员权限: list and manage helpers independently of access to shop settings. A helper who does gives only what they have, and nobody changes their own (T173). */
async function moveHelper(req: Request, db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "people");
  if (here instanceof Response) return here;
  const { shop, member } = here;
  const list = async () => json({ helpers: await helpersOf(db, shop.id), ...giver(who, member) } satisfies HelpersPage);
  if (req.method === "GET") return list();
  const input = await body(req, ORDER_BODY_MAX);
  if (!input || (input.do !== "add" && input.do !== "remove" && input.do !== "rights")) return refuse("bad");
  // (one already there is named as the list has it: an email, or one put aside, src/server/whose.ts)
  const there = input.do !== "add" && typeof input.email === "string" ? (await helpersOf(db, shop.id)).find((one) => one.email === input.email) : undefined;
  const email = there ? there.email : readEmail(input.email);
  if (!email) return refuse("email");
  const rights = input.do === "add" && input.rights === undefined ? CLERK : readRights(input.rights);
  if (input.do === "remove") {
    if (!(await changeHelper(db, shop.id, email, null))) return refuse("notfound");
  } else if (!rights) return refuse("bad");
  else if (input.do === "add") {
    const shut = helperShut(email, await fullMembers(db, shop.id), (await helpersOf(db, shop.id)).map((one) => one.email));
    if (shut) return refuse(shut);
    await addHelper(db, shop.id, email, now, given(member.rights, rights));
  } else if (member.role !== "full" && email === who.email) return refuse("forbidden");
  else if (!(await changeHelper(db, shop.id, email, (was) => given(member.rights, rights, was)))) return refuse("notfound");
  return list();
}

/** The times a day a shop's people are told that how it's paid was changed. */
const PAID_TOLD = 6;
async function tellPaid(env: Env, shop: Shop, paid: Paid, by: string, now: number): Promise<void> {
  if ((await bump(env.DB, `paid:${shop.id}`, now)) > PAID_TOLD) return;
  const run = await membersOf(env.DB, shop.id, MEMBERS_PUSHED);
  const subs = await subsOf(env.DB, "merchant", run);
  await sendPushes(env, subs.map((sub) => ({ sub, message: paidMessage(sub.lang, shop) })), now, true);
  await mailEach(env, run, paidNotice(shop.name, by, paid), `/my/s/${shop.slug}`);
}

async function saveMyShop(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, slug: string): Promise<Response> {
  const db = env.DB;
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop, member } = here;
  const input = await body(req, ORDER_BODY_MAX);
  if (!input) return refuse("bad");
  // Older forms post the whole page. A current one names the fields it changed
  // since it was filled, including explicit clears (notice: null, listed: false).
  if (input.changed !== undefined && (!Array.isArray(input.changed) || input.changed.some((key) => typeof key !== "string"))) return refuse("bad");
  const changed = input.changed ? new Set<string>(input.changed) : null;
  const raw = changed ? Object.fromEntries(Object.entries(input).filter(([key]) => changed.has(key))) : input;
  if (changed && input.look && typeof input.look === "object") {
    const edits = Object.entries(input.look).filter(([key]) => changed.has(`look.${key}`));
    if (edits.length) raw.look = { ...shop.look, ...Object.fromEntries(edits) };
  }
  const read = readShopWords(changed ? { ...shop, ...raw, vouch: input.vouch } : raw, shop, Date.now());
  if (!read.ok) return refuse(read.error);
  // (where its money goes is for whoever runs the shop to say: 店铺设置 gives a helper what it says and how it looks)
  const paid = paidAnew(shop, read.words);
  if (paid && member.role !== "full") return refuse("payown");
  // how its page is dressed, when it's sent: every choice one of the list, every picture one sent here
  const look = raw?.look === undefined ? null : readLook(raw.look);
  if (look && !look.ok) return refuse("bad");
  if (look?.ok && !(await knownPhotos(db, photosOf(look.look)))) return refuse("photo");
  // (集点卡: its terms, or null to take it away; only when it's sent, and nothing's kept when they don't hold)
  const stamps = raw && "stamps" in raw ? readStampTerms(raw.stamps) : undefined;
  if (stamps === "bad") return refuse("stamps");
  // (邀请有礼 the same way)
  const invite = raw && "invite" in raw ? readInviteTerms(raw.invite) : undefined;
  if (invite === "bad") return refuse("invite");
  // (店铺公告 the same way: what it says and its last day, or null to take it down)
  const notice = raw && "notice" in raw ? readAnnouncement(raw.notice, Date.now()) : undefined;
  if (notice === "bad") return refuse("notice");
  await saveShopWords(db, shop.id, read.words, who.owner && typeof raw.demo === "boolean" ? raw.demo : undefined, changed);
  if (look?.ok) await saveShopLook(db, shop.id, look.look, changed);
  // (shown on the tool's home or not: only when it's said, as a yes or a no)
  if (typeof raw?.listed === "boolean") await setShopListed(db, shop.id, raw.listed);
  // (the 每日小结 by mail each morning, the same way)
  if (typeof raw?.summary === "boolean") await setShopSummary(db, shop.id, raw.summary);
  if (stamps !== undefined) await setShopStamps(db, shop.id, stamps, Date.now());
  if (invite !== undefined) await setShopInvite(db, shop.id, invite);
  if (notice !== undefined) await setShopNotice(db, shop.id, notice);
  if (paid && !shop.demo && shop.status !== "pending") await afterwards(ctx, tellPaid(env, shop, read.words, nameOf(who), Date.now()));
  return myShop(db, who, slug);
}

/** 休息几天 (T112, src/engine/away.ts): the days a shop is away, if it has any to come; and what stands for the days asked about. */
async function myAway(db: D1Database, who: Who, slug: string, url: URL, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  const left = awayLeft(shop.away, now);
  const days = readAway({ from: url.searchParams.get("from") ?? left?.from, until: url.searchParams.get("until") ?? left?.until }, now, left);
  return json({ name: shop.name, away: left, during: days === "bad" ? null : await duringAway(db, shop.id, days), now } satisfies AwayPage);
}
/** …set, or put off: it's open again at once. */
async function saveAway(req: Request, db: D1Database, who: Who, slug: string, url: URL, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  const input = await body(req, ORDER_BODY_MAX);
  const away = input?.off === true ? null : readAway(input, now, awayLeft(shop.away, now));
  if (away === "bad") return refuse("away");
  await setShopAway(db, shop.id, away);
  return myAway(db, who, slug, url, now);
}

async function moveOffer(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, offerId: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, ORDER_BODY_MAX);
  if (!input || !["open", "close", "opennow", "arrived", "unarrived", "weekly"].includes(input.do as string)) return refuse("bad");
  const weekly = input.do === "weekly" ? readWeekly(input.weekly) : null;
  if (weekly === "bad") return refuse("bad");
  // (the goods are in: a line on when and where, as typed, or none)
  const note = input.do === "arrived" ? cleanLines(input.note ?? "", ARRIVED_NOTE_MAX) : "";
  if (input.do === "arrived" && input.note !== undefined && typeof input.note !== "string") return refuse("bad");
  const book = await loadBook(db, offerId);
  if (!book) return refuse("notfound");
  if (!(await may(db, who, book.shop.id, "goods"))) return refuse("forbidden");
  if (input.do === "arrived" || input.do === "unarrived") {
    const queued = await announceArrival(db, offerId, input.do === "arrived" ? note : null, now);
    if (queued) await afterwards(ctx, tellArrived(env, now, offerId).then(() => undefined));
  } else if (input.do === "opennow") {
    // 现在就开团: one put up ahead opens now, and the phones that asked hear at once (one that wasn't waiting stays as it is)
    if (await openNow(db, offerId, now)) await afterwards(ctx, remindOpens(env, now).then(() => undefined));
  } else if (input.do === "weekly") {
    await setWeekly(db, offerId, weekly);
  } else await setOfferStatus(db, offerId, input.do === "open" ? "open" : "closed");
  return myOffer(db, who, offerId, now);
}

/** 有一样没货了 (T198): what a list has to put in an order, each at its price now, taxed as its shop taxes it. */
const shelfOf = ({ items, shop }: OfferBook, now: number): Map<string, Shelf> => new Map(items.map((item) => [item.id, { id: item.id, name: item.name, variant: item.variant, unit: item.unit, price: priceAt(item, now), meal: item.meal, taxed: goodTaxes(item.taxed, shop.pays?.tax, shop.kind) }]));

/** What the scale said, checked against the order: only its weighed lines, each once. Null when it isn't that. */
function readWeights(input: unknown, order: Order): { itemId: string; actual: number | null }[] | null {
  if (!Array.isArray(input) || input.length === 0 || input.length > LINES_MAX) return null;
  const mine = new Map(order.lines.filter((line) => weighed(line.unit)).map((line) => [line.itemId, line]));
  const seen = new Set<string>();
  const weights: { itemId: string; actual: number | null }[] = [];
  for (const one of input as unknown[]) {
    if (!one || typeof one !== "object") return null;
    const { itemId, actual } = one as Record<string, unknown>;
    if (typeof itemId !== "string" || !mine.has(itemId) || seen.has(itemId)) return null;
    if (actual !== null && (typeof actual !== "number" || !Number.isInteger(actual) || actual < 0 || actual > WEIGHT_MAX)) return null;
    seen.add(itemId);
    weights.push({ itemId, actual });
  }
  return weights;
}

/** 一般多久确认 (T188): how long these had waited for the shop's first word (none for one that had it), kept with the shop once whatever asked is answered; an example's stay as they were made up. */
async function noteWaits(db: D1Database, ctx: ExecutionContext | undefined, shop: Pick<Shop, "id" | "demo">, waits: readonly (number | null)[]): Promise<void> {
  const known = waits.filter((wait): wait is number => wait !== null);
  if (known.length && !shop.demo) await afterwards(ctx, noteAnswers(db, shop.id, known));
}

/**
 * One move a merchant makes on an order (src/client/ui/MyOffer.tsx): the order as it stands after;
 * an error's code for one it can't take; null when the order changed while this was on its way (to
 * be read again and tried once more). What its buyer's phones hear goes with it, and 邀请有礼's thanks.
 */
async function applyMove(env: Env, ctx: ExecutionContext | undefined, book: OfferBook, order: Order, input: Record<string, unknown>, now: number, by: string, /** how long each it answers first had waited (T188) */ waits: (number | null)[]): Promise<Order | ApiErrorCode | null> {
  const db = env.DB;
  let ok: boolean;
  if (input.do === "cancel") {
    if (order.status === "cancelled") return order;
    ok = await cancelOrder(db, order, now);
  } else if (input.do === "gaveback") {
    // (T198: what was too much on one that was paid for, or all of one called off since)
    if (!owesBack(order)) return order;
    ok = await gaveBack(db, order, now);
  } else if (order.status === "cancelled") {
    return "cancelled";
  } else if (input.do === "seen" && typeof input.here === "number") {
    if (order.how !== "pickup" || !order.hereAt) return "bad";
    await seeHere(db, order.code, input.here, now);
    return orderByCode(db, order.code);
  } else if (input.do === "received") {
    return receive(db, order, now);
  } else if (input.do === "confirm") {
    if (order.status === "confirmed") return order;
    ok = await markOrder(db, order, { status: "confirmed" }, now);
  } else if (input.do === "picked" && typeof input.on === "boolean") {
    if (!input.on && order.receivedAt) return "bad";
    if ((order.pickedAt !== null) === input.on) return order;
    ok = await markOrder(db, order, { pickedAt: input.on ? now : null }, now);
  } else if (input.do === "track" && typeof input.track === "string") {
    // a delivery's tracking number (and carrier): one line, no longer than allowed; "" takes it off
    const track = cleanLine(input.track, TRACK_MAX) ?? "";
    if (order.how !== "delivery") return "bad";
    const sending = order.post && track && order.pickedAt === null;
    if (!sending && track === order.track) return order;
    ok = await markOrder(db, order, { track, pickedAt: sending ? now : order.pickedAt }, now);
  } else if (input.do === "weigh") {
    const weights = readWeights(input.lines, order);
    if (!weights) return "bad";
    const said = new Map(weights.map((w) => [w.itemId, w.actual]));
    const lines = order.lines.map((line) => (said.has(line.itemId) ? { ...line, actual: said.get(line.itemId) ?? null } : line));
    const goods = finalGoods(lines);
    const final = goods === null ? null : goods + order.fee;
    ok = await weighOrder(db, order, weights, { lines, final }, now, by);
  } else if (input.do === "short") {
    // 有一样没货了 (T198). Once it's handed over, what wasn't in it is a problem to settle (订单有问题)
    const ask = readShort(input);
    if (!ask || order.pickedAt !== null) return "bad";
    const got = shorten(order, ask, shelfOf(book, now), now);
    if (!got.ok) return got.why === "all" ? "empty" : got.why === "put" ? "item" : "bad";
    const has = new Map(book.items.map((item) => [item.id, leftOf(item)]));
    if (got.shelf.some(({ id, sold }) => sold > (has.get(id) ?? Infinity))) return "soldout";
    ok = await shortOrder(db, order, got, ask.out, now);
  } else {
    return "bad";
  }
  const fresh = ok ? await orderByCode(db, order.code) : null;
  if (!fresh) return null;
  // 订单动态: what was done, and by whom
  const step: [StepKind, string] =
    input.do === "cancel" ? ["cancelled", ""] : input.do === "confirm" ? ["confirmed", ""] : input.do === "picked" ? [input.on ? "picked" : "unpicked", ""] : input.do === "track" ? ["track", fresh.track] : input.do === "short" ? ["short", shortNote(fresh.short, order.short)] : input.do === "gaveback" ? ["back", String(owesBack(order))] : ["weighed", ""];
  if (input.do === "short" && order.status === "new") await stepped(db, fresh.code, "confirmed", by, now);
  await stepped(db, fresh.code, step[0], by, now, step[1]);
  if (input.do === "confirm" || input.do === "cancel" || input.do === "short" || (input.do === "picked" && input.on)) waits.push(waitedFor(order, now));
  // what its buyer's phones hear, if they asked: confirmed, paid, posted (a tracking number given), cancelled
  const event: OrderEvent | null = input.do === "confirm" ? "confirmed" : input.do === "cancel" ? "cancelled" : input.do === "track" && fresh.track && (!order.post || order.pickedAt === null) ? "sent" : input.do === "short" ? "short" : input.do === "gaveback" ? "back" : null;
  if (event) await afterwards(ctx, tellBuyer(env, book, fresh, event, now));
  // (邀请有礼: a friend's order in their hands thanks the number whose link it came from)
  if (order.pickedAt === null && fresh.pickedAt !== null && fresh.invitedBy && book.shop.invite) await rewardInvite(db, fresh.code, book.shop.invite, now);
  return fresh;
}

function checkedPayment(row: unknown, code: string): row is CheckedPayment {
  if (!row || typeof row !== "object" || !("code" in row) || row.code !== code) return false;
  const valid = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
  return "expectedRev" in row && valid(row.expectedRev) && "expectedDue" in row && valid(row.expectedDue)
    && (!("group" in row) || valid(row.group));
}

async function moveOrder(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, ORDER_BODY_MAX);
  if (!input) return refuse("bad");
  const code = tidyOrderCode(codeText);
  if (!ORDER_RE.test(code)) return refuse("notfound");

  for (let tries = 0; tries < 2; tries++) {
    const order = await orderByCode(db, code);
    const book = order && (await loadBook(db, order.offerId));
    // (someone else's order and no order at all are answered alike: a code isn't confirmed to anyone but its shop)
    const member = order && book ? await roleAt(db, who, book.shop.id) : null;
    if (!order || !book || !member) return refuse("notfound");
    const right = input.do === "received" ? "handle" : typeof input.do === "string" ? rightForMove(input.do) : null;
    if (input.do !== "seen" && (right ? !can(member.rights, right) : member.role !== "full")) return refuse("forbidden");
    const visible = (one: BookedOrder) => merchantOrder(one, member.role, member.rights, one.rule?.kind ?? book.rules.find(rule => rule.id === one.ruleId)?.kind);
    if (input.do === "paid") {
      const row = { ...input, code };
      if (typeof input.on !== "boolean" || !checkedPayment(row, code)) return refuse("bad");
      if (order.status === "cancelled" && row.expectedRev === order.rev) return refuse("cancelled");
      if (order.rev === row.expectedRev && dueOf(order) === row.expectedDue && (order.paidAt !== null) === input.on) return json({ order: visible(order) } satisfies Moved);
      const moved = await markPayments(db, book.shop.id, book.offer.id, [row], input.on, now, nameOf(who));
      const fresh = await orderByCode(db, code);
      if (!fresh) return refuse("notfound");
      if (!moved.has(code)) return json({ order: visible(fresh), changed: { code, expectedDue: row.expectedDue, due: dueOf(fresh) } } satisfies Moved);
      if (input.on) await sawPaid(db, [code], now);
      if (input.on) await noteWaits(db, ctx, book.shop, [waitedFor(order, now)]);
      if (input.on && fresh.paidAt === now) await afterwards(ctx, tellBuyer(env, book, fresh, "paid", now));
      return json({ order: visible(fresh) } satisfies Moved);
    }
    const waits: (number | null)[] = [];
    const got = await applyMove(env, ctx, book, order, input, now, nameOf(who), waits);
    if (typeof got === "string") return refuse(got);
    if (got) {
      await noteWaits(db, ctx, book.shop, waits);
      return json({ order: visible(got) } satisfies Moved);
    }
    // it changed while this was on its way: once more, from what it is now
  }
  return refuse("busy");
}

/** 订单动态: an order's timeline, the oldest first, for its shop's people (src/engine/timeline.ts). */
async function myOrderSteps(db: D1Database, who: Who, codeText: string): Promise<Response> {
  const code = tidyOrderCode(codeText);
  const order = ORDER_RE.test(code) ? await orderByCode(db, code) : null;
  const book = order && (await loadBook(db, order.offerId));
  // (someone else's order and no order at all are answered alike; a helper reads it too)
  if (!order || !book || !(await roleAt(db, who, book.shop.id))) return refuse("notfound");
  const steps = timelineOf(order, await stepsOf(db, code));
  // (示例店的商家后台: a visitor isn't told who in the shop did what, nor what another visitor wrote)
  return json({ steps: who.look ? steps.map((step) => ({ ...step, name: "", ...(order.sample || step.who === "shop" ? {} : { note: "" }) })) : steps } satisfies StepsPage);
}

/** 订单批量操作: the most orders one move takes, and the moves it may be. */
const BULK_MAX = 200;
const BULK_MOVES = ["confirm", "paid", "picked"] as const;

/**
 * 订单批量操作: one move on many of a group buy's orders at once (confirmed, paid, handed over; as
 * each from its card). Orders of another group buy, and cancelled ones, are passed by. How many
 * moved, and how many were as asked already or couldn't be.
 */
async function moveOrders(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, offerId: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, 48_000); // up to 200 codes and their checked amounts
  const codes = Array.isArray(input?.codes) ? (input.codes as unknown[]).map((one) => (typeof one === "string" ? tidyOrderCode(one) : "")) : [];
  if (!input || !(BULK_MOVES as readonly unknown[]).includes(input.do) || !codes.length || codes.length > BULK_MAX || new Set(codes).size !== codes.length || !codes.every((one) => ORDER_RE.test(one))) return refuse("bad");
  const book = await loadBook(db, offerId);
  if (!book) return refuse("notfound");
  const right = rightForMove(String(input.do));
  if (!right || !(await may(db, who, book.shop.id, right))) return refuse("forbidden");
  if (input.do === "paid") {
    const rows = input.rows;
    const reconcile = input.reconcile === true;
    if (!Array.isArray(rows) || rows.length !== codes.length || !rows.every((row, i) => checkedPayment(row, codes[i]))) return refuse("bad");
    const moved = await markPayments(db, book.shop.id, reconcile ? null : offerId, rows, true, now, nameOf(who));
    await sawPaid(db, [...moved], now);
    const changed: AmountChange[] = [];
    const waits: (number | null)[] = [];
    // Read only for feedback and notifications. Never retry a refused mark.
    for (const row of rows as CheckedPayment[]) {
      const order = await orderByCode(db, row.code);
      if (!order || (!reconcile && order.offerId !== offerId)) continue;
      const source = order.offerId === offerId ? book : await loadBook(db, order.offerId);
      if (!source || source.shop.id !== book.shop.id) continue;
      if (moved.has(row.code)) {
        // (as it was before the mark: unpaid, and last touched when it was placed)
        waits.push(waitedFor({ ...order, paidAt: null, updatedAt: order.createdAt }, now));
        if (order.paidAt === now) await afterwards(ctx, tellBuyer(env, source, order, "paid", now));
      } else if (order.rev !== row.expectedRev || dueOf(order) !== row.expectedDue || order.status === "cancelled" || (reconcile && order.final === null)) {
        changed.push({ code: row.code, expectedDue: row.expectedDue, due: dueOf(order) });
      }
    }
    await noteWaits(db, ctx, book.shop, waits);
    return json({ done: moved.size, passed: rows.length - moved.size, ...(changed.length ? { changed } : {}) } satisfies BulkMoved);
  }
  // Clients continuing a selection ask for fresh checks. Older clients expect counts only.
  const confirmed: CheckedPayment[] | undefined = input.do === "confirm" && Array.isArray(input.rows) ? [] : undefined;
  const move = { do: input.do, on: true };
  /** Already as the move would leave it. */
  const already = (order: Order) => (move.do === "confirm" ? order.status === "confirmed" : order.pickedAt !== null);
  const waits: (number | null)[] = [];
  let done = 0;
  let passed = 0;
  for (const code of codes) {
    let moved = false;
    // (once more, from what it is now, when it changed while this was on its way)
    for (let tries = 0; tries < 2; tries++) {
      const order = await orderByCode(db, code);
      if (!order || order.offerId !== offerId || order.status === "cancelled") break;
      const skip = already(order);
      const got = skip ? order : await applyMove(env, ctx, book, order, move, now, nameOf(who), waits);
      if (got === null) continue;
      if (typeof got === "string") break;
      if (got.status === "confirmed") confirmed?.push({ code, expectedRev: got.rev, expectedDue: dueOf(got) });
      moved = !skip;
      break;
    }
    if (moved) done++;
    else passed++;
  }
  await noteWaits(db, ctx, book.shop, waits);
  return json({ done, passed, confirmed } satisfies BulkMoved & { confirmed?: CheckedPayment[] });
}

// ---------- 在线预约 (T80, src/engine/booking.ts; kept by src/server/bookings.ts) ----------

const BOOKING_BODY_MAX = 4_000;
const PLAN_BODY_MAX = 16_000;
/** Bookings one network may send in a day (changing one counts). */
const BOOKINGS_PER_NETWORK = 60;
/** A phone's bookings its 我的 and home ask for at once. */
const MY_BOOKINGS_MAX = 20;

/** An example shop's day has made-up bookings on it (nothing kept), a visitor's own among them. */
const withSamples = (shop: Pick<Shop, "id" | "demo">, plan: BookingPlan, days: readonly string[], real: readonly Booking[], now: number): Booking[] =>
  shop.demo ? [...real, ...besides(days.flatMap((day) => sampleBookings(plan, shop.id, day, now)), real, plan.shared > 0)] : [...real];

/** The places a booking may be on, as the plan has them now (its own table, once its kind is gone). */
const roomFor = (plan: BookingPlan | null, one: Pick<Booking, "kind" | "place">): Room => {
  const kind = plan?.kinds.find((each) => each.id === one.kind);
  return plan && (kind || plan.shared) ? roomOf(plan, kind ?? { id: one.kind, count: one.place }) : { kind: one.kind, count: one.place };
};

/** What's taken at a shop from now on for whoever books on the site: the places its line has a claim to, too (T85). */
async function takenAhead(db: D1Database, shop: Shop, plan: BookingPlan, now: number, but = ""): Promise<Held[]> {
  const held = await heldAhead(db, shop, plan, now, but);
  return plan.line ? [...held, ...lineHolds(plan, held, await waitersOf(db, shop, plan, now), now)] : held;
}
/** What's taken at a shop from now on, as far ahead as it can be booked; `but`: without this one. */
async function heldAhead(db: D1Database, shop: Shop, plan: BookingPlan, now: number, but = ""): Promise<Held[]> {
  const days = bookingDays(plan, now).map((one) => one.day);
  const until = momentOf(days[days.length - 1], BOOKING_CLOSE_MAX);
  if (!shop.demo) return heldOf(db, shop.id, now, until, now, but);
  const real = (await bookingsBetween(db, shop.id, now, until)).filter((one) => one.code !== but);
  return withSamples(shop, plan, days, real, now).map((one) => heldBy(one, now)).filter((one): one is Held => one !== null && one.end > now);
}

/** A shop open for bookings, with its plan; else why there's nothing to book. */
async function bookable(db: D1Database, slug: string): Promise<{ shop: Shop; plan: BookingPlan } | Response> {
  const [shop, plan] = await Promise.all([shopBySlug(db, slug), planAt(db, slug)]);
  if (!shop || shop.status === "pending" || !plan) return refuse("notfound");
  return plan.on && shop.status === "live" ? { shop, plan } : refuse("off");
}

const bookShop = (shop: Shop, now: number): BookPage["shop"] => {
  const { name, kind, look, contact, demo } = cardOf(shop, now);
  return { slug: shop.slug, name, kind, look, contact, demo, ...awayOf(shop, now), ...paceIn(shop) };
};
async function bookData(db: D1Database, slug: string, now: number): Promise<BookPage | null> {
  const found = await bookable(db, slug);
  if (found instanceof Response) return null;
  const { shop, plan } = found;
  return { shop: bookShop(shop, now), ...(await bookingNow(db, shop, plan, now)), now };
}
/** 店里的大屏 (T87): the same, with the numbers called and the numbers that wait, for the screen on the shop's wall. */
async function seeScreen(req: Request, db: D1Database, slug: string, now: number): Promise<Response> {
  const found = await bookable(db, slug);
  if (found instanceof Response) return found;
  const { shop, plan } = found;
  // (it looks every few seconds, all day)
  const read = () => screenOf(db, shop, plan, now);
  return shop.demo ? read() : onlyNew(req, revOf(db, shop.id), read);
}
async function screenOf(db: D1Database, shop: Shop, plan: BookingPlan, now: number): Promise<Response> {
  const line = plan.line ? await waitersOf(db, shop, plan, now) : [];
  const calls = [...callsOf(line, now), ...(shop.demo && plan.line ? sampleCalls(plan, now) : [])];
  return json({ shop: bookShop(shop, now), ...(await bookingNow(db, shop, plan, now, line)), calls, waiting: waitingNos(line), now } satisfies ScreenPage);
}
async function seeBook(db: D1Database, slug: string, now: number): Promise<Response> {
  const data = await bookData(db, slug, now);
  if (data) return json(data satisfies BookPage);
  const found = await bookable(db, slug);
  return found instanceof Response ? found : refuse("failed");
}

/** A booking as whoever made it sees it. */
async function bookingPage(db: D1Database, shop: Shop, plan: BookingPlan | null, one: Booking, now: number): Promise<BookingPage> {
  const { color, logo, wechat, phone, email, instagram } = shop.look;
  const toCome = !!plan?.exact && now < one.end;
  return {
    booking: {
      code: one.code, kind: one.kind, what: one.what, unit: plan?.unit ?? "table", at: one.at, end: one.end, day: plan ? dayOf(plan, one.at) : vancouverDay(one.at), people: one.people, name: one.name, tail: tailOf(one.phone), note: one.note,
      status: one.status, byShop: one.byShop, price: bookingPrice(one, one.at, Math.round((one.end - one.at) / 60_000), plan ?? {}), createdAt: one.createdAt,
    },
    shop: { slug: shop.slug, name: shop.name, contact: shop.contact, demo: !!shop.demo, color, logo, look: { wechat, phone, email, instagram }, ...paceIn(shop) },
    address: plan?.address ?? "",
    // (门牌, T111: once it's theirs, and until it's over)
    ...(await doorSaid(toCome && (one.status === "confirmed" || one.status === "here"), toCome && one.status === "new", () => shopDoorOf(db, shop.id, "booking"))),
    hold: plan?.hold ?? 0,
    words: plan?.note ?? "",
    mayChange: mayChangeBooking(one, now),
    now,
  };
}

/** Whether a booking waits for the shop's word: every one there, or theirs because they didn't come before (放过鸽子的先问我, T92). */
const asksShop = async (db: D1Database, shop: Shop, plan: BookingPlan, key: string, now: number): Promise<boolean> => waitsFor(plan, plan.wary && !plan.ask ? (await pastOf(db, shop.id, [key], now)).get(key) : undefined);

/** Someone books at a shop, from its page: theirs at once, or once the shop says so (`asksShop`). */
async function placeBooking(req: Request, env: Env, ctx: ExecutionContext | undefined, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, BOOKING_BODY_MAX);
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  if ((await bump(db, `book:${await networkOf(req)}`, now)) > BOOKINGS_PER_NETWORK) return refuse("limit");
  const found = await bookable(db, slug);
  if (found instanceof Response) return found;
  const { shop, plan } = found;
  for (let tries = 0; tries < 3; tries++) {
    const again = await bookingByKey(db, shop.id, input.key);
    // (sent before, its answer lost on the way: the same booking, to the same number only)
    if (again) return again.phone && again.phone === phoneDigits(input.phone) ? json((await bookingPage(db, shop, plan, again, now)) satisfies BookingPage) : refuse("inuse");
    const read = readBooking(input, plan, await takenAhead(db, shop, plan, now), now);
    if (typeof read === "string") return refuse(read);
    if ((await toComeOf(db, shop.id, read.phoneKey, now)) >= BOOKINGS_PER_PHONE) return refuse("many");
    const asks = await asksShop(db, shop, plan, read.phoneKey, now);
    const code = makeCode(rand, ORDER_LENGTH);
    const { kind, at, end, people, name, phone, phoneKey: key, note } = read;
    const place = await insertBooking(db, { code, shopId: shop.id, key: input.key, kind: kind.id, what: kind.name, price: kind.price, rates: kind.rates, whole: kind.minutes !== null, at, end, loose: false, people, name, phone, phoneKey: key, note, status: asks ? "new" : "confirmed", source: "online", hereAt: null }, roomOf(plan, kind), read.places, plan.gap, now);
    if (place === null) continue; // taken a moment ago: read again, and say so if none is left
    const one = await bookingByCode(db, code);
    if (!one) break;
    if (!shop.demo) await afterwards(ctx, tellShopBooking(env, shop, plan, one, asks ? "ask" : "new", now));
    return json((await bookingPage(db, shop, plan, one, now)) satisfies BookingPage, 201);
  }
  return refuse("full");
}

/** A booking someone holds: its code and the last four digits of its number, wrong tries counted as an order's are. */
async function findBooking(req: Request, db: D1Database, codeText: string, now: number): Promise<{ shop: Shop; plan: BookingPlan | null; one: Booking } | Response> {
  const network = `find:${await networkOf(req)}`;
  const code = tidyOrderCode(codeText);
  const tail = req.headers.get(TAIL_HEADER) ?? "";
  const [tries, one] = await Promise.all([tried(db, "bookings", network, [[code, tail]], WRONG_PER_NETWORK, now), ORDER_RE.test(code) ? bookingByCode(db, code) : null]);
  if ((tries.get(network) ?? 0) >= WRONG_PER_NETWORK) return refuse("limit");
  const error = checkTail(tries, code, tail, one?.phone || undefined);
  if (error || !one) return refuse(error ?? "notfound");
  const shop = await shopById(db, one.shopId);
  return shop ? { shop, plan: await planOf(db, shop.id), one } : refuse("notfound");
}
async function seeBooking(req: Request, db: D1Database, code: string, now: number): Promise<Response> {
  const found = await findBooking(req, db, code, now);
  if (found instanceof Response) return found;
  const { shop, plan, one } = found;
  // (桌码, T91: they're there, and their table has a page of its own)
  const codes = plan && one.status === "here" && shop.status === "live" ? await codesOf(db, shop.id) : null;
  return json({ ...(await bookingPage(db, shop, plan, one, now)), ...(codes?.on ? { table: spotRef(codes.mark, atOf(plan!, one)) } : {}), ...(await saidOf(db, shop, "booking", one)) } satisfies BookingPage);
}

/** Whoever made it calls it off, or moves it to another time (and another kind), until it starts. */
async function changeMyBooking(req: Request, env: Env, ctx: ExecutionContext | undefined, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, BOOKING_BODY_MAX);
  if (!input || (input.do !== "cancel" && input.do !== "move")) return refuse("bad");
  const found = await findBooking(req, db, codeText, now);
  if (found instanceof Response) return found;
  const { shop, plan, one } = found;
  if (one.status === "cancelled") return refuse("cancelled");
  if (!mayChangeBooking(one, now)) return refuse("state");
  if (input.do === "cancel") {
    if (!(await changeBooking(db, one, { status: "cancelled", byShop: false }, roomFor(plan, one), now))) return refuse("busy");
  } else {
    if (!plan?.on || shop.status !== "live") return refuse("off");
    if ((await bump(db, `book:${await networkOf(req)}`, now)) > BOOKINGS_PER_NETWORK) return refuse("limit");
    const read = readBooking({ ...input, name: one.name, phone: one.phone, note: one.note }, plan, await takenAhead(db, shop, plan, now, one.code), now);
    if (typeof read === "string") return refuse(read);
    const status = (await asksShop(db, shop, plan, read.phoneKey, now)) ? "new" : "confirmed";
    // (the same table, where it's free then too)
    const places = read.kind.id === one.kind && read.places.includes(one.place) ? [one.place, ...read.places.filter((place) => place !== one.place)] : read.places;
    let moved = false;
    for (const place of places.slice(0, 5)) {
      moved = await changeBooking(db, one, { status, place, at: read.at, end: read.end, kind: read.kind.id, what: read.kind.name, price: read.kind.price, rates: read.kind.rates, whole: read.kind.minutes !== null, people: read.people }, roomOf(plan, read.kind), now, plan.gap);
      if (moved) break;
    }
    if (!moved) return refuse("full");
  }
  const fresh = await bookingByCode(db, one.code);
  if (!fresh) return refuse("notfound");
  if (!shop.demo && plan) await afterwards(ctx, tellShopBooking(env, shop, plan, fresh, input.do === "cancel" ? "cancelled" : "moved", now));
  await seatsFreed(env, ctx, shop, now);
  return json((await bookingPage(db, shop, plan, fresh, now)) satisfies BookingPage);
}

/** (T100) one that's over may be reviewed, but at an example shop… */
const sayable = (shop: Shop, one: Pick<Booking, "status"> | Pick<KeptCustom, "status">): { mayReview?: boolean } => (shop.demo || visitShut(one.status) ? {} : { mayReview: true });
/** …unless it has been already. */
async function unsaid<Card extends { code: string; mayReview?: boolean }>(db: D1Database, kind: VisitKind, cards: Card[]): Promise<Card[]> {
  const said = await visitsReviewed(db, cards.filter((one) => one.mayReview).map((one) => visitRef(kind, one.code)));
  return cards.map((one) => (one.mayReview ? { ...one, mayReview: !said.has(visitRef(kind, one.code)) } : one));
}

/** 我的 and home: the bookings a phone holds, each with its last four. */
async function seeMyBookings(req: Request, db: D1Database, now: number): Promise<Response> {
  const input = await body(req, REVIEW_BODY_MAX);
  const asked = Array.isArray(input?.bookings) ? (input.bookings as unknown[]) : null;
  if (!asked || asked.length > MY_BOOKINGS_MAX) return refuse("bad");
  const network = `find:${await networkOf(req)}`;
  const wanted = new Map<string, string>();
  for (const each of asked) {
    const raw = each && typeof each === "object" ? (each as Record<string, unknown>) : {};
    const code = tidyOrderCode(typeof raw.code === "string" ? raw.code : "");
    if (ORDER_RE.test(code) && typeof raw.tail === "string" && TAIL_RE.test(raw.tail)) wanted.set(code, raw.tail);
  }
  const [tries, found] = await Promise.all([tried(db, "bookings", network, wanted, WRONG_PER_NETWORK, now), bookingsByCodes(db, [...wanted.keys()])]);
  if ((tries.get(network) ?? 0) >= WRONG_PER_NETWORK) return refuse("limit");
  const rows = new Map(found.map((one) => [one.code, one]));
  const shops = new Map<string, { shop: Shop; plan: BookingPlan | null } | null>();
  const bookings: BookingCard[] = [];
  for (const [code, tail] of wanted) {
    const one = rows.get(code);
    if (checkTail(tries, code, tail, one?.phone || undefined) || !one) continue;
    if (!shops.has(one.shopId)) {
      const shop = await shopById(db, one.shopId);
      shops.set(one.shopId, shop && { shop, plan: await planOf(db, shop.id) });
    }
    const at = shops.get(one.shopId);
    if (at) bookings.push({ code, what: one.what, unit: at.plan?.unit ?? "table", at: one.at, end: one.end, people: one.people, status: one.status, byShop: one.byShop, ...sayable(at.shop, one), shop: { slug: at.shop.slug, name: at.shop.name, color: at.shop.look.color, logo: at.shop.look.logo } });
  }
  return json({ bookings: (await unsaid(db, "booking", bookings)).sort((x, y) => x.at - y.at), now } satisfies MyBookingsPage);
}

async function bookingPush(req: Request, env: Env, code: string, now: number): Promise<Response> {
  const found = await findBooking(req, env.DB, code, now);
  return found instanceof Response ? found : found.shop.demo ? refuse("demo") : pushSwitch(req, env, "order", bookingRef(found.one.code), now);
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** 加到日历: a time at a shop as a calendar file. The address says only the shop and the time, never whose booking it is. */
async function bookingCalendar(db: D1Database, url: URL, slug: string, now: number): Promise<Response> {
  const shop = await shopBySlug(db, slug);
  const plan = shop && shop.status !== "pending" ? await planOf(db, shop.id) : null;
  const at = Number(url.searchParams.get("at"));
  const end = Number(url.searchParams.get("end"));
  const kind = plan?.kinds.find((one) => one.id === url.searchParams.get("kind"));
  if (!shop || !plan || !Number.isSafeInteger(at) || !Number.isSafeInteger(end) || at < now - 86_400_000 || end <= at || end - at > 86_400_000 || at > now + 90 * 86_400_000) return refuse("notfound");
  const lang = readLang(url.searchParams.get("lang"));
  const what = kind?.name ?? plan.kinds[0].name;
  const say = await sayer(db, lang, shop.slug, [shop.name, what]);
  // (the address as the shop wrote it: a map reads it)
  const text = bookingIcs({ slug: shop.slug, shop: say(shop.name), what: say(what), at, end, address: plan.address, url: `https://changle.ca${BASE}/me` }, lang, now);
  return new Response(text, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="booking.ics"', "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" } });
}

/**
 * 取货 (T110): when an order's to be picked up (or brought), or the day something made to order is for, as a calendar file.
 * The address says the shop, the time and which of its places, never whose it is. `point`: a pickup point of one of its
 * lists; none: where it hands over what it makes to order.
 */
async function pickupCalendar(db: D1Database, url: URL, slug: string, now: number): Promise<Response> {
  const shop = await shopBySlug(db, slug);
  const ask = (name: string) => url.searchParams.get(name) ?? "";
  const [at, end, day, point] = [Number(ask("at")), Number(ask("end")), ask("day"), ask("point")];
  const when = DAY_RE.test(day) ? { day } : { at, end };
  const from = "day" in when ? Date.parse(`${day}T12:00:00Z`) : at;
  if (!shop || shop.status === "pending" || !Number.isSafeInteger(from) || from < now - 2 * 86_400_000 || from > now + 400 * 86_400_000) return refuse("notfound");
  if (!("day" in when) && (!Number.isSafeInteger(end) || end <= at || end - at > 86_400_000)) return refuse("notfound");
  const lang = readLang(ask("lang"));
  const say = await sayer(db, lang, shop.slug, [shop.name]);
  // (the address as the shop wrote it: a map reads it)
  const place = point ? await pointAddress(db, shop.id, point) : ((await customPlanOf(db, shop.id))?.address ?? "");
  const text = pickupIcs({ slug: shop.slug, shop: say(shop.name), how: ask("how") === "delivery" ? "delivery" : "pickup", when, place, url: `https://changle.ca${BASE}/me` }, lang, now);
  return new Response(text, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="pickup.ics"', "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" } });
}

/** The shop's phones hear of a booking; where none asked to, its people's mail does, once an hour at most. */
async function tellShopBooking(env: Env, shop: Shop, plan: BookingPlan, one: Booking, event: "new" | "ask" | "cancelled" | "moved", now: number): Promise<void> {
  const day = dayOf(plan, one.at);
  const members = await membersOf(env.DB, shop.id, MEMBERS_PUSHED, true);
  const subs = await subsOf(env.DB, "merchant", members);
  await sendPushes(env, subs.map((sub) => ({ sub, message: shopBookingMessage(event, sub.lang, shop.slug, one, day) })), now, true);
  if (subs.length || event === "cancelled" || event === "moved") return;
  if ((await bump(env.DB, `bookmail:${shop.id}:${Math.floor(now / 3_600_000)}`, now)) > 1) return;
  const people = await membersOf(env.DB, shop.id, 1);
  await mailEach(env, people, bookingNotice(shop.name, one, event === "ask"), `/my/s/${shop.slug}/bookings?day=${day}`);
}
/** …and the phone of whoever booked hears what the shop did with it. */
async function tellBooker(env: Env, shop: Shop, one: Booking, event: "confirmed" | "moved" | "cancelled", now: number): Promise<void> {
  const subs = await subsOf(env.DB, "order", [bookingRef(one.code)]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: bookingMessage(event, sub.lang, shop.name, one) })), now);
}

// ---------- 排队等位 (T85, src/engine/line.ts; kept by src/server/line.ts) ----------

/** How long a place is kept for whoever's been called, in minutes, where the shop doesn't say. */
const HOLD_USUAL = 10;
/** Numbers one network may take in a day (a hall's own Wi-Fi is one network). */
const NUMBERS_PER_NETWORK = 200;
/** Whoever has left the line is on the board this much longer, to be put back. */
const LINE_LEFT_MS = 20 * 60_000;

/** Who's in a shop's line this evening, an example shop's made-up ones among them; `since`: and whoever has left it since then. */
async function waitersOf(db: D1Database, shop: Shop, plan: BookingPlan, now: number, since?: number): Promise<Waiter[]> {
  const line = await lineOf(db, shop.id, lineDay(plan, now), since);
  // (a visitor's own stays there a quarter of an hour: whoever looks next isn't met by everyone before them)
  return shop.demo ? [...sampleLine(plan, shop.id, now), ...line.filter((one) => now - one.createdAt < 15 * 60_000)] : line;
}
/** What can be booked at a shop and what's taken, and how its line stands while a number can be taken: for its own page, and the one to book on. `read`: its line, when it has been read already. */
async function bookingNow(db: D1Database, shop: Shop, plan: BookingPlan, now: number, read?: Waiter[]): Promise<BookingNow> {
  const held = await heldAhead(db, shop, plan, now);
  if (lineOpen(plan, now) !== "open") return { plan, held };
  const line = read ?? (await waitersOf(db, shop, plan, now));
  return {
    plan,
    held: [...held, ...lineHolds(plan, held, line, now)],
    line: plan.kinds.map((kind) => {
      const n = waitingFor(plan, kind.id, line).length;
      return { kind: kind.id, n, about: shop.demo ? exampleWait(n) : aboutWait(plan, kind, held, line, n, now), free: noWait(plan, kind, held, line, now) };
    }),
  };
}

/** A number as whoever took it sees it. (An example shop moves its line along by itself.) */
async function linePage(db: D1Database, shop: Shop, plan: BookingPlan | null, one: Waiter, now: number): Promise<LinePage> {
  const { color, logo, wechat, phone, email, instagram } = shop.look;
  const { code, no, kind, what, people, name, status, calledAt, createdAt } = one;
  // (a number is one evening's: once that's over, so is its place in the line)
  const over = (status === "waiting" || status === "called") && (!plan || lineOver(plan, one, now));
  const theirs = plan?.kinds.find((each) => each.id === kind);
  const live = plan && theirs && status === "waiting" && !over && !shop.demo ? { line: await lineOf(db, shop.id, one.day), held: await heldOf(db, shop.id, now, now + 86_400_000, now) } : null;
  const ahead = live ? aheadOf(plan!, one, live.line) : shop.demo && status === "waiting" ? exampleAhead(one, now) : 0;
  return {
    ticket: { code, no, kind, what, people, name, status, calledAt, createdAt, unit: plan?.unit ?? "table", tail: tailOf(one.phone) },
    ahead,
    about: live ? aboutWait(plan!, theirs!, live.held, live.line, ahead, now) : shop.demo && status === "waiting" ? exampleWait(ahead) : null,
    hold: plan?.hold || HOLD_USUAL,
    over,
    shop: { slug: shop.slug, name: shop.name, contact: shop.contact, demo: !!shop.demo, color, logo, look: { wechat, phone, email, instagram } },
    address: plan?.address ?? "",
    now,
  };
}

/** Someone at the door takes a number, every table being taken. */
async function joinLine(req: Request, env: Env, ctx: ExecutionContext | undefined, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, BOOKING_BODY_MAX);
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  if ((await bump(db, `line:${await networkOf(req)}`, now)) > NUMBERS_PER_NETWORK) return refuse("limit");
  const found = await bookable(db, slug);
  if (found instanceof Response) return found;
  const { shop, plan } = found;
  for (let tries = 0; tries < 5; tries++) {
    const again = await waiterByKey(db, shop.id, input.key);
    // (sent before, its answer lost on the way: the same number, to the same phone only)
    if (again) return again.phone && again.phone === phoneDigits(input.phone) ? json((await linePage(db, shop, plan, again, now)) satisfies LinePage) : refuse("inuse");
    const read = readWaiter(input, plan, await heldAhead(db, shop, plan, now), await waitersOf(db, shop, plan, now), now);
    if (typeof read === "string") return refuse(read);
    const code = makeCode(rand, ORDER_LENGTH);
    if (!(await takeNumber(db, shop.id, code, input.key, read, now, shop.demo ? SAMPLE_NO : 0))) continue;
    const one = await waiterByCode(db, code);
    if (!one) continue;
    if (!shop.demo) await afterwards(ctx, tellShopLine(env, shop, one, now));
    return json((await linePage(db, shop, plan, one, now)) satisfies LinePage, 201);
  }
  return refuse("busy");
}
/** The shop's phones hear of a number taken: whoever took it may be anywhere, not at the desk. */
async function tellShopLine(env: Env, shop: Shop, one: Waiter, now: number): Promise<void> {
  const subs = await subsOf(env.DB, "merchant", await membersOf(env.DB, shop.id, MEMBERS_PUSHED, true));
  await sendPushes(env, subs.map((sub) => ({ sub, message: shopLineMessage(sub.lang, shop.slug, one) })), now, true);
}

/** A number someone holds: its code and the last four digits of theirs, wrong tries counted as an order's are. */
async function findNumber(req: Request, db: D1Database, codeText: string, now: number): Promise<{ shop: Shop; plan: BookingPlan | null; one: Waiter } | Response> {
  const network = `find:${await networkOf(req)}`;
  const code = tidyOrderCode(codeText);
  const tail = req.headers.get(TAIL_HEADER) ?? "";
  const [tries, one] = await Promise.all([tried(db, "line", network, [[code, tail]], WRONG_PER_NETWORK, now), ORDER_RE.test(code) ? waiterByCode(db, code) : null]);
  if ((tries.get(network) ?? 0) >= WRONG_PER_NETWORK) return refuse("limit");
  const error = checkTail(tries, code, tail, one?.phone || undefined);
  if (error || !one) return refuse(error ?? "notfound");
  const shop = await shopById(db, one.shopId);
  return shop ? { shop, plan: await planOf(db, shop.id), one } : refuse("notfound");
}
async function seeNumber(req: Request, db: D1Database, codeText: string, now: number): Promise<Response> {
  const found = await findNumber(req, db, codeText, now);
  if (found instanceof Response) return found;
  const { shop, plan } = found;
  let { one } = found;
  if (shop.demo && exampleCalls(one, now) && (await changeWaiter(db, one, { status: "called", calledAt: now }, now))) one = (await waiterByCode(db, one.code)) ?? one;
  return json((await linePage(db, shop, plan, one, now)) satisfies LinePage);
}
/** 不等了. */
async function leaveLine(req: Request, env: Env, ctx: ExecutionContext | undefined, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const move = readLineMove(await body(req, BOOKING_BODY_MAX));
  if (move !== "leave") return refuse("bad");
  const found = await findNumber(req, db, codeText, now);
  if (found instanceof Response) return found;
  const { shop, plan, one } = found;
  const change = moveWaiter(one, move, "buyer", now);
  if (change === "state") return refuse("state");
  if (!(await changeWaiter(db, one, change, now))) return refuse("busy");
  if (plan && !shop.demo) await afterwards(ctx, tellNext(env, shop, plan, one, now));
  return json((await linePage(db, shop, plan, (await waiterByCode(db, one.code)) ?? one, now)) satisfies LinePage);
}
async function linePush(req: Request, env: Env, code: string, now: number): Promise<Response> {
  const found = await findNumber(req, env.DB, code, now);
  return found instanceof Response ? found : found.shop.demo ? refuse("demo") : pushSwitch(req, env, "order", lineRef(found.one.code), now);
}

/** Whose turn it is hears so… */
async function tellCalled(env: Env, shop: Shop, plan: BookingPlan | null, one: Waiter, now: number): Promise<void> {
  const subs = await subsOf(env.DB, "order", [lineRef(one.code)]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: lineMessage("called", sub.lang, shop.name, one, plan?.hold || HOLD_USUAL) })), now, true);
}
/** …and whoever is at the front now that one has left it, once. */
async function tellNext(env: Env, shop: Shop, plan: BookingPlan, left: Waiter, now: number): Promise<void> {
  const [next] = waitingFor(plan, left.kind, await lineOf(env.DB, shop.id, left.day));
  if (!next || !(await toldNext(env.DB, next.code))) return;
  const subs = await subsOf(env.DB, "order", [lineRef(next.code)]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: lineMessage("next", sub.lang, shop.name, next, plan.hold || HOLD_USUAL) })), now, true);
}

/** As the shop's people see one: a name and a number only for those who may see its customers. */
const seeWaiter = (see: (one: Booking) => Booking, one: Waiter): Waiter => {
  const { name, phone } = see({ code: one.code, name: one.name, phone: one.phone, note: "" } as Booking);
  return { ...one, name, phone };
};
/** The desk writes someone down who has no phone in their hand. */
async function addWaiter(req: Request, db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const shop = await shopBySlug(db, slug);
  if (!shop) return refuse("notfound");
  const member = await boardFor(db, who, shop);
  if (!member) return refuse("forbidden");
  const plan = await planOf(db, shop.id);
  if (!plan) return refuse("off");
  const input = await body(req, BOOKING_BODY_MAX);
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  for (let tries = 0; tries < 5; tries++) {
    const again = await waiterByKey(db, shop.id, input.key);
    if (again) return json({ waiter: seeWaiter(member.see, again), now } satisfies LineMoved);
    const read = readWaiter(input, plan, [], await waitersOf(db, shop, plan, now), now, true);
    if (typeof read === "string") return refuse(read);
    const code = makeCode(rand, ORDER_LENGTH);
    if (!(await takeNumber(db, shop.id, code, input.key, read, now))) continue;
    const one = await waiterByCode(db, code);
    if (one) return json({ waiter: seeWaiter(member.see, one), now } satisfies LineMoved, 201);
  }
  return refuse("busy");
}
/** 叫号, 过号, put back in line. (入座 goes with the table it opens: addOwnBooking.) */
async function moveInLine(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const move = readLineMove(await body(req, BOOKING_BODY_MAX));
  if (!move) return refuse("bad");
  const one = ORDER_RE.test(code) ? await waiterByCode(db, code) : null;
  const shop = one && (await shopById(db, one.shopId));
  if (!one || !shop) return refuse("notfound");
  const member = await boardFor(db, who, shop);
  if (!member) return refuse("forbidden");
  const change = moveWaiter(one, move, "shop", now);
  if (change === "state") return refuse("state");
  if (!(await changeWaiter(db, one, change, now))) return refuse("busy");
  const fresh = await waiterByCode(db, code);
  if (!fresh) return refuse("notfound");
  const plan = await planOf(db, shop.id);
  if (!shop.demo)
    await afterwards(ctx, (async () => {
      if (move === "call") await tellCalled(env, shop, plan, fresh, now);
      if (plan && one.status === "waiting" && fresh.status !== "waiting") await tellNext(env, shop, plan, one, now);
    })());
  return json({ waiter: seeWaiter(member.see, fresh), now } satisfies LineMoved);
}

// ---------- 桌码 (T91, src/engine/table.ts; kept by src/server/table.ts) ----------

const WANT_ID_RE = /^[2-9A-HJKMNP-Z]{10}$/;
/** Things one network may ask for in a day (a hall's own Wi-Fi is one network, and a busy hall asks for a lot: what keeps pranks down is how little one table may have standing, readWant). */
const WANTS_PER_NETWORK = 1200;
/** Whoever has just left a table still sees what it came to for this long. */
const TABLE_OVER_MS = 10 * 60_000;
/** Where the shop starts no clock when somebody sits down: what was asked before this is somebody else's. */
const TABLE_ASKED_MS = 2 * 3_600_000;

/** Which table a booking is on, as its code has it. */
const atOf = (plan: Pick<BookingPlan, "shared">, one: Pick<Booking, "kind" | "place">): At => ({ kind: plan.shared ? null : one.kind, place: one.place });

interface Table {
  shop: Shop;
  plan: BookingPlan;
  codes: TableCodes;
  at: At & { what: BookingPlan["kinds"][number] | null };
}
/** The table a code is on; else why there's nothing to see. */
async function tableIn(db: D1Database, slug: string, ref: string): Promise<Table | Response> {
  const shop = await shopBySlug(db, slug);
  if (!shop || shop.status === "pending") return refuse("notfound");
  const [plan, codes] = await Promise.all([planOf(db, shop.id), codesOf(db, shop.id)]);
  const at = plan && codes && spotIn(ref, plan, codes.mark);
  if (!at) return refuse("notfound");
  return codes.on && shop.status === "live" ? { shop, plan, codes, at } : refuse("off");
}
async function tablePage(db: D1Database, { shop, plan, codes, at }: Table, now: number): Promise<TablePage> {
  const today = dayNow(plan, now);
  const { until } = stretchOf(plan, today);
  // (an example hall's evening is made up, a visitor's own booking among it)
  const made = shop.demo ? withSamples(shop, plan, [today], await bookingsBetween(db, shop.id, now, until), now) : null;
  const stay = !plan.live ? null : made ? stayAt(at, made) : await stayOf(db, shop.id, at);
  const since = stay ? (stay.hereAt ?? stay.at) : now - TABLE_ASKED_MS;
  const [left, wants, held] = await Promise.all([
    stay || made || !plan.live ? null : lastStay(db, shop.id, at, now - TABLE_OVER_MS),
    wantsAt(db, shop.id, at, since),
    made ? made.map((one) => heldBy(one, now)).filter((one): one is Held => one !== null) : heldOf(db, shop.id, now, until, now),
  ]);
  const next = held.filter((one) => one.place === at.place && (at.kind === null || one.kind === at.kind) && one.at > now && one.at < until).sort((a, b) => a.at - b.at)[0];
  const { billStep, billLeast, week, shut } = plan;
  const bill = left && billOf(left, now, plan);
  return {
    shop: { slug: shop.slug, name: shop.name, demo: !!shop.demo, color: shop.look.color, logo: shop.look.logo },
    what: at.what?.name ?? "",
    label: labelOf(plan, at.kind, at.place),
    unit: plan.unit,
    live: plan.live,
    stay: stay && { at: stay.at, since, until: stay.loose ? null : stay.end, price: stay.price, rates: stay.rates, whole: stay.whole, extras: stay.extras },
    over: left && bill && { at: left.doneAt!, minutes: bill.minutes, amount: bill.amount, ...(await starsAt(db, left)) },
    rule: { billStep, billLeast, week, shut },
    menu: codes.menu,
    wants: wants.map(({ id, what, lines, status, createdAt, updatedAt }) => ({ id, what, lines, status, createdAt, updatedAt })),
    next: next?.at ?? null,
    now,
  };
}
/** (T100) the stars whoever just left gave it, or null while they may; nothing for those who only sat down and got up. */
const starsAt = async (db: D1Database, left: Booking): Promise<{ stars?: number | null }> => (left.doneAt! - (left.hereAt ?? left.at) < VISIT_LEAST_MS ? {} : { stars: (await reviewOf(db, { visit: visitRef("booking", left.code) }))?.stars ?? null });
/** 在桌上评价 (T100): whoever has just had their bill closed says how it was from the table's own page, which its code opens; one a visit. Nobody's name: "现场的客人". */
async function reviewTable(env: Env, ctx: ExecutionContext | undefined, { shop, plan, codes, at }: Table, input: Record<string, unknown>, now: number): Promise<Response> {
  const db = env.DB;
  if (shop.demo) return refuse("demo");
  const read = readReview({ stars: input.stars, words: input.words });
  if (!read.ok) return refuse(read.error);
  // (the visit they saw closed, by when it was; a little longer than it shows, for whoever is still writing)
  const left = plan.live ? await lastStay(db, shop.id, at, now - 2 * TABLE_OVER_MS) : null;
  if (!left || left.doneAt !== input.at || !("stars" in (await starsAt(db, left)))) return refuse("notyet");
  if (!(await addReview(db, { visit: visitRef("booking", left.code), name: "", goods: left.what }, shop.id, read.review, now))) return refuse("reviewed");
  await tellReviewed(env, ctx, shop.id, now);
  return json((await tablePage(db, { shop, plan, codes, at }, now)) satisfies TablePage, 201);
}
async function seeTable(db: D1Database, slug: string, ref: string, now: number): Promise<Response> {
  const found = await tableIn(db, slug, ref);
  return found instanceof Response ? found : json((await tablePage(db, found, now)) satisfies TablePage);
}
/** Whoever is at a table asks for something. (At an example hall nothing is kept: their own phone plays it out.) */
async function askTable(req: Request, env: Env, ctx: ExecutionContext | undefined, slug: string, ref: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, BOOKING_BODY_MAX);
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  if ((await bump(db, `table:${await networkOf(req)}`, now)) > WANTS_PER_NETWORK) return refuse("limit");
  const found = await tableIn(db, slug, ref);
  if (found instanceof Response) return found;
  if (input.what === "review") return reviewTable(env, ctx, found, input, now);
  const { shop, plan, codes, at } = found;
  const open = shop.demo ? [] : (await wantsAt(db, shop.id, at, now - WANT_MS)).filter((one) => one.status === "new");
  const read = readWant(input, codes, open);
  // (asked again while it's on its way: it's asked already)
  if (typeof read === "string" && read !== "already") return refuse(read);
  const one: TableWant | null = typeof read === "string" ? null : { id: makeCode(rand, 10), shopId: shop.id, kind: at.kind, place: at.place, ...read, status: "new", createdAt: now, updatedAt: now };
  if (one && !shop.demo && (await addWant(db, input.key, one))) await afterwards(ctx, tellShopTable(env, shop, plan, one, now));
  const page = await tablePage(db, found, now);
  return json({ ...page, wants: one && shop.demo ? [one, ...page.wants] : page.wants } satisfies TablePage, 201);
}
async function tellShopTable(env: Env, shop: Shop, plan: BookingPlan, one: TableWant, now: number): Promise<void> {
  const subs = await subsOf(env.DB, "merchant", await membersOf(env.DB, shop.id, MEMBERS_PUSHED, true));
  await sendPushes(env, subs.map((sub) => ({ sub, message: shopTableMessage(sub.lang, shop.slug, plan, one) })), now, true);
}

/** What a shop's tables may ask for: its own page of it. */
async function myCodes(db: D1Database, who: Who, slug: string): Promise<Response> {
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  const [plan, codes] = await Promise.all([planOf(db, shop.id), codesOf(db, shop.id)]);
  return json({ name: shop.name, look: { color: shop.look.color, logo: shop.look.logo }, demo: !!shop.demo, plan, codes } satisfies CodesSetup);
}
async function saveMyCodes(req: Request, db: D1Database, who: Who, slug: string): Promise<Response> {
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  // (the codes on the tables stay good, whatever is changed: only 换一套码 makes them new ones)
  const [sent, had] = await Promise.all([body(req, PLAN_BODY_MAX), codesOf(db, shop.id)]);
  const codes = readCodes(sent, had && (sent as { renew?: unknown } | null)?.renew !== true ? had.mark : makeCode(rand, MARK_LENGTH, true));
  if (typeof codes === "string") return refuse(codes);
  await saveCodes(db, shop.id, codes);
  return myCodes(db, who, slug);
}
/** 送到了, 去了, 没有了, or taken back. What's brought goes on the bill of whoever has the table; taken back, it comes off again. */
async function seeToWant(req: Request, db: D1Database, who: Who, id: string, now: number): Promise<Response> {
  const move = readWantMove(await body(req, BOOKING_BODY_MAX));
  if (!move) return refuse("bad");
  const one = await wantById(db, id);
  const shop = one && (await shopById(db, one.shopId));
  if (!one || !shop) return refuse("notfound");
  const member = await boardFor(db, who, shop);
  if (!member) return refuse("forbidden");
  const status = moveWant(one, move);
  if (status === "state") return refuse("state");
  if (!(await settleWant(db, one, status, now))) return refuse("busy");
  let booking: Booking | null = null;
  const by = one.what !== "order" ? 0 : status === "done" ? 1 : one.status === "done" ? -1 : 0;
  // (the bill may be changing at the same moment: read again, and tried again)
  for (let tries = 0; by !== 0 && !booking && tries < 4; tries++) {
    const stay = await stayOf(db, shop.id, one);
    // (whoever sat down since then didn't have it)
    if (!stay || (by < 0 && (stay.hereAt ?? stay.at) > one.updatedAt)) break;
    if (await changeBooking(db, stay, { extras: withExtras(stay.extras, one.lines, by as 1 | -1) }, { kind: one.kind, count: one.place }, now)) booking = await bookingByCode(db, stay.code);
  }
  return json({ want: { ...one, status, updatedAt: now }, booking: booking && member.see(booking), now } satisfies WantMoved);
}

// ---------- the shop's side of it ----------

/** What a shop takes bookings for: its own page of it. */
async function mySetup(db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  const [plan, door] = await Promise.all([ownPlanOf(db, shop.id), shopDoorOf(db, shop.id, "booking")]);
  const coming = plan ? (await bookingsBetween(db, shop.id, now, now + 366 * 86_400_000)).filter((one) => one.status === "new" || one.status === "confirmed").length : 0;
  return json({ name: shop.name, kind: shop.kind, live: shop.status !== "pending", plan: plan && { ...plan, door }, coming } satisfies BookingSetup);
}
async function saveSetup(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  const input = await body(req, PLAN_BODY_MAX);
  const plan = readBookingPlan(input);
  if (typeof plan === "string") return refuse(plan);
  await savePlan(db, shop.id, plan, await doorSent(db, shop.id, "booking", input));
  // (one more table, or an hour more: 有位告诉我)
  await seatsFreed(env, ctx, shop, now);
  return mySetup(db, who, slug, now);
}


/** Who may work a shop's board, as they may its orders; a name and a number only for those who may see its customers. */
async function boardFor(db: D1Database, who: Who, shop: Shop): Promise<{ rights: readonly Right[]; whole: boolean; see: (one: Booking) => Booking } | null> {
  const member = await roleAt(db, who, shop.id);
  if (!member || !can(member.rights, "handle")) return null;
  const whole = member.role === "full" || can(member.rights, "customers");
  return { rights: member.rights, whole, see: seeAs(whole, !!who.look) };
}
/** A booking for somebody of the shop's: whole for those who may see its customers, else without the name and most of the number (all of it, for a visitor to an example shop's). (The made-up ones on an example shop's board are nobody's: shown whole.) */
const seeAs = (whole: boolean, look: boolean) => (one: Booking): Booking =>
  whole || !ORDER_RE.test(one.code) ? one : { ...one, name: look ? maskName(one.name) : "", phone: look ? maskPhone(one.phone) : one.phone ? `••••••${tailOf(one.phone)}` : "", note: look ? "" : one.note };

const BOARD_NEXT_MS = 3 * 3_600_000;
async function myBoard(req: Request, db: D1Database, who: Who, slug: string, url: URL, now: number): Promise<Response> {
  const shop = await shopBySlug(db, slug);
  if (!shop) return refuse("notfound");
  const member = await boardFor(db, who, shop);
  if (!member) return refuse("forbidden");
  return shop.demo ? boardOf(db, shop, member, url, now) : onlyNew(req, revOf(db, shop.id), () => boardOf(db, shop, member, url, now));
}
async function boardOf(db: D1Database, shop: Shop, member: NonNullable<Awaited<ReturnType<typeof boardFor>>>, url: URL, now: number): Promise<Response> {
  const plan = await planOf(db, shop.id);
  if (!plan) return json({ name: shop.name, look: shop.look, demo: shop.demo === true, plan: null, day: vancouverDay(now), bookings: [], past: {}, notes: {}, line: [], codes: null, wants: [], days: [], seats: [], newest: null, rights: member.rights, now } satisfies BoardPage);
  const days = boardDays(plan, now);
  // (a booking looked for by its code: its own day)
  const see = tidyOrderCode(url.searchParams.get("see") ?? "");
  const seen = ORDER_RE.test(see) ? await bookingByCode(db, see) : null;
  const asked = seen && seen.shopId === shop.id ? dayOf(plan, seen.at) : (url.searchParams.get("day") ?? "");
  const day = DAY_RE.test(asked) && days.includes(asked) ? asked : dayNow(plan, now);
  const today = dayNow(plan, now);
  const stretch = stretchOf(plan, day);
  const { from } = stretch;
  // (tonight's board at a place open round the clock: whoever is due in the next hours stands on it too, though they come tomorrow)
  const until = day === today ? Math.max(stretch.until, now + BOARD_NEXT_MS) : stretch.until;
  const stretches = days.map((one) => ({ day: one, ...stretchOf(plan, one) }));
  const [real, counts, newest, line, codes, wants, seats] = await Promise.all([bookingsBetween(db, shop.id, from, until, now), countsOf(db, shop.id, stretches), newestOf(db, shop.id, now), plan.line ? waitersOf(db, shop, plan, now, now - LINE_LEFT_MS) : [], codesOf(db, shop.id), wantsOf(db, shop.id, now), shop.demo ? [] : seatsAt(db, shop.id, now)]);
  // (…and so is whoever was due just before midnight and isn't here yet)
  const all = withSamples(shop, plan, [...new Set([day, today])], real, now).filter((one) => one.status === "here" || one.status === "new" || (one.at >= from && one.at < until) || (one.at < from && one.end > from && standing(one)) || (day === today && one.status === "confirmed" && one.at < from && one.end > now));
  // (whoever is still to come, or here, and gave a number)
  const known = all.filter((one) => one.phone && (one.status === "new" || one.status === "confirmed" || one.status === "here"));
  const keys = known.filter((one) => ORDER_RE.test(one.code)).map((one) => phoneKey(one.phone));
  const [pasts, notes] = await Promise.all([pastOf(db, shop.id, keys, now), member.whole ? notesAbout(db, shop.id, keys) : {}]);
  const past = Object.fromEntries(known.map((one): [string, Past] => [one.code, ORDER_RE.test(one.code) ? (pasts.get(phoneKey(one.phone)) ?? { came: 0, last: null, missed: 0 }) : samplePast(shop.id, one.phone, now)]));
  if (shop.demo) for (const one of days) counts.set(one, (counts.get(one) ?? 0) + sampleBookings(plan, shop.id, one, now).filter((each) => each.source !== "walkin").length);
  return json({
    name: shop.name, look: shop.look, demo: shop.demo === true, plan, day, bookings: all.sort((x, y) => x.at - y.at || x.place - y.place).map(member.see), past, notes, line: line.map((one) => seeWaiter(member.see, one)), codes, wants: !codes?.on ? [] : shop.demo ? sampleWants(codes, shop.id, plan, all, now) : wants, days: days.map((one) => ({ day: one, n: counts.get(one) ?? 0 })),
    seats: seatCounts(shop.demo ? sampleSeats(plan, day, all, now) : seats.filter((one) => one.day === day)),
    newest: newest && { code: newest.code, day: dayOf(plan, newest.at), at: newest.at, end: newest.end, what: newest.what, name: member.see(newest).name }, rights: member.rights, now,
  } satisfies BoardPage);
}

/** 开台, or someone who called: the shop puts it on its own board. */
async function addOwnBooking(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const shop = await shopBySlug(db, slug);
  if (!shop) return refuse("notfound");
  const member = await boardFor(db, who, shop);
  if (!member) return refuse("forbidden");
  const plan = await planOf(db, shop.id);
  if (!plan) return refuse("off");
  const input = await body(req, BOOKING_BODY_MAX);
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  // (入座, T85: for someone who waited in line, by the name and number they waited under)
  const found = typeof input.line === "string" && ORDER_RE.test(input.line) ? await waiterByCode(db, input.line) : null;
  const waiter = found?.shopId === shop.id ? found : null;
  const wanted = waiter ? { ...input, name: waiter.name, phone: waiter.phone, people: waiter.people } : input;
  for (let tries = 0; tries < 3; tries++) {
    const again = await bookingByKey(db, shop.id, input.key);
    if (again) return json({ booking: member.see(again), now } satisfies BoardMoved);
    const read = readOwnBooking(wanted, plan, await heldOf(db, shop.id, now - 86_400_000, now + 90 * 86_400_000, now), now);
    if (typeof read === "string") return refuse(read);
    const code = makeCode(rand, ORDER_LENGTH);
    const { kind, at, end, people, name, phone, phoneKey: key, note, walkin, loose } = read;
    // (a walk-in: the next one booked there is the shop's to mind, so its table only has to be free now)
    const place = await insertBooking(db, { code, shopId: shop.id, key: input.key, kind: kind.id, what: kind.name, price: kind.price, rates: kind.rates, whole: kind.minutes !== null, at, end, loose, people, name, phone, phoneKey: key, note, status: walkin ? "here" : "confirmed", source: walkin ? "walkin" : "shop", hereAt: walkin ? now : null }, roomOf(plan, kind), read.places, 0, now, walkin ? now + 60_000 : end);
    const one = place === null ? null : await bookingByCode(db, code);
    if (!one) continue;
    const seat = waiter ? moveWaiter(waiter, "seat", "shop", now) : "state";
    if (waiter && seat !== "state" && (await changeWaiter(db, waiter, seat, now)) && waiter.status === "waiting" && !shop.demo) await afterwards(ctx, tellNext(env, shop, plan, waiter, now));
    return json({ booking: member.see(one), now } satisfies BoardMoved, 201);
  }
  return refuse("full");
}

/** How many of those still to come the merchant's home names: today's, then the next days'. */
const HOME_COMING = 3;
/** Whether what a shop's tables came to is money: it says what one costs, or did. */
const hasPrices = (plan: BookingPlan, rows: readonly FloorRow[]): boolean => plan.kinds.some((kind) => kind.price !== null) || rows.some((row) => row.amount > 0);
/** How a shop's floor stands (T86), for whoever works it: from today's board, an example shop's made-up day among it. */
async function floorToday(db: D1Database, who: Who, shop: Pick<MyShop, "rights" | "role">, { plan, shopId, demo, bookings, first, later, codes }: BoardToday, waiting: number, wanted: number, now: number): Promise<ShopFloor> {
  const today = dayNow(plan, now);
  const { until } = stretchOf(plan, today);
  const day = withSamples({ id: shopId, demo }, plan, [today], bookings, now);
  const open = openAt(plan, now);
  const see = seeAs(shop.role === "full" || can(shop.rights, "customers"), !!who.look);
  const coming = day.filter((one) => due(one, now) && one.at < until).sort((a, b) => a.at - b.at);
  // (what's opened after midnight is the evening before's, till six: so is 今天, for whoever counts the till after closing)
  const evening = momentOf(lineDay(plan, now), 12 * 60);
  const last = Array.from({ length: 7 }, (_, n) => vancouverDay(evening - (6 - n) * 86_400_000));
  const rows = !can(shop.rights, "numbers") ? null : demo ? sampleFloor(plan, shopId, last[0], now) : await floorRowsOf(db, shopId, momentOf(last[0], 0), now, plan);
  return {
    on: plan.on,
    today: coming.length,
    fresh: bookings.filter((one) => one.status === "new" && one.end > now).length,
    waiting: waiting + (demo ? sampleLine(plan, shopId, now).length : 0),
    wants: !codes?.on ? 0 : demo ? sampleWants(codes, shopId, plan, day, now).length : wanted,
    first: first || demo,
    unit: plan.unit,
    priced: hasPrices(plan, rows ?? []),
    open: open.open,
    turns: open.open ? open.until : open.next,
    spare: open.open ? spareNow(plan, day.map((one) => heldBy(one, now)).filter((one): one is Held => one !== null), now).free : 0,
    now: floorNow(plan, day, now),
    coming: [...coming, ...later.filter((one) => due(one, now)).sort((a, b) => a.at - b.at)].slice(0, HOME_COMING).map(see).map(({ code, at, what, people, name, status }) => ({ code, at, what, people, name, status })),
    days: rows && last.map((one) => {
      const theirs = rows.filter((row) => row.day === one);
      return { day: one, n: theirs.reduce((sum, row) => sum + row.n, 0), amount: theirs.reduce((sum, row) => sum + row.amount, 0) };
    }),
  };
}
/** What a shop's tables came to (销售报表, T86); nothing where it never took bookings. */
async function floorSales(db: D1Database, shop: Shop, by: "day" | "week" | "month", now: number): Promise<FloorSales | undefined> {
  const plan = await planOf(db, shop.id);
  if (!plan) return undefined;
  // (its days are its evenings, as on its home: past midnight the last one is still the one that's on)
  const evening = momentOf(lineDay(plan, now), 12 * 60);
  const { since, first } = stretchesOf(by, evening);
  if (shop.demo) {
    const week = Array.from({ length: 7 }, (_, n) => sampleBookings(plan, shop.id, vancouverDay(now - (n + 1) * 86_400_000), now)).flat();
    const hours = Array.from({ length: 24 }, () => 0);
    for (const one of week) if (one.status === "done") hours[vancouverHour(one.hereAt ?? one.at)] += 1;
    const report = floorOf(sampleFloor(plan, shop.id, since, now), by, evening);
    return { ...report, unit: plan.unit, priced: hasPrices(plan, []), hours, brought: sampleBrought(await codesOf(db, shop.id), report.total.n) };
  }
  const from = momentOf(first, 6 * 60);
  const [rows, hours, brought] = await Promise.all([floorRowsOf(db, shop.id, momentOf(since, 0), now, plan), floorHoursOf(db, shop.id, from), broughtOf(db, shop.id, from)]);
  return { ...floorOf(rows, by, evening), unit: plan.unit, priced: hasPrices(plan, rows), hours, brought };
}

/** What the shop does with a booking that whoever made it has to hear of. */
const TOLD: Partial<Record<BookingMove["do"], "confirmed" | "moved" | "cancelled">> = { confirm: "confirmed", time: "moved", cancel: "cancelled" };

/** Confirmed, here, gone, not come, called off, another table, more time; or the last of those taken back. */
async function moveOwnBooking(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const move = readMove(await body(req, BOOKING_BODY_MAX));
  if (!move) return refuse("bad");
  const one = ORDER_RE.test(code) ? await bookingByCode(db, code) : null;
  const shop = one && (await shopById(db, one.shopId));
  if (!one || !shop) return refuse("notfound");
  const member = await boardFor(db, who, shop);
  if (!member) return refuse("forbidden");
  const plan = await planOf(db, shop.id);
  const room = roomFor(plan, one);
  const reach = move.do === "time" ? [move.at, move.at + move.minutes * 60_000] : [];
  const change = moveBooking(one, move, room, await heldOf(db, shop.id, Math.min(now, one.at, ...reach) - 86_400_000, Math.max(now, one.end, ...reach) + 86_400_000, now, one.code), now, plan ?? {});
  if (typeof change === "string") return refuse(change);
  if (!(await changeBooking(db, one, change, room, now))) return refuse("busy");
  // (桌码, T91: what a table still wanted when it's closed isn't wanted any more; changed for another, it goes with them)
  if (plan && (move.do === "done" || move.do === "until")) await clearWants(db, shop.id, atOf(plan, one), now, move.do === "until" ? "more" : null);
  if (plan && move.do === "place" && one.status === "here") await carryWants(db, shop.id, atOf(plan, one), { ...atOf(plan, one), place: move.place }, one.hereAt ?? one.at);
  const fresh = await bookingByCode(db, code);
  if (!fresh) return refuse("notfound");
  if (one.status === "new" && one.source === "online") await noteWaits(db, ctx, shop, [wakingMinutes(Math.max(one.createdAt, one.updatedAt), now)]);
  const event = TOLD[move.do];
  if (event && !shop.demo && fresh.source === "online") await afterwards(ctx, tellBooker(env, shop, fresh, event, now));
  if (move.do !== "confirm" && move.do !== "here") await seatsFreed(env, ctx, shop, now);
  return json({ booking: member.see(fresh), now } satisfies BoardMoved);
}

/** 预约提醒: each run of the timer tells the phones that asked, once, that their booking is an hour away. */
async function remindBookings(env: Env, now: number, most: number): Promise<number> {
  const soon = await bookingsSoon(env.DB, now, BOOKING_REMIND, BOOKING_REMIND_BOOKED, 40);
  if (!soon.length) return 0;
  const subs = await subsOf(env.DB, "order", soon.map((one) => bookingRef(one.code)));
  const sends: Parameters<typeof sendPushes>[1][number][] = [];
  const told: string[] = [];
  for (const one of soon) {
    const phones = one.shop.demo ? [] : subs.filter((sub) => sub.ref === bookingRef(one.code));
    if (phones.length && sends.length + phones.length > most) continue;
    for (const sub of phones) sends.push({ sub, message: bookingMessage("soon", sub.lang, one.shop.name, one) });
    told.push(one.code);
  }
  await markBookingsTold(env.DB, told, now);
  await sendPushes(env, sends, now);
  return sends.length;
}

// ---------- 定制 (T83, src/engine/custom.ts; kept by src/server/customs.ts) ----------

const CUSTOM_BODY_MAX = 12_000;
const CUSTOM_PLAN_MAX = 64_000;
/** Asked for by one network in a day; and written down by a shop itself. */
const CUSTOMS_PER_NETWORK = 30;
const CUSTOMS_WRITTEN = 100;
/** Written on one in a day, and pictures sent for one in a day, by each of the two. */
const CUSTOM_NOTES_A_DAY = 60;
const CUSTOM_PHOTOS_A_DAY = 24;
/** A phone's its 我的 and home ask for at once. */
const MY_CUSTOMS_MAX = 20;
/** What ended is still on the shop's list this long. */
const CUSTOM_SHOWN_MS = 60 * 86_400_000;
/** Pictures only the two of them see leave after thirteen months (the same cake again next birthday is easy to find); a visitor's at an example shop with what they asked for. */
const CUSTOM_PHOTO_KEPT = 400 * 86_400;
const DEMO_PHOTO_KEPT = 8 * 86_400;
/** Pictures for the messages on one order, by each of the two, in a day (T162), and by buyers on one network; they outlast what's written with them (clearTalks). */
const TALK_PICTURES_A_DAY = 12;
const TALK_PICTURES_PER_NETWORK = 60;
const TALK_PICTURE_KEPT = (TALK_UNTICKED + TALK_KEPT) / 1000;
/** What an example shop's price starts from where its kind doesn't say. */
const EXAMPLE_PRICE = 6_800;

/** A shop that makes things to order now, with its plan; else why there's nothing to ask for. */
async function maker(db: D1Database, slug: string): Promise<{ shop: Shop; plan: CustomPlan } | Response> {
  const [shop, plan] = await Promise.all([shopBySlug(db, slug), customPlanAt(db, slug)]);
  if (!shop || shop.status === "pending" || !plan) return refuse("notfound");
  return plan.on && shop.status === "live" ? { shop, plan } : refuse("off");
}
async function customOffer(db: D1Database, slug: string, now: number): Promise<CustomOffer | Response> {
  const found = await maker(db, slug);
  if (found instanceof Response) return found;
  const { shop, plan } = found;
  const { name, kind, look, contact, demo } = cardOf(shop, now);
  return { shop: { slug: shop.slug, name, kind, look, contact, demo, ...awayOf(shop, now) }, plan, days: customDays(plan, await takenDays(db, shop.id, vancouverDay(now)), now), now };
}
async function seeCustomOffer(db: D1Database, slug: string, now: number): Promise<Response> {
  const data = await customOffer(db, slug, now);
  return data instanceof Response ? data : json(data satisfies CustomOffer);
}

/** 送货路线 (T115, T118): where a round of these stands before this door, for whoever waits there; nothing where none is on its way. */
function outNow(runs: ReadonlyMap<string, Run> | null, code: string, now: number): { run?: { gone: number; ahead: number } } {
  const run = runs?.get(code);
  const stands = run && standsAt(run, code, now);
  return stands ? { run: stands } : {};
}
/** One as whoever asked for it sees it, with all that's written on it. */
async function customPage(db: D1Database, shop: Shop, one: KeptCustom, now: number): Promise<CustomPage> {
  const [plan, photos] = await Promise.all([customPlanOf(db, shop.id), customPhotosOf(db, [one.code]).then((all) => all.get(one.code) ?? [])]);
  const { color, logo, wechat, phone, email, instagram } = shop.look;
  const { code, kind, what, answers, words, like, day, askedDay, how, address, name, status, quote, depositAt, paidAt, got, backAt, byShop, why, createdAt } = one;
  const { pays } = cardOf(shop, now);
  const toCome = !!plan?.exact && how === "pickup" && day >= vancouverDay(now - DOOR_FOR);
  return {
    custom: { code, kind, what, answers, words, photos: photos.filter((photo) => photo.note === THE_THING).map((photo) => photo.id), like, day, askedDay, how, address, name, status, quote, depositAt, paidAt, got, backAt, byShop, why, createdAt, tail: tailOf(one.phone) },
    notes: await notesOf(db, one.code, photos),
    shop: { slug: shop.slug, name: shop.name, contact: shop.contact, pay: shop.pay, pays, demo: !!shop.demo, color, logo, look: { wechat, phone, email, instagram } },
    place: plan?.address ?? "",
    // (门牌, T111: once it's agreed, and until they have it)
    ...(await doorSaid(toCome && (status === "agreed" || status === "making" || status === "ready"), toCome && (status === "new" || status === "quoted"), () => shopDoorOf(db, shop.id, "custom"))),
    words: plan?.note ?? "",
    ...(await saidOf(db, shop, "custom", one)),
    // 送货路线 (T118): on its way, and how many doors before theirs
    ...outNow(customToBring(one) ? await runsWithMade(db, [one.code], now) : null, customRef(one.code), now),
    now,
  };
}

/** Someone tells a shop what they'd like made. */
async function askCustom(req: Request, env: Env, ctx: ExecutionContext | undefined, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const input = await body(req, CUSTOM_BODY_MAX);
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  if ((await bump(db, `custom:${await networkOf(req)}`, now)) > CUSTOMS_PER_NETWORK) return refuse("limit");
  const found = await maker(db, slug);
  if (found instanceof Response) return found;
  const { shop, plan } = found;
  for (let tries = 0; tries < 3; tries++) {
    const again = await customByKey(db, shop.id, input.key);
    // (sent before, its answer lost on the way: the same one, to the same number only)
    if (again) return again.phone === phoneDigits(input.phone) ? json((await customPage(db, shop, again, now)) satisfies CustomPage) : refuse("inuse");
    const read = readCustom(input, plan, await takenDays(db, shop.id, vancouverDay(now)), now);
    if (typeof read === "string") return refuse(read);
    if ((await openOf(db, shop.id, read.phoneKey)) >= CUSTOMS_PER_PHONE) return refuse("many");
    const code = makeCode(rand, ORDER_LENGTH);
    if (!(await insertCustom(db, shop.id, code, input.key, read, now))) continue;
    const one = await customByCode(db, code);
    if (!one) break;
    if (!shop.demo) await afterwards(ctx, tellShopCustom(env, shop, one, "new", now));
    return json((await customPage(db, shop, one, now)) satisfies CustomPage, 201);
  }
  return refuse("busy");
}

/** One someone holds: its code and the last four digits of its number, wrong tries counted as an order's are. */
async function findCustom(req: Request, db: D1Database, codeText: string, now: number): Promise<{ shop: Shop; one: KeptCustom } | Response> {
  const network = `find:${await networkOf(req)}`;
  const code = tidyOrderCode(codeText);
  const tail = req.headers.get(TAIL_HEADER) ?? "";
  const [tries, one] = await Promise.all([tried(db, "customs", network, [[code, tail]], WRONG_PER_NETWORK, now), ORDER_RE.test(code) ? customByCode(db, code) : null]);
  if ((tries.get(network) ?? 0) >= WRONG_PER_NETWORK) return refuse("limit");
  const error = checkTail(tries, code, tail, one?.phone);
  if (error || !one) return refuse(error ?? "notfound");
  const shop = await shopById(db, one.shopId);
  return shop ? { shop, one } : refuse("notfound");
}
const EXAMPLE_WORDS = { zh: "可以做的！样子照你发的图来，日子也没问题。（示例店自动回复）", en: "We can make it, just like your pictures, for that day. (The example shop answers by itself.)" };
async function seeCustom(req: Request, db: D1Database, url: URL, code: string, now: number): Promise<Response> {
  const found = await findCustom(req, db, code, now);
  if (found instanceof Response) return found;
  const { shop } = found;
  let { one } = found;
  // (an example shop answers a visitor's by itself, a step at a time as they look)
  if (shop.demo && !customOver(one.status)) {
    const plan = await customPlanOf(db, shop.id);
    const kind = plan?.kinds.find((each) => each.id === one.kind);
    const move = exampleMove(one, (kind && customFrom(kind, one.answers)) || EXAMPLE_PRICE, plan?.deposit ?? 0, now, EXAMPLE_WORDS[readLang(url.searchParams.get("lang"))]);
    const change = move && moveCustom(one, move, "shop", now);
    if (change && typeof change !== "string" && (await changeCustom(db, one, { ...change, ...(move.do === "making" && one.quote?.deposit ? { depositAt: now } : {}) }, "shop", now))) one = (await customByCode(db, one.code)) ?? one;
  }
  if (one.forBuyer) await sawCustom(db, one.code, "buyer", now);
  return json((await customPage(db, shop, one, now)) satisfies CustomPage);
}

/** Whoever asked for it says yes to the price, or calls it off. */
async function changeMyCustom(req: Request, env: Env, ctx: ExecutionContext | undefined, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const move = readCustomMove(await body(req, CUSTOM_BODY_MAX));
  if (!move) return refuse("bad");
  const found = await findCustom(req, db, codeText, now);
  if (found instanceof Response) return found;
  const { shop, one } = found;
  const plan = await customPlanOf(db, shop.id);
  const taken = move.do === "agree" && plan?.most ? ((await takenDays(db, shop.id, one.day))[one.day] ?? 0) : 0;
  const change = moveCustom(one, move, "buyer", now, !!plan?.most && taken >= plan.most);
  if (typeof change === "string") return refuse(change);
  if (!(await changeCustom(db, one, change, "buyer", now, move.do === "agree" ? (plan?.most ?? 0) : 0))) return refuse("busy");
  const fresh = await customByCode(db, one.code);
  if (!fresh) return refuse("notfound");
  if (!shop.demo) await afterwards(ctx, tellShopCustom(env, shop, fresh, move.do === "agree" ? "agreed" : "cancelled", now));
  return json((await customPage(db, shop, fresh, now)) satisfies CustomPage);
}

/** A note from whoever asked for it. */
async function writeMyCustom(req: Request, env: Env, ctx: ExecutionContext | undefined, codeText: string, now: number): Promise<Response> {
  const db = env.DB;
  const note = readCustomNote(await body(req, CUSTOM_BODY_MAX));
  if (!note) return refuse("bad");
  const found = await findCustom(req, db, codeText, now);
  if (found instanceof Response) return found;
  const { shop, one } = found;
  if ((await bump(db, `cnote:${one.code}`, now)) > CUSTOM_NOTES_A_DAY) return refuse("limit");
  if (!(await addNote(db, one.code, crypto.randomUUID().replaceAll("-", ""), "buyer", note, now))) return refuse("limit");
  // (one push while the shop hasn't looked: the notes after it are there when it does)
  if (!shop.demo && !one.forShop) await afterwards(ctx, tellShopCustom(env, shop, one, "note", now));
  return json((await customPage(db, shop, (await customByCode(db, one.code)) ?? one, now)) satisfies CustomPage, 201);
}

/** A picture kept for one of these, seen by the two of them alone: of what it should look like (`?for=it`), or for the note it goes with. */
async function keepCustomPicture(req: Request, env: Env, one: KeptCustom, demo: boolean, by: "shop" | "buyer", forIt: boolean, now: number): Promise<Response> {
  const db = env.DB;
  // (settled with the yes; the shop adds the ones it was sent somewhere else)
  if (forIt && (by === "shop" ? customOver(one.status) : one.status !== "new" && one.status !== "quoted")) return refuse("state");
  const copies = await copiesOf(req);
  if (!copies) return refuse("photo");
  const gate = `cphoto:${by}:${one.code}`;
  if ((await used(db, gate, now)) >= CUSTOM_PHOTOS_A_DAY || (await used(db, PHOTOS_ALL, now)) >= PHOTOS_PER_DAY) return refuse("limit");
  if (forIt && ((await customPhotosOf(db, [one.code])).get(one.code) ?? []).filter((photo) => photo.note === THE_THING).length >= CUSTOM_SENT_MAX) return refuse("limit");
  await bump(db, gate, now);
  const id = crypto.randomUUID().replaceAll("-", "");
  const expirationTtl = demo ? DEMO_PHOTO_KEPT : CUSTOM_PHOTO_KEPT;
  await env.PHOTOS.put(customPhotoKey(id, false), copies.large, { metadata: { type: copies.types[0] }, expirationTtl });
  await env.PHOTOS.put(customPhotoKey(id, true), copies.small, { metadata: { type: copies.types[1] }, expirationTtl });
  await keepCustomPhoto(db, one.code, id, by === "shop", forIt ? THE_THING : "", now);
  await bump(db, PHOTOS_ALL, now);
  return json({ id } satisfies Made, 201);
}
async function customPhoto(req: Request, env: Env, url: URL, codeText: string, now: number): Promise<Response> {
  const found = await findCustom(req, env.DB, codeText, now);
  return found instanceof Response ? found : keepCustomPicture(req, env, found.one, !!found.shop.demo, "buyer", url.searchParams.get("for") === THE_THING, now);
}
async function shopCustomPhoto(req: Request, env: Env, url: URL, who: Who, code: string, now: number): Promise<Response> {
  const found = await customForShop(env.DB, who, code);
  return found instanceof Response ? found : keepCustomPicture(req, env, found.one, !!found.shop.demo, "shop", url.searchParams.get("for") === THE_THING, now);
}

/** One of its pictures, to whoever holds it (its last four), or the shop's people. */
async function customPicture(req: Request, env: Env, ctx: ExecutionContext | undefined, code: string, id: string, small: boolean, now: number): Promise<Response> {
  if (!PHOTO_RE.test(id) || !ORDER_RE.test(code)) return refuse("notfound");
  if (req.headers.has(TAIL_HEADER)) {
    const found = await findCustom(req, env.DB, code, now);
    if (found instanceof Response) return found;
  } else {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    const found = await customForShop(env.DB, who, code);
    if (found instanceof Response) return found;
    if (who.look) return refuse("forbidden");
  }
  const its = (await customPhotosOf(env.DB, [code])).get(code) ?? [];
  return its.some((photo) => photo.id === id) ? servePrivate(env, customPhotoKey(id, small)) : refuse("notfound");
}

/** 我的 and home: the ones a phone holds, each with its last four. */
async function seeMyCustoms(req: Request, db: D1Database, now: number): Promise<Response> {
  const input = await body(req, REVIEW_BODY_MAX);
  const asked = Array.isArray(input?.customs) ? (input.customs as unknown[]) : null;
  if (!asked || asked.length > MY_CUSTOMS_MAX) return refuse("bad");
  const network = `find:${await networkOf(req)}`;
  const wanted = new Map<string, string>();
  for (const each of asked) {
    const raw = each && typeof each === "object" ? (each as Record<string, unknown>) : {};
    const code = tidyOrderCode(typeof raw.code === "string" ? raw.code : "");
    if (ORDER_RE.test(code) && typeof raw.tail === "string" && TAIL_RE.test(raw.tail)) wanted.set(code, raw.tail);
  }
  const [tries, found] = await Promise.all([tried(db, "customs", network, wanted, WRONG_PER_NETWORK, now), customsByCodes(db, [...wanted.keys()])]);
  if ((tries.get(network) ?? 0) >= WRONG_PER_NETWORK) return refuse("limit");
  const rows = new Map(found.map((one) => [one.code, one]));
  const out = await runsWithMade(db, [...rows.values()].filter(customToBring).map((one) => one.code), now);
  const shops = new Map<string, Shop | null>();
  const customs: CustomCard[] = [];
  for (const [code, tail] of wanted) {
    const one = rows.get(code);
    if (checkTail(tries, code, tail, one?.phone) || !one) continue;
    if (!shops.has(one.shopId)) shops.set(one.shopId, await shopById(db, one.shopId));
    const shop = shops.get(one.shopId);
    if (shop) customs.push({ code, what: one.what, day: one.day, status: one.status, price: one.quote?.price ?? null, fresh: one.forBuyer, ...outNow(out, customRef(code), now), ...sayable(shop, one), shop: { slug: shop.slug, name: shop.name, color: shop.look.color, logo: shop.look.logo } });
  }
  return json({ customs: await unsaid(db, "custom", customs), now } satisfies MyCustomsPage);
}

async function customPush(req: Request, env: Env, code: string, now: number): Promise<Response> {
  const found = await findCustom(req, env.DB, code, now);
  return found instanceof Response ? found : found.shop.demo ? refuse("demo") : pushSwitch(req, env, "order", customRef(found.one.code), now);
}

/** The shop's phones hear of it; where none asked to, its people's mail does (of a new one, and of a yes), once an hour at most. */
async function tellShopCustom(env: Env, shop: Shop, one: KeptCustom, event: "new" | "agreed" | "cancelled" | "note", now: number): Promise<void> {
  const members = await membersOf(env.DB, shop.id, MEMBERS_PUSHED, true);
  const subs = await subsOf(env.DB, "merchant", members);
  await sendPushes(env, subs.map((sub) => ({ sub, message: shopCustomMessage(event, sub.lang, shop.slug, one) })), now, true);
  if (subs.length || event === "cancelled" || event === "note") return;
  if ((await bump(env.DB, `custommail:${event}:${shop.id}:${Math.floor(now / 3_600_000)}`, now)) > 1) return;
  await mailEach(env, await membersOf(env.DB, shop.id, 1), customNotice(shop.name, one, event), `/my/s/${shop.slug}/customs/${one.code}`);
}
/** …and the phone of whoever asked for it hears what the shop did. */
async function tellAsker(env: Env, shop: Shop, one: KeptCustom, event: "quoted" | "declined" | "ready" | "cancelled" | "back" | "note", now: number): Promise<void> {
  const subs = await subsOf(env.DB, "order", [customRef(one.code)]);
  await sendPushes(env, subs.map((sub) => ({ sub, message: customMessage(event, sub.lang, shop.name, one) })), now);
}

// ---------- the shop's side of it ----------

/** What a shop makes to order: its own page of it. */
async function myCustomSetup(db: D1Database, who: Who, slug: string): Promise<Response> {
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  const [plan, photos, open, door] = await Promise.all([ownCustomPlanOf(db, shop.id), shopPhotos(db, shop.id, 60), openAtShop(db, shop.id), shopDoorOf(db, shop.id, "custom")]);
  const { color, logo } = shop.look;
  return json({ name: shop.name, kind: shop.kind, live: shop.status !== "pending", look: { color, logo }, demo: !!shop.demo, plan: plan && { ...plan, door }, photos, open } satisfies CustomSetup);
}
async function saveCustomSetup(req: Request, db: D1Database, who: Who, slug: string): Promise<Response> {
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  const input = await body(req, CUSTOM_PLAN_MAX);
  const plan = readCustomPlan(input);
  if (typeof plan === "string") return refuse(plan);
  if (!(await theirPhotos(db, shop.id, customPhotos(plan)))) return refuse("photo");
  await saveCustomPlan(db, shop.id, plan, await doorSent(db, shop.id, "custom", input));
  return myCustomSetup(db, who, slug);
}

/** Who may work on what a shop's been asked for, as they may its orders; a name, a number and an address only for those who may see its customers. A visitor to an example shop's back office sees nothing another visitor wrote or sent. */
async function customsFor(db: D1Database, who: Who, shop: Shop): Promise<{ rights: readonly Right[]; whole: boolean; see: (one: KeptCustom) => ShopCustom } | null> {
  const member = await roleAt(db, who, shop.id);
  if (!member || !can(member.rights, "handle")) return null;
  const whole = member.role === "full" || can(member.rights, "customers");
  return {
    rights: member.rights,
    whole,
    see: ({ forBuyer, forShop, ...one }) => ({
      ...one,
      ...(whole ? {} : { name: who.look ? maskName(one.name) : "", phone: who.look ? maskPhone(one.phone) : `••••••${tailOf(one.phone)}`, address: one.address ? "•••" : "" }),
      ...(who.look ? { words: "", photos: [], answers: one.answers.filter((answer) => !answer.own), hidden: true as const } : {}),
      fresh: forShop,
      unseen: forBuyer,
    }),
  };
}
async function customForShop(db: D1Database, who: Who, code: string): Promise<{ shop: Shop; one: KeptCustom; rights: readonly Right[]; whole: boolean; see: (one: KeptCustom) => ShopCustom } | Response> {
  const one = ORDER_RE.test(code) ? await customByCode(db, code) : null;
  const shop = one && (await shopById(db, one.shopId));
  if (!one || !shop) return refuse("notfound");
  const member = await customsFor(db, who, shop);
  return member ? { shop, one, ...member } : refuse("forbidden");
}

async function myCustoms(req: Request, db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const shop = await shopBySlug(db, slug);
  if (!shop) return refuse("notfound");
  const member = await customsFor(db, who, shop);
  if (!member) return refuse("forbidden");
  const read = () => customsFrom(db, who, shop, member, now);
  return shop.demo ? read() : onlyNew(req, revOf(db, shop.id), read);
}
async function customsFrom(db: D1Database, who: Who, shop: Shop, member: NonNullable<Awaited<ReturnType<typeof customsFor>>>, now: number): Promise<Response> {
  const [plan, customs, goods, made, on] = await Promise.all([customPlanOf(db, shop.id), customsOf(db, shop.id, now - CUSTOM_SHOWN_MS), ordersBring(db, shop.id), customsBring(db, shop.id, vancouverDay(now)), runsOn(db, shop.id, now)]);
  const bring = shop.demo ? {} : goods + made || on.length ? { bring: { n: goods + made, ...(on.length ? { runs: on.map((run) => ({ ...howFar(run), mine: run.account === who.id })) } : {}) } } : {};
  return json({ name: shop.name, look: shop.look, demo: !!shop.demo, plan, customs: customs.map(member.see), ...bring, rights: member.rights, now } satisfies CustomsPage);
}

/** 记一单 (T84): one the shop agreed on somewhere else, written down by itself. */
async function writeDownCustom(req: Request, db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const input = await body(req, CUSTOM_BODY_MAX);
  if (!input || typeof input.key !== "string" || !KEY_RE.test(input.key)) return refuse("bad");
  const shop = await shopBySlug(db, slug);
  if (!shop) return refuse("notfound");
  const member = await customsFor(db, who, shop);
  if (!member) return refuse("forbidden");
  const plan = await customPlanOf(db, shop.id);
  if (!plan) return refuse("notfound");
  const read = readWritten(input, plan, now);
  if (typeof read === "string") return refuse(read);
  for (let tries = 0; tries < 3; tries++) {
    // (sent before, its answer lost on the way: the same one)
    const again = await customByKey(db, shop.id, input.key);
    if (again) return json((await shopCustomPage(db, who, { shop, one: again, ...member }, now)) satisfies ShopCustomPage);
    if (!tries && (await bump(db, `cwritten:${shop.id}`, now)) > CUSTOMS_WRITTEN) return refuse("limit");
    const code = makeCode(rand, ORDER_LENGTH);
    if (!(await insertWritten(db, shop.id, code, input.key, read, now))) continue;
    const one = await customByCode(db, code);
    if (one) return json((await shopCustomPage(db, who, { shop, one, ...member }, now)) satisfies ShopCustomPage, 201);
  }
  return refuse("busy");
}

/** One of them with what's written on it, as the shop's people see it. */
async function shopCustomPage(db: D1Database, who: Who, { shop, one, rights, whole, see }: { shop: Shop; one: KeptCustom; rights: readonly Right[]; whole: boolean; see: (one: KeptCustom) => ShopCustom }, now: number): Promise<ShopCustomPage> {
  const key = phoneKey(one.phone);
  const [plan, photos, days, about] = await Promise.all([customPlanOf(db, shop.id), customPhotosOf(db, [one.code]).then((all) => all.get(one.code) ?? []), takenDays(db, shop.id, one.day), whole ? notesAbout(db, shop.id, [key]) : null]);
  const notes = who.look ? [] : await notesOf(db, one.code, photos);
  const counted = one.status === "agreed" || one.status === "making" || one.status === "ready" || one.status === "done";
  return {
    custom: see({ ...one, photos: photos.filter((photo) => photo.note === THE_THING).map((photo) => photo.id) }), notes,
    shop: { slug: shop.slug, name: shop.name, look: shop.look, demo: !!shop.demo }, plan, thatDay: Math.max(0, (days[one.day] ?? 0) - (counted ? 1 : 0)), ...(about && { about: about[key] ?? null }), rights, now,
  };
}
async function myCustom(db: D1Database, who: Who, code: string, now: number): Promise<Response> {
  const found = await customForShop(db, who, code);
  if (found instanceof Response) return found;
  if (found.one.forShop && !who.look) await sawCustom(db, code, "shop", now);
  return json((await shopCustomPage(db, who, found, now)) satisfies ShopCustomPage);
}

/** What the shop does with one that whoever asked for it has to hear of. */
const CUSTOM_TOLD: Partial<Record<CustomMove["do"], "quoted" | "declined" | "ready" | "cancelled" | "back">> = { quote: "quoted", decline: "declined", ready: "ready", cancel: "cancelled", gaveback: "back" };

/** Priced, turned down, being made, ready, handed over, its deposit or all of it in; or the last step taken back. */
async function moveMyCustom(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const move = readCustomMove(await body(req, CUSTOM_BODY_MAX));
  if (!move) return refuse("bad");
  const found = await customForShop(db, who, code);
  if (found instanceof Response) return found;
  const change = moveCustom(found.one, move, "shop", now);
  if (typeof change === "string") return refuse(change);
  if (!(await changeCustom(db, found.one, change, "shop", now))) return refuse("busy");
  const one = await customByCode(db, code);
  if (!one) return refuse("notfound");
  const event = CUSTOM_TOLD[move.do];
  if (event && !found.shop.demo) await afterwards(ctx, tellAsker(env, found.shop, one, event, now));
  return json((await shopCustomPage(db, who, { ...found, one }, now)) satisfies ShopCustomPage);
}

async function writeShopCustom(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, code: string, now: number): Promise<Response> {
  const db = env.DB;
  const note = readCustomNote(await body(req, CUSTOM_BODY_MAX));
  if (!note) return refuse("bad");
  const found = await customForShop(db, who, code);
  if (found instanceof Response) return found;
  if ((await bump(db, `cnote:shop:${code}`, now)) > CUSTOM_NOTES_A_DAY) return refuse("limit");
  if (!(await addNote(db, code, crypto.randomUUID().replaceAll("-", ""), "shop", note, now))) return refuse("limit");
  if (!found.shop.demo && !found.one.forBuyer) await afterwards(ctx, tellAsker(env, found.shop, found.one, "note", now));
  return json((await shopCustomPage(db, who, { ...found, one: (await customByCode(db, code)) ?? found.one }, now)) satisfies ShopCustomPage, 201);
}

// ---------- asking to open a shop ----------

/** Mail through the rooms server's door, best effort: one that doesn't go out is noted and passed by (the pages show the same). */
async function mailEach(env: Env, to: readonly string[], mail: { subject: string; text: string }, page = "/my"): Promise<void> {
  for (const email of to) {
    try {
      const sent = await doorOf(env).send({ app: "tuan", to: email, ...mail, link: `https://changle.ca${BASE}${page}`, lang: "zh" });
      if (sent.status === "sent") continue;
      missed(`mail ${sent.status}`, "", sent);
      if (sent.status === "full") return;
    } catch (e) {
      missed("mail", e);
    }
  }
}

/** Work after the answer, which never fails it: the request doesn't wait for it, unless there's nothing to keep it going (the tests). */
async function afterwards(ctx: ExecutionContext | undefined, work: Promise<void>): Promise<void> {
  const done = work.catch((e) => missed("afterwards", e));
  if (ctx) ctx.waitUntil(done);
  else await done;
}

/** The site's owner hears of an application (`again`: sent again after being sent back). */
async function tellOwners(env: Env, application: NewApplication, email: string, again: boolean, now: number): Promise<void> {
  const owners = await ownersSince(env.DB, now - OWNER_SEEN_MS, OWNERS_TOLD);
  await mailEach(env, owners, appliedNotice(application.words.name, application.words.kind, email, again), "/my/owner");
}

/**
 * An account asks to open a shop: the shop is made at once, still pending (no page of its own, its
 * group buys hidden, no orders), run by this account, and the owner hears of it. While the asking
 * is open (waiting, or sent back), sending it again changes it: its address, its words, the note.
 * An account runs one shop it asked for; any more go through the owner.
 */
async function applyForShop(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, now: number): Promise<Response> {
  const db = env.DB;
  const open = await openApplicationOf(db, who.email);
  const sent = await body(req, ORDER_BODY_MAX);
  // (a box nobody sees: a page a phone filled in by itself empties it, and asks once more)
  if (isRobot(req, env.TRAPS, ctx, "shop", sent)) return refuse("again");
  const read = readApplication(sent, open?.shop, now);
  if (!read.ok) return refuse(read.error);
  const network = `apply:${await networkOf(req)}`;
  if ((await used(db, network, now)) >= APPLY_PER_NETWORK) return refuse("limit");
  const { application } = read;

  if (open) {
    if (!(await resendApplication(db, open.shopId, application, now))) return refuse("taken");
    await bump(db, network, now);
    // sent back and changed: the owner looks again (changed while waiting: they haven't looked yet)
    if (open.state === "returned") await afterwards(ctx, tellOwners(env, application, who.email, true, now));
    return json({ id: application.slug } satisfies Made);
  }
  if (await runsOrAsked(db, who.email)) return refuse("applied");
  if ((await used(db, APPLY_ALL, now)) >= APPLY_PER_DAY) return refuse("limit");
  if (!(await insertApplication(db, application, who, `s${makeCode(rand, 10, true)}`, now))) return refuse("taken");
  await bump(db, network, now);
  await bump(db, APPLY_ALL, now);
  await afterwards(ctx, tellOwners(env, application, who.email, false, now));
  return json({ id: application.slug } satisfies Made, 201);
}

// ---------- pictures of the goods ----------

// Share only plain results within this isolate, never a response stream or the picture.
// The photo id is content-based. Rights, ownership and KV presence are checked even on hits.
type DraftResult = AiItem | null | "busy";
const drafts = new Map<string, { until: number; result: Promise<DraftResult> }>();

async function aiBulkInterest(req: Request, db: D1Database, who: Who, slug: string, now: number): Promise<Response> {
  const shop = await shopBySlug(db, slug);
  // Site-wide access and a helper's goods permission are not ownership.
  const member = shop && await memberRole(db, shop.id, who.email);
  if (!shop || !member) return refuse("notfound");
  if (member.role !== "full") return refuse("forbidden");
  if (shop.demo) return json({ ask: false });
  const { event, item } = (await body(req, 512)) ?? {};
  if (event === "used") {
    if (typeof item !== "string" || !/^[A-Za-z0-9_-]{1,24}$/.test(item)) return refuse("bad");
    return json({ ask: await recordAiBulk(db, shop.id, { event, item }, now) });
  }
  if (event !== "shown" && event !== "yes" && event !== "no" && event !== "saved") return refuse("bad");
  await recordAiBulk(db, shop.id, { event }, now);
  return json({ ask: false });
}

async function writeItem(req: Request, env: Env, who: Who, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const here = await atShop(db, who, slug, "goods");
  if (here instanceof Response) return here;
  const { shop } = here;
  if (!env.ANTHROPIC_API_KEY) return refuse("off");

  const { photo, lang, note = "" } = (await body(req, 2_000)) ?? {};
  if (typeof photo !== "string" || !PHOTO_RE.test(photo) || (lang !== "zh" && lang !== "en") ||
      typeof note !== "string" || note.length > 60 || contactHint(note)) return refuse("bad");
  if (!(await ownsPhoto(db, shop.id, photo))) return refuse("bad");
  const { value, metadata } = await env.PHOTOS.getWithMetadata<{ type?: string }>(photoKey(photo, false), "arrayBuffer");
  if (!value) return refuse("bad");
  const type = metadata?.type === "image/webp" ? "image/webp" : "image/jpeg";
  const sections = (await itemSections(db, shop.id)).filter(section => !contactHint(section)).sort();
  const day = vancouverDay(now);
  const key = await sha256(JSON.stringify([day, shop.id, photo, note.trim(), shop.kind, sections, lang, LISTING_MODEL]));
  for (const [id, entry] of drafts) if (entry.until <= now) drafts.delete(id);
  let pending = drafts.get(key)?.result;
  if (!pending) {
    const generate = async (): Promise<DraftResult> => {
      const minute = Math.floor(now / 60_000);
      const account = await sha256(who.id);
      const network = await networkOf(req);
      if (await bump(db, `ai-item:user:${account}:${minute}`, now) > 10 ||
          await bump(db, `ai-item:net:${network}:${minute}`, now) > 30 ||
          !(await takeAiUse(db, day, shop.id))) return "busy";
      return describeItem(env.ANTHROPIC_API_KEY!, value, type, shop.kind, sections, lang, note.trim());
    };
    pending = generate();
    drafts.set(key, { until: now + 5 * 60_000, result: pending });
  }
  try {
    const item = await pending;
    if (item && item !== "busy") return json(item);
    drafts.delete(key);
    return item === "busy" ? json({ error: "busy" }, 429) : json({ error: "photo" }, 422);
  } catch {
    drafts.delete(key);
    return refuse("ai");
  }
}

/** A medium copy (T61) for a picture kept without one: the bytes in KV, then the picture marked. */
async function keepMedium(env: Env, id: string, medium: { bytes: Uint8Array; type: PhotoType }): Promise<void> {
  if ((await photoMedium(env.DB, id)) !== false) return;
  await env.PHOTOS.put(photoKey(id, "m"), medium.bytes, { metadata: { type: medium.type } });
  await noteMedium(env.DB, id, medium.bytes.length);
}

/** A merchant sends a picture of their goods: the copies their phone made, kept once by the large one's name. */
async function takePhoto(req: Request, env: Env, who: Who, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  // (goods' pictures, and the shop's own: its cover, logo and album, which 店铺设置 covers)
  const here = await atShop(db, who, slug, "goods", "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  const copies = await copiesOf(req);
  if (!copies) return refuse("photo");
  const id = await photoId(copies.large);
  if (await hasPhoto(db, id)) {
    // (sent before without a medium copy: this one brings it, where the picture is this shop's own)
    if (copies.medium && (await ownsPhoto(db, shop.id, id))) await keepMedium(env, id, copies.medium);
    return json({ id } satisfies Made);
  }
  const gate = `photo:${shop.id}`;
  if ((await used(db, gate, now)) >= PHOTOS_PER_SHOP || (await used(db, PHOTOS_ALL, now)) >= PHOTOS_PER_DAY) return refuse("limit");
  await env.PHOTOS.put(photoKey(id, false), copies.large, { metadata: { type: copies.types[0] } });
  await env.PHOTOS.put(photoKey(id, true), copies.small, { metadata: { type: copies.types[1] } });
  if (copies.medium) await env.PHOTOS.put(photoKey(id, "m"), copies.medium.bytes, { metadata: { type: copies.medium.type } });
  await keepPhoto(db, id, shop.id, copies.large.length + copies.small.length + (copies.medium?.bytes.length ?? 0), now, !!copies.medium);
  await bump(db, gate, now);
  await bump(db, PHOTOS_ALL, now);
  return json({ id } satisfies Made, 201);
}

// ---------- the site's owner ----------

async function makeShop(req: Request, db: D1Database, now: number): Promise<Response> {
  const raw = await body(req, ORDER_BODY_MAX);
  const action = raw && typeof raw === "object" && "action" in raw ? raw.action : "create";
  if (action === "update") {
    const read = readShop(raw, true);
    if (!read.ok) return refuse(read.error);
    if (!await updateShop(db, read.shop, now)) return refuse("notfound");
    return json({ id: read.shop.slug } satisfies Made);
  }
  if (action !== "create") return refuse("bad");
  const read = readShop(raw);
  if (!read.ok) return refuse(read.error);
  if (!await saveShop(db, read.shop, `s${makeCode(rand, 10, true)}`, now)) return refuse("taken");
  return json({ id: read.shop.slug } satisfies Made);
}

/** 帮人开店 (T122): a shop got ready for somebody, under its name's own address, or that and a few letters where another shop has it. */
async function makeGive(req: Request, db: D1Database, now: number): Promise<Response> {
  const read = readGive(await body(req, ORDER_BODY_MAX));
  if (typeof read === "string") return refuse(read);
  if ((await givesWaiting(db)) >= GIVES_MAX) return refuse("limit");
  const first = suggestSlug(read.name, read.kind);
  for (let at = 0; at < 6; at++) {
    const slug = at ? `${first.slice(0, 30).replace(/-$/, "")}-${makeCode(rand, 4, true)}` : first;
    if (await insertGive(db, slug, read, `s${makeCode(rand, 10, true)}`, makeCode(rand, GIVE_LENGTH, true), now + GIVE_MS, now)) return json({ id: slug } satisfies Made, 201);
  }
  return refuse("busy");
}
/** …its link anew: whoever has the last one can't take it any more. */
async function renewLink(db: D1Database, slug: string, now: number): Promise<Response> {
  const shop = await shopBySlug(db, slug);
  const give = shop && (await renewGive(db, shop.id, makeCode(rand, GIVE_LENGTH, true), now + GIVE_MS, now));
  return give ? json(give satisfies Give) : refuse("notfound");
}
/** …as whoever has its link looks it over (GET), and takes it (POST, with its words as they left them and the declaration ticked): theirs, and open. */
async function takeShop(req: Request, env: Env, ctx: ExecutionContext | undefined, who: Who, key: string, now: number): Promise<Response> {
  const db = env.DB;
  const given = GIVE_RE.test(key) ? await giveAt(db, key) : null;
  if (!given) return refuse("notfound");
  // (theirs already: tapped twice, or the link opened again)
  if (given.takenBy !== null) return given.takenBy === who.email ? json({ id: given.slug } satisfies Made) : refuse("given");
  if (who.owner) return refuse("forbidden");
  if (given.until <= now) return refuse("over");
  const shop = await shopBySlug(db, given.slug);
  if (!shop) return refuse("notfound");
  if (req.method === "GET") return json({ shop: cardOf(shop, now) } satisfies TakePage);
  const read = readApplication(await body(req, ORDER_BODY_MAX), shop, now);
  if (!read.ok) return refuse(read.error);
  const { application } = read;
  const got = await takeGive(db, given.shopId, key, application, who, now);
  if (got !== "ok") return refuse(got === "taken" ? "taken" : "given");
  const tell = async () => {
    await mailEach(env, [who.email], yoursNotice(application.words.name));
    await mailEach(env, await ownersSince(db, now - OWNER_SEEN_MS, OWNERS_TOLD), takenNotice(application.words.name, who.email), "/my/owner");
  };
  await afterwards(ctx, tell());
  return json({ id: application.slug } satisfies Made, 201);
}

/** The owner answers an application still open; the merchant who asked hears of it by mail. */
async function answerApplication(req: Request, env: Env, ctx: ExecutionContext | undefined, slug: string, now: number): Promise<Response> {
  const input = await body(req, ORDER_BODY_MAX);
  const read = readDecision(input);
  if (!read.ok) return refuse(read.error);
  const asked = await applicationAt(env.DB, slug);
  if (!asked) return refuse("notfound");
  if (asked.state === "accepted" || asked.state === "declined") return refuse("decided");
  if (read.decision.do === "accept" && input?.revision !== await sha256(asked.snapshot)) return refuse("busy");
  if (!(await decideApplication(env.DB, asked.shopId, read.decision, now, asked.snapshot))) return refuse("busy");
  await afterwards(ctx, mailEach(env, [asked.email], decidedNotice(read.decision, asked.name, asked.kind)));
  return json({ id: slug } satisfies Made);
}

// ---------- the pages ----------

/**
 * The page itself: never kept by a phone, and nothing on it may run but the site's own files and
 * one thing of Cloudflare's: the visitor statistics it adds to every page of changle.ca (Web
 * Analytics, from static.cloudflareinsights.com, reporting to this site's own /cdn-cgi/rum or to
 * cloudflareinsights.com). It talks to one other address: the site's own sign-in at rooms.changle.ca,
 * where a merchant signs in (src/client/ui/SignIn.tsx), and whose pictures of a buyer's own friends it shows them
 * (src/client/ui/ToFriends.tsx). An order's address holds its code, so no
 * other site is told where a visitor came from. Not for search engines, home aside: a group buy is for the people its link
 * was sent to, an order for its buyer, and a merchant's pages for the merchant.
 */
const PAGE_HEADERS: Record<string, string> = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'self'; img-src 'self' data: https://rooms.changle.ca; style-src 'self' 'sha256-SREix9zPMZHrSuo8zRSjb672r1gsHIh96MJuaZq6iJo='; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com https://rooms.changle.ca; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "referrer-policy": "same-origin",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex, nofollow",
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "cross-origin-opener-policy": "same-origin-allow-popups",
  "permissions-policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
};
const plain = (text: string, status: number) => new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex, nofollow" } });

/** What a merchant wrote, as a page's card says it to whoever asked for it (T103): by the translations its own data carries; as it's written where nobody said what they read. */
function cardWords(req: Request, boot: { data: unknown } | undefined): { lang: "zh" | "en" | null; say: (text: string) => string; other: (text: string) => string | undefined } {
  const lang = askedLang(req.headers.get("accept-language"));
  const words = new Map(Object.entries((boot?.data as Worded | undefined)?.saying ?? {}));
  return { lang, say: (text) => (lang ? inLang(text, lang, words) : text), other: (text) => words.get(text) };
}

/** After an example shop's name, in the tab and on the card its link becomes: nobody should take it for a real one there either. */
const exampleMark = (lang: "zh" | "en" | null): string => (lang === "zh" ? "（示例店）" : lang === "en" ? " (example shop)" : "（示例店 Example shop）");

/**
 * The one file every page is, under `status`; with `title`, named for what it shows (the tab, and
 * the card a shared link becomes). `listed`: search engines may list it (home only).
 */
async function shell(env: Env, url: URL, title: string | null, status: number, listed = false, card?: { goods: string[]; photo: string | null; line?: string; image?: string }, found?: { canonical: string; data: Record<string, unknown> }, boot?: { path: string; data: unknown }, first?: string | null): Promise<Response> {
  const merchant = url.pathname === `${BASE}/my` || url.pathname.startsWith(`${BASE}/my/`);
  const file = await env.ASSETS.fetch(new URL(merchant ? `${BASE}/merchant` : `${BASE}/`, url));
  if (!file.ok) return plain("not found", 404);
  const headers = new Headers(file.headers);
  for (const [name, value] of Object.entries(PAGE_HEADERS)) headers.set(name, value);
  if (listed) headers.delete("x-robots-tag");
  // (装修店铺 on a computer has the shop's page beside its settings, T97: this site alone may frame that one)
  if (url.searchParams.has("mirror") && url.pathname.startsWith(`${BASE}/s/`)) headers.set("content-security-policy", PAGE_HEADERS["content-security-policy"].replace("frame-ancestors 'none'", "frame-ancestors 'self'"));
  let res = new Response(file.body, { status, headers });
  // (a page brings its own script, and a buyer's its styles: every page's are in the file, marked with the page they're
  // for, and the others' are taken out. "": the usual styles, for the pages every script has)
  const wanted = scriptOf(url);
  res = new HTMLRewriter().on("[data-for]", { element: (el) => void (el.getAttribute("data-for") !== wanted && el.remove()) }).transform(res);
  // what the page shows, as data it reads before it draws (written as text: "<" can't end the script it's in)
  // (T61: the first picture the page shows, asked for as the page arrives rather than once its script has run; an
  // address of our own, made here from a picture's name)
  const early = first ? `<link rel="preload" as="image" href="${first}" fetchpriority="high" />` : "";
  const booted = (boot ? `<script id="boot" type="application/json">${JSON.stringify(boot).replace(/</g, "\\u003c")}</script>` : "") + early;
  if (!title) return booted ? new HTMLRewriter().on("head", { element: (el) => void el.append(booted, { html: true }) }).transform(res) : res;
  const named = `${title} · 温村好物 Van Finds`;
  // A merchant wrote it: it goes in as text, never as markup. (Inside an attribute the rewriter
  // sees to the quotes; the rest is done here, so the card says exactly what was typed.)
  const attribute = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inAttribute = attribute(named);
  // a group buy's card also says what's in it, and shows its first picture (where the app shows a card's picture);
  // a shop's, its line and its cover
  const between = card?.goods.some((one) => langOf(one) === "zh") ? "、" : ", ";
  const goods = card?.line ? attribute(card.line) : card?.goods.length ? attribute(card.goods.slice(0, 6).join(between) + (card.goods.length > 6 ? "…" : "")) : null;
  const picture = card?.photo ? `${url.origin}${BASE}/img/${card.photo}` : (card?.image ?? null);
  // a page search engines may list (a shop that's shown): its line as its description, its one
  // address, and what it is as data (written as text: "<" can't end the script it's in)
  const head = [
    picture ? `<meta property="og:image" content="${picture}" />` : "",
    found ? `<link rel="canonical" href="${found.canonical}" />` : "",
    found ? `<script type="application/ld+json">${JSON.stringify(found.data).replace(/</g, "\\u003c")}</script>` : "",
    booted,
  ].join("");
  return new HTMLRewriter()
    .on("title", { element: (el) => void el.setInnerContent(named) })
    .on('meta[property="og:title"]', { element: (el) => void el.setAttribute("content", inAttribute) })
    .on('meta[property="og:description"]', { element: (el) => void (goods && el.setAttribute("content", goods)) })
    .on('meta[name="description"]', { element: (el) => void (found && card?.line && el.setAttribute("content", attribute(card.line))) })
    .on("head", { element: (el) => void (head && el.append(head, { html: true })) })
    .transform(res);
}

/** Which of the app's scripts a page is in, a buyer's or a merchant's ("": none of its own). */
function scriptOf(url: URL): string {
  const parts = url.pathname.slice(BASE.length).split("/").filter(Boolean).map(unescaped);
  if (parts[0] === "my") return merchantRoute(parts) ?? "";
  return parts.length === 1 && (parts[0] === "sell" || parts[0] === "hall") ? parts[0] : (buyerScript(parts, url.searchParams) ?? "");
}

/**
 * 翻页不闪白 (T107, src/engine/has.ts): a page whose scripts the phone says it has holds its first frame until it's
 * drawn, so the page before stays in sight until then and nothing blank shows between the two. (The usual pages wear
 * the styles they share there: it has those as well.)
 */
function held(req: Request, url: URL, res: Response): Response {
  if (!res.headers.get("content-type")?.startsWith("text/html")) return res;
  const has = readHas(req.headers.get("cookie"));
  const page = scriptOf(url);
  if (!has.size || !page) return res;
  let hold = false;
  let usual: string | null = null;
  return new HTMLRewriter()
    .on('meta[name="build"]', { element: (el) => void (hold = has.get(el.getAttribute("content") ?? "")?.has(page) ?? false) })
    .on('meta[name="usual-styles"]', { element: (el) => void (usual = el.getAttribute("content")) })
    .on('link[rel="stylesheet"][data-for]', {
      element: (el) => {
        if (!hold || !usual || !USUAL_PAGES.includes(page)) return;
        el.setAttribute("href", usual);
        el.setAttribute("data-for", "");
      },
    })
    .on('head script[type="module"]', { element: (el) => void (hold && el.setAttribute("blocking", "render")) })
    .transform(res);
}

/**
 * 回来就是原来的样子 (T124, src/client/back.ts): a page the browser may keep whole in its memory while another document is shown,
 * and show again at once when it's gone back to. Safari never does with a page that says `no-store`. It's still never read
 * from the disk, where it would be an old version's: it says it's never the same twice (`Vary: *`). Only for a phone that
 * has said its service worker can put such a page away.
 */
function stays(req: Request, res: Response): Response {
  if (res.status !== 200 || !res.headers.get("content-type")?.startsWith("text/html") || !readHas(req.headers.get("cookie")).has(KEEPS)) return res;
  const headers = new Headers(res.headers);
  headers.set("cache-control", "private, no-cache");
  headers.set("vary", "*");
  return new Response(res.body, { status: res.status, headers });
}

/** The first picture home shows (T61), as its page asks for it: 为你推荐's first tile with one, as a phone that remembers
 * nothing has it (T113, src/engine/foryou.ts homeRow); a small square. (A phone that remembers what it likes may have
 * another there: then this one is asked for early, no more. Where promoted goods stand first, each phone has an order of
 * its own: which it is, only the phone knows.) */
function homeFirst(data: HomePage, now: number): string | null {
  const best = data.top?.best ?? [];
  if (!best.length && data.top?.picks.length) return null;
  const apart = new Set(data.sales.filter((good) => good.sale && good.sale.from <= now && now < good.sale.until).map((good) => `${good.offerId}:${good.id}`));
  const good = homeRow(best, [], data.goods, new Set(data.shops.filter((shop) => shop.demo).map((shop) => shop.slug)), apart).find((one) => one.photo);
  return good?.photo && PHOTO_RE.test(good.photo) ? `${BASE}/img/${good.photo}/s` : null;
}

/** …and 商家: the first shop's first good on its card, or its cover. */
function shopsFirst(data: HomePage): string | null {
  const shop = data.shops[0];
  const good = shop && data.goods.find((one) => one.shop.slug === shop.slug && one.photo)?.photo;
  if (good && PHOTO_RE.test(good)) return `${BASE}/img/${good}/s`;
  return shop?.cover && PHOTO_RE.test(shop.cover) ? `${BASE}/img/${shop.cover}/m` : null;
}

/** A shop as search engines read it (schema.org): what kind of place, its name, line, address, picture, and how to reach it where it says. */
function storeData(shop: Shop, url: string, line: string, image: string | null, also?: string): Record<string, unknown> {
  const type = shop.kind === "bakery" ? "Bakery" : shop.kind === "kitchen" ? "FoodEstablishment" : "Store";
  const phone = shop.look.phone.length === 10 ? `+1${shop.look.phone}` : shop.look.phone ? `+${shop.look.phone}` : undefined;
  return {
    "@context": "https://schema.org",
    "@type": type,
    name: shop.name,
    alternateName: also,
    description: line || undefined,
    url,
    image: image ?? undefined,
    telephone: phone,
    sameAs: shop.look.instagram ? [`https://instagram.com/${shop.look.instagram}`] : undefined,
    areaServed: "Greater Vancouver",
  };
}

/** One of a shop's own goods as search engines read it (schema.org): its name, words, pictures, its price in dollars and whether it can be had; by weight, include the quoted quantity. On sale, its sale's price, good until the sale is over. */
function productData(shop: Shop, item: Item, url: string, images: string[], available: boolean, now: number): Record<string, unknown> {
  const quote = labelAt(item, now, "en");
  const price = (quote.price / 100).toFixed(2);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: item.variant ? `${item.name} · ${item.variant}` : item.name,
    description: item.detail || undefined,
    image: images.length ? images : undefined,
    url,
    brand: { "@type": "Brand", name: shop.name },
    offers: {
      "@type": "Offer",
      url,
      price,
      priceCurrency: "CAD",
      // (its last day here: past five in the afternoon it's tomorrow by the clock of UTC)
      priceValidUntil: quote.until !== null ? vancouverDay(quote.until) : undefined,
      priceSpecification: quote.unitCode ? {
        "@type": "UnitPriceSpecification", price, priceCurrency: "CAD", unitCode: quote.unitCode,
        referenceQuantity: { "@type": "QuantitativeValue", value: item.unit === "g" ? 100 : 1, unitCode: quote.unitCode },
      } : undefined,
      availability: `https://schema.org/${available ? "InStock" : "OutOfStock"}`,
      seller: { "@type": "Organization", name: shop.name },
    },
  };
}

/** The 开店 page's title and line, as a search or a link sent on shows them (the page itself says them in the reader's language: src/client/i18n-sell.ts). */
// (the halls' page, T94, for whoever runs a place with tables, rooms or chairs)
const HALL_TITLE = "台球厅、KTV、美甲的预约和开台 Bookings for halls, karaoke and salons";
const HALL_LINE = "客人在手机上看空位、约时间、排号、点喝的，你点一下就开台、结账。现在免费，不抽成。People see what's free, book, wait in line and order from their table; you open it and close its bill with one tap. Free now, and no cut.";
// (商家, T129: the shops, a place of the app's own)
const SHOPS_TITLE = "大温的小店 Small shops in Greater Vancouver";
const SHOPS_LINE = "私厨、烘焙、农场、手作，还有能约位的店，都在这里。Home kitchens, bakeries, farms, makers and places to book, all in one list.";
const SELL_TITLE = "开一家自己的小店 Open a shop of your own";
const SELL_LINE = "私厨、烘焙、手作、团购：手机上三步开店，顾客在微信里点开就能下单。不抽成，现在开店免费。Home kitchens, bakes, handmade and group buys: open a shop in three steps on your phone. No cut, and free to open now.";

/** 帮人开店 (T122): what the card of its link says. */
const GIVEN_LINE = "给你开好的店，点开看看，喜欢就收下。A shop made ready for you: have a look, and it's yours if you like it.";

/** The shops search engines may find (shown on home, taking orders): their pages, and the 开店 page, for robots.txt to point at. */
async function sitemap(env: Env, url: URL): Promise<Response> {
  await ensureSchema(env.DB);
  const { slugs, goods } = await stands(env.DB, "sitemap", Date.now(), env.VERSION?.id ?? "", async () => {
    const [slugs, goods] = await Promise.all([listedShops(env.DB, 1000), listedGoods(env.DB, 4000)]);
    return { slugs, goods };
  }, 3_600_000);
  const pages = [`${BASE}/shops`, `${BASE}/sell`, `${BASE}/hall`, ...slugs.map((slug) => `${BASE}/s/${slug}`), ...goods.map((good) => `${BASE}/t/${good.offerId}/${good.itemId}`)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((page) => `  <url><loc>${url.origin}${page}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(body, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
}

/** Which page an address is. The page for an order is the same whether or not there is such an order. */
async function page(req: Request, env: Env, url: URL, parts: string[]): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") return plain("method not allowed", 405);
  // the 开店 page's films, a piece at a time (src/server/media.ts)
  if (parts[0] === "assets" && parts[1] === "media" && parts.length === 3) return serveMedia(req, env.ASSETS, url);
  // a script, a style or a font that isn't there (the ones that are never reach the Worker)
  if (parts[0] === "assets") return plain("not found", 404);
  const [a, b] = parts;
  const n = parts.length;
  // home is at /tuan/; /tuan, and the preview it was until it went on the site's Tools tab, lead there
  if ((n === 0 && url.pathname === BASE) || (n === 1 && a === "preview")) return Response.redirect(new URL(`${BASE}/`, url).toString(), 301);
  // (home, and 商家 (T129): two pages of one answer, so going from one to the other asks for nothing)
  if (n === 0 || (n === 1 && a === "shops")) {
    let home: HomePage | null = null;
    const boot = await bootOf(env.DB, async () => {
      await ensureSchema(env.DB);
      home = await homeNow(env, Date.now());
      return { path: "/home", data: home };
    }, n ? "/shops" : "/");
    if (n === 0) return shell(env, url, null, 200, true, undefined, undefined, boot, home ? homeFirst(home, Date.now()) : null);
    const address = `${url.origin}${BASE}/shops`;
    return shell(env, url, SHOPS_TITLE, 200, true, { goods: [], photo: null, line: SHOPS_LINE }, { canonical: address, data: { "@context": "https://schema.org", "@type": "CollectionPage", name: SHOPS_TITLE, description: SHOPS_LINE, url: address, inLanguage: ["zh-CN", "en"] } }, boot, home ? shopsFirst(home) : null);
  }
  if (n === 1 && a === "sitemap.xml") return sitemap(env, url);
  // 开店: for whoever might open a shop, so search engines may list it, and a link to it shows its picture
  if (n === 1 && a === "sell") {
    const address = `${url.origin}${BASE}/sell`;
    return shell(env, url, SELL_TITLE, 200, true, { goods: [], photo: null, line: SELL_LINE, image: `${url.origin}${BASE}/share/sell.jpg` }, { canonical: address, data: { "@context": "https://schema.org", "@type": "WebPage", name: SELL_TITLE, description: SELL_LINE, url: address, inLanguage: ["zh-CN", "en"] } });
  }
  // the carts and 我的: what this phone remembers, so nothing to find in a search
  if (n === 1 && a === "hall") {
    const address = `${url.origin}${BASE}/hall`;
    return shell(env, url, HALL_TITLE, 200, true, { goods: [], photo: null, line: HALL_LINE, image: `${url.origin}${BASE}/share/hall.jpg` }, { canonical: address, data: { "@context": "https://schema.org", "@type": "WebPage", name: HALL_TITLE, description: HALL_LINE, url: address, inLanguage: ["zh-CN", "en"] } });
  }
  // 示例店 (T94): one of its tables somebody plays at, for the halls' page to lead to (its codes are nobody's secret);
  // one that hasn't any leads to its own page
  if (n === 3 && a === "s" && parts[2] === "table" && SLUG_RE.test(b)) {
    const shop = await ensureSchema(env.DB).then(() => shopBySlug(env.DB, b));
    if (!shop?.demo) return shell(env, url, null, 404);
    const [plan, codes] = await Promise.all([planOf(env.DB, shop.id), codesOf(env.DB, shop.id)]);
    const now = Date.now();
    const here = plan && sampleBookings(plan, shop.id, dayNow(plan, now), now).find((one) => one.status === "here");
    const at = plan && codes?.on ? `/${spotRef(codes.mark, here ? atOf(plan, here) : { kind: plan.shared ? null : plan.kinds[0].id, place: 1 })}` : "";
    return Response.redirect(`${url.origin}${BASE}/s/${b}${at}`, 302);
  }
  if (n === 1 && (a === "cart" || a === "me" || a === "privacy")) return shell(env, url, null, 200);
  if (n === 2 && a === "o" && ORDER_RE.test(tidyOrderCode(b))) return shell(env, url, null, 200);
  // 在线预约 (T80): a booking's own page, as an order's; and the page to book on, with what's free in it; a number in line (T85), and the page to take one on
  if (n === 2 && (a === "b" || a === "q") && ORDER_RE.test(tidyOrderCode(b))) return shell(env, url, null, 200);
  // 定制 (T83): the same of a request; and the page to ask on, with what the shop makes in it
  if (n === 2 && a === "c" && ORDER_RE.test(tidyOrderCode(b))) return shell(env, url, null, 200);
  // 送礼物 (T158): sent on, its link's card says who it's from and shows it wrapped, not what's in it
  if (n === 2 && a === "g" && PRESENT_RE.test(b)) {
    let one: Present | null = null;
    let boot: Awaited<ReturnType<typeof bootOf>>;
    try {
      await ensureSchema(env.DB);
      one = await presentAt(env.DB, b);
      if (one) boot = await bootOf(env.DB, async () => {
        const data = await presentPage(env.DB, one!, null, Date.now());
        return data && { path: `/presents/${b}`, data };
      }, "/g/:present");
    } catch (e) {
      missed("page /g/:present", e, errorKind(e));
      return shell(env, url, null, 200);
    }
    if (!one) return shell(env, url, null, 404);
    const lang = askedLang(req.headers.get("accept-language"));
    const [title, line] = lang === "en" ? [`A gift from ${one.giver}`, "Tap to open it"] : [`${one.giver} 送你一份礼物`, "点开拆礼物 · Tap to open"];
    return shell(env, url, title, 200, false, { goods: [], photo: null, line, image: `${url.origin}${BASE}/share/present.jpg` }, undefined, boot);
  }
  // 一起点 (T169): its link's card says who asks and where; choosing, checking out and starting one are its app's
  if (n === 3 && a === "p" && buyerPage(parts)) return shell(env, url, null, 200);
  if (n === 2 && a === "p" && PARTY_RE.test(b)) {
    let data: PartyPage | null = null;
    try {
      await ensureSchema(env.DB);
      const one = await partyAt(env.DB, b);
      data = one && (await partyPage(env.DB, one, "", Date.now()));
    } catch (e) {
      missed("page /p/:party", e, errorKind(e));
      return shell(env, url, null, 200);
    }
    if (!data) return shell(env, url, null, 404);
    const boot = await bootOf(env.DB, async () => ({ path: `/parties/${b}`, data }), "/p/:party");
    const { lang, say } = cardWords(req, boot);
    const { shop, offer, parts: they } = data;
    const [title, line] = lang === "en" ? [`${they[0].name} is ordering from ${say(shop.name)}. Add yours`, "Pick what you'd like. It all goes in one order"] : [`${they[0].name}喊你一起点 · ${say(shop.name)}`, "选你想要的，放进同一单"];
    return shell(env, url, title + (shop.demo ? exampleMark(lang) : ""), 200, false, { goods: [], photo: offer.photo, line }, undefined, boot);
  }
  if (n === 3 && a === "s" && SLUG_RE.test(b) && parts[2] === "custom") {
    let data: CustomOffer | null = null;
    try {
      await ensureSchema(env.DB);
      const found = await customOffer(env.DB, b, Date.now());
      data = found instanceof Response ? null : found;
    } catch (e) {
      missed("page /s/:slug/custom", e, errorKind(e));
      return shell(env, url, null, 200);
    }
    if (!data) return shell(env, url, null, 404);
    const shot = customPhotos(data.plan)[0] ?? data.shop.look.cover ?? data.shop.look.logo;
    const boot = await bootOf(env.DB, async () => ({ path: `/shops/${b}/custom`, data }), "/s/:slug/custom");
    const { lang, say } = cardWords(req, boot);
    return shell(env, url, `${lang === "en" ? "Made to order" : "定制"} · ${say(data.shop.name)}${data.shop.demo ? exampleMark(lang) : ""}`, 200, false, { goods: data.plan.kinds.map((kind) => say(kind.name)), photo: shot }, undefined, boot);
  }
  if (n === 3 && a === "s" && SLUG_RE.test(b) && (parts[2] === "book" || parts[2] === "line")) {
    let data: BookPage | null = null;
    try {
      await ensureSchema(env.DB);
      data = await bookData(env.DB, b, Date.now());
    } catch (e) {
      missed("page /s/:slug/book", e, errorKind(e));
      return shell(env, url, null, 200);
    }
    if (!data) return shell(env, url, null, 404);
    const boot = await bootOf(env.DB, async () => ({ path: `/shops/${b}/booking`, data }), "/s/:slug/book");
    const { lang, say } = cardWords(req, boot);
    const does = parts[2] === "line" ? (lang === "en" ? "Take a number" : "取号排队") : lang === "en" ? "Book a time" : "在线预约";
    return shell(env, url, `${does} · ${say(data.shop.name)}${data.shop.demo ? exampleMark(lang) : ""}`, 200, false, { goods: data.plan.kinds.map((kind) => say(kind.name)), photo: data.shop.look.cover ?? data.shop.look.logo }, undefined, boot);
  }
  // 桌码 (T91): a table's page, by the code on it, with how it stands in it
  if (n === 3 && a === "s" && SLUG_RE.test(b) && SPOT_RE.test(parts[2])) {
    let data: TablePage | null = null;
    try {
      await ensureSchema(env.DB);
      const found = await tableIn(env.DB, b, parts[2]);
      data = found instanceof Response ? null : await tablePage(env.DB, found, Date.now());
    } catch (e) {
      missed("page /s/:slug/:table", e, errorKind(e));
      return shell(env, url, null, 200);
    }
    // (an old code, or a shop that has turned its codes off: the page says so itself)
    if (!data) return shell(env, url, null, 200);
    return shell(env, url, `${data.shop.name} · ${[data.what, data.label].filter(Boolean).join(" ")}`, 200, false, undefined, undefined, await bootOf(env.DB, async () => ({ path: `/shops/${b}/table/${parts[2]}`, data }), "/s/:slug/:table"));
  }
  // 店里的大屏 (T87): the short address, typed on a TV
  if (n === 3 && a === "s" && SLUG_RE.test(b) && parts[2] === "screen") return Response.redirect(new URL(`${BASE}/my/s/${b}/screen`, url).toString(), 302);
  // a merchant's pages say nothing by themselves: what they show comes from the API, once signed in
  if (a === "my") {
    // (src/engine/routes.ts: the same list the merchant app reads)
    return shell(env, url, null, merchantRoute(parts) ? 200 : 404);
  }
  if (n === 2 && a === "s" && SLUG_RE.test(b)) {
    let shop: Shop | null;
    try {
      await ensureSchema(env.DB);
      shop = await shopBySlug(env.DB, b);
    } catch (e) {
      missed("page /s/:slug", e, errorKind(e));
      return shell(env, url, null, 200);
    }
    if (!shop || shop.status === "pending") {
      // 帮人开店 (T122): for whoever has its link. (What it shows is asked for by the page: that says a phone opened it, which a
      // chat making the link's card doesn't.)
      return shop && (await givenHere(env.DB, b, url).catch(() => null)) ? shell(env, url, shop!.name, 200, false, { goods: [], photo: shop!.look.cover ?? shop!.look.logo, line: GIVEN_LINE }) : shell(env, url, null, 404);
    }
    // (sent on, its link's card has its line, or its about's first line, and its cover, or its logo)
    const line = shop.tagline || (shop.about.split("\n").find((one) => one.trim()) ?? "");
    const photo = shop.look.cover ?? shop.look.logo;
    const [listed, boot] = await Promise.all([
      // a shop that's taking orders and shown on home may be found by search engines (Steve 2026-11-29),
      // its phone and Instagram with it; one that isn't, isn't, and an example shop, made up, never is
      shop.status === "live" && !shop.demo ? shopListed(env.DB, shop.id).catch((e) => (missed("page /s/:slug", e, errorKind(e)), false)) : false,
      bootOf(env.DB, async () => {
        const data = await shopData(env.DB, shop.slug, Date.now());
        return data && { path: `/shops/${shop.slug}`, data };
      }, "/s/:slug"),
    ]);
    const canonical = `${url.origin}${BASE}/s/${shop.slug}`;
    // (a name in one language has the other's after it where nobody said which they read, as a search engine or a chat
    // making the link's card for everybody in it doesn't: 云朵烘焙 Cloud Bakery)
    const { lang, say, other } = cardWords(req, boot);
    const also = other(shop.name);
    const title = (lang ? say(shop.name) : [shop.name, also].filter(Boolean).join(" ")) + (shop.demo ? exampleMark(lang) : "");
    const found = listed ? { canonical, data: storeData(shop, canonical, line, photo ? `${url.origin}${BASE}/img/${photo}` : null, also) } : undefined;
    // (its cover, the first thing its page shows, is asked for as the page arrives: the medium copy its page asks for)
    return shell(env, url, title, 200, listed, { goods: [], photo, line: say(line) }, found, boot, shop.look.cover && PHOTO_RE.test(shop.look.cover) ? `${BASE}/img/${shop.look.cover}/m` : null);
  }
  if (n === 2 && a === "t" && OFFER_RE.test(b)) {
    let head: Awaited<ReturnType<typeof offerHead>>;
    let boot: Awaited<ReturnType<typeof bootOf>>;
    try {
      await ensureSchema(env.DB);
      [head, boot] = await Promise.all([offerHead(env.DB, b), bootOf(env.DB, async () => {
        const data = await offerData(env.DB, b, Date.now());
        return data && { path: `/offers/${b}`, data };
      }, "/t/:offer")]);
    } catch (e) {
      // the page still opens, and says what's wrong when it asks for the group buy itself
      missed("page /t/:offer", e, errorKind(e));
      return shell(env, url, null, 200);
    }
    if (!head) return shell(env, url, null, 404);
    // (a shop's own goods: the shop's name is its title)
    const { lang, say } = cardWords(req, boot);
    return shell(env, url, (head.store ? say(head.shop) : `${say(head.title)} · ${say(head.shop)}`) + (head.demo ? exampleMark(lang) : ""), 200, false, { ...head, goods: head.goods.map(say) }, undefined, boot);
  }
  // one of a group buy's goods, on a page of its own
  if (n === 3 && a === "t" && OFFER_RE.test(b) && ITEM_RE.test(parts[2])) {
    let book: OfferBook | null;
    try {
      await ensureSchema(env.DB);
      book = await publicBook(env.DB, b);
    } catch (e) {
      missed("page /t/:offer/:item", e, errorKind(e));
      return shell(env, url, null, 200);
    }
    const item = book?.items.find((one) => one.id === parts[2]);
    if (!book || !item) return shell(env, url, null, 404);
    // (sent on, its link's card has its price and its words' first line, and its first picture, or the shop's)
    const now = Date.now();
    const [listed, boot] = await Promise.all([
      // a shown shop's own goods may be found by search engines, as its page may; a group buy's are for the people it's sent to
      book.offer.kind === "store" && book.shop.status === "live" && !book.shop.demo ? shopListed(env.DB, book.shop.id).catch((e) => (missed("page /t/:offer/:item", e, errorKind(e)), false)) : false,
      bootOf(env.DB, async () => {
        const data = await offerData(env.DB, book.offer.id, now, book);
        return data && { path: `/offers/${book.offer.id}`, data };
      }, "/t/:offer/:item"),
    ]);
    const { lang, say } = cardWords(req, boot);
    const words = say(item.detail).split("\n").find((one) => one.trim()) ?? "";
    const quote = labelAt(item, now, "en");
    const line = `${dollars(quote.price)}${weighed(item.unit) || item.unit === "box" ? ` / ${quote.per}` : ""}${words ? ` · ${words}` : ""}`;
    const photo = item.photo ?? book.shop.look.cover ?? book.shop.look.logo;
    const title = [item.name, item.variant, book.shop.name].filter(Boolean).map(say).join(" · ") + (book.shop.demo ? exampleMark(lang) : "");
    // (a good with options is one good: its first option's page is the one address)
    const first = book.items.find((one) => one.section === item.section && one.name === item.name) ?? item;
    const canonical = `${url.origin}${BASE}/t/${book.offer.id}/${first.id}`;
    const left = leftOf(item);
    const available = stateOf(book, now) === "open" && (left === null || left >= item.least);
    const images = item.photo ? [item.photo, ...item.photos].map((id) => `${url.origin}${BASE}/img/${id}`) : [];
    const found = listed ? { canonical, data: productData(book.shop, item, canonical, images, available, now) } : undefined;
    return shell(env, url, title, 200, listed, { goods: [], photo, line }, found, boot);
  }
  return shell(env, url, null, 404);
}

// ---------- the way in ----------

async function api(req: Request, env: Env, ctx: ExecutionContext | undefined, url: URL, parts: string[]): Promise<Response> {
  const get = req.method === "GET";
  const post = req.method === "POST";
  if (!get && !post) return refuse("notfound");
  // a page on another site doesn't get to send anything here
  if (post && !sameSite(req, url)) return refuse("forbidden");

  const db = env.DB;
  await ensureSchema(db);
  const now = Date.now();
  const [a, b, c, d] = parts;
  const n = parts.length;

  if (n === 1 && a === "home" && get) return seeHome(req, env, now, url);
  // the public half of this Worker's push key, which phones subscribe with (src/server/push.ts)
  if (n === 1 && a === "push" && get) return json({ key: (await pushKeys(db, now)).publicKey } satisfies PushKey);
  if (n === 1 && a === "search" && get) return seeSearch(req, env, url, now);
  if (n === 1 && a === "goods" && get) return seeGoods(req, env, url, now);
  if (n === 2 && a === "goods" && b === "look" && post) return seeKept(req, db, now);
  if (n === 2 && a === "coupons" && b === "look" && post) return seeCoupons(req, db, now);
  if (n === 2 && a === "goods" && b === "push" && post) return goodsPush(req, env, now);
  if (n === 3 && a === "shops" && SLUG_RE.test(b) && c === "goods" && get) return seeShopGoods(db, b, url, now);
  if (n === 2 && a === "shops" && b === "push" && post) return shopsPush(req, env, now);
  if (n === 2 && a === "shops" && b === "news" && post) return seeNews(req, db, now);
  if (n === 2 && a === "shops" && SLUG_RE.test(b ?? "") && get) return seeShop(db, b, now, url);
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "reviews" && get) return seeReviews(db, b, url);
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "report" && post) {
    const shop = await shopBySlug(db, b);
    return shop && shop.status !== "pending" ? tellSite(req, env, ctx, shop, "", now) : refuse("notfound");
  }
  // 在线预约 (T80)
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "booking" && get) return seeBook(db, b, now);
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "booking.ics" && get) return bookingCalendar(db, url, b, now);
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "pickup.ics" && get) return pickupCalendar(db, url, b, now);
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "bookings" && post) return placeBooking(req, env, ctx, b, now);
  if (n === 4 && a === "shops" && SLUG_RE.test(b ?? "") && c === "booking" && d === "wait" && post) return seatFor(req, env, b, now);
  if (n === 1 && a === "seats" && post) return seeSeats(req, db, now);
  // 排队等位 (T85): a number taken, looked at, given up, and the phone told
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "line" && post) return joinLine(req, env, ctx, b, now);
  // 店里的大屏 (T87)
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "screen" && get) return seeScreen(req, db, b, now);
  // 桌码 (T91): a table's page, and what it asks for
  if (n === 4 && a === "shops" && SLUG_RE.test(b ?? "") && c === "table" && SPOT_RE.test(d ?? "")) return get ? seeTable(db, b, d, now) : askTable(req, env, ctx, b, d, now);
  if (a === "line" && b) {
    if (n === 2) return get ? seeNumber(req, db, b, now) : leaveLine(req, env, ctx, b, now);
    if (n === 3 && c === "push" && post) return linePush(req, env, b, now);
  }
  if (n === 2 && a === "bookings" && b === "mine" && post) return seeMyBookings(req, db, now);
  if (a === "bookings" && b) {
    if (n === 2 && get) return seeBooking(req, db, b, now);
    if (n === 2 && post) return changeMyBooking(req, env, ctx, b, now);
    if (n === 3 && c === "push" && post) return bookingPush(req, env, b, now);
    if (n === 3 && c === "review" && post) return reviewVisit(req, env, ctx, "booking", b, now);
    if (n === 3 && c === "shots" && post) return visitPhoto(req, env, "booking", b, now);
  }
  // 定制 (T83)
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "custom" && get) return seeCustomOffer(db, b, now);
  if (n === 3 && a === "shops" && SLUG_RE.test(b ?? "") && c === "customs" && post) return askCustom(req, env, ctx, b, now);
  if (n === 2 && a === "customs" && b === "mine" && post) return seeMyCustoms(req, db, now);
  if (a === "customs" && b) {
    if (n === 2 && get) return seeCustom(req, db, url, b, now);
    if (n === 2 && post) return changeMyCustom(req, env, ctx, b, now);
    if (n === 3 && c === "notes" && post) return writeMyCustom(req, env, ctx, b, now);
    if (n === 3 && c === "photos" && post) return customPhoto(req, env, url, b, now);
    if (n === 3 && c === "push" && post) return customPush(req, env, b, now);
    if (n === 3 && c === "review" && post) return reviewVisit(req, env, ctx, "custom", b, now);
    if (n === 3 && c === "shots" && post) return visitPhoto(req, env, "custom", b, now);
    if ((n === 4 || (n === 5 && parts[4] === "s")) && c === "photos" && get) return customPicture(req, env, ctx, tidyOrderCode(b), d ?? "", n === 5, now);
  }
  if (n === 3 && a === "reviews" && REVIEW_REF_RE.test(b ?? "") && c === "helpful" && post) return helpOne(req, db, b, now);
  if (a === "offers" && OFFER_RE.test(b ?? "")) {
    if (n === 2 && get) return seeOffer(db, b, now);
    if (n === 3 && c === "orders" && post) return placeOrder(req, env, ctx, b, now);
    if (n === 3 && c === "presents" && post) return wrapPresent(req, env, ctx, b, now);
    if (n === 3 && c === "parties" && post) return startParty(req, db, b, now);
    if (n === 3 && c === "push" && post) return opensPush(req, env, b, now);
    if (n === 3 && c === "opens.ics" && get) return opensCalendar(db, url, b, now);
    if (n === 4 && c === "goods" && ITEM_RE.test(d ?? "") && get) return seeGood(db, url, b, d);
    if (n === 5 && c === "goods" && ITEM_RE.test(d ?? "") && parts[4] === "near" && get) return seeNear(db, b, d, now);
    if (n === 5 && c === "goods" && ITEM_RE.test(d ?? "") && parts[4] === "questions" && post) return askOne(req, env, ctx, b, d, now);
    if (n === 5 && c === "goods" && ITEM_RE.test(d ?? "") && parts[4] === "wait" && post) return waitFor(req, env, b, d, now);
    if (n === 3 && c === "code" && post) return checkCode(req, db, b, now);
    if (n === 4 && c === "invites" && ORDER_REF_RE.test(d ?? "") && get) return seeInvite(db, b, d);
  }
  // 一起点 (T169)
  if (a === "parties" && PARTY_RE.test(b ?? "")) {
    if (n === 2) return get ? seeParty(req, db, b, now) : putPart(req, db, b, now);
    if (n === 3 && post && (c === "end" || c === "out" || c === "paid")) return moveParty(req, db, b, c, now);
  }
  // 送礼物 (T158)
  if (a === "presents" && PRESENT_RE.test(b ?? "")) {
    if (n === 2) return get ? seePresent(req, db, b, now) : takePresent(req, env, ctx, b, now);
    if (n === 3 && post && (c === "open" || c === "back")) return movePresent(req, db, b, c, now);
    if (n === 3 && post && c === "push") return presentPush(req, env, b, now);
  }
  if (n === 2 && a === "orders" && b === "mine" && post) return seeMine(req, db, now);
  if (n === 2 && a === "orders" && b === "account" && post) return seeAccountOrders(req, env, ctx, now);
  if (n === 1 && a === "foryou" && post) return seeForYou(req, db, now);
  if (n === 2 && a === "orders" && b === "push" && post) return minePush(req, env, now);
  // a button pressed on a merchant's notification (src/client/sw.js): what its pass allows
  if (n === 2 && a === "push" && b === "act" && post) return pushAct(req, env, ctx, now);
  if (a === "orders" && b) {
    if (n === 2 && get) return seeOrder(req, env, ctx, b, now);
    if (n === 2 && post) return changeOrder(req, env, ctx, b, now);
    if (n === 3 && c === "cancel" && post) return cancelMine(req, env, ctx, b, now);
    if (n === 3 && c === "review" && post) return reviewMine(req, env, ctx, b, now);
    if (n === 3 && c === "answers" && post) return answerMine(req, env, ctx, b, now);
    if (n === 3 && c === "photos" && post) return reviewPhoto(req, env, ctx, b, now);
    if (n === 3 && c === "issue" && post) return issueMine(req, env, ctx, b, now);
    if (n === 3 && c === "report" && post) {
      const found = await findMine(req, env, ctx, b, now);
      return found instanceof Response ? found : tellSite(req, env, ctx, found.book.shop, found.order.code, now);
    }
    if (n === 3 && c === "talk") return get ? seeTalk(req, env, ctx, b, now) : post ? writeTalk(req, env, ctx, b, now) : refuse("notfound");
    if (n === 3 && c === "pictures" && post) return talkPhoto(req, env, ctx, b, now);
    if (get && c === "pictures" && (n === 4 || (n === 5 && parts[4] === "s"))) return talkPicture(req, env, ctx, b, d ?? "", n === 5, now);
    if (n === 3 && c === "received" && post) return receivedMine(req, env, ctx, b, now);
    if (n === 3 && c === "here" && post) return hereMine(req, env, ctx, b, now);
    if (n === 3 && c === "promo" && post) return promoPush(req, env, ctx, b, now);
    if (get && c === "issue" && d === "photos" && (n === 5 || (n === 6 && parts[5] === "s"))) return issuePicture(req, env, ctx, b, parts[4], n === 6, now);
    if (n === 4 && c === "issue" && d === "photos" && post) return reviewPhoto(req, env, ctx, b, now, true);
    if (n === 3 && c === "push" && post) return orderPush(req, env, ctx, b, now);
  }
  // 中等尺寸图片 (T61): the pictures from before it still without a medium copy, and the owner's phone sending each one
  if (n === 3 && a === "owner" && b === "photos" && parts[2] === "medium" && get) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    return json(await photosWithoutMedium(db, MEDIUM_BATCH));
  }
  if (n === 4 && a === "owner" && b === "photos" && parts[3] === "medium" && post) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    const id = parts[2];
    if (!PHOTO_RE.test(id)) return refuse("notfound");
    const has = await photoMedium(db, id);
    if (has === null) return refuse("notfound");
    if (has) return json({ id } satisfies Made);
    const large = await env.PHOTOS.get(photoKey(id, false), "arrayBuffer");
    if (!large) return refuse("notfound");
    const bytes = await readCapped(req, MEDIUM_MAX);
    const type = mediumFits(bytes, large.byteLength);
    if (!bytes || !type) return refuse("photo");
    await keepMedium(env, id, { bytes, type });
    return json({ id } satisfies Made, 201);
  }
  // 卫生许可核实 (T75): the shops with health permits to check, and the owner checking one (or taking the check back)
  if (n === 2 && a === "owner" && b === "permits" && get) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    const shops = await permitsToCheck(db, PERMIT_CHECKS_MAX);
    return json({ shops: shops.map(({ slug, name, permit, permits, checkedAt }): PermitCheck => ({ slug, name, kinds: permits.kinds, permit, at: permits.at, checked: healthOf(permits, permit, checkedAt) === 2 })) });
  }
  if (n === 3 && a === "owner" && b === "permits" && post) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    // ({ checked: true, at }: the statement read, checked; { checked: false }: the check taken back)
    const input = await body(req, 200);
    if (typeof input?.checked !== "boolean" || (input.checked && (typeof input.at !== "number" || !Number.isSafeInteger(input.at) || input.at < 0))) return refuse("bad");
    const done = await checkPermits(db, parts[2], input.checked ? (input.at as number) : null);
    return done === "ok" ? json({ ok: true }) : refuse(done);
  }
  // 出错的地方 (T135): what broke on people's phones and on the server, the last seven days
  if (n === 2 && a === "owner" && b === "faults" && get) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    return json({ faults: await faultsOf(db, now) } satisfies FaultsPage);
  }
  // 告诉温村好物 (T201): what buyers told of shops, and what's done about one
  if ((n === 2 || n === 3) && a === "owner" && b === "reports" && (n === 2 ? get : post)) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    if (post) {
      const input = await body(req, 100);
      if (input?.do === "close") await closeReport(db, c, now);
      else if (input?.do === "stop" || input?.do === "open") {
        if (!(await stopShop(db, c, input.do === "stop"))) return refuse("notfound");
      } else return refuse("bad");
    }
    return json({ reports: await reportsOf(db) } satisfies ReportsPage);
  }
  // 推广 (T179): what every shop promotes, and one of them taken down
  if (n === 2 && a === "owner" && b === "promos" && (get || post)) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    if (post) {
      const input = await body(req, 600);
      const place = PLACES.find((one) => one === input?.place);
      if (!place || typeof input?.offerId !== "string" || !OFFER_RE.test(input.offerId) || typeof input.name !== "string") return refuse("bad");
      await dropPromo(db, place, input.offerId, input.name, now);
    }
    return json(await promosPage(db, now));
  }
  if (n === 2 && a === "owner" && b === "tasks" && get) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    const tasks = await ownerTasks(db, now, url.searchParams.get("cursor"));
    return tasks ? json(tasks) : refuse("bad");
  }
  // …and who looks at the pages for merchants (T184; asked by itself: D1's free plan answers fifty questions at a time, and 增长 asks nearly that many)
  if (n === 2 && a === "owner" && b === "coming" && get) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    return json((await newcomersOf(db, now)) satisfies NewcomersPage);
  }
  if (n === 2 && a === "owner" && b === "growth" && get) {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (!who.owner) return refuse("forbidden");
    const by = url.searchParams.get("by") ?? "week";
    if (by !== "week" && by !== "month") return refuse("bad");
    const rows = await growthRowsOf(db, reportFrom(by, now), now);
    const growth = growthOf(rows, by, now);
    const events = await eventCounts(db, growth.periods, now);
    const uses = await monthlyAiUses(db, vancouverDay(now));
    const aiUses = uses || env.ANTHROPIC_API_KEY ? uses : null;
    const aiBulk = await aiBulkCounts(db, growth, now);
    return json({ growth, events, aiUses, aiBulk, sources: rows.sources, now } satisfies GrowthPage);
  }
  if (a === "my" || a === "admin") {
    const who = await signedIn(req, env, ctx, now);
    if (who instanceof Response) return who;
    if (a === "admin") {
      if (!who.owner) return refuse("forbidden");
      if (n === 2 && b === "shops" && post) return makeShop(req, db, now);
      if (n === 3 && b === "applications" && SLUG_RE.test(c ?? "") && post) return answerApplication(req, env, ctx, c, now);
      if (n === 2 && b === "gives" && post) return makeGive(req, db, now);
      if (n === 3 && b === "gives" && SLUG_RE.test(c ?? "") && post) return renewLink(db, c, now);
      return refuse("notfound");
    }
    if (n === 1 && get) {
      const read = async (): Promise<Response> => {
        // (T125: once it's known which shops, everything home says of them is asked for in the same trip)
        const parts = async (slugs: readonly string[]) => {
          const floors = async () => {
            // 在线预约 (T80): how each floor stands now
            const books = await boardsToday(db, slugs, now);
            const halls = [...books.values()];
            const [lines, wanted] = await Promise.all([
              lineSums(db, halls.filter((one) => one.plan.line).map(({ shopId, plan }) => ({ shopId, day: lineDay(plan, now) }))),
              wantSums(db, halls.filter((one) => one.codes?.on).map((one) => one.shopId), now),
            ]);
            return { books, lines, wanted };
          };
          const [floor, makes, out] = await Promise.all([floors(), customSums(db, slugs, vancouverDay(now + 86_400_000), now), roundsAt(db, slugs, now)]);
          return { ...floor, makes, out };
        };
        const [{ shops, more }, asking] = await Promise.all([
          shopsOf(db, who.email, who.owner, now, who.look ? { shopId: who.look, rights: LOOK_RIGHTS } : null, parts),
          // (the owner's: where the mail about a new application goes, the shops that ask to come in, and the links to shops got ready)
          who.owner ? Promise.all([openApplications(db, APPLICATIONS_LISTED), givesOf(db), sawOwner(db, who.email, now)]) : null,
        ]);
        const home: MyHome = { ai: !!env.ANTHROPIC_API_KEY && !who.look, me: { name: who.name, email: who.email, owner: who.owner, ...(who.locked ? { locked: who.locked } : {}) }, shops, now };
        const { books, lines, wanted, makes, out } = more;
        await Promise.all(home.shops.map(async (shop) => {
          const at = books.get(shop.slug);
          if (at && can(shop.rights, "handle")) shop.booking = await floorToday(db, who, shop, at, lines.get(at.shopId) ?? 0, wanted.get(at.shopId) ?? 0, now);
        }));
        for (const shop of home.shops) {
          // 定制 (T83): how many wait for the shop's word, and how many are due by the end of tomorrow
          const at = makes.get(shop.slug);
          if (at && can(shop.rights, "handle")) {
            const { bring, ...sums } = at;
            shop.custom = sums;
            // (T118: what was made to order goes on the round too)
            if (bring) shop.bring = { ...shop.bring, n: (shop.bring?.n ?? 0) + bring };
          }
          // 送货路线 (T115): who's on the road with some of what's to be brought
          const on = out.get(shop.slug);
          if (on && shop.bring) shop.bring.runs = on.map((run) => ({ ...howFar(run), mine: run.account === who.id }));
        }
        if (asking) {
          const [applications, gives] = asking;
          home.applications = applications;
          for (const shop of home.shops) {
            const give = gives.get(shop.slug);
            if (give) shop.give = give;
          }
        }
        return json(home);
      };
      // (an example shop's back office is made up from the clock: read whole each time)
      return who.look ? read() : onlyNew(req, revOfAccount(db, who.email, who.owner), read);
    }
    if (n === 2 && b === "apply" && post) return applyForShop(req, env, ctx, who, now);
    if (n === 3 && b === "take") return takeShop(req, env, ctx, who, c, now);
    if (n === 3 && b === "shops" && SLUG_RE.test(c ?? "")) {
      if (get) return myShop(db, who, c);
      if (post) return saveMyShop(req, env, ctx, who, c);
    }
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "offers" && post) return startOffer(req, db, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "helpers" && (get || post)) return moveHelper(req, db, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "ai-bulk" && post) return aiBulkInterest(req, db, who, c, now);
    if (n === 5 && b === "shops" && SLUG_RE.test(c ?? "") && d === "ai" && parts[4] === "item" && post) return writeItem(req, env, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "photos" && post) return takePhoto(req, env, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "store" && post) return myStore(db, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "gifts") {
      if (get) return myGifts(db, who, c, now);
      if (post) return sendMyGifts(req, db, who, c, now);
    }
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "reviews" && get) return myReviews(db, who, c);
    // 休息几天 (T112)
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "away") return get ? myAway(db, who, c, url, now) : saveAway(req, db, who, c, url, now);
    // 在线预约 (T80): what the shop takes bookings for, and its board
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "booking") return get ? mySetup(db, who, c, now) : saveSetup(req, env, ctx, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "bookings") return get ? myBoard(req, db, who, c, url, now) : addOwnBooking(req, env, ctx, who, c, now);
    if (n === 3 && b === "bookings" && post) return moveOwnBooking(req, env, ctx, who, tidyOrderCode(c ?? ""), now);
    // 排队等位 (T85)
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "line" && post) return addWaiter(req, db, who, c, now);
    if (n === 3 && b === "line" && post) return moveInLine(req, env, ctx, who, tidyOrderCode(c ?? ""), now);
    // 桌码 (T91): what its tables may ask for, and something one asked for, seen to
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "codes") return get ? myCodes(db, who, c) : saveMyCodes(req, db, who, c);
    if (n === 3 && b === "wants" && WANT_ID_RE.test(c ?? "") && post) return seeToWant(req, db, who, c, now);
    // 定制 (T83): what the shop makes to order, and what it has been asked for
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "custom") return get ? myCustomSetup(db, who, c) : saveCustomSetup(req, db, who, c);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "customs" && get) return myCustoms(req, db, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "customs" && post) return writeDownCustom(req, db, who, c, now);
    if (b === "customs" && c) {
      if (n === 3 && get) return myCustom(db, who, tidyOrderCode(c), now);
      if (n === 3 && post) return moveMyCustom(req, env, ctx, who, tidyOrderCode(c), now);
      if (n === 4 && d === "notes" && post) return writeShopCustom(req, env, ctx, who, tidyOrderCode(c), now);
      if (n === 4 && d === "photos" && post) return shopCustomPhoto(req, env, url, who, tidyOrderCode(c), now);
    }
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "words" && (get || post)) return myWords(req, env, ctx, who, c, now);
    // 推广商品: 推上首页, 类似商品 (src/server/top.ts)
    if (b === "shops" && SLUG_RE.test(c ?? "") && d === "top" && ((n === 4 && (get || post)) || (n === 5 && parts[4] === "off" && post))) return myTop(req, db, who, c, url.searchParams.get("at") === "near" ? "near" : "home", n === 5, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "promoted" && get) return myPromoted(db, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "pictures" && (get || post)) return myPictures(req, db, who, c, post, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "customers" && get) return myCustomers(db, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "report" && get) return myReport(db, who, c, url, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "orders" && get) return myDesk(req, db, who, c, now);
    // 记一单 (T146)
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "write" && get) return writeLists(together(db), who, c, now);
    if (n === 4 && b === "offers" && OFFER_RE.test(c ?? "") && d === "write" && post) return writeDown(req, db, who, c, now);
    if (n === 4 && b === "offers" && OFFER_RE.test(c ?? "") && d === "write" && get) return writtenIn(db, who, c, now);
    // 送货路线 (T115)
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "run") return get ? myRun(db, who, c, url, now) : post ? startMyRun(req, env, ctx, who, c, now) : refuse("notfound");
    if (n === 5 && b === "shops" && SLUG_RE.test(c ?? "") && d === "run" && RUN_ID_RE.test(parts[4]) && post) return moveMyRun(req, env, ctx, who, c, parts[4], now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "payments" && get) return myPayments(db, who, c, now);
    if (n === 4 && b === "shops" && SLUG_RE.test(c ?? "") && d === "questions" && get) return myQuestions(db, who, c);
    if (n === 3 && (b === "questions" || b === "answers") && QUESTION_ID_RE.test(c ?? "") && post) return moveAsked(req, db, who, b === "questions" ? "question" : "answer", c, now);
    // Cached app shells still send the phone in the last path segment.
    if (b === "shops" && SLUG_RE.test(c ?? "") && d === "customers" && post && (n === 4 || (n === 5 && /^\d{10}$/.test(parts[4])))) return noteCustomer(req, db, who, c, parts[4], now);
    if (n === 3 && b === "reviews" && post) return answerOne(req, db, who, c, now);
    if (n === 3 && b === "offers" && OFFER_RE.test(c ?? "")) {
      if (get) return myOffer(db, who, c, now, req);
      if (post) return moveOffer(req, env, ctx, who, c, now);
    }
    if (n === 4 && b === "offers" && OFFER_RE.test(c ?? "") && d === "doc") {
      if (get) return myDoc(db, who, c, now);
      if (post) return saveDoc(req, db, who, c, now);
    }
    if (n === 4 && b === "offers" && OFFER_RE.test(c ?? "") && d === "stock") {
      if (get) return seeStock(db, who, c);
      if (post) return countStock(req, env, ctx, who, c, now);
    }
    if (n === 4 && b === "offers" && OFFER_RE.test(c ?? "") && d === "costs" && (get || post)) return costsOf(req, db, who, c, post, now);
    if (n === 3 && b === "orders" && post) return moveOrder(req, env, ctx, who, c, now);
    if (n === 4 && b === "orders" && d === "issue" && post) return answerIssueOf(req, env, ctx, who, c, now);
    if (n === 4 && b === "orders" && d === "steps" && get) return myOrderSteps(db, who, c);
    if (n === 4 && b === "orders" && d === "talk") return get ? shopTalk(db, who, c, now) : post ? writeShopTalk(req, env, ctx, who, c, now) : refuse("notfound");
    if (n === 4 && b === "orders" && d === "pictures" && post) return shopTalkPhoto(req, env, who, c, now);
    if (n === 4 && b === "offers" && OFFER_RE.test(c ?? "") && d === "orders" && post) return moveOrders(req, env, ctx, who, c, now);
    if (n === 2 && b === "push" && post) return pushSwitch(req, env, "merchant", who.email, now);
    if (n === 5 && b === "shops" && SLUG_RE.test(c ?? "") && d === "ai" && parts[4] === "xhs" && post) return xhsOf(req, env, who, c, now);
  }
  if (n === 2 && a === "search" && b === "also" && get) return seeAlso(req, env, url, now);
  return refuse("notfound");
}

/** A person's phone on our own page: not a test's browser, nor Anthropic's cloud, where changle.ca is built and tried. */
function fromSomebody(req: Request, url: URL): boolean {
  if (!sameSite(req, url) || /HeadlessChrome|Playwright/i.test(req.headers.get("user-agent") ?? "")) return false;
  return !/^(?:160\.79\.10[4-9]|160\.79\.11[01]|153\.61\.20[89]|153\.61\.21\d|153\.61\.22[0-3])\./.test(req.headers.get("cf-connecting-ip") ?? "");
}

/** 出错了我们自己知道 (T135, src/client/oops.ts): what broke, where in our scripts, on which kind of page and in which browser. Not who. */
async function heard(req: Request, env: Env, url: URL) {
  if (!fromSomebody(req, url)) return;
  const fault = readFault(await body(req, 2_048));
  if (!fault) return;
  await ensureSchema(env.DB);
  await saveFaults(env.DB, [fault], browserOf(req.headers.get("user-agent") ?? ""), Date.now());
}

async function beacon(req: Request, env: Env, url: URL) {
  if (!fromSomebody(req, url)) return;
  const data = await body(req, 16_384);
  if (!data) return;
  const { device, session, lang, source } = data;
  if (typeof device !== "string" || !/^d_[a-zA-Z]{16}$/.test(device) ||
      typeof session !== "string" || !/^s_[a-zA-Z]{16}$/.test(session) ||
      (lang !== "zh" && lang !== "en") || !(SOURCES as readonly unknown[]).includes(source)) return;
  const events = readEvents(data.events);
  if (!events?.length) return;
  await ensureSchema(env.DB);
  const city = req.cf?.city;
  await saveEvents(env.DB, Date.now(), device, session, lang, source as Source, typeof city === "string" ? city : null, events);
}

// Log only fixed route labels. Exceptions can include request data even in their messages.
function errorKind(error: unknown): string {
  if (error instanceof TypeError) return "TypeError";
  if (error instanceof SyntaxError) return "SyntaxError";
  if (error instanceof RangeError) return "RangeError";
  return error instanceof Error ? "Error" : "Unknown";
}

function apiRoute([, area, resource, , action]: string[]): string {
  if (area === "my" && resource === "shops" && action === "customers") return "/api/my/shops/:slug/customers";
  if (area === "my" && ["shops", "orders", "offers"].includes(resource)) return `/api/my/${resource}/:id/*`;
  if (["home", "search", "foryou"].includes(area)) return `/api/${area}`;
  if (["admin", "coupons", "goods", "my", "offers", "orders", "owner", "push", "reviews", "shops"].includes(area)) return `/api/${area}/*`;
  return "/api/*";
}

/**
 * What only the rooms server reaches, through a Service Binding to this entrypoint (no address of changle.ca leads here):
 * a changle.ca account is deleted. Its orders stay with their shops, for their books, and are nobody's account's any more.
 */
export class Internal extends WorkerEntrypoint<Env> {
  async accountGone(account: unknown): Promise<{ orders: number }> {
    if (typeof account !== "string" || !ACCOUNT_RE.test(account)) return { orders: 0 };
    await ensureSchema(this.env.DB);
    return { orders: await forgetAccount(this.env.DB, account) };
  }
}
/** An account's id, as the rooms server makes them (site/worker/hub.ts). */
const ACCOUNT_RE = /^[A-Za-z0-9_-]{4,40}$/;

/** What a phone only looks at, though it's sent as a POST: the orders, shops and goods it remembers aren't for an address. */
const LOOKS = new Set(["api/goods/look", "api/coupons/look", "api/shops/news", "api/orders/mine", "api/orders/account", "api/bookings/mine", "api/customs/mine", "api/foryou"]);

/** …of those, what anybody may see. */
const JUST_LOOKS = new Set(["api/goods/look", "api/shops/news", "api/foryou"]);
/** Whether somebody is signed in on this phone, as a shop's or as a buyer. */
async function somebody(req: Request, env: Env, ctx: ExecutionContext | undefined): Promise<boolean> {
  const token = tokenOf(req) ?? buyerToken(req);
  return !!token && !lookSlug(token) && (await whoIs(token, env, ctx, async () => true)).ok;
}

async function served(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  if (url.pathname !== BASE && !url.pathname.startsWith(`${BASE}/`)) return plain("not found", 404);
  const parts = url.pathname.slice(BASE.length).split("/").filter(Boolean).map(unescaped);
  // a picture of the goods: /tuan/img/<id>, /tuan/img/<id>/m for the medium one (cards and tiles), /tuan/img/<id>/s for the small one
  if (parts[0] === "img") {
    const [, id, size] = parts;
    if ((req.method !== "GET" && req.method !== "HEAD") || !PHOTO_RE.test(id ?? "") || parts.length > 3 || (parts.length === 3 && size !== "s" && size !== "m")) return plain("not found", 404);
    return servePhoto(req, env, ctx, id, size === "s" ? "s" : size === "m" ? "m" : "l", () => mayPass(env.ASKS, whereFrom(req)));
  }
  // 出错了我们自己知道 (T135): a page that broke on somebody's phone
  if (url.pathname === `${BASE}/api/oops` && req.method === "POST") {
    if (await mayPass(env.WRITES, whereFrom(req))) await heard(req, env, url).catch((e) => missed("fault told", e));
    return new Response(null, { status: 204 });
  }
  if (url.pathname === `${BASE}/api/e` && req.method === "POST") {
    if (await mayPass(env.WRITES, whereFrom(req))) await beacon(req, env, url).catch((e) => missed("event batch", e, "failed"));
    return new Response(null, { status: 204 });
  }
  // the guard at the door (site/worker/guard.ts): how often one network may ask, and change something
  const net = whereFrom(req);
  if (!(await mayPass(env.ASKS, net))) return tooFast();
  if (parts[0] !== "api") return stays(req, held(req, url, await reading(env.DB, (DB) => page(req, { ...env, DB }, url, parts))));
  if (req.method !== "GET" && !(await mayPass(env.WRITES, net))) return tooFast();
  // (a network that came to one of the site's traps, site/worker/traps.ts: it looks around, and does no more without a sign-in)
  if ((req.method !== "GET" || req.headers.has(TAIL_HEADER)) && !JUST_LOOKS.has(parts.join("/")) && (await isShutOut(req, env.TRAPS, ctx)) && !(await somebody(req, env, ctx))) return refuse("limit");
  const answer = async (DB: D1Database) => {
    const res = await api(req, { ...env, DB }, ctx, url, parts.slice(1));
    const saved = res.ok && req.method === "POST" ? savedBy(parts.slice(1), answered.get(res)) : null;
    if (saved) await afterwards(ctx, sayAfter(env, saved));
    // (a shop's own people read what they wrote; a visitor to an example shop's back office, what it says in their language)
    if (parts[1] === "admin" || parts[1] === "owner" || parts[1] === "push" || (parts[1] === "my" && !lookSlug(tokenOf(req) ?? ""))) return sealed(res);
    return sealed(await worded(DB, res));
  };
  try {
    if (req.method === "GET") return await reading(env.DB, answer);
    // (what's sent is read once: the tables are looked at first)
    await ensureSchema(env.DB);
    return await answer(LOOKS.has(parts.join("/")) ? together(env.DB) : env.DB);
  } catch (e) {
    missed(`${req.method} ${apiRoute(parts)}`, e, errorKind(e));
    return refuse("failed");
  }
}

export default {
  // (ctx is optional for the tests, which call fetch without one)
  async fetch(req: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    const res = await served(req, env, ctx);
    // (what failed on the way and was gone round is counted, once the answer's out: T135)
    if (anyMissed()) await afterwards(ctx, saveMissed(env.DB, Date.now()));
    return res;
  },

  // every ten minutes (wrangler.jsonc): mail for orders that came in while a group buy's half hour was running
  async scheduled(_event: ScheduledController, env: Env, ctx?: ExecutionContext): Promise<void> {
    const run = (async () => {
      await ensureSchema(env.DB);
      // One ten-minute tick per day. Manual runs also sweep expired events.
      const daily = !_event.scheduledTime || _event.scheduledTime % 86_400_000 < 600_000;
      if (daily) {
        await expireEvents(env.DB, Date.now()).catch((e) => missed("event cleanup", e, "failed"));
        await expireTerms(env.DB, Date.now()).catch((e) => missed("search cleanup", e, "failed"));
        await expireTop(env.DB, Date.now()).catch((e) => missed("top cleanup", e, "failed"));
        await expireStanding(env.DB, Date.now()).catch((e) => missed("standing cleanup", e, "failed"));
        await expireRuns(env.DB, Date.now()).catch((e) => missed("runs cleanup", e, "failed"));
        await expireWaits(env.DB, Date.now()).catch((e) => missed("waits cleanup", e, "failed"));
        await expireFaults(env.DB, Date.now()).catch((e) => missed("faults cleanup", e, "failed"));
        await expireReports(env.DB, Date.now()).catch((e) => missed("reports cleanup", e, "failed"));
        await expireSeats(env.DB, Date.now()).catch((e) => missed("seats cleanup", e, "failed"));
        await Promise.all([clearTalks(env.DB, Date.now() - TALK_KEPT), clearUnsent(env.DB, Date.now())]).then((gone) => dropTalkPhotos(env, gone.flat())).catch((e) => missed("talks cleanup", e, "failed"));
        // 示例店不过期: their group buys, 定时开团 and sales move forward (src/server/demo.ts)
        await freshenDemos(env.DB, Date.now()).catch((e) => missed("demo refresh", e, "failed"));
        await freshenTalk(env.DB, Date.now()).catch((e) => missed("demo talk", e, "failed"));
        // (and the orders visitors placed there a week ago and more go: Steve, 2026-12-20)
        await clearDemoVisits(env.DB, Date.now()).catch((e) => missed("demo clearing", e, "failed"));
        await clearDemoBookings(env.DB, Date.now() - 7 * 86_400_000).catch((e) => missed("demo bookings", e, "failed"));
        await clearDemoLine(env.DB, Date.now() - 7 * 86_400_000).catch((e) => missed("demo line", e, "failed"));
        await clearDemoCustoms(env.DB, Date.now() - 7 * 86_400_000).catch((e) => missed("demo customs", e, "failed"));
      }
      // 示例店每天都像在开门 (T145): their sample orders are this week's, the newest this hour's
      if (!_event.scheduledTime || samplesDue(_event.scheduledTime)) await freshenSamples(env.DB, Date.now()).catch((e) => missed("demo samples", e, "failed"));
      // 休息几天 (T112): whose days off end today, told once, at four in the afternoon (23:00 UTC), in time to take one more
      // 送礼物 (T158): those nobody took go, a month after their time (at twenty to seven in the morning, UTC: the day's first run has the most to do)
      if (_event.scheduledTime && Math.floor((_event.scheduledTime % 86_400_000) / 600_000) === 40) {
        await clearPresents(env.DB, Date.now()).catch((e) => missed("gifts cleanup", e, "failed"));
        // 一起点 (T169): those nobody ordered, and after some weeks the names in those that were
        await clearParties(env.DB, Date.now()).catch((e) => missed("parties cleanup", e, "failed"));
      }
      if (_event.scheduledTime && Math.floor((_event.scheduledTime % 86_400_000) / 600_000) === 138) await remindBack(env, _event.scheduledTime).catch((e) => missed("back tomorrow", e));
      // 热门 15: the best sellers, counted once a day, and each hour there's been an order while a month isn't a busy one
      const hourly = !daily && _event.scheduledTime % 3_600_000 < 600_000;
      if (daily || hourly) await countBest(env.DB, Date.now(), !daily).catch((e) => missed("best sellers", e));
      // 每天自动补 (T126): the first run of the day, on Vancouver's clock, puts back what's made every morning
      await fillDaily(env.DB, Date.now()).catch((e) => missed("daily stock", e));
      await flush(env, Date.now());
      // 预约提醒: booked times within the hour, any time of day (an order's own words)
      const slots = (await remindSlots(env, Date.now()).catch((e) => (missed("slots soon", e), 10)))
        // (在线预约, T80: a booking an hour away, the same)
        + (await remindBookings(env, Date.now(), 10).catch((e) => (missed("bookings soon", e), 10)))
        // (有位告诉我, T128: a place freed up for a time somebody waits for)
        + (await tellSeats(env, Date.now(), 10).catch((e) => (missed("seats", e), 10)));
      // 每周都开 (T154): the next of those that closed, before the phones that asked are told of what opens now. (Each is some
      // fourteen queries, and a run may make only so many: one on the hour, none in the day's first run, which has the most to do)
      const next = daily ? 0 : await rollOffers(env, Date.now(), hourly ? 1 : 2).catch((e) => (missed("weekly", e), 0));
      // 开团提醒: the group buys put up ahead that open now, any time of day too. A run that told of
      // one leaves what can wait (below) to the next: a run may make only so many requests of its own
      const opened = next + (await remindOpens(env, Date.now()).catch((e) => (missed("opens", e), 0)));
      // Arrival retries share this tick's push budget with booked slots and openings.
      const arrivals = await tellArrived(env, Date.now(), undefined, PUSH_SENDS_MAX - slots - opened).catch((e) => (missed("arrivals", e), PUSH_SENDS_MAX));
      // 早上一条 (T119): from eight, what's due today; a run that has told many others leaves it to the next
      if (slots + opened + arrivals <= 10) await tellMornings(env, Date.now()).catch((e) => missed("mornings", e));
      // 商家的话 (T82): what shops wrote and nobody has put into the other language yet, two shops a run
      if (!slots && !opened && !arrivals) await sayDue(env, Date.now(), 2).catch((e) => missed("words", e));
      // 收藏提醒 and 上新提醒: the goods and the shops phones kept, a few each run, by day only (what
      // comes in the night waits for the morning); a failure here doesn't stop the mail, nor the mail this
      if (byDay(Date.now()) && !opened && !arrivals) {
        // 到货告诉我 (T126): the goods somebody waited for that are back, from the same few phones a run
        const back = await tellBack(env, Date.now(), KEEPERS_PER_RUN).catch((e) => (missed("back in stock", e), KEEPERS_PER_RUN));
        await tellKeepers(env, Date.now(), KEEPERS_PER_RUN - back).catch((e) => missed("kept goods", e));
        await tellShopKeepers(env, Date.now()).catch((e) => missed("kept shops", e));
        // 商家发券: the coupons shops sent, told by day like the rest of what isn't an order's own
        await tellGifts(env, Date.now()).catch((e) => missed("gifts", e));
        // 评价提醒: orders in their buyers' hands a few hours, asked about once
        const asked = await askReviews(env, Date.now()).catch((e) => (missed("review ask", e), REVIEW_PHONES_PER_RUN));
        // (T100: and visits that are over, with what's left of the same few phones a run)
        await askVisits(env, Date.now(), REVIEW_PHONES_PER_RUN - asked).catch((e) => missed("visit ask", e));
      }
      if (anyMissed()) await saveMissed(env.DB, Date.now()).catch(() => undefined);
    })();
    if (ctx) ctx.waitUntil(run);
    await run;
  },
} satisfies ExportedHandler<Env>;

function isXhsRequest(data: Record<string, unknown>): data is { input: XhsInput; draft: AiXhs } {
  const record = (v: unknown, size: number): v is Record<string, unknown> =>
    !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length === size;
  const short = (v: unknown, max = 200) => typeof v === "string" && [...v].length <= max;
  const places = (v: unknown) => Array.isArray(v) && v.length <= 6 && v.every(place => short(place));
  const { input, draft } = data;
  return record(data, 2) && record(draft, 2) && short(draft.title, XHS_TITLE_MAX) && short(draft.body, XHS_BODY_MAX) &&
    record(input, 10) && short(input.shop) && short(input.address) && short(input.line) &&
    SHOP_KINDS.some(kind => kind === input.kind) && (input.title === null || short(input.title)) &&
    (input.when === null || short(input.when)) && typeof input.posts === "boolean" &&
    places(input.pickup) && places(input.delivery) && Array.isArray(input.goods) && input.goods.length <= XHS_GOODS &&
    input.goods.every(good => record(good, 2) && short(good.name) && short(good.price));
}

async function xhsOf(req: Request, env: Env, who: Who, slug: string, now: number): Promise<Response> {
  const db = env.DB;
  const here = await atShop(db, who, slug, "page");
  if (here instanceof Response) return here;
  const { shop } = here;
  if (!env.ANTHROPIC_API_KEY) return refuse("off");
  const data = await body(req, 96_000);
  if (!data || !isXhsRequest(data) || data.input.address !== `changle.ca/tuan/s/${slug}`) return refuse("bad");
  if (!(await takeAiUse(db, vancouverDay(now), shop.id))) return json({ error: "busy" }, 429);
  try {
    return json(await writeXhs(env.ANTHROPIC_API_KEY, data.input, data.draft));
  } catch {
    return refuse("ai");
  }
}

async function seeAlso(req: Request, env: Env, url: URL, now: number): Promise<Response> {
  const empty: AlsoPage = { terms: [], goods: [] };
  if (looksPersonal(url.searchParams.get("q") ?? "")) return json(empty);
  const q = searchQuery(url);
  if (Array.from(q).length < 2) return refuse("bad");
  if (!env.ANTHROPIC_API_KEY) return json(empty);

  const db = env.DB;
  let terms = await cachedTerms(db, q, now);
  if (terms === null) {
    const network = `ai-search:${await networkOf(req)}`;
    // Check the shared budget first, then enforce both limits even on concurrent misses.
    if (await used(db, "ai-search", now) >= 300 || await bump(db, network, now) > 20 || await bump(db, "ai-search", now) > 300) return json(empty);
    try {
      terms = await searchTerms(env.ANTHROPIC_API_KEY, q);
    } catch {
      return json(empty);
    }
    await saveTerms(db, q, terms, now);
  }

  const hits: string[] = [];
  const goods: AlsoPage["goods"] = [];
  const seen = new Set<string>();
  for (const term of terms) {
    const found = await findGoods(db, [term], term, now, 20, false);
    if (found.length) hits.push(term);
    for (const good of found) {
      if (goods.length === 20) break;
      const key = `${good.offerId}:${good.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      goods.push(good);
    }
  }
  return json({ terms: hits, goods: await withSold(db, goods) } satisfies AlsoPage);
}
