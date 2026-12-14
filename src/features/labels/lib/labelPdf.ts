import jsPDF from "jspdf";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { resolveLogoDataUrl } from "@/lib/pdfLogo";
import type { LabelFormat, LabelSheetLayout } from "@/types";

const PAGE_SIZES_MM: Record<LabelSheetLayout["pageSize"], [number, number]> = {
  a4: [210, 297],
  letter: [215.9, 279.4],
};

export interface LabelPrintAsset {
  assetTag: string;
}

/** The CODE128 bar pattern for a value, as "1" (bar) and "0" (space) modules. */
function barcodeModules(value: string): string {
  const target: { encodings?: { data: string }[] } = {};
  JsBarcode(target, value, { format: "CODE128" });
  return (target.encodings ?? []).map((e) => e.data).join("");
}

/**
 * Draws the barcode as vector bars rather than a stretched bitmap: a resampled PNG gives bars
 * grey, uneven edges that scanners (and 203 dpi thermal printers) read unreliably.
 */
function drawBarcode(doc: jsPDF, modules: string, x: number, y: number, w: number, h: number) {
  if (!modules || w <= 0 || h <= 0) return;
  const moduleW = w / modules.length;
  doc.setFillColor(0, 0, 0);
  let i = 0;
  while (i < modules.length) {
    if (modules[i] !== "1") {
      i++;
      continue;
    }
    let run = 1;
    while (modules[i + run] === "1") run++;
    doc.rect(x + i * moduleW, y, run * moduleW, h, "F");
    i += run;
  }
}

/**
 * Writes one line of text no wider than maxWidth: the font shrinks from `size` down to `minSize`
 * to fit, and only if it still doesn't fit is the end cut off with "...". A long org name
 * ("PHIL HALLMARK SUPERMARKET") used to wrap onto extra lines and run into the barcode.
 */
function fitText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, size: number, minSize: number, align: "left" | "center" = "left") {
  let fontSize = size;
  doc.setFontSize(fontSize);
  const width = doc.getTextWidth(text);
  if (width > maxWidth) {
    fontSize = Math.max(minSize, (size * maxWidth * 0.98) / width);
    doc.setFontSize(fontSize);
  }
  let line = text;
  while (line.length > 1 && doc.getTextWidth(line) > maxWidth) line = line.slice(0, -1);
  if (line !== text) {
    while (line.length > 1 && doc.getTextWidth(`${line}...`) > maxWidth) line = line.slice(0, -1);
    line = `${line.trimEnd()}...`;
  }
  doc.text(line, x, y, { align });
}

/**
 * Mirrors LabelPreview.tsx's layout: logo + "Property of {org}" top-left, the barcode (or, for
 * QR-only, the tag text) underneath it, and the QR code as its own zone on the right spanning
 * nearly the full label height - matching the org's actual pre-printed label stock (63mm x
 * 25.4mm, logo/barcode left, QR right), not a generic centered card.
 */
