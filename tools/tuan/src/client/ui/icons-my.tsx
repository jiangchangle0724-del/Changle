// The merchant's pages' icons, for their tiles (MyOffer.tsx, Today.tsx, MyShopTab.tsx): line drawings on the shared 24
// grid. Only the merchant's pages load this.
import { svg } from "./common";

export const IconLink = () => svg(22, <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />, 2);
export const IconChat = () => svg(22, <path d="M6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A2.5 2.5 0 0 1 4 13.5v-7A2.5 2.5 0 0 1 6.5 4zM8 8.5h8M8 12h5" />, 2);
export const IconNote = ({ size = 22 }: { size?: number }) => svg(size, <path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM8 8h8M8 12h8M8 16h5" />, 2);
/** 发朋友圈: nine pictures */
export const IconNine = () => svg(22, <path d="M4.500 4.500h3.500v3.500h-3.500zM10.250 4.500h3.500v3.500h-3.500zM16 4.500h3.500v3.500h-3.500zM4.500 10.250h3.500v3.500h-3.500zM10.250 10.250h3.500v3.500h-3.500zM16 10.250h3.500v3.500h-3.500zM4.500 16h3.500v3.500h-3.500zM10.250 16h3.500v3.500h-3.500zM16 16h3.500v3.500h-3.500z" />, 1.600);
export const IconPoster = () => svg(22, <path d="M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM20 15.5l-4.5-4.5L6 20M9.5 8.5v0" />, 2);
export const IconEye = () => svg(22, <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />, 2);
export const IconScan = () => svg(22, <path d="M4 8.5v-2A2.5 2.5 0 0 1 6.5 4h2M15.5 4h2A2.5 2.5 0 0 1 20 6.5v2M20 15.5v2a2.5 2.5 0 0 1-2.5 2.5h-2M8.5 20h-2A2.5 2.5 0 0 1 4 17.5v-2M7.5 12h9" />, 2);
/** A printer, its page coming out: 打印标签. */
export const IconPrint = ({ size = 24 }: { size?: number }) => svg(size, <path d="M7.500 8V4h9v4M7.500 17H5a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2.500M7.500 14h9v6h-9z" />, 2);
export const IconBox = () => svg(22, <path d="M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8" />, 2);
/** a group buy: the time it closes at */
export const IconHourglass = () => svg(22, <path d="M6.500 3.500h11M6.500 20.500h11M8 3.500v3c0 2.500 4 3.500 4 5.500s-4 3-4 5.500v3M16 3.500v3c0 2.500-4 3.500-4 5.500s4 3 4 5.500v3" />, 2);
/** 推上热门: a podium, the first place the tallest */
export const IconPodium = () => svg(22, <path d="M9 20V10.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V20M9 20H5a1 1 0 0 1-1-1v-3.5a1 1 0 0 1 1-1h4M15 20h4a1 1 0 0 0 1-1v-1.500a1 1 0 0 0-1-1h-4M9 20h6M12 5v0" />, 2);
export const IconLock = () => svg(22, <path d="M7.5 11h9a2.5 2.5 0 0 1 2.5 2.5v4.5a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 18v-4.5A2.5 2.5 0 0 1 7.5 11zM8 11V8a4 4 0 0 1 8 0v3" />, 2);
export const IconEdit = () => svg(22, <path d="M15 5l4 4L8.5 19.5h-4v-4zM13 7l4 4" />, 2);
/** 每周都开: round and round. */
export const IconWeekly = () => svg(22, <path d="M4.5 11.5a7.5 7.5 0 0 1 13-4.8L20 9M20 4.500V9h-4.500M19.500 12.500a7.5 7.5 0 0 1-13 4.800L4 15M4 19.500V15h4.500" />, 2);
export const IconAgain = () => svg(22, <path d="M11 8.5h6.5A2.5 2.5 0 0 1 20 11v6.5a2.5 2.5 0 0 1-2.5 2.5H11a2.5 2.5 0 0 1-2.5-2.5V11A2.5 2.5 0 0 1 11 8.5zM5.5 15.5H5A1.5 1.5 0 0 1 3.5 14V5A1.5 1.5 0 0 1 5 3.5h9A1.5 1.5 0 0 1 15.5 5v.5M14.25 11.75v5M11.75 14.25h5" />, 2);
export const IconDownload = () => svg(22, <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />, 2);
export const IconOpen = () => svg(20, <path d="M8 5.5v13l10-6.5z" />, 2.4);
export const IconPhone = ({ size = 16 }: { size?: number }) => svg(size, <path d="M6.5 3.5h2.5l1.5 4-2 1.5a10.5 10.5 0 0 0 6.5 6.5l1.5-2 4 1.5v2.5a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z" />, 2);
/** 更多: what else there is */
export const IconDots = () => svg(22, <path d="M5.500 12h.01M12 12h.01M18.500 12h.01" />, 3.6);
/** the morning: the sun of 今天's place, in lines */
export const IconSun = ({ size = 22 }: { size?: number }) => svg(size, <path d="M12 7.800a4.200 4.200 0 1 0 0 8.400 4.200 4.200 0 0 0 0-8.400zM12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M18.400 5.600L17 7M7 17l-1.400 1.400" />, 2.2);
/** a quarter turn */
export const IconTurn = () => svg(18, <path d="M19 12.500a7 7 0 1 1-2.300-5.200L19.500 10M19.500 5v5h-5" />, 2.2);
/** dressing a shop: a painter's palette */
export const IconPalette = () =>
  svg(
    22,
    <path d="M12 3.5a8.5 8.5 0 1 0 0 17c1 0 1.5-.7 1.5-1.5s-.6-1.3-.6-2.1c0-.9.7-1.5 1.6-1.5H16a4.5 4.5 0 0 0 4.5-4.5C20.5 6.6 16.7 3.5 12 3.5zM7.5 11v0M10.5 7.5v0M15 8v0" />,
    2,
  );

/** 商家发券: a ticket, its tear dashed. */
/** 顾客名单: two people. */
/** 收款对账: coins */
export const IconCoins = () => svg(20, <path d="M9 8.5c3.3 0 6-1.1 6-2.5S12.3 3.5 9 3.5 3 4.6 3 6s2.7 2.5 6 2.5zM3 6v4.5C3 11.9 5.7 13 9 13s6-1.1 6-2.5V6M3 10.5V15c0 1.4 2.7 2.5 6 2.5M15 13.5c3.3 0 6 1.1 6 2.5s-2.7 2.5-6 2.5-6-1.1-6-2.5 2.7-2.5 6-2.5zM9 16v2.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V16" />, 2);
/** 销售报表: bars rising */
export const IconChart = () => svg(20, <path d="M4 20h16M7 16.5V11M12 16.5V6.5M17 16.5v-3.5" />, 2.2);
export const IconTicket = () => svg(20, <path d="M4 7.5A1.5 1.5 0 0 1 5.5 6h13A1.5 1.5 0 0 1 20 7.5V10a2 2 0 0 0 0 4v2.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5V14a2 2 0 0 0 0-4zM14.5 6.5v1.5M14.5 11.25v1.5M14.5 16v1.5" />, 2);
