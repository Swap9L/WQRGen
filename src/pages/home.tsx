import { useState, useRef, useCallback, useMemo, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ChevronDown, ChevronRight } from "lucide-react";
import {
  generateQRDataUrl,
  parseEntries,
  buildNumericCodes,
  sanitizeFilename,
  type QRConfig,
  type QREntry,
} from "@/lib/qr-utils";
import {
  downloadZip,
  downloadPdf,
  downloadExcel,
  downloadSingle,
  PAGE_DIMS,
  PDF_MARGIN_MM,
  PDF_LABEL_GAP_MM,
  PDF_LABEL_HEIGHT_MM,
  PDF_CELL_PAD_MM,
  type PageSize,
} from "@/lib/export-utils";

// ─── Tooltip wrapper ────────────────────────────────────────────────────────
function Tip({
  tip,
  children,
  className,
}: {
  tip: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span title={tip} className={className}>
      {children}
    </span>
  );
}

// ─── Collapsible section ─────────────────────────────────────────────────────
function Section({
  title,
  open,
  onToggle,
  children,
  accent,
  tip,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
  accent?: boolean;
  tip?: string;
}) {
  return (
    <div
      className={`bg-white border rounded-lg overflow-hidden ${
        accent ? "border-blue-200" : "border-gray-200"
      }`}
    >
      <button
        type="button"
        title={tip}
        className={`w-full flex items-center justify-between px-4 py-2.5 text-left transition-colors ${
          accent
            ? "hover:bg-blue-50 text-blue-700"
            : "hover:bg-gray-50 text-gray-700"
        }`}
        onClick={onToggle}
      >
        <span className="text-xs font-semibold">{title}</span>
        {open ? (
          <ChevronDown className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-gray-100">{children}</div>
      )}
    </div>
  );
}

