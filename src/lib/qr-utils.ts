import QRCode from "qrcode";

export interface QRConfig {
  errorCorrectionLevel: "L" | "M" | "Q" | "H";
  scale: number;
  margin: number;
  foregroundColor: string;
  transparentBackground: boolean;
  rotation: 0 | 90 | 180 | 270;
  addDataToImage: boolean;
  addFilenameToImage: boolean;
  fontSize: "tiny" | "small" | "medium" | "large";
  treatAsCsv: boolean;
  separator: string;
}

export interface QREntry {
  data: string;
  filename: string;
  dataUrl: string;
}

const FONT_SIZE_MAP = {
  tiny: 10,
  small: 13,
  medium: 16,
  large: 20,
};

function rotateCanvas(
  src: HTMLCanvasElement,
  degrees: number
): HTMLCanvasElement {
  if (degrees === 0) return src;
  const dst = document.createElement("canvas");
  if (degrees === 90 || degrees === 270) {
    dst.width = src.height;
    dst.height = src.width;
  } else {
    dst.width = src.width;
    dst.height = src.height;
  }
  const ctx = dst.getContext("2d")!;
  ctx.translate(dst.width / 2, dst.height / 2);
  ctx.rotate((degrees * Math.PI) / 180);
  ctx.drawImage(src, -src.width / 2, -src.height / 2);
  return dst;
}

export async function generateQRDataUrl(
  data: string,
  filename: string,
  config: QRConfig
): Promise<string> {
  const baseCanvas = document.createElement("canvas");
  await QRCode.toCanvas(baseCanvas, data, {
    errorCorrectionLevel: config.errorCorrectionLevel,
    scale: config.scale,
    margin: config.margin,
    color: {
      dark: config.foregroundColor,
      light: config.transparentBackground ? "#ffffff00" : "#ffffff",
    },
  });

  const rotated = rotateCanvas(baseCanvas, config.rotation);

  const labels: string[] = [];
  if (config.addDataToImage) labels.push(data);
  if (config.addFilenameToImage) labels.push(filename);

  if (labels.length === 0) {
    return rotated.toDataURL("image/png");
  }

  const fontSize = FONT_SIZE_MAP[config.fontSize];
  const padding = 8;
  const lineHeight = fontSize + 4;
  const extraHeight = labels.length * lineHeight + padding * 2;

  const final = document.createElement("canvas");
  final.width = rotated.width;
  final.height = rotated.height + extraHeight;

  const ctx = final.getContext("2d")!;

  if (config.transparentBackground) {
    ctx.clearRect(0, 0, final.width, final.height);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, final.width, final.height);
  }

  ctx.drawImage(rotated, 0, 0);

  ctx.fillStyle = config.foregroundColor;
  ctx.font = `${fontSize}px monospace`;
  ctx.textAlign = "center";

  labels.forEach((label, i) => {
    ctx.fillText(
      label,
      final.width / 2,
      rotated.height + padding + (i + 1) * lineHeight
    );
  });

  return final.toDataURL("image/png");
}

export function parseEntries(
  rawText: string,
  separator: string,
  treatAsCsv: boolean
): Array<{ data: string; filename: string }> {
  const sep = separator || "\n";
  let lines: string[];
  if (sep === "\n") {
    lines = rawText.split("\n");
  } else {
    lines = rawText.split(sep).flatMap((l) => l.split("\n"));
  }

  const trimmed = lines
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return trimmed.map((line) => {
    if (treatAsCsv) {
      const parts = line.split(",");
      const data = parts[0]?.trim() ?? line;
      const filename = parts[1]?.trim() ?? data;
      return { data, filename };
    }
    return { data: line, filename: line };
  });
}

export function buildNumericCodes(
  start: number,
  end: number,
  step: number,
  prefix: string,
  suffix: string,
  padZeros: boolean
): string {
  const lines: string[] = [];
  const maxWidth = String(end).length;
  for (let i = start; i <= end; i += step) {
    const num = padZeros ? String(i).padStart(maxWidth, "0") : String(i);
    lines.push(`${prefix}${num}${suffix}`);
  }
  return lines.join("\n");
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_\-\.]/g, "_").substring(0, 100);
}
