import JSZip from "jszip";
import { jsPDF } from "jspdf";
import * as XLSX from "xlsx";
import type { QREntry } from "./qr-utils";

export type PageSize = "A4" | "A3" | "Letter" | "Legal";

export const PAGE_DIMS: Record<PageSize, { w: number; h: number; label: string }> = {
  A4: { w: 210, h: 297, label: "A4 (210 × 297 mm)" },
  A3: { w: 297, h: 420, label: "A3 (297 × 420 mm)" },
  Letter: { w: 215.9, h: 279.4, label: "Letter (8.5 × 11 in)" },
  Legal: { w: 215.9, h: 355.6, label: "Legal (8.5 × 14 in)" },
};

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] ?? "image/png";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

export async function downloadZip(entries: QREntry[], filename = "qrcodes.zip"): Promise<void> {
  const zip = new JSZip();
  const seen = new Map<string, number>();
  const csvRows: string[] = ["#,Data,Filename,File"];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const base = entry.filename || entry.data;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const pngName = count === 0 ? `${base}.png` : `${base}_${count}.png`;
    zip.file(pngName, dataUrlToBlob(entry.dataUrl));
    const escapeCsv = (s: string) => `"${s.replace(/"/g, '""')}"`;
    csvRows.push(`${i + 1},${escapeCsv(entry.data)},${escapeCsv(entry.filename)},${escapeCsv(pngName)}`);
  }

  zip.file("index.csv", csvRows.join("\n"));
  triggerDownload(await zip.generateAsync({ type: "blob" }), filename);
}

/** Layout constants shared between PDF export and the live preview */
export const PDF_MARGIN_MM = 8;
export const PDF_LABEL_GAP_MM = 1;
export const PDF_LABEL_HEIGHT_MM = 5;
export const PDF_CELL_PAD_MM = 1.5;

export function calcCellLayout(
  pageW: number,
  pageH: number,
  cols: number,
  rows: number,
  showLabel: boolean
) {
  const labelBlock = showLabel ? PDF_LABEL_HEIGHT_MM + PDF_LABEL_GAP_MM : 0;
  const cellW = (pageW - PDF_MARGIN_MM * 2) / cols;
  const cellH = (pageH - PDF_MARGIN_MM * 2) / rows;
  const imgSize = Math.min(cellW - PDF_CELL_PAD_MM * 2, cellH - PDF_CELL_PAD_MM * 2 - labelBlock);
  return { cellW, cellH, imgSize, labelBlock };
}

function getImageDimensions(dataUrl: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export async function downloadPdf(
  entries: QREntry[],
  pageSize: PageSize,
  cols: number,
  rows: number,
  showLabel: boolean,
  filename = "qrcodes.pdf"
): Promise<void> {
  const { w, h } = PAGE_DIMS[pageSize];
  const { cellW, cellH, imgSize, labelBlock } = calcCellLayout(w, h, cols, rows, showLabel);

  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: pageSize.toLowerCase() as "a4" | "a3" | "letter" | "legal",
  });

  let col = 0;
  let row = 0;

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];

    if (i > 0 && col === 0 && row === 0) pdf.addPage();

    const cellX = PDF_MARGIN_MM + col * cellW;
    const cellY = PDF_MARGIN_MM + row * cellH;

    if (entry.dataUrl) {
      // Fit the image into the available cell area preserving its natural aspect ratio
      const dims = await getImageDimensions(entry.dataUrl);
      const naturalAspect = dims.w / dims.h; // < 1 means portrait (taller than wide)

      const availW = cellW - PDF_CELL_PAD_MM * 2;
      const availH = cellH - PDF_CELL_PAD_MM * 2 - labelBlock;

      let drawW = availW;
      let drawH = drawW / naturalAspect;
      if (drawH > availH) {
        drawH = availH;
        drawW = drawH * naturalAspect;
      }

      const imgX = cellX + (cellW - drawW) / 2;
      const imgY = cellY + PDF_CELL_PAD_MM;

      pdf.addImage(entry.dataUrl, "PNG", imgX, imgY, drawW, drawH);

      if (showLabel) {
        pdf.setFontSize(6.5);
        pdf.setTextColor(40, 40, 40);
        const label = entry.filename || entry.data;
        pdf.text(label, cellX + cellW / 2, imgY + drawH + PDF_LABEL_GAP_MM + 3.5, {
          align: "center",
          maxWidth: cellW - 2,
        });
      }
    }

    col++;
    if (col >= cols) {
      col = 0;
      row++;
      if (row >= rows) { col = 0; row = 0; }
    }
  }

  pdf.save(filename);
}

export function downloadExcel(entries: QREntry[], filename = "qrcodes.xlsx"): void {
  const data = entries.map((e, i) => ({ "#": i + 1, Data: e.data, Filename: e.filename }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "QR Codes");
  XLSX.writeFile(wb, filename);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadSingle(entry: QREntry): void {
  const a = document.createElement("a");
  a.href = entry.dataUrl;
  a.download = `${entry.filename || entry.data}.png`;
  a.click();
}
