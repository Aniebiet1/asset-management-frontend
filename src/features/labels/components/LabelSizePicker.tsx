import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectSeparator, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LABEL_SIDE_MAX_MM, LABEL_SIDE_MIN_MM, LABEL_SIZE_PRESETS, labelSideError, type LabelSizeChoice } from "@/lib/labelSizes";

function selectValue(choice: LabelSizeChoice) {
  if (choice.kind === "preset") return `preset:${choice.id}`;
  return choice.kind;
}

function SideInput({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (v: number) => void }) {
  // Kept as text while typing so "6" on the way to "63.5" isn't rejected or rewritten mid-entry.
  const [text, setText] = useState(String(value));
  const error = labelSideError(Number(text.replace(",", ".")));
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={id}
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onChange(Number(e.target.value.replace(",", ".")));
          }}
          aria-invalid={error ? true : undefined}
          className="h-8 w-24 pr-9 text-xs"
        />
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">mm</span>
      </div>
      {error && <p className="text-[11px] text-destructive">{error}</p>}
    </div>
  );
}

/**
 * The size of the roll label stock in this computer's label printer: one of the common sizes, the
 * size saved in Settings, or any custom width and height in millimetres.
 */
export function LabelSizePicker({
  choice,
  onChange,
  orgSize,
}: {
  choice: LabelSizeChoice;
  onChange: (choice: LabelSizeChoice) => void;
  orgSize: { widthMm: number; heightMm: number };
}) {
  return (
    <div className="flex flex-wrap items-start gap-3">
      <div className="space-y-1">
        <Label className="text-xs">Label size</Label>
        <Select
          value={selectValue(choice)}
          onValueChange={(v) => {
            if (v === "org") onChange({ kind: "org" });
            else if (v === "custom")
              onChange({
                kind: "custom",
                widthMm: choice.kind === "custom" ? choice.widthMm : orgSize.widthMm,
                heightMm: choice.kind === "custom" ? choice.heightMm : orgSize.heightMm,
              });
            else onChange({ kind: "preset", id: v.slice("preset:".length) });
          }}
        >
          <SelectTrigger className="w-60 text-xs" aria-label="Label size">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="org">
              From Settings ({orgSize.widthMm} x {orgSize.heightMm} mm)
            </SelectItem>
            <SelectSeparator />
            {LABEL_SIZE_PRESETS.map((p) => (
              <SelectItem key={p.id} value={`preset:${p.id}`}>
                {p.label}
              </SelectItem>
            ))}
            <SelectSeparator />
            <SelectItem value="custom">Custom size...</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {choice.kind === "custom" && (
        <>
          <SideInput id="label-width" label="Width" value={choice.widthMm} onChange={(widthMm) => onChange({ ...choice, widthMm })} />
          <SideInput id="label-height" label="Height" value={choice.heightMm} onChange={(heightMm) => onChange({ ...choice, heightMm })} />
          <p className="self-end pb-2 text-[11px] text-muted-foreground">
            Any size from {LABEL_SIDE_MIN_MM} to {LABEL_SIDE_MAX_MM} mm. Measure one label, not the backing paper.
          </p>
        </>
      )}
    </div>
  );
}
