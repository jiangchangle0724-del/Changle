// The picture for the screens before there is anything to show (signed out, and an empty vault): it comes once they have
// painted (DoorArt.tsx), into a room kept for it.
import { screen } from "./screen";

export const DoorArt = screen(() => import("./DoorArt"), "DoorArt", (m) => m.DoorArt, null, () => <div class="door-art" aria-hidden="true" />);
