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

function barcodeDataUrl(value: string): string {
  const canvas = document.createElement("canvas");
  JsBarcode(canvas, value, { format: "CODE128", displayValue: false, margin: 0, height: 80, width: 2.2 });
  return canvas.toDataURL("image/png");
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
    barcodeUrl: string;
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

  const qrSize = showQr ? innerH : 0;
  const rightGap = showQr ? pad : 0;
  const leftW = showQr ? innerW - qrSize - rightGap : innerW;

  const logoSize = innerH * 0.28;
  if (opts.logoDataUrl) {
    try {
      doc.addImage(opts.logoDataUrl, innerX, innerY, logoSize, logoSize);
    } catch {
      // Unsupported image encoding for jsPDF - skip the logo rather than fail the whole export.
    }
  }
  const textX = opts.logoDataUrl ? innerX + logoSize + pad * 0.6 : innerX;
  doc.setFont("helvetica", "italic");
  doc.setFontSize(Math.max(4, innerH * 0.16));
  doc.setTextColor(130);
  doc.text("Property of", textX, innerY + innerH * 0.16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(Math.max(5, innerH * 0.26));
  doc.setTextColor(0);
  doc.text(opts.orgName.toUpperCase(), textX, innerY + innerH * 0.36, { maxWidth: Math.max(innerX + leftW - textX, 1) });

  const contentY = innerY + innerH * 0.46;
  doc.setFont("courier", "normal");
  doc.setTextColor(0);
  doc.setFontSize(Math.max(4, innerH * 0.16));

  if (showBarcode) {
    const barcodeH = innerH * 0.32;
    doc.addImage(opts.barcodeUrl, innerX, contentY, Math.max(leftW, 1), barcodeH);
    doc.text(opts.assetTag, innerX, contentY + barcodeH + innerH * 0.16);
  } else if (showQr) {
    doc.text(opts.assetTag, innerX, contentY + innerH * 0.16);
  }

  if (showQr) {
    doc.addImage(opts.qrUrl, innerX + leftW + rightGap, innerY, qrSize, qrSize);
  }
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
  barcodeUrls: string[];
  qrUrls: string[];
}

async function renderImages(assets: LabelPrintAsset[], logoSrc: string | null): Promise<LabelImages> {
  const [logoDataUrl, qrUrls] = await Promise.all([
    resolveLogoDataUrl(logoSrc),
    Promise.all(assets.map((a) => QRCode.toDataURL(a.assetTag))),
  ]);
  return { logoDataUrl, qrUrls, barcodeUrls: assets.map((a) => barcodeDataUrl(a.assetTag)) };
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

  const { logoDataUrl, qrUrls, barcodeUrls } = await renderImages(assets, logoSrc);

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
      barcodeUrl: barcodeUrls[i],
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

  const { logoDataUrl, qrUrls, barcodeUrls } = await renderImages(assets, logoSrc);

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
      barcodeUrl: barcodeUrls[i],
      qrUrl: qrUrls[i],
      outline: false,
    });
  });

  deliverPdf(doc, filename, output);
}
