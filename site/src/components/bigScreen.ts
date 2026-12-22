import { createContext, useContext } from "react";

/**
 * Whether this is drawn on a big screen (tv/Frame.tsx, tv/Watch.tsx). There, whoever is shown without a
 * picture of their own is the 3D 骰子团子 that sits at the table (online/table/Guest.tsx), in their colour
 * and hat: components/Figure.tsx standing, online/People.tsx's SeatFace small. Every game's view gets it.
 */
export const BigScreen = createContext(false);
export const useBigScreen = () => useContext(BigScreen);
