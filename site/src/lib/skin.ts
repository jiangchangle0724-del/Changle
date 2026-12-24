/** Whether the site wears its Christmas skin: index.html decides as the page opens (styles/xmas.css says what it is). */
export const festive = () => typeof document !== "undefined" && document.documentElement.dataset.skin === "xmas";
