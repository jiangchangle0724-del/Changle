import { createContext, useContext } from "react";

/** The table's clock (the server's); away from a table, this phone's own. Apart from the room, so whoever only wants the time doesn't bring it along. */
const Clock = createContext<() => number>(Date.now);
export const TableClock = Clock.Provider;
export const useTableNow = () => useContext(Clock);
