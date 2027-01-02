import assert from "node:assert/strict";
import { test } from "node:test";
import { readNotice, tellsMoney, type Notice } from "../src/core/notice";
import { dice } from "./seeded";

// Every shop, bank, person and amount here is invented; the sentences are of the kinds such notices are written in.

/** A notice, and what it says: "way amount currency who last4 card:name". "?" ends what is asked for (the name is not). */
type Case = [what: string, notice: Notice, want: string];
const say = (notice: Notice): string => {
  const s = readNotice(notice);
  return s.is === "money" ? `${s.way} ${s.sums[0]!.amount} ${s.sums[0]!.currency} ${s.who}${s.last4 ? ` ${s.last4}` : ""}${s.card ? ` card:${s.card}` : ""}` : s.is === "none" ? `none ${s.why}` : "unclear";
};
const agrees = (got: string, want: string): boolean => want.split("|").some((one) => got === one || (/^none$/.test(one) && got.startsWith("none")) || (one.includes("?") && got.startsWith(one.split("?")[0]!.trim())));

const TOLD: Case[] = [
  ["you made", { title: "Purchase alert", body: "You made a purchase of $12.34 at PEARBELL GROCER on your card ending in 4821." }, "out 1234 null PEARBELL GROCER 4821"],
  ["passive", { title: "Pebble Bank", body: "A purchase of $45.67 was made at QUILLMOSS SUSHI #12 on your credit card ending in 1234." }, "out 4567 null QUILLMOSS SUSHI #12 1234"],
  ["card first", { title: "Card used", body: "Your card ending 9021 was used for $8.05 at DUSKFOG COFFEE on Dec 31, 2026 at 8:14 AM." }, "out 805 null DUSKFOG COFFEE 9021"],
  ["ending for at", { title: "Transaction alert", body: "Pebble Visa Card ending in 0042 for $23.90 at MOSSBANK FUEL." }, "out 2390 null MOSSBANK FUEL 0042"],
  ["preauth", { title: "Alert", body: "A preauthorized payment of $16.99 to STREAMBOX on your Pebble Visa ending in 0042." }, "out 1699 null STREAMBOX 0042"],
  ["prefix CAD", { body: "Pebble Alert: purchase of CAD 24.50 at Harbour Otter Coffee on 2026-03-04 10:15; card ending in 4821" }, "out 2450 CAD Harbour Otter Coffee 4821"],
  ["refund prefix", { body: "Pebble Alert: CAD 24.50 refund from Harbour Otter Coffee on 03/04/2026; card ending in 4821" }, "in 2450 CAD Harbour Otter Coffee 4821"],
  ["with merchant", { title: "Transaction", body: "You made a $42.10 transaction with KITEFIELD BOOKS" }, "out 4210 null KITEFIELD BOOKS"],
  ["spent", { title: "Pebble Spend", body: "You spent $5.25 at Duskfog Coffee. You've spent $120.10 on Dining this month." }, "out 525 null Duskfog Coffee"],
  ["approved", { title: "Large purchase approved", body: "$1,123.45 at OTTERLY AIR on card ending 51009." }, "out 112345 null OTTERLY AIR 1009"],
  ["authorization", { title: "Pebble Notice", body: "Authorization of $23.45 on account 4500*******5678 at MAPLEWICK HARDWARE." }, "out 2345 null MAPLEWICK HARDWARE 5678"],
  ["available", { title: "Purchase", body: "Purchase of $12.00 at THORNBERRY MARKET was approved. Available credit: $4,988.00" }, "out 1200 null THORNBERRY MARKET"],
  ["threshold", { title: "Alert", body: "A purchase over $0.01 was made: $7.45 at BRAMBLE BAKERY with your Visa ending 7777" }, "out 745 null BRAMBLE BAKERY 7777"],
  ["wallet", { title: "Pebble Cash Back Visa", subtitle: "Tidepool Market", body: "$18.20" }, "out 1820 null Tidepool Market card:Pebble Cash Back Visa"],
  ["wallet place", { title: "Pebble Cash Back Visa", subtitle: "TIDEPOOL MARKET", body: "CA$18.20, Vancouver, BC" }, "out 1820 CAD TIDEPOOL MARKET card:Pebble Cash Back Visa"],
  ["transaction trigger", { merchant: "Skylark Transit", amount: "$3.20", card: "Pebble Visa" }, "out 320 null Skylark Transit card:Pebble Visa"],
  ["transaction number", { merchant: "Skylark Transit", amount: "3.2", card: "Pebble Visa" }, "out 320 null Skylark Transit card:Pebble Visa"],
  ["transaction cad", { merchant: "Skylark Transit", amount: "CA$13.20", card: "Pebble Visa" }, "out 1320 CAD Skylark Transit card:Pebble Visa"],
  ["shop over amount", { title: "CLOVERLY PHARMACY", body: "$21.15" }, "out 2115 null CLOVERLY PHARMACY"],
  ["shop over charged", { title: "CLOVERLY PHARMACY", body: "$21.15 was charged to your card ending in 3333" }, "out 2115 null CLOVERLY PHARMACY 3333"],
  ["e-transfer sent", { title: "INTERAC e-Transfer", body: "You sent $50.00 to Mira Fernsby." }, "out 5000 null E-TRANSFER SENT Mira Fernsby"],
  ["e-transfer got", { title: "INTERAC e-Transfer", body: "Mira Fernsby sent you $50.00. It has been deposited into your account ending in 6789." }, "in 5000 null E-TRANSFER RECEIVED Mira Fernsby 6789"],
  ["e-transfer got 2", { title: "Money received", body: "You've received an INTERAC e-Transfer of $120.00 from OTTO QUILL." }, "in 12000 null E-TRANSFER RECEIVED OTTO QUILL"],
  ["deposit", { title: "Deposit", body: "A direct deposit of $2,410.55 from CLOUDPEBBLE LTD was made to your account ending in 6789." }, "in 241055 null DIRECT DEPOSIT CLOUDPEBBLE LTD 6789"],
  ["deposit plain", { title: "Deposit", body: "$2,410.55 was deposited into your chequing account." }, "in 241055 null DIRECT DEPOSIT"],
  ["refund", { title: "Refund", body: "You received a refund of $31.00 from HAYBALE OUTFITTERS on your card ending in 4821." }, "in 3100 null HAYBALE OUTFITTERS 4821"],
  ["reversal", { title: "Alert", body: "A purchase of $31.00 at HAYBALE OUTFITTERS was reversed." }, "in 3100 null HAYBALE OUTFITTERS"],
  ["card payment", { title: "Payment received", body: "Your payment of $500.00 was received. Thank you!" }, "in 50000 null PAYMENT - THANK YOU"],
  ["card payment 2", { title: "Pebble Visa", body: "We've received your payment of $1,500.00 to your credit card ending in 4821." }, "in 150000 null PAYMENT - THANK YOU 4821"],
  ["atm", { title: "Withdrawal", body: "A withdrawal of $100.00 was made at an ATM from your account ending in 6789." }, "out 10000 null ATM WITHDRAWAL 6789"],
  ["french", { title: "Achat", body: "Achat de 12,34 $ chez ÉPICERIE LOUTRE avec votre carte se terminant par 4821." }, "out 1234 null ÉPICERIE LOUTRE 4821"],
  ["french 2", { title: "Alerte", body: "Un paiement de 1 234,50 $ a été effectué à GARAGE HIBOU le 3 janvier." }, "out 123450 null GARAGE HIBOU"],
  ["french in", { title: "Virement Interac", body: "Vous avez reçu un virement Interac de 40,00 $ de Mira Fernsby." }, "in 4000 null E-TRANSFER RECEIVED Mira Fernsby"],
  ["zh bank", { title: "卵石银行", body: "【卵石银行】您尾号4821的信用卡12月31日18:22在雾角咖啡消费人民币25.50元。" }, "out 2550 CNY 雾角咖啡 4821"],
  ["zh bank 2", { title: "动账通知", body: "您尾号6789的储蓄卡支出128.00元，余额3,210.55元，对方：麦垛市场。" }, "out 12800 CNY 麦垛市场 6789"],
  ["zh alipay", { title: "付款成功", body: "付款成功 56.80元 付款给 麦垛市场" }, "out 5680 CNY 麦垛市场"],
  ["zh alipay 2", { title: "支付宝", body: "你有一笔12.34元的支出，点击查看详情。" }, "out 1234 CNY ?"],
  ["zh alipay 3", { title: "交易提醒", body: "你已成功向雾角咖啡付款12.00元。" }, "out 1200 CNY 雾角咖啡"],
  ["zh wechat", { title: "微信支付", body: "支付成功 188.50元 收款方：绒勺小馆 支付方式：零钱" }, "out 18850 CNY 绒勺小馆"],
  ["zh wechat 2", { title: "微信支付", body: "已支付¥25.50" }, "out 2550 CNY ?"],
  ["zh in", { title: "收款到账", body: "个人收款码到账¥30.00" }, "in 3000 CNY ?"],
  ["zh in 2", { title: "支付宝", body: "米拉向你转账100.00元，已到账。" }, "in 10000 CNY 米拉"],
  ["zh refund", { title: "退款成功", body: "麦垛市场退款12.00元，已退回你的账户。" }, "in 1200 CNY ?"],
  ["zh card repay", { title: "还款成功", body: "您尾号4821的信用卡还款成功，金额500.00元。" }, "in 50000 CNY PAYMENT - THANK YOU 4821"],
  ["usd", { title: "Purchase alert", body: "You made a purchase of US$12.00 (CA$16.72) at CLOUDPEBBLE HOSTING on your card ending in 4821." }, "out 1200 USD CLOUDPEBBLE HOSTING 4821"],
  ["usd 2", { title: "Purchase alert", body: "A purchase of USD 12.00 was made at CLOUDPEBBLE HOSTING." }, "out 1200 USD CLOUDPEBBLE HOSTING"],
  ["label", { title: "Purchase", body: "Merchant: FERNGATE GARDEN Amount: $64.10 Card: 4821" }, "out 6410 null FERNGATE GARDEN 4821"],
  ["at time", { title: "Transaction", body: "$9.99 transaction at 10:15 AM at NETTLES DELI" }, "out 999 null NETTLES DELI"],
  ["store named on", { title: "Purchase", body: "Purchase of $33.10 at THE GOOSE ON MAIN on your card ending in 4821" }, "out 3310 null THE GOOSE ON MAIN 4821"],
  ["bill paid", { title: "Bill payment", body: "You paid $84.20 to GLOWFERN HYDRO from your chequing account." }, "out 8420 null GLOWFERN HYDRO"],
  ["autopay done", { title: "Payment made", body: "Your scheduled payment of $84.20 to GLOWFERN HYDRO was made today." }, "out 8420 null GLOWFERN HYDRO"],
  ["interest", { title: "Deposit", body: "Interest of $3.12 was deposited to your savings account ending in 2020." }, "in 312 null ? 2020"],
  ["tap", { title: "Tap to pay", body: "$3.20 - SKYLARK TRANSIT - Visa (4821)" }, "out 320 null ? 4821"],
  ["charged by", { title: "Pebble", body: "Your Pebble Mastercard was charged $54.20 by GLOWCAB TRIP." }, "out 5420 null GLOWCAB TRIP"],
  ["colon", { title: "Transaction approved", body: "PEARBELL GROCER: $23.11. Not you? Tap to lock your card." }, "out 2311 null PEARBELL GROCER"],
  ["all in title", { title: "$23.11 at PEARBELL GROCER", body: "Pebble Visa •••• 4821" }, "out 2311 null PEARBELL GROCER 4821"],
  ["minus", { title: "PEARBELL GROCER", body: "-$23.11 · Pebble Visa 4821" }, "out 2311 null PEARBELL GROCER 4821"],
  ["paid in title", { title: "You paid PEARBELL GROCER", body: "$23.11 from your Pebble account" }, "out 2311 null PEARBELL GROCER"],
  ["sent", { title: "Payment sent", body: "$40.00 to Mira Fernsby" }, "out 4000 null Mira Fernsby"],
  ["received", { title: "Payment received", body: "$40.00 from Mira Fernsby" }, "in 4000 null Mira Fernsby"],
  ["money out", { title: "Money out", body: "$120.00 was withdrawn from your chequing account (6789)." }, "out 12000 null ? 6789"],
  ["money in", { title: "Money in", body: "$2,000.00 was deposited to your chequing account (6789) by CLOUDPEBBLE LTD." }, "in 200000 null DIRECT DEPOSIT CLOUDPEBBLE LTD 6789"],
  ["tapped", { title: "Tap & Go", body: "You tapped your card at SKYLARK TRANSIT for $3.20" }, "out 320 null SKYLARK TRANSIT"],
  ["online", { title: "Online purchase", body: "An online purchase of $88.10 was made with your card 4821 at KITEFIELD.CA." }, "out 8810 null KITEFIELD.CA 4821"],
  ["foreign", { title: "Foreign transaction", body: "EUR 20.00 (CAD 29.80) at MUSÉE LOUTRE, PARIS on your Visa ending 4821." }, "out 2000 EUR MUSÉE LOUTRE 4821"],
  ["pad", { title: "Pre-authorized debit", body: "A pre-authorized debit of $84.20 from GLOWFERN HYDRO was withdrawn from account ending 6789." }, "out 8420 null GLOWFERN HYDRO 6789"],
  ["cheque", { title: "Cheque cleared", body: "Cheque #102 for $500.00 cleared your account ending 6789." }, "out 50000 null ? 6789"],
  ["pending", { title: "Purchase", body: "Your $9.99 purchase at STREAMBOX is pending." }, "out 999 null STREAMBOX"],
  ["pending 2", { title: "Pending", body: "Pending transaction: $9.99 STREAMBOX" }, "out 999 null STREAMBOX"],
  ["hi", { title: "Pebble", body: "Hi Otto, you spent $14.20 at BRAMBLE BAKERY with card **4821. Balance owing: $220.10" }, "out 1420 null BRAMBLE BAKERY 4821"],
  ["successful", { title: "Mobile payment", body: "Mobile payment successful. NETTLES DELI $11.20" }, "out 1120 null NETTLES DELI"],
  ["pay arrived", { title: "Direct deposit", body: "Your pay of $2,410.55 from CLOUDPEBBLE LTD has arrived." }, "in 241055 null DIRECT DEPOSIT CLOUDPEBBLE LTD"],
  ["atm", { title: "Cash withdrawal", body: "$60 withdrawn at FERN ST BRANCH ATM" }, "out 6000 null ATM WITHDRAWAL FERN ST BRANCH ATM"],
  ["zh alipay pay", { title: "银行卡交易提醒", body: "您的账户*6789于12月31日支付宝支付56.80元" }, "out 5680 CNY ? 6789"],
  ["zh out", { title: "动账通知", body: "账户6789转出1,000.00元至米拉，手续费0.00元" }, "out 100000 CNY ? 6789"],
  ["zh minus", { title: "消费提醒", body: "雾角咖啡 -25.50元" }, "out 2550 CNY 雾角咖啡"],
  ["deposit recv zh", { title: "工资到账", body: "您尾号6789的账户12月31日工资入账8,000.00元，余额12,345.67元。" }, "in 800000 CNY ? 6789"],
  ["i love", { title: "Pebble Visa", subtitle: "I LOVE SUSHI", body: "$12.00" }, "out 1200 null I LOVE SUSHI card:Pebble Visa"],
  ["per month", { title: "Payment", body: "A payment of $16.99 per month to STREAMBOX was made on your card ending in 4821." }, "out 1699 null STREAMBOX 4821"],
  ["debit mc", { title: "Pebble Debit", body: "You've made a $6.40 purchase with your Pebble Debit Mastercard at DUSKFOG COFFEE. Your new balance is $312.11." }, "out 640 null DUSKFOG COFFEE"],
  ["emoji", { title: "☕ DUSKFOG COFFEE", body: "$6.40 · Today's spend $18.22" }, "out 640 null DUSKFOG COFFEE"],
  ["instant", { title: "Transaction Alert", body: "$6.40 CAD was spent at DUSKFOG COFFEE, VANCOUVER, BC. Card: **** 4821" }, "out 640 CAD DUSKFOG COFFEE 4821"],
  ["pos", { body: "POS Purchase - $14.55 - NETTLES DELI #22 - Acct ****6789" }, "out 1455 null NETTLES DELI #22 6789"],
  ["interac purchase", { title: "Interac purchase", body: "NETTLES DELI #22\n$14.55\nChequing ...6789" }, "out 1455 null NETTLES DELI #22 6789"],
  ["credit card charge", { title: "Credit card charge", body: "There was a charge of $230.00 from PUFFINRY TOYS to your credit card 4821." }, "out 23000 null PUFFINRY TOYS 4821"],
  ["cad suffix", { title: "Achat approuvé", body: "45,10 $ CA chez BOULANGERIE LOUTRE" }, "out 4510 ? BOULANGERIE LOUTRE"],
  ["deposit mobile", { title: "Mobile deposit", body: "Your mobile cheque deposit of $300.00 was accepted." }, "in 30000 null ?"],
  ["rent", { title: "Pre-authorized payment", body: "ALDER COURT RENTALS debited $1,750.00 from your chequing account ending in 6789." }, "out 175000 null ALDER COURT RENTALS 6789"],
  ["transfer own", { title: "Transfer complete", body: "You transferred $500.00 from Chequing (6789) to Savings (2020)." }, "out 50000 null ?"],
  ["loan", { title: "Loan payment", body: "Your car loan payment of $412.00 was made from chequing ending in 6789." }, "out 41200 null ? 6789"],
  ["visa debit", { title: "Visa Debit", body: "Visa Debit purchase of $31.00 at OTTRZ.CA*2B4 was made." }, "out 3100 null OTTRZ.CA*2B4"],
  ["shop over", { title: "TIDEPOOL MARKET", body: "CA$18.20 with Visa ••4821" }, "out 1820 CAD TIDEPOOL MARKET 4821"],
  ["shop over 2", { title: "TIDEPOOL MARKET", body: "$18.20 with Pebble Visa •• 4821" }, "out 1820 null TIDEPOOL MARKET 4821"],
  ["sent a payment", { title: "PayPebble", body: "You sent a $25.00 CAD payment to KITEFIELD BOOKS." }, "out 2500 CAD KITEFIELD BOOKS"],
  ["sent you", { title: "PayPebble", body: "Mira Fernsby just sent you $25.00 CAD." }, "in 2500 CAD Mira Fernsby"],
  ["spent and earned", { title: "Cash", body: "You spent $42.00 at MAPLEWICK HARDWARE. You earned $0.42." }, "out 4200 null MAPLEWICK HARDWARE"],
  ["transfer sent", { title: "Cash", body: "Your e-transfer of $60.00 to OTTO QUILL has been sent." }, "out 6000 null E-TRANSFER SENT OTTO QUILL"],
  ["autodeposit", { title: "INTERAC e-Transfer: OTTO QUILL sent you money", body: "OTTO QUILL has sent you $60.00 (CAD) and the money has been automatically deposited into your bank account." }, "in 6000 CAD E-TRANSFER RECEIVED OTTO QUILL"],
  ["line of credit", { title: "Interest charged", body: "Interest of $21.40 was charged to your line of credit ending in 9090." }, "out 2140 null ? 9090"],
  ["fee", { title: "Fee charged", body: "A monthly fee of $16.95 was charged to your chequing account ending in 6789." }, "out 1695 null ? 6789"],
  ["cashback posted", { title: "Cash back", body: "$35.20 in cash back was deposited to your account ending in 6789." }, "in 3520 null ? 6789"],
  ["zh applepay", { title: "卵石信用卡", subtitle: "TIDEPOOL MARKET", body: "CA$18.20" }, "out 1820 CAD TIDEPOOL MARKET card:卵石信用卡"],
  ["zh ca bank", { title: "消费提醒", body: "您的信用卡（尾号4821）在 PEARBELL GROCER 消费了 23.11 加元。" }, "out 2311 CAD PEARBELL GROCER 4821"],
  ["zh 收款", { title: "微信支付", body: "二维码收款到账30.00元" }, "in 3000 CNY ?"],
  ["zh 零钱提现", { title: "微信支付", body: "零钱提现到账 500.00元" }, "in 50000 CNY ?"],
  ["zh 自动续费", { title: "支付宝", body: "你开通的「流光影视」自动续费服务已扣款25.00元" }, "out 2500 CNY ?"],
  ["zh 地铁", { title: "支付宝", body: "地铁乘车扣费3.00元，石桥站-灯塔站" }, "out 300 CNY ?"],
  ["zh 话费", { title: "支付宝", body: "充值成功：手机号尾号1234已充值50.00元" }, "out 5000 CNY ?"],
  ["zh 收益", { title: "支付宝", body: "余额宝昨日收益1.23元已到账" }, "in 123 CNY ?"],
  ["three lines", { title: "Large Purchase Approved", body: "Account Ending: 31007\nPUFFINRY TOYS\n$212.40" }, "out 21240 null PUFFINRY TOYS 1007"],
  ["card first 2", { title: "Purchase Approved", body: "Your Card ending 31007 was used at PUFFINRY TOYS for $212.40." }, "out 21240 null PUFFINRY TOYS 1007"],
  ["just spent", { title: "Dusk card", body: "You just spent $4.50 at DUSKFOG COFFEE 🍩" }, "out 450 null DUSKFOG COFFEE"],
  ["infoalert", { title: "Pebble Notice", body: "Your Pebble Visa card ending 4821 was used for $23.45 at MAPLEWICK HARDWARE." }, "out 2345 null MAPLEWICK HARDWARE 4821"],
  ["approved colon", { title: "Pebble", body: "A purchase was approved: $12.34 at MAPLEWICK HARDWARE." }, "out 1234 null MAPLEWICK HARDWARE"],
  ["colon card", { title: "Pebble Credit Card ****4821", body: "purchase of $23.45 at MAPLEWICK HARDWARE" }, "out 2345 null MAPLEWICK HARDWARE 4821"],
  ["with foreign", { title: "Purchase alert", body: "You made a purchase of 1,250 JPY ($11.32 CAD) at LANTERN RAMEN TOKYO." }, "out 1250 JPY LANTERN RAMEN TOKYO"],
  ["location comma", { title: "Purchase", body: "$9.05, GLOWFERN GROCER, BURNABY BC, card ending in 4821" }, "out 905 null GLOWFERN GROCER 4821"],
  ["time", { title: "Transaction", body: "$9.05 at GLOWFERN GROCER at 6:42 PM on Dec 31." }, "out 905 null GLOWFERN GROCER"],
  ["apostrophe", { title: "Purchase", body: "You spent $9.05 at OTTO'S PIE & ICE CREAM on your card ending in 4821." }, "out 905 null OTTO'S PIE & ICE CREAM 4821"],
  ["ampersand lower", { title: "Purchase", body: "You spent $9.05 at Otter & Vine on your Visa." }, "out 905 null Otter & Vine"],
  ["tip", { title: "LANTERN RAMEN", body: "$42.00 (incl. tip)" }, "out 4200 null LANTERN RAMEN"],
  ["refund wallet", { title: "Pebble Visa", subtitle: "PUFFINRY TOYS", body: "Refund $21.00" }, "in 2100 null PUFFINRY TOYS"],
  ["paid off", { title: "Thanks", body: "We received your payment of $850.00 for your card ending in 4821." }, "in 85000 null ? 4821"],
  ["your bill paid", { title: "Bill payment", body: "Your bill payment of $84.20 to GLOWFERN HYDRO was successful. Confirmation #A12B34." }, "out 8420 null GLOWFERN HYDRO"],
  ["payroll", { title: "Deposit", body: "Payroll deposit of $2,104.55 from ALDER WORKS LTD was credited to your account ending in 6789." }, "in 210455 null DIRECT DEPOSIT ALDER WORKS LTD 6789"],
  ["fr2", { title: "Transaction", body: "Votre carte se terminant par 4821 a été utilisée chez BOULANGERIE LOUTRE pour 12,40 $." }, "out 1240 null BOULANGERIE LOUTRE 4821"],
  ["zh wechat pay", { title: "微信支付", body: "已支付￥18.80" }, "out 1880 CNY ?"],
  ["zh wechat shop", { title: "微信支付", body: "雾角咖啡馆\n已支付￥18.80" }, "out 1880 CNY 雾角咖啡馆"],
  ["zh alipay cad", { title: "支付宝", body: "你在 LANTERN RAMEN 付款 CAD 42.00，折合人民币 221.34元" }, "out 4200 CAD LANTERN RAMEN"],
  ["zh bal", { title: "银行", body: "您尾号6789的账户12月31日14:05支出120.00元，余额3,201.44元。" }, "out 12000 CNY ? 6789"],
  ["zh refund", { title: "支付宝", body: "退款成功：松鼠书店退款35.00元，已退回余额" }, "in 3500 CNY 松鼠书店"],
];
/** No payment in them, whatever amounts they have: turned down, still to come, an offer, a balance, a code, a friend. */
const SILENT: Case[] = [
  ["e-transfer accepted", { title: "INTERAC e-Transfer", body: "Your INTERAC e-Transfer of $50.00 to Mira Fernsby was deposited." }, "none told-before"],
  ["e-transfer request", { title: "Money request", body: "Mira Fernsby requested $20.00 from you via INTERAC e-Transfer." }, "none to-come"],
  ["declined", { title: "Transaction declined", body: "Your purchase of $45.00 at PUFFINRY TOYS was declined." }, "none declined"],
  ["declined 2", { title: "Alert", body: "We couldn't process your payment of $45.00 to STREAMBOX." }, "none declined"],
  ["due", { title: "Payment reminder", body: "Your payment of $123.45 is due on January 5." }, "none to-come"],
  ["due 2", { title: "Pebble Visa", body: "Your statement is ready. Minimum payment: $10.00. Balance: $312.10." }, "none to-come"],
  ["scheduled", { title: "Upcoming bill", body: "STREAMBOX will charge $16.99 on January 3." }, "none to-come"],
  ["balance", { title: "Low balance", body: "Your chequing account balance is below $100.00." }, "none balance"],
  ["balance 2", { title: "Balance alert", body: "Your balance is $85.12." }, "none balance"],
  ["offer", { title: "Earn more", body: "Earn $50 when you spend $500 by January 31." }, "none offer"],
  ["offer 2", { title: "Limited-time offer", body: "Get up to $250 cash back with a new card. Apply now." }, "none offer"],
  ["code", { title: "Pebble Bank", body: "Your verification code is 482913. Do not share it." }, "none code"],
  ["no amount", { title: "Pebble Bank", body: "You signed in from a new device." }, "none no-amount"],
  ["french refused", { title: "Alerte", body: "Votre achat de 12,34 $ chez ÉPICERIE LOUTRE a été refusé." }, "none declined"],
  ["zh fail", { title: "支付失败", body: "在麦垛市场支付12.00元失败。" }, "none declined"],
  ["zh due", { title: "还款提醒", body: "您的信用卡本期应还1,234.50元，到期还款日1月5日。" }, "none to-come"],
  ["zh offer", { title: "支付宝", body: "你有一张满20元减5元的优惠券待领取。" }, "none offer"],
  ["zh code", { title: "卵石银行", body: "验证码482913，5分钟内有效。" }, "none code"],
  ["zh chat", { title: "米拉", body: "晚饭一共188元，你转我94就行" }, "none|unclear"],
  ["score", { title: "Credit score update", body: "Your score went up 12 points to 790." }, "none"],
  ["limit", { title: "Your limit increased", body: "Your credit limit is now $8,000.00." }, "none"],
  ["fee change", { title: "Fee change", body: "Starting March 1, the monthly fee will be $16.95." }, "none"],
  ["is it you", { title: "Did you make this purchase?", body: "$800.00 at OTTERLY AIR. Reply YES or NO." }, "none|unclear"],
  ["hold", { title: "Deposit on hold", body: "A hold of $500.00 was placed on your deposit." }, "none"],
  ["budget", { title: "Budget alert", body: "You've spent $450 of your $500 dining budget." }, "none"],
  ["week", { title: "Your week", body: "You spent $312.40 this week, $40 less than last week." }, "none"],
  ["goal", { title: "Savings goal", body: "You're $50 away from your goal!" }, "none|unclear"],
  ["rate", { title: "Interest rate", body: "Earn 4.5% on $10,000 or more." }, "none"],
  ["set for", { title: "Transfer scheduled", body: "Your transfer of $200.00 to savings is set for Jan 5." }, "none"],
  ["bill due", { title: "Bill due", body: "GLOWFERN HYDRO bill of $84.20 due Jan 5" }, "none"],
  ["autopay", { title: "Auto-pay", body: "AutoPay of $312.10 is set for January 8." }, "none"],
  ["friend", { title: "Mira", body: "can you e-transfer me $20 for the tickets" }, "none"],
  ["friend 2", { title: "Mira", body: "I paid $50 for lunch, you owe me $25" }, "none"],
  ["price", { title: "Price drop", body: "Flight to Tokyo now $899" }, "none|unclear"],
  ["shipped", { title: "Order shipped", body: "Your order of $45.00 from HAYBALE OUTFITTERS has shipped." }, "none|unclear"],
  ["trip", { title: "Thanks for riding", body: "Your trip cost $14.20" }, "none|unclear"],
  ["zh statement", { title: "账单", body: "您12月账单1,234.50元，请于1月5日前还款" }, "none"],
  ["zh month", { title: "本月消费报告", body: "本月共消费3,210.00元，比上月少200元" }, "none"],
  ["zh friend", { title: "米拉", body: "饭钱188元我付了，你转我94" }, "none"],
  ["zh friend 2", { title: "米拉", body: "昨天买菜花了50元" }, "none|unclear"],
  ["marketing", { title: "Pebble Bank", body: "Spend $1,000 and get 10,000 points at PEARBELL GROCER." }, "none"],
  ["fraud text", { title: "Security alert", body: "We stopped a $900.00 purchase at OTTERLY AIR." }, "none"],
  ["cancelled", { title: "Subscription", body: "Your $16.99 payment to STREAMBOX was cancelled." }, "none"],
  ["overdraft", { title: "Overdraft", body: "Your account is overdrawn by $12.10." }, "none"],
  ["recap", { title: "Daily summary", body: "You spent $18.22 yesterday." }, "none"],
  ["nsf", { title: "Payment returned", body: "Your payment of $84.20 to GLOWFERN HYDRO was returned due to insufficient funds." }, "none"],
  ["new payee", { title: "New payee", body: "GLOWFERN HYDRO was added as a payee." }, "none"],
  ["limit near", { title: "Credit limit alert", body: "You've used 90% of your $5,000.00 credit limit." }, "none"],
  ["login", { title: "Security", body: "New sign-in from Chrome on Windows. If this wasn't you call 1-800-555-0199." }, "none"],
  ["points", { title: "You earned points", body: "You earned 1,250 points ($12.50) on your purchase at PEARBELL GROCER." }, "none|unclear"],
  ["zh 红包", { title: "米拉", body: "[微信红包]恭喜发财" }, "none"],
  ["zh 花呗", { title: "支付宝", body: "花呗11月账单1,034.20元，10日为还款日" }, "none"],
  ["zh 订单待付", { title: "树洞商店", body: "你有一笔订单待付款，金额59.00元" }, "none"],
  ["transit", { title: "Pebble Visa", subtitle: "SKYLARK TRANSIT", body: "$0.00" }, "none"],
  ["preauth gas", { title: "Purchase", body: "A pre-authorization of $200.00 was made at FERN FUEL on card ending in 4821." }, "none|unclear|out 20000 null FERN FUEL 4821"],
  ["balance low", { title: "Low balance", body: "The balance of your chequing account ending in 6789 fell below $100.00." }, "none"],
  ["chat amount", { title: "Mira", body: "hey it was $24 for the tickets" }, "none"],
  ["chat amount 2", { title: "Mira", body: "I sent you $24" }, "none|unclear"],
  ["news", { title: "Evening news", body: "City council approves $2.4 million for a new library." }, "none"],
  ["news2", { title: "Markets", body: "Gas falls to $1.52 a litre this weekend" }, "none"],
  ["store offer", { title: "PUFFINRY TOYS", body: "Everything under $20 is back in stock!" }, "none"],
  ["zh fail", { title: "银行", body: "您尾号6789的卡交易失败，金额120.00元。" }, "none"],
];