function drawLabel(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    format: LabelFormat;
    orgName: string;
    logoDataUrl: string | null;
    assetTag: string;
    barcodeModules: string;
    qrUrl: string;
    /** Off for roll printers: a label already is the page, and an outline at the page edge just
     * prints as a stray line on thermal stock. */
    outline?: boolean;
  }
) {
  const showBarcode = opts.format === "barcode_qr" || opts.format === "barcode_only";
  const showQr = opts.format === "barcode_qr" || opts.format === "qr_only";
  const radius = Math.min(w, h) * 0.1;

  if (opts.outline !== false) {
    doc.setDrawColor(215);
    doc.setLineWidth(0.1);
    doc.roundedRect(x, y, w, h, radius, radius);
  }

  const pad = Math.min(w, h) * 0.12;
  const innerX = x + pad;
  const innerY = y + pad;
  const innerH = h - pad * 2;
  const innerW = w - pad * 2;

  // Square and tall labels (custom sizes) have no room for a QR beside the text, so they stack.
  if (w / h < 1.3) {
    drawStackedLabel(doc, { innerX, innerY, innerW, innerH, pad, showBarcode, showQr, ...opts });
    return;
  }

  // Wide labels: text and barcode on the left, the QR on the right. The QR is capped at a share
  // of the width so a tall-ish wide label (4" x 3") still leaves room for the barcode.
  const qrSize = showQr ? Math.min(innerH, innerW * 0.45) : 0;
  const rightGap = showQr ? pad : 0;
  const leftW = showQr ? innerW - qrSize - rightGap : innerW;
  // Font sizes follow the label height, but not past what the left column's width can hold.
  const fontUnit = Math.min(innerH, innerW / 2.4);

  const logoSize = fontUnit * 0.28;
  if (opts.logoDataUrl) {
    try {
      doc.addImage(opts.logoDataUrl, innerX, innerY, logoSize, logoSize);
    } catch {
      // Unsupported image encoding for jsPDF - skip the logo rather than fail the whole export.
    }
  }
  const textX = opts.logoDataUrl ? innerX + logoSize + pad * 0.6 : innerX;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(Math.max(4, fontUnit * 0.16));
  doc.setTextColor(130);
  doc.text("Property of", textX, innerY + innerH * 0.16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0);
  fitText(doc, opts.orgName.toUpperCase(), textX, innerY + innerH * 0.36, Math.max(innerX + leftW - textX, 1), Math.max(5, fontUnit * 0.26), 3);

  const contentY = innerY + innerH * 0.46;
  doc.setFont("courier", "normal");
  doc.setTextColor(0);
  doc.setFontSize(Math.max(4, fontUnit * 0.16));

  if (showBarcode) {
    const barcodeH = innerH * 0.32;
    drawBarcode(doc, opts.barcodeModules, innerX, contentY, Math.max(leftW, 1), barcodeH);
    fitText(doc, opts.assetTag, innerX, contentY + barcodeH + innerH * 0.16, Math.max(leftW, 1), Math.max(4, fontUnit * 0.16), 3);
  } else if (showQr) {
    fitText(doc, opts.assetTag, innerX, contentY + innerH * 0.16, Math.max(leftW, 1), Math.max(4, fontUnit * 0.2), 3);
  }

  if (showQr) {
    doc.addImage(opts.qrUrl, innerX + leftW + rightGap, innerY + (innerH - qrSize) / 2, qrSize, qrSize);
  }
}

/** Header across the top, then the QR (centred), barcode and tag underneath each other. */
function drawStackedLabel(
  doc: jsPDF,
  o: {
    innerX: number;
    innerY: number;
    innerW: number;
    innerH: number;
    pad: number;
    showBarcode: boolean;
    showQr: boolean;
    orgName: string;
    logoDataUrl: string | null;
    assetTag: string;
    barcodeModules: string;
    qrUrl: string;
  }
) {
  const { innerX, innerY, innerW, innerH, pad } = o;
  const fontUnit = Math.min(innerW, innerH) * 0.55;
  const headerH = innerH * 0.2;
  const centerX = innerX + innerW / 2;

  const logoSize = headerH;
  if (o.logoDataUrl) {
    try {
      doc.addImage(o.logoDataUrl, innerX, innerY, logoSize, logoSize);
    } catch {
      // skip an image jsPDF can't read
    }
  }
  const textX = o.logoDataUrl ? innerX + logoSize + pad * 0.5 : innerX;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(Math.max(4, fontUnit * 0.16));
  doc.setTextColor(130);
  doc.text("Property of", textX, innerY + headerH * 0.4);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(0);
  fitText(doc, o.orgName.toUpperCase(), textX, innerY + headerH * 0.95, Math.max(innerX + innerW - textX, 1), Math.max(5, fontUnit * 0.26), 3);

  const tagFont = Math.max(4, fontUnit * 0.2);
  const tagH = (tagFont * 25.4) / 72; // pt to mm
  const gap = innerH * 0.04;
  const bodyTop = innerY + headerH + gap * 1.5;
  const bottom = innerY + innerH;
  const barcodeH = o.showBarcode ? innerH * (o.showQr ? 0.14 : 0.3) : 0;
  const qrSize = o.showQr ? Math.max(0, Math.min(innerW, bottom - bodyTop - tagH - gap - (o.showBarcode ? barcodeH + gap : 0))) : 0;

  let cursor = bodyTop;
  if (o.showQr) {
    doc.addImage(o.qrUrl, centerX - qrSize / 2, cursor, qrSize, qrSize);
    cursor += qrSize + gap;
  }
  if (o.showBarcode) {
    drawBarcode(doc, o.barcodeModules, innerX, cursor, innerW, barcodeH);
    cursor += barcodeH + gap;
  }
  doc.setFont("courier", "normal");
  doc.setFontSize(tagFont);
  doc.setTextColor(0);
  fitText(doc, o.assetTag, centerX, Math.min(cursor + tagH * 0.8, bottom), innerW, tagFont, 3, "center");
}

/** "print" opens the system print dialog (every installed printer, incl. Zebra/Dymo label
 * printers); "download" saves the PDF file as before. */
export type LabelOutput = "print" | "download";

