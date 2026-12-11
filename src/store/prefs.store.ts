import { create } from "zustand";

export type TableDensity = "comfortable" | "compact";

interface PrefsState {
  /** Row height for every data table inside the shell. Applied as `data-density` on the shell
   * root (see ShellFrame) and read by the table rules in index.css. */
  tableDensity: TableDensity;
  setTableDensity: (density: TableDensity) => void;
  toggleTableDensity: () => void;
}

const DENSITY_KEY = "tecres_table_density";

function readDensity(): TableDensity {
  try {
    return localStorage.getItem(DENSITY_KEY) === "compact" ? "compact" : "comfortable";
  } catch {
    return "comfortable";
  }
}

/** Small per-browser UI preferences that aren't theme (which lives in theme.store.ts). */
export const usePrefsStore = create<PrefsState>((set, get) => ({
  tableDensity: readDensity(),
  setTableDensity: (tableDensity) => {
    try {
      localStorage.setItem(DENSITY_KEY, tableDensity);
    } catch {
      // ignore storage errors
    }
    set({ tableDensity });
  },
  toggleTableDensity: () => get().setTableDensity(get().tableDensity === "compact" ? "comfortable" : "compact"),
}));