test("a payment's notice is read: how much, which way, where and with which card", () => {
  const wrong = TOLD.filter(([, notice, want]) => !agrees(say(notice), want)).map(([what, notice, want]) => `${what}: ${say(notice)} (not ${want})`);
  assert.deepEqual(wrong, []);
  for (const [what, notice] of TOLD) assert.ok(tellsMoney(notice), what);
});

test("what is no payment is none: declined, still to come, offers, balances, codes, friends", () => {
  const wrong = SILENT.filter(([, notice, want]) => !agrees(say(notice), want)).map(([what, notice, want]) => `${what}: ${say(notice)} (not ${want})`);
  assert.deepEqual(wrong, []);
});

test("a purchase told in two currencies keeps both, the payment's own first", () => {
  const s = readNotice({ title: "Purchase alert", body: "You made a purchase of US$12.00 (CA$16.72) at CLOUDPEBBLE HOSTING on your card ending in 4821." });
  assert.deepEqual(s.is === "money" && s.sums, [{ amount: 1200, currency: "USD" }, { amount: 1672, currency: "CAD" }]);
});

const SHOPS = ["PEARBELL GROCER", "QUILLMOSS SUSHI #12", "SAVE MORE MEATS", "WINNOW & CO", "FREE RANGE DELI", "7-OTTERS STORE 34421", "THE HERON ON MAIN", "ON THE GO DELI", "PAYBYPEBBLE PARKING", "FERN ST. MARKET", "ST. OTTERLY'S", "McFERN'S #4521", "OTTRZ Mktp CA*1A2B3C", "SQ *DUSKFOG COFFEE", "TST-BAMBOO LANTERN", "PAYPEB *STREAMBOX", "GLOWCAB* TRIP", "T&K SUPERMARKET #012", "麦垛 HAYBALE MARKET", "Café Hibou", "NO THRILLS", "REAL CDN PUFFINSTORE", "CITY OF FERNGATE PARKS", "H OTTER", "FOR GOOD MEASURE", "TO GO SUSHI", "BANK STREET CAFE", "CARD KINGDOM OTTER", "BILL'S PLUMBING", "CASH & CARRY FERN", "CHARGE HUB EV", "DEPOSIT RETURN DEPOT", "FROM THE HEARTH BAKERY", "WITH LOVE FLORIST", "AT THE BEACH CAFE", "LIMIT BREAK GAMES", "DUE WEST DENIM", "GIFT OF GAB BOOKS", "POINT BLANK TATTOO", "CHEZ LOUTRE", "OVER THE MOON TOYS", "BALANCE YOGA", "CREDIT RIVER BREWING", "Mme. Loutre"];
const EN: [string, (m: string, a: string, c: string) => Notice, boolean][] = [
  ["you made", (m, a, c) => ({ title: "Purchase alert", body: `You made a purchase of ${a} at ${m} on your card ending in ${c}.` }), true],
  ["was made at on", (m, a, c) => ({ title: "Pebble Bank", body: `A purchase of ${a} was made at ${m} on your credit card ending in ${c}.` }), true],
  ["was made on at", (m, a, c) => ({ title: "Pebble Bank", body: `A purchase of ${a} was made on your Pebble Visa card ending in ${c} at ${m}.` }), true],
  ["used for", (m, a, c) => ({ title: "Card used", body: `Your card ending ${c} was used for ${a} at ${m} on Dec 31, 2026 at 8:14 AM.` }), true],
  ["ending for", (m, a, c) => ({ title: "Transaction alert", body: `Pebble Visa Card ending in ${c} for ${a} at ${m}.` }), true],
  ["preauth", (m, a, c) => ({ title: "Alert", body: `A preauthorized payment of ${a} to ${m} on your Pebble Visa ending in ${c}.` }), true],
  ["dated", (m, a, c) => ({ body: `Pebble Alert: purchase of ${a} at ${m} on 2026-12-30 10:15; card ending in ${c}` }), true],
  ["with", (m, a) => ({ title: "Transaction", body: `You made a ${a} transaction with ${m}.` }), false],
  ["spent", (m, a) => ({ title: "Spending", body: `You spent ${a} at ${m}. You've spent $120.10 on Dining this month.` }), false],
  ["spent!", (m, a) => ({ title: "Spending", body: `You just spent ${a} at ${m}!` }), false],
  ["approved", (m, a, c) => ({ title: "Large purchase approved", body: `${a} at ${m} on card ending ${c}.` }), true],
  ["authorization", (m, a, c) => ({ title: "Notice", body: `Authorization of ${a} on account 4500*******${c} at ${m}.` }), true],
  ["available", (m, a) => ({ title: "Purchase", body: `Purchase of ${a} at ${m} was approved. Available credit: $4,988.00` }), false],
  ["charged by", (m, a, c) => ({ title: "New charge", body: `${m} charged ${a} to your card ending in ${c}.` }), true],
  ["was charged", (m, a, c) => ({ title: m, body: `${a} was charged to your card ending in ${c}` }), true],
  ["wallet", (m, a) => ({ title: "Pebble Cash Back Visa", subtitle: m, body: a }), false],
  ["wallet place", (m, a) => ({ title: "Pebble Cash Back Visa", subtitle: m, body: `${a}, Vancouver, BC` }), false],
  ["tap", (m, a) => ({ merchant: m, amount: a, card: "Pebble Visa" }), false],
  ["lines", (m, a, c) => ({ title: "Pebble Visa", body: `${m}\n${a}\nCard ending in ${c}` }), true],
  ["label", (m, a, c) => ({ title: "Purchase", body: `Merchant: ${m} Amount: ${a} Card: ${c}` }), true],
  ["bill", (m, a) => ({ title: "Bill payment", body: `You paid ${a} to ${m} from your chequing account.` }), false],
  ["fr", (m, a, c) => ({ title: "Achat", body: `Achat de ${a.replace("$", "").replace(",", " ").replace(".", ",")} $ chez ${m} avec votre carte se terminant par ${c}.` }), true],
  ["fr 2", (m, a) => ({ title: "Alerte", body: `Un achat de ${a.replace("$", "").replace(",", " ").replace(".", ",")} $ a été effectué chez ${m} le 3 janvier.` }), false],
];
const BACK: [string, (m: string, a: string, c: string) => Notice, boolean][] = [
  ["refund from", (m, a, c) => ({ title: "Refund", body: `You received a refund of ${a} from ${m} on your card ending in ${c}.` }), true],
  ["refund 2", (m, a, c) => ({ body: `Pebble Alert: ${a} refund from ${m} on 03/04/2026; card ending in ${c}` }), true],
  ["credit posted", (m, a, c) => ({ title: "Refund posted", body: `A refund of ${a} from ${m} was credited to your card ending in ${c}.` }), true],
];