// ─── Live page preview ───────────────────────────────────────────────────────
function PagePreview({
  entries,
  cols,
  rows,
  showLabel,
  pageSize,
  pageIndex,
}: {
  entries: QREntry[];
  cols: number;
  rows: number;
  showLabel: boolean;
  pageSize: PageSize;
  pageIndex: number;
}) {
  const { w: pageW, h: pageH } = PAGE_DIMS[pageSize];
  const aspect = pageH / pageW;

  const perPage = cols * rows;
  const start = pageIndex * perPage;
  const pageEntries = entries.slice(start, start + perPage);
  const cells: (QREntry | null)[] = [...pageEntries];
  while (cells.length < perPage) cells.push(null);

  // In the padding-bottom trick, the container height = containerWidth × aspect.
  // All absolute % values are relative to containerWidth, so:
  //   vertical margin px = (PDF_MARGIN_MM / pageH) × containerHeight
  //                      = (PDF_MARGIN_MM / pageH) × containerWidth × aspect
  //                      = (PDF_MARGIN_MM / pageH) × (pageH / pageW) × containerWidth
  //                      = (PDF_MARGIN_MM / pageW) × containerWidth  ← same as horizontal!
  const marginPct = (PDF_MARGIN_MM / pageW) * 100;

  // Cell dimensions in mm (mirrors PDF math exactly)
  const contentW_mm = pageW - 2 * PDF_MARGIN_MM;
  const contentH_mm = pageH - 2 * PDF_MARGIN_MM;
  const cellW_mm = contentW_mm / cols;
  const cellH_mm = contentH_mm / rows;
  const labelBlock_mm = showLabel ? PDF_LABEL_HEIGHT_MM + PDF_LABEL_GAP_MM : 0;
  const imgSize_mm = Math.min(
    cellW_mm - PDF_CELL_PAD_MM * 2,
    cellH_mm - PDF_CELL_PAD_MM * 2 - labelBlock_mm
  );

  // Express as fractions of their containing cell for CSS
  const imgFracOfCellW = imgSize_mm / cellW_mm;     // for width
  const imgFracOfCellH = imgSize_mm / cellH_mm;     // for height
  const labelFracOfCellH = labelBlock_mm / cellH_mm;

  return (
    <div
      className="relative bg-white border border-gray-300 shadow-md w-full overflow-hidden"
      style={{ paddingBottom: `${aspect * 100}%` }}
    >
      <div
        className="absolute"
        style={{
          top: `${marginPct}%`,
          left: `${marginPct}%`,
          right: `${marginPct}%`,
          bottom: `${marginPct}%`,
          display: "grid",
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gridTemplateRows: `repeat(${rows}, 1fr)`,
        }}
      >
        {cells.map((entry, i) => (
          <div key={i} className="relative overflow-hidden">
            {entry?.dataUrl ? (
              <>
                {/* Image: horizontally centred, top-padded — mirrors PDF imgX/imgY */}
                <img
                  src={entry.dataUrl}
                  alt={entry.data}
                  className="absolute"
                  style={{
                    width: `${imgFracOfCellW * 100}%`,
                    top: `${(PDF_CELL_PAD_MM / cellH_mm) * 100}%`,
                    left: `${((cellW_mm - imgSize_mm) / 2 / cellW_mm) * 100}%`,
                  }}
                />
                {showLabel && (
                  <span
                    className="absolute truncate text-center text-gray-600 leading-none"
                    style={{
                      bottom: `${(PDF_LABEL_GAP_MM / cellH_mm) * 100}%`,
                      left: "2%",
                      right: "2%",
                      fontSize: "clamp(3px, 0.6vw, 8px)",
                      textAlign: "center",
                    }}
                  >
                    {entry.filename || entry.data}
                  </span>
                )}
              </>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Constants ───────────────────────────────────────────────────────────────
const DEFAULT_CONFIG: QRConfig = {
  errorCorrectionLevel: "M",
  scale: 5,
  margin: 2,
  foregroundColor: "#000000",
  transparentBackground: false,
  rotation: 0,
  addDataToImage: false,
  addFilenameToImage: false,
  fontSize: "small",
  treatAsCsv: false,
  separator: "",
};

// ─── Main page ───────────────────────────────────────────────────────────────
export default function Home() {
  const { toast } = useToast();
  const [rawText, setRawText] = useState(
    "WCS-001-TEST\nWCS-002-TEST\nWCS-003-TEST"
  );
  const [config, setConfig] = useState<QRConfig>(DEFAULT_CONFIG);
  const [entries, setEntries] = useState<QREntry[]>([]);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);

  // Section open/close
  const [openSections, setOpenSections] = useState({
    numBuilder: false,
    codeConfig: false,
    textOptions: false,
    design: false,
    layout: true,
  });
  const toggleSection = (key: keyof typeof openSections) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  // Numeric code builder
  const [numStart, setNumStart] = useState(1);
  const [numEnd, setNumEnd] = useState(100);
  const [numStep, setNumStep] = useState(1);
  const [numPrefix, setNumPrefix] = useState("WCS-");
  const [numSuffix, setNumSuffix] = useState("-TEST");
  const [numPad, setNumPad] = useState(true);

  // Print / PDF layout (controls both preview and export)
  const [pageSize, setPageSize] = useState<PageSize>("A4");
  const [pdfCols, setPdfCols] = useState(4);
  const [pdfRows, setPdfRows] = useState(6);
  const [showLabel, setShowLabel] = useState(false);

  // Filename dialog
  const [showFilenameDialog, setShowFilenameDialog] = useState(false);
  const [filenameValue, setFilenameValue] = useState("qrcodes");
  const [filenameAction, setFilenameAction] = useState<"zip" | "pdf" | "excel" | null>(null);

  const [exporting, setExporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const cfg = useCallback(<K extends keyof QRConfig>(key: K, value: QRConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }, []);

  const parsedCount = useMemo(
    () => parseEntries(rawText, config.separator, config.treatAsCsv).length,
    [rawText, config.separator, config.treatAsCsv]
  );

  const perPage = pdfCols * pdfRows;
  const totalPages = Math.max(1, Math.ceil(entries.length / perPage));

  // Live single-QR preview — updates any time rawText or config changes
  const [singleQr, setSingleQr] = useState<string>("");
  useEffect(() => {
    const parsed = parseEntries(rawText, config.separator, config.treatAsCsv);
    if (parsed.length === 0) { setSingleQr(""); return; }
    let cancelled = false;
    const { data, filename } = parsed[0];
    generateQRDataUrl(data, sanitizeFilename(filename), config)
      .then((url) => { if (!cancelled) setSingleQr(url); })
      .catch(() => { if (!cancelled) setSingleQr(""); });
    return () => { cancelled = true; };
  }, [rawText, config]);

  const handleCsvDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setRawText((ev.target?.result as string) ?? "");
    reader.readAsText(file);
  }, []);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setRawText((ev.target?.result as string) ?? "");
    reader.readAsText(file);
  }, []);

  const applyNumericCodes = () => {
    setRawText(buildNumericCodes(numStart, numEnd, numStep, numPrefix, numSuffix, numPad));
    toggleSection("numBuilder");
  };

  const generate = async () => {
    const parsed = parseEntries(rawText, config.separator, config.treatAsCsv);
    if (parsed.length === 0) {
      toast({ title: "No data", description: "Enter at least one QR code value." });
      return;
    }
    if (parsed.length > 999) {
      toast({ title: "Too many codes", description: "Maximum 999 codes at once.", variant: "destructive" });
      return;
    }
    setGenerating(true);
    setProgress(0);
    setEntries([]);
    const results: QREntry[] = [];
    for (let i = 0; i < parsed.length; i++) {
      const { data, filename } = parsed[i];
      try {
        const dataUrl = await generateQRDataUrl(data, sanitizeFilename(filename), config);
        results.push({ data, filename: sanitizeFilename(filename), dataUrl });
      } catch {
        results.push({ data, filename: sanitizeFilename(filename), dataUrl: "" });
      }
      setProgress(Math.round(((i + 1) / parsed.length) * 100));
    }
    setEntries(results);
    setGenerating(false);
    toast({ title: `Generated ${results.length} QR code${results.length !== 1 ? "s" : ""}` });
  };

  const promptFilename = (action: "zip" | "pdf" | "excel") => {
    setFilenameValue("qrcodes");
    setFilenameAction(action);
    setShowFilenameDialog(true);
  };

  const confirmFilenameAndDownload = async () => {
    const name = filenameValue.trim() || "qrcodes";
    setShowFilenameDialog(false);
    if (filenameAction === "zip") {
      setExporting(true);
      try { await downloadZip(entries, `${name}.zip`); }
      finally { setExporting(false); }
    } else if (filenameAction === "excel") {
      downloadExcel(entries, `${name}.xlsx`);
    } else if (filenameAction === "pdf") {
      setExporting(true);
      try { await downloadPdf(entries, pageSize, pdfCols, pdfRows, showLabel, `${name}.pdf`); }
      finally { setExporting(false); }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-4 py-2 flex-shrink-0">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <h1 className="text-lg font-bold text-gray-900">WQR</h1>
            <span className="text-xs text-gray-400">Free Bulk QR Code Generator</span>
          </div>
          <span className="text-xs text-gray-400 hidden sm:block">
            100% client-side · no limits · no account required
          </span>
        </div>
      </header>

      <div className="max-w-6xl w-full mx-auto px-4 py-3 grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        {/* ── Left sidebar ── */}
        <div className="lg:col-span-1 flex flex-col gap-2">

          {/* QR Data Input */}
          <div className="bg-white border border-gray-200 rounded-lg p-3 flex-shrink-0">
            <div className="flex items-center justify-between mb-2">
              <Tip tip="Type or paste the text you want encoded into each QR code. One entry per line.">
                <Label className="font-semibold text-xs text-gray-700 cursor-help">QR Code Data</Label>
              </Tip>
              <Tip tip="Upload a CSV or TXT file — each row becomes one QR code">
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs h-6 px-2"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload CSV
                </Button>
              </Tip>
              <input ref={fileInputRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleFileInput} />
            </div>
            <div onDragOver={(e) => e.preventDefault()} onDrop={handleCsvDrop}>
              <Textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Enter each QR code on a new line&#10;Or drag & drop a CSV file here"
                className="font-mono text-xs min-h-[90px] max-h-[140px] resize-y"
                title="Each line becomes a separate QR code. You can also drag and drop a CSV file onto this area."
              />
            </div>
            <p className="text-xs text-gray-400 mt-1">
              {parsedCount} code{parsedCount !== 1 ? "s" : ""} detected
            </p>
          </div>

          {/* Auto-number builder */}
          <Section
            title="Auto-create Numeric Codes"
            open={openSections.numBuilder}
            onToggle={() => toggleSection("numBuilder")}
            accent
            tip="Automatically generate a numbered sequence of QR codes — e.g. WCS-001 through WCS-100"
          >
            <div className="space-y-3 mt-2">
              <div>
                <p className="text-xs font-medium text-gray-600 mb-1">1. Choose Numbers</p>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <Label className="text-xs text-gray-500" title="First number in the sequence">Start</Label>
                    <Input type="number" value={numStart} onChange={(e) => setNumStart(Number(e.target.value))} className="h-7 text-xs" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500" title="Last number in the sequence">End</Label>
                    <Input type="number" value={numEnd} onChange={(e) => setNumEnd(Number(e.target.value))} className="h-7 text-xs" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500" title="Count up by this amount each time (e.g. 2 gives 1, 3, 5, 7…)">Step</Label>
                    <Input type="number" value={numStep} min={1} onChange={(e) => setNumStep(Number(e.target.value))} className="h-7 text-xs" />
                  </div>
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-gray-600 mb-1">2. Add Text</p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Label className="text-xs text-gray-500" title="Text added before the number, e.g. 'ITEM-'">Prefix</Label>
                    <Input value={numPrefix} onChange={(e) => setNumPrefix(e.target.value)} placeholder="WCS-" className="h-7 text-xs" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500" title="Text added after the number, e.g. '-2024'">Suffix</Label>
                    <Input value={numSuffix} onChange={(e) => setNumSuffix(e.target.value)} placeholder="-TEST" className="h-7 text-xs" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-2">
                  <Checkbox id="pad" checked={numPad} onCheckedChange={(v) => setNumPad(!!v)} />
                  <label htmlFor="pad" className="text-xs text-gray-600 cursor-pointer" title="Add leading zeros so all numbers have the same width — e.g. 001, 002 instead of 1, 2">
                    Pad with zeros
                  </label>
                </div>
              </div>
              <Button size="sm" className="text-xs h-7 w-full" onClick={applyNumericCodes}>
                Apply & Close
              </Button>
            </div>
          </Section>

          {/* Code Configuration */}
          <Section
            title="Code Configuration"
            open={openSections.codeConfig}
            onToggle={() => toggleSection("codeConfig")}
            tip="Adjust the technical properties of the QR code: size, quality, and borders"
          >
            <div className="space-y-3 mt-2">
              <div>
                <Tip tip="Higher error correction means the QR code can still be scanned even if part of it is damaged or dirty — but makes the code denser">
                  <Label className="text-xs text-gray-500 cursor-help">Error correction level</Label>
                </Tip>
                <Select
                  value={config.errorCorrectionLevel}
                  onValueChange={(v) => cfg("errorCorrectionLevel", v as QRConfig["errorCorrectionLevel"])}
                >
                  <SelectTrigger className="h-7 text-xs mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="L">Low — smallest code, less damage tolerance</SelectItem>
                    <SelectItem value="M">Medium — good balance (recommended)</SelectItem>
                    <SelectItem value="Q">Quartile — more robust, slightly larger</SelectItem>
                    <SelectItem value="H">High — most robust, largest code</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Tip tip="Controls the physical size of the output image. Higher = bigger PNG file.">
                  <Label className="text-xs text-gray-500 cursor-help">
                    Pixels per block: {config.scale}
                  </Label>
                </Tip>
                <input type="range" min={1} max={10} value={config.scale}
                  onChange={(e) => cfg("scale", Number(e.target.value))}
                  className="w-full mt-1 accent-blue-600"
                  title="Each QR 'dot' is this many pixels wide. Higher values = larger image files." />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>1 (tiny)</span><span>10 (large)</span>
                </div>
              </div>
              <div>
                <Tip tip="Quiet zone — the white space around the QR code required for scanners to work correctly. Minimum 2 is recommended.">
                  <Label className="text-xs text-gray-500 cursor-help">
                    Border (blocks): {config.margin}
                  </Label>
                </Tip>
                <input type="range" min={0} max={10} value={config.margin}
                  onChange={(e) => cfg("margin", Number(e.target.value))}
                  className="w-full mt-1 accent-blue-600"
                  title="White space border around the QR code. Most scanners need at least 2 blocks." />
                <div className="flex justify-between text-xs text-gray-400">
                  <span>0</span><span>10</span>
                </div>
              </div>
              <div>
                <Tip tip="If your data uses a character other than a new line to separate codes, enter it here — e.g. a semicolon or pipe character">
                  <Label className="text-xs text-gray-500 cursor-help">Separator character</Label>
                </Tip>
                <Input
                  value={config.separator}
                  onChange={(e) => cfg("separator", e.target.value)}
                  placeholder="Leave blank for newline"
                  className="h-7 text-xs mt-1"
                  maxLength={1}
                  title="Character used to split your pasted text into separate QR codes. Leave blank to split by line."
                />
              </div>
            </div>
          </Section>

          {/* Text Options */}
          <Section
            title="Text Options"
            open={openSections.textOptions}
            onToggle={() => toggleSection("textOptions")}
            tip="Choose whether to bake text into the QR code image itself"
          >
            <div className="space-y-2 mt-2">
              <div className="flex items-center gap-2">
                <Checkbox id="addData" checked={config.addDataToImage} onCheckedChange={(v) => cfg("addDataToImage", !!v)} />
                <label htmlFor="addData" className="text-xs text-gray-600 cursor-pointer"
                  title="Draws the encoded text (the URL or data) as a caption directly baked into the QR image PNG">
                  Add code data to image
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="treatCsv" checked={config.treatAsCsv} onCheckedChange={(v) => cfg("treatAsCsv", !!v)} />
                <label htmlFor="treatCsv" className="text-xs text-gray-600 cursor-pointer"
                  title="When enabled, each line is treated as: data,filename — the first column is the QR content, the second is the file name">
                  Treat input as CSV (data, filename)
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="addFilename" checked={config.addFilenameToImage} onCheckedChange={(v) => cfg("addFilenameToImage", !!v)} />
                <label htmlFor="addFilename" className="text-xs text-gray-600 cursor-pointer"
                  title="Draws the filename as a caption baked into the QR image PNG">
                  Add filename to image
                </label>
              </div>
              {(config.addDataToImage || config.addFilenameToImage) && (
                <div>
                  <Tip tip="Size of the caption text baked into the QR image">
                    <Label className="text-xs text-gray-500 cursor-help">Font size</Label>
                  </Tip>
                  <Select value={config.fontSize} onValueChange={(v) => cfg("fontSize", v as QRConfig["fontSize"])}>
                    <SelectTrigger className="h-7 text-xs mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="tiny">Tiny</SelectItem>
                      <SelectItem value="small">Small</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="large">Large</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </Section>

          {/* Design */}
          <Section
            title="Design"
            open={openSections.design}
            onToggle={() => toggleSection("design")}
            tip="Change the visual appearance of the QR codes"
          >
            <div className="space-y-3 mt-2">
              <div>
                <Tip tip="Rotate every QR code by the selected angle — useful for labels or tags that are read sideways">
                  <Label className="text-xs text-gray-500 cursor-help">Rotation</Label>
                </Tip>
                <Select value={String(config.rotation)} onValueChange={(v) => cfg("rotation", Number(v) as QRConfig["rotation"])}>
                  <SelectTrigger className="h-7 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">No rotation</SelectItem>
                    <SelectItem value="90">90° clockwise</SelectItem>
                    <SelectItem value="180">180° (upside down)</SelectItem>
                    <SelectItem value="270">270° clockwise</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Tip tip="Color of the QR code dots — must contrast strongly with the background for scanners to work">
                  <Label className="text-xs text-gray-500 cursor-help">Foreground color</Label>
                </Tip>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="color"
                    value={config.foregroundColor}
                    onChange={(e) => cfg("foregroundColor", e.target.value)}
                    className="h-7 w-10 rounded border border-gray-300 cursor-pointer p-0.5"
                    title="Pick the dot color for the QR code"
                  />
                  <span className="text-xs text-gray-600 font-mono">{config.foregroundColor.toUpperCase()}</span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="transparent" checked={config.transparentBackground} onCheckedChange={(v) => cfg("transparentBackground", !!v)} />
                <label htmlFor="transparent" className="text-xs text-gray-600 cursor-pointer"
                  title="Removes the white background from the PNG — useful for overlaying on colored labels. Note: scanners need good contrast, so use carefully.">
                  Transparent background
                </label>
              </div>
            </div>
          </Section>

          {/* Print / PDF Layout */}
          <Section
            title="Print / PDF Layout"
            open={openSections.layout}
            onToggle={() => toggleSection("layout")}
            tip="Control how QR codes are arranged on each printed page — the preview on the right updates live"
          >
            <div className="space-y-3 mt-2">
              <div>
                <Tip tip="The paper size used when exporting to PDF">
                  <Label className="text-xs text-gray-500 cursor-help">Page size</Label>
                </Tip>
                <Select value={pageSize} onValueChange={(v) => { setPageSize(v as PageSize); }}>
                  <SelectTrigger className="h-7 text-xs mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(Object.keys(PAGE_DIMS) as PageSize[]).map((k) => (
                      <SelectItem key={k} value={k}>{PAGE_DIMS[k].label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Tip tip="Number of QR codes side by side on each row">
                    <Label className="text-xs text-gray-500 cursor-help">Columns</Label>
                  </Tip>
                  <Input
                    type="number" min={1} max={20} value={pdfCols}
                    onChange={(e) => { setPdfCols(Math.max(1, Number(e.target.value))); }}
                    className="h-7 text-xs mt-1"
                    title="How many columns of QR codes fit across the page"
                  />
                </div>
                <div>
                  <Tip tip="Number of rows of QR codes on each page">
                    <Label className="text-xs text-gray-500 cursor-help">Rows</Label>
                  </Tip>
                  <Input
                    type="number" min={1} max={20} value={pdfRows}
                    onChange={(e) => { setPdfRows(Math.max(1, Number(e.target.value))); }}
                    className="h-7 text-xs mt-1"
                    title="How many rows of QR codes fit down the page"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox id="showLabel" checked={showLabel} onCheckedChange={(v) => setShowLabel(!!v)} />
                <label htmlFor="showLabel" className="text-xs text-gray-600 cursor-pointer"
                  title="Show the filename or data text directly below each QR code in the preview and PDF export">
                  Show label below each code
                </label>
              </div>
              <p className="text-xs text-gray-400">
                {pdfCols * pdfRows} per page ·{" "}
                {entries.length > 0
                  ? `${Math.ceil(entries.length / (pdfCols * pdfRows))} page${Math.ceil(entries.length / (pdfCols * pdfRows)) !== 1 ? "s" : ""}`
                  : `${Math.ceil(parsedCount / (pdfCols * pdfRows))} page${Math.ceil(parsedCount / (pdfCols * pdfRows)) !== 1 ? "s" : ""} estimated`}
              </p>
            </div>
          </Section>

          {/* Generate button */}
          <Button className="w-full flex-shrink-0" onClick={generate} disabled={generating}
            title="Generate QR code images for all the data entered above">
            {generating ? `Generating… ${progress}%` : `Generate ${parsedCount} QR Code${parsedCount !== 1 ? "s" : ""}`}
          </Button>
        </div>

        {/* ── Right panel — live page preview ── */}
        <div className="lg:col-span-2 flex flex-col gap-2">

          {/* Download bar */}
          {entries.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg px-3 py-2 flex-shrink-0 flex items-center justify-between flex-wrap gap-2">
              <p className="text-sm font-semibold text-gray-700">
                {entries.length} code{entries.length !== 1 ? "s" : ""} ready
              </p>
              <div className="flex gap-2 flex-wrap">
                <Tip tip="Download all QR codes as individual PNG files inside a ZIP archive">
                  <Button variant="outline" size="sm" onClick={() => promptFilename("zip")} disabled={exporting}>
                    Download ZIP
                  </Button>
                </Tip>
                <Tip tip="Export to a PDF laid out exactly as shown in the preview below">
                  <Button variant="outline" size="sm" onClick={() => promptFilename("pdf")} disabled={exporting}>
                    Export PDF
                  </Button>
                </Tip>
                <Tip tip="Export a spreadsheet listing all QR code data and filenames">
                  <Button variant="outline" size="sm" onClick={() => promptFilename("excel")} disabled={exporting}>
                    Export Excel
                  </Button>
                </Tip>
              </div>
            </div>
          )}

          {/* Preview area */}
          <div className="flex flex-col gap-2">
            {/* Single-QR live preview — shown before generating */}
            {entries.length === 0 && !generating && (
              <div className="bg-white border border-gray-200 rounded-lg flex flex-col items-center justify-center gap-3 py-6 px-4 min-h-[260px]">
                {singleQr ? (
                  <>
                    <img
                      src={singleQr}
                      alt="QR preview"
                      className="max-w-[200px] max-h-[200px] w-auto h-auto"
                      style={{ imageRendering: "pixelated" }}
                    />
                    <p className="text-xs text-gray-400">Preview of first code · press Generate to build all</p>
                  </>
                ) : (
                  <p className="text-sm text-gray-400">Enter codes above to see a preview</p>
                )}
              </div>
            )}

            {/* Progress bar */}
            {generating && (
              <div className="bg-white border border-gray-200 rounded-lg p-8 flex flex-col items-center gap-3">
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div className="bg-blue-600 h-2 rounded-full transition-all" style={{ width: `${progress}%` }} />
                </div>
                <p className="text-sm text-gray-600">{progress}% complete</p>
              </div>
            )}

            {/* Full page preview — shown after generating */}
            {entries.length > 0 && (
              <>
                <p className="text-xs text-gray-400 text-center">
                  Page 1 preview · {totalPages} page{totalPages !== 1 ? "s" : ""} total
                </p>
                <PagePreview
                  entries={entries}
                  cols={pdfCols}
                  rows={pdfRows}
                  showLabel={showLabel}
                  pageSize={pageSize}
                  pageIndex={0}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Filename dialog ── */}
      <Dialog open={showFilenameDialog} onOpenChange={setShowFilenameDialog}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>Save as</DialogTitle>
            <DialogDescription>Choose a filename for your download</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-1">
            <div>
              <Label className="text-xs">Filename</Label>
              <div className="flex items-center gap-1 mt-1">
                <Input
                  value={filenameValue}
                  onChange={(e) => setFilenameValue(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") confirmFilenameAndDownload(); }}
                  autoFocus
                  className="flex-1"
                />
                <span className="text-xs text-gray-400 whitespace-nowrap">
                  .{filenameAction === "zip" ? "zip" : filenameAction === "excel" ? "xlsx" : "pdf"}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button className="flex-1" onClick={confirmFilenameAndDownload}>Download</Button>
              <Button variant="outline" onClick={() => setShowFilenameDialog(false)}>Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

    </div>
  );
}
