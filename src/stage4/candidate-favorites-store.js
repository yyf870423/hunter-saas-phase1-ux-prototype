import { useSyncExternalStore } from "react";
import { candidateFavoriteTree, candidates } from "./data";

// Prototype state is shared across list/detail navigation; refresh restores the seed.
let state = {
  tree: structuredClone(candidateFavoriteTree),
  folders: Object.fromEntries(
    candidates.map((candidate) => [
      candidate.id,
      [...(candidate.folders || [])],
    ]),
  ),
};
const listeners = new Set();
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const snapshot = () => state;
const update = (field, value) => {
  const next = typeof value === "function" ? value(state[field]) : value;
  if (next === state[field]) return;
  state = { ...state, [field]: next };
  listeners.forEach((listener) => listener());
};

export const setCandidateFolders = (value) => update("folders", value);
export const setFavoriteTree = (value) => update("tree", value);
export function useCandidateFavorites() {
  return useSyncExternalStore(subscribe, snapshot);
}