const cents = (amount: number, comma = ","): string => `${Math.floor(amount / 100).toLocaleString("en-CA").replace(/,/g, comma)}.${String(amount % 100).padStart(2, "0")}`;

test("whatever a shop is called, its name is taken whole and its words are not taken for the payment's", () => {
  const { int, pick } = dice(7), norm = (x: string): string => x.replace(/\*{2,}/g, "*").replace(/[.,'’\s]+$/, "").trim(), wrong: string[] = [];
  for (const [way, list] of [["out", EN], ["in", BACK]] as const) for (const [what, make, digits] of list) for (const shop of SHOPS) {
    const amount = pick([int(1, 9), int(100, 9999), int(10000, 999999), int(1, 99) * 100]), card = String(int(1000, 9999)), s = readNotice(make(shop, `$${cents(amount)}`, card));
    if (!(s.is === "money" && s.way === way && s.sums[0]!.amount === amount && (!digits || s.last4 === card) && norm(s.who) === norm(shop))) wrong.push(`${what} | ${shop} | ${amount} ${card} → ${JSON.stringify(s)}`);
  }
  assert.deepEqual(wrong, []);
});

const HAN_SHOPS = ["雾角咖啡", "麦垛市场", "绒勺小馆（河边店）", "竹灯汤面 BAMBOOLIGHT", "PEARBELL GROCER", "石阶球馆", "月镜影院", "蕨瓣药房有限公司", "灯舟旅行", "羽箱家居-旗舰店", "成功便利店", "付记烧腊", "收藏家书店", "支点健身", "转角面包", "余记豆花", "到家超市"];
const PEOPLE = ["米拉", "奥托", "林小满", "M***a"];
const HAN_OUT: [string, (m: string, a: string, c: string) => Notice, boolean][] = [
  ["信用卡消费", (m, a, c) => ({ title: "卵石银行", body: `【卵石银行】您尾号${c}的信用卡12月31日18:22在${m}消费人民币${a}元。` }), true],
  ["信用卡消费 2", (m, a, c) => ({ title: "动账通知", body: `您尾号为${c}的信用卡于12月31日18:22在${m}成功消费¥${a}，当前可用额度¥23,000.00。` }), true],
  ["支出", (m, a, c) => ({ title: "动账提醒", body: `您尾号${c}的储蓄卡支出${a}元，余额3,210.55元，对方：${m}。` }), true],
  ["快捷支付", (m, a, c) => ({ title: "交易提醒", body: `您账户${c}于12月31日18:22快捷支付${a}元，商户：${m}，余额3,210.55元` }), true],
  ["付款给", (m, a) => ({ title: "付款成功", body: `付款成功 ${a}元 付款给 ${m}` }), false],
  ["成功向", (m, a) => ({ title: "交易提醒", body: `你已成功向${m}付款${a}元。` }), false],
  ["收款方", (m, a) => ({ title: "微信支付", body: `支付成功 ${a}元 收款方：${m} 支付方式：零钱` }), false],
  ["微信凭证", (m, a) => ({ title: "微信支付凭证", body: `付款金额 ¥${a} 收款商户：${m} 支付状态：支付成功` }), false],
  ["在…支付", (m, a) => ({ title: "支付宝", body: `你在${m}支付了${a}元，查看详情` }), false],
  ["自动扣款", (m, a) => ({ title: "自动扣款成功", body: `已为你支付${m}账单${a}元。` }), false],
  ["已优惠", (m, a) => ({ title: "付款成功", body: `付款成功 ${a}元 已优惠2.00元 付款给 ${m}` }), false],
  ["钱包", (m, a) => ({ title: "卵石信用卡", subtitle: m, body: `¥${a}` }), false],
];
const HAN_IN: [string, (m: string, a: string, c: string) => Notice, boolean, readonly string[]][] = [
  ["向你转账", (m, a) => ({ title: "支付宝", body: `${m}向你转账${a}元，已到账。` }), false, PEOPLE],
  ["收到转账", (m, a) => ({ title: "微信支付", body: `收到${m}的转账¥${a}` }), false, PEOPLE],
  ["退款", (m, a) => ({ title: "退款到账", body: `${m}退款${a}元，已退回付款账户。` }), false, HAN_SHOPS],
  ["工资", (_, a, c) => ({ title: "动账通知", body: `您尾号${c}的储蓄卡工资收入${a}元，余额13,210.55元。` }), true, ["x"]],
  ["入账", (_, a, c) => ({ title: "动账通知", body: `您尾号${c}的账户转入${a}元，余额13,210.55元。` }), true, ["x"]],
];

test("and so in Chinese, where no space says where a name ends", () => {
  const { int, pick } = dice(11), norm = (x: string): string => x.replace(/[\s.（(].*$/, ""), wrong: string[] = [];
  for (const [way, list] of [["out", HAN_OUT.map((x) => [...x, HAN_SHOPS] as const)], ["in", HAN_IN]] as const) for (const [what, make, digits, names] of list) for (const who of names) {
    const amount = pick([int(100, 9999), int(10000, 999999), int(1, 99) * 100]), card = String(int(1000, 9999)), s = readNotice(make(who, cents(amount), card));
    if (!(s.is === "money" && s.way === way && s.sums[0]!.amount === amount && s.sums[0]!.currency === "CNY" && (!digits || s.last4 === card) && (who === "x" || norm(s.who) === norm(who)))) wrong.push(`${what} | ${who} | ${amount} ${card} → ${JSON.stringify(s)}`);
  }
  assert.deepEqual(wrong, []);
});

test("no text keeps the reader busy: what comes in is somebody else's writing", () => {
  const bits = ["a", " ", "1", ".", "$1 ", "1,", "to ", "at A ", "A B ", "在", "向你", "支付", "* ", "$1.00 at ", "ending ", "·", "ST. ", "payment to ", "statement ", "your a ", "1 000 ", "☕", "(", "\n", "earn ", "CAD ", "1元", "尾号", "over is is "];
  const start = performance.now();
  for (const a of bits) for (const b of bits) { const text = (a + b).repeat(900).slice(0, 2000); readNotice({ title: text, subtitle: text, body: `${text} $12.00 ${text}` }); }
  assert.ok(performance.now() - start < 20_000);
});

test("what the server asks of a notice before it keeps one: an amount of money", () => {
  assert.equal(tellsMoney({ title: "Pebble Bank", body: "You signed in from a new device." }), false);
  assert.equal(tellsMoney({ title: "Mira", body: "see you at 6.30 by the door, table 12.50" }), false);
  assert.equal(tellsMoney({ title: "Pebble Bank", body: "Your verification code is 482913." }), false);
  assert.equal(tellsMoney({ merchant: "Skylark Transit", amount: "3.2" }), true);
  assert.equal(tellsMoney({ merchant: "Skylark Transit", amount: "" }), false);
  assert.equal(tellsMoney({}), false);
});