let printFrame: HTMLIFrameElement | null = null;
let printUrl: string | null = null;

/**
 * Browsers can't list or pick the computer's printers from a web page, so "print" hands the PDF to
 * the operating system's print dialog, where the user picks any installed printer. The PDF is
 * loaded into a hidden iframe and printed from there; if the browser can't print a PDF inside an
 * iframe (some Safari versions), it opens in a new tab instead, where autoPrint() raises the same
 * dialog. The iframe is kept until the next print: removing it while the dialog is still open
 * can cancel the job.
 */
function deliverPdf(doc: jsPDF, filename: string, output: LabelOutput) {
  if (output === "download") {
    doc.save(filename);
    return;
  }

  doc.autoPrint();
  const blob = doc.output("blob");

  printFrame?.remove();
  if (printUrl) URL.revokeObjectURL(printUrl);
  printUrl = URL.createObjectURL(blob);

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.title = filename;
  Object.assign(frame.style, { position: "fixed", right: "0", bottom: "0", width: "0", height: "0", border: "0" });
  const url = printUrl;
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      window.open(url, "_blank");
    }
  };
  frame.src = url;
  document.body.appendChild(frame);
  printFrame = frame;
}

interface LabelImages {
  logoDataUrl: string | null;
  barcodeModules: string[];
  qrUrls: string[];
}

async function renderImages(assets: LabelPrintAsset[], logoSrc: string | null): Promise<LabelImages> {
  const [logoDataUrl, qrUrls] = await Promise.all([
    resolveLogoDataUrl(logoSrc),
    Promise.all(assets.map((a) => QRCode.toDataURL(a.assetTag))),
  ]);
  return { logoDataUrl, qrUrls, barcodeModules: assets.map((a) => barcodeModules(a.assetTag)) };
}

interface GenerateOpts {
  assets: LabelPrintAsset[];
  format: LabelFormat;
  orgName: string;
  logoSrc: string | null;
  layout: LabelSheetLayout;
  filename: string;
  output: LabelOutput;
}

/** Renders every asset's label into a grid PDF, calibrated to the org's saved sheet layout. */
export async function generateLabelSheetPdf({ assets, format, orgName, logoSrc, layout, filename, output }: GenerateOpts) {
  if (assets.length === 0) return;

  const { logoDataUrl, qrUrls, barcodeModules } = await renderImages(assets, logoSrc);

  const [pageW, pageH] = PAGE_SIZES_MM[layout.pageSize];
  const doc = new jsPDF({ unit: "mm", format: layout.pageSize === "a4" ? "a4" : "letter" });

  const perPage = layout.columns * layout.rows;

  assets.forEach((asset, i) => {
    const posInPage = i % perPage;
    if (i > 0 && posInPage === 0) doc.addPage();

    const col = posInPage % layout.columns;
    const row = Math.floor(posInPage / layout.columns);
    const x = layout.marginLeftMm + col * (layout.labelWidthMm + layout.gapHorizontalMm);
    const y = layout.marginTopMm + row * (layout.labelHeightMm + layout.gapVerticalMm);

    if (x + layout.labelWidthMm > pageW || y + layout.labelHeightMm > pageH) return;

    drawLabel(doc, x, y, layout.labelWidthMm, layout.labelHeightMm, {
      format,
      orgName,
      logoDataUrl,
      assetTag: asset.assetTag,
      barcodeModules: barcodeModules[i],
      qrUrl: qrUrls[i],
    });
  });

  deliverPdf(doc, filename, output);
}

/**
 * One label per page, each page exactly the label's size (no grid, no sheet margins): what a roll
 * label printer like the Zebra ZD421 or Dymo LabelWriter 450 expects. Also used for a single
 * one-off reprint from an asset's page.
 */
export async function generateLabelRollPdf({ assets, format, orgName, logoSrc, layout, filename, output }: GenerateOpts) {
  if (assets.length === 0) return;

  const { logoDataUrl, qrUrls, barcodeModules } = await renderImages(assets, logoSrc);

  const w = layout.labelWidthMm;
  const h = layout.labelHeightMm;
  const orientation = w >= h ? "landscape" : "portrait";
  const doc = new jsPDF({ unit: "mm", format: [w, h], orientation });

  assets.forEach((asset, i) => {
    if (i > 0) doc.addPage([w, h], orientation);
    drawLabel(doc, 0, 0, w, h, {
      format,
      orgName,
      logoDataUrl,
      assetTag: asset.assetTag,
      barcodeModules: barcodeModules[i],
      qrUrl: qrUrls[i],
      outline: false,
    });
  });

  deliverPdf(doc, filename, output);
}
