// Expected values come from the committed snapshot, so a data refresh never breaks the e2e suite.
import { getDataset } from "../src/data";
import { currentRound } from "../src/lib/rounds";

export const hla = getDataset("hla-challenge-west")!;
export const hlaRound = currentRound(hla.matches);
export const match23 = hla.matches.find((m) => m.number === 23)!;
export const hlaGroup = hla.groupStats!.group;
