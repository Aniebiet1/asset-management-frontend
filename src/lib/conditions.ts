import { conditionColorMap } from "@/lib/status";

/**
 * Conditions offered when handing an asset out and taking it back. Mirrors the backend's
 * src/lib/conditions.ts, which also decides what a return does to the asset (CHECKIN_EFFECT below
 * only describes that to the person).
 */
export const CHECKOUT_CONDITIONS = ["good", "fair", "serviced", "repaired"] as const;
export const CHECKIN_CONDITIONS = ["good", "fair", "needs_service", "faulty", "damaged", "depreciated", "stolen"] as const;

export type CheckoutCondition = (typeof CHECKOUT_CONDITIONS)[number];
export type CheckinCondition = (typeof CHECKIN_CONDITIONS)[number];

/** Shown under the check-in select when a choice does more than put the asset back on the shelf. */
export const CHECKIN_EFFECT: Partial<Record<CheckinCondition, string>> = {
  needs_service: 'The asset moves to "In Maintenance" instead of "Available".',
  faulty: 'The asset moves to "In Maintenance" instead of "Available".',
  damaged: 'The asset moves to "In Maintenance" instead of "Available".',
  depreciated: "The asset goes back to Available, marked Depreciated so it can be reviewed for replacement or disposal.",
  stolen: 'The asset is marked "Lost / Missing" and can\'t be checked out again until it is recovered.',
};

/** Label for any condition value, including ones recorded before the current lists. */
export function conditionLabel(value: string | null | undefined): string {
  if (!value) return "-";
  return conditionColorMap[value]?.label ?? value;
}

/** Text colour for a condition in the PDF receipt. */
export function conditionRgb(value: string | null | undefined): [number, number, number] {
  switch (value) {
    case "excellent":
      return [5, 150, 105];
    case "good":
    case "serviced":
    case "repaired":
      return [37, 99, 235];
    case "fair":
    case "depreciated":
      return [217, 119, 6];
    case "poor":
    case "needs_service":
      return [234, 88, 12];
    case "faulty":
    case "damaged":
    case "stolen":
      return [220, 38, 38];
    default:
      return [23, 23, 23];
  }
}
