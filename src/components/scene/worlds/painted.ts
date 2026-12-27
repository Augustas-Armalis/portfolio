import type { ReactNode } from "react";
import FairyWorld from "./Fairy";
import FriendshipWorld, { dropFriendship, prepareFriendship } from "./Friendship";
import FuneralWorld, { prepareFuneral } from "./Funeral";
import GateWorld from "./Gate";
import KingsWorld, { dropKings, prepareKings } from "./Kings";
import ParadiseWorld from "./Paradise";
import RexWorld, { prepareRex } from "./Rex";
import SeaWorld from "./Sea";
import SeaFinaleWorld from "./SeaFinale";
import SunWorld from "./Sun";
import type { WorldProps } from "./common";
import type { WorldId } from "./voyage";

// The ten painted worlds, a download of their own (asked for by loadPainted in Worlds.tsx once the desk is in):
// they are most of the scene's code, and none of it is needed to see the desk.
export const COMPONENTS: Partial<Record<WorldId, (p: { props: WorldProps }) => ReactNode>> = { friendship: FriendshipWorld, sun: SunWorld, rex: RexWorld, fairy: FairyWorld, paradise: ParadiseWorld, gate: GateWorld, sea: SeaWorld, seafinale: SeaFinaleWorld, funeral: FuneralWorld, kings: KingsWorld };
// (step 0, for a world with something heavy in it: that is made first, a few milliseconds a frame)
export const PREPARE: Partial<Record<WorldId, (props: WorldProps) => () => boolean>> = { friendship: (props) => prepareFriendship(props), kings: (props) => prepareKings(props), funeral: (props) => prepareFuneral(props), rex: (props) => prepareRex(props) };
export const drop = () => {
  dropKings();
  dropFriendship();
};
