/**
 * Label sizes for roll label printers (Zebra, Dymo, Xprinter...). A roll printer prints one label
 * per page, so the PDF page has to be exactly the label stock's size or the driver scales it.
 * "org" means the size saved in Settings > Labels (shared with the A4/Letter sheet grid).
 */
export interface LabelSizePreset {
  id: string;
  label: string;
  widthMm: number;
  heightMm: number;
}

export const LABEL_SIZE_PRESETS: LabelSizePreset[] = [
  { id: "51x25", label: '2" x 1" (51 x 25 mm)', widthMm: 51, heightMm: 25 },
  { id: "57x32", label: '2.25" x 1.25" (57 x 32 mm)', widthMm: 57, heightMm: 32 },
  { id: "63x25", label: "63.5 x 25.4 mm", widthMm: 63.5, heightMm: 25.4 },
  { id: "76x25", label: '3" x 1" (76 x 25 mm)', widthMm: 76, heightMm: 25 },
  { id: "76x51", label: '3" x 2" (76 x 51 mm)', widthMm: 76, heightMm: 51 },
  { id: "102x51", label: '4" x 2" (102 x 51 mm)', widthMm: 102, heightMm: 51 },
  { id: "102x76", label: '4" x 3" (102 x 76 mm)', widthMm: 102, heightMm: 76 },
  { id: "40x30", label: "40 x 30 mm", widthMm: 40, heightMm: 30 },
  { id: "50x30", label: "50 x 30 mm", widthMm: 50, heightMm: 30 },
  { id: "89x28", label: "Dymo 89 x 28 mm", widthMm: 89, heightMm: 28 },
  { id: "50x50", label: "50 x 50 mm (square)", widthMm: 50, heightMm: 50 },
];

export type LabelSizeChoice =
  | { kind: "org" }
  | { kind: "preset"; id: string }
  | { kind: "custom"; widthMm: number; heightMm: number };

/** Smallest and largest side a label may have. Below 15 mm the barcode can't be scanned; 300 mm
 * covers wide-format label printers with room to spare. */
export const LABEL_SIDE_MIN_MM = 15;
export const LABEL_SIDE_MAX_MM = 300;

export function labelSideError(value: number): string | null {
  if (!Number.isFinite(value)) return "Enter a number";
  if (value < LABEL_SIDE_MIN_MM) return `At least ${LABEL_SIDE_MIN_MM} mm`;
  if (value > LABEL_SIDE_MAX_MM) return `At most ${LABEL_SIDE_MAX_MM} mm`;
  return null;
}

/** The label size to print at, or null if a custom size is out of range. */
export function resolveLabelSize(choice: LabelSizeChoice, org: { labelWidthMm: number; labelHeightMm: number }): { widthMm: number; heightMm: number } | null {
  if (choice.kind === "preset") {
    const preset = LABEL_SIZE_PRESETS.find((p) => p.id === choice.id);
    if (preset) return { widthMm: preset.widthMm, heightMm: preset.heightMm };
  }
  if (choice.kind === "custom") {
    if (labelSideError(choice.widthMm) || labelSideError(choice.heightMm)) return null;
    return { widthMm: choice.widthMm, heightMm: choice.heightMm };
  }
  return { widthMm: org.labelWidthMm, heightMm: org.labelHeightMm };
}

export function parseLabelSizeChoice(raw: string | null): LabelSizeChoice {
  try {
    const v = raw ? JSON.parse(raw) : null;
    if (v?.kind === "preset" && LABEL_SIZE_PRESETS.some((p) => p.id === v.id)) return { kind: "preset", id: v.id };
    if (v?.kind === "custom" && typeof v.widthMm === "number" && typeof v.heightMm === "number") {
      return { kind: "custom", widthMm: v.widthMm, heightMm: v.heightMm };
    }
  } catch {
    // fall through to the default
  }
  return { kind: "org" };
}
