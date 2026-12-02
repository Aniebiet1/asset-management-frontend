import { create } from "zustand";

/** What this computer prints labels on: a roll label printer (Zebra, Dymo: one label per page) or
 * a normal printer with A4/Letter label sheets (the org's calibrated grid). Per browser, since one
 * office can have a Zebra at the front desk and a laser printer in the back. */
export type LabelPrinterKind = "roll" | "sheet";

const LABEL_PRINTER_KEY = "tecres_label_printer";

function readLabelPrinter(): LabelPrinterKind {
  try {
    return localStorage.getItem(LABEL_PRINTER_KEY) === "roll" ? "roll" : "sheet";
  } catch {
    return "sheet";
  }
}

interface LabelPrinterState {
  labelPrinter: LabelPrinterKind;
  setLabelPrinter: (kind: LabelPrinterKind) => void;
}

export const useLabelPrinterStore = create<LabelPrinterState>((set) => ({
  labelPrinter: readLabelPrinter(),
  setLabelPrinter: (labelPrinter) => {
    try {
      localStorage.setItem(LABEL_PRINTER_KEY, labelPrinter);
    } catch {
      // ignore storage errors
    }
    set({ labelPrinter });
  },
}));
