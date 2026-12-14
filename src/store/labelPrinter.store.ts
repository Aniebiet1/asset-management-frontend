import { create } from "zustand";
import { parseLabelSizeChoice, type LabelSizeChoice } from "@/lib/labelSizes";

/** What this computer prints labels on: a roll label printer (Zebra, Dymo: one label per page) or
 * a normal printer with A4/Letter label sheets (the org's calibrated grid). Per browser, since one
 * office can have a Zebra at the front desk and a laser printer in the back. */
export type LabelPrinterKind = "roll" | "sheet";

const LABEL_PRINTER_KEY = "tecres_label_printer";
/** The roll label stock loaded in this computer's label printer. Per browser for the same reason. */
const LABEL_SIZE_KEY = "tecres_label_size";

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

interface LabelPrinterState {
  labelPrinter: LabelPrinterKind;
  setLabelPrinter: (kind: LabelPrinterKind) => void;
  labelSize: LabelSizeChoice;
  setLabelSize: (choice: LabelSizeChoice) => void;
}

export const useLabelPrinterStore = create<LabelPrinterState>((set) => ({
  labelPrinter: readStorage(LABEL_PRINTER_KEY) === "roll" ? "roll" : "sheet",
  setLabelPrinter: (labelPrinter) => {
    writeStorage(LABEL_PRINTER_KEY, labelPrinter);
    set({ labelPrinter });
  },
  labelSize: parseLabelSizeChoice(readStorage(LABEL_SIZE_KEY)),
  setLabelSize: (labelSize) => {
    writeStorage(LABEL_SIZE_KEY, JSON.stringify(labelSize));
    set({ labelSize });
  },
}));
