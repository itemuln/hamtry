import { fillTextSegments, keysInText } from "./document-keys.js";

async function renderDocument(buffer) {
  const { renderAsync } = await import("docx-preview");
  const container = document.createElement("div"),
    styles = document.createElement("div");
  await renderAsync(buffer, container, styles, {
    className: "contract-docx",
    inWrapper: true,
    useBase64URL: true,
    ignoreLastRenderedPageBreak: false,
    renderHeaders: true,
    renderFooters: true,
    renderFootnotes: true,
    renderEndnotes: true,
    renderAltChunks: false,
  });
  return { container, styles };
}

export async function documentKeys(buffer) {
  const { container } = await renderDocument(buffer);
  await markSignatureSlots(container);
  const keys = [...container.querySelectorAll("p")].flatMap((paragraph) =>
    keysInText(paragraph.textContent || ""),
  );
  for (const image of container.querySelectorAll("img[data-signature-role]"))
    keys.push(`${image.dataset.signatureRole}.signature`);
  return [...new Set(keys)];
}

export const signatureBoxUrl = (role) => `/contracts/signature-${role}.png`;

async function markSignatureSlots(container) {
  const images = container.querySelectorAll("img");
  if (images.length) {
    const canvas = document.createElement("canvas");
    canvas.width = 88;
    canvas.height = 30;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const pixels = async (source) => {
      const image = new Image();
      image.src = source;
      try {
        await image.decode();
      } catch {
        return null;
      }
      if (image.naturalWidth !== 440 || image.naturalHeight !== 146)
        return null;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    await Promise.all(
      ["owner", "tenant"].map(async (role) => {
        const response = await fetch(signatureBoxUrl(role)).catch(() => null);
        if (!response?.ok) return;
        const encoded = new Uint8Array(await response.arrayBuffer()).reduce(
          (text, byte) => text + String.fromCharCode(byte),
          "",
        );
        const payload = btoa(encoded);
        const source = `data:image/png;base64,${payload}`;
        const expected = await pixels(source);
        for (const image of images) {
          if (!image.src.startsWith("data:")) continue;
          const exact = image.src.slice(image.src.indexOf(",") + 1) === payload;
          const actual = !exact && expected ? await pixels(image.src) : null;
          if (
            exact ||
            (actual &&
              actual.every((value, index) => value === expected[index]))
          ) {
            image.dataset.signatureRole = role;
            image.src = source;
          }
        }
      }),
    );
  }
}

export async function docxToPrintHtml(
  buffer,
  values = {},
  { signatureSlots = false } = {},
) {
  const { container, styles } = await renderDocument(buffer);
  if (signatureSlots) await markSignatureSlots(container);
  for (const paragraph of container.querySelectorAll("p")) {
    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const filled = fillTextSegments(
      nodes.map((node) => node.textContent),
      values,
    );
    nodes.forEach((node, index) => {
      node.textContent = filled[index];
    });
  }
  const page = container.querySelector("section.contract-docx");
  const dimension = (value) =>
    /^[\d.]+(pt|px|in|mm|cm)$/.test(value) ? value : "";
  const width = dimension(page?.style.width || ""),
    height = dimension(page?.style.minHeight || page?.style.height || "");
  const paper = width && height ? `${width} ${height}` : "A4";
  return `<!doctype html><html><head><meta charset="utf-8">${styles.innerHTML}<style>
    @page { size: ${paper}; margin: 0; }
    html, body { margin: 0; padding: 0; background: white; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .contract-docx-wrapper { display: block; padding: 0 !important; background: white !important; }
    section.contract-docx { margin: 0 !important; box-shadow: none !important; break-after: page; }
    section.contract-docx:last-child { break-after: auto; }
  </style></head><body>${container.innerHTML}</body></html>`;
}
export function pdfFilename(name) {
  return name.replace(/\.docx$/i, "") + ".pdf";
}

export function contractPreviewHtml(html, name) {
  const title = document.createElement("title");
  title.textContent = pdfFilename(name).slice(0, -4);
  return html.replace(
    "<head>",
    `<head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:">
    ${title.outerHTML}`,
  );
}

export function downloadContractPdf(pdf, name) {
  const url = URL.createObjectURL(pdf);
  const link = document.createElement("a");
  link.href = url;
  link.download = pdfFilename(name);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function renderContractPdf(preview) {
  const sections = [
    ...(preview?.querySelectorAll("section.contract-docx") || []),
  ];
  if (!sections.length) throw new Error("PDF хадгалах гэрээ олдсонгүй.");
  const [{ default: capture }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  await preview.fonts.ready;
  let pdf;
  for (const section of sections) {
    const { width, height } = section.getBoundingClientRect();
    const format = [width, height];
    const orientation = width > height ? "landscape" : "portrait";
    const canvas = await capture(section, {
      scale: 2,
      logging: false,
      backgroundColor: "#fff",
    });
    if (pdf) pdf.addPage(format, orientation);
    else
      pdf = new jsPDF({
        unit: "px",
        hotfixes: ["px_scaling"],
        format,
        orientation,
        compress: true,
      });
    pdf.addImage(
      canvas.toDataURL("image/jpeg", 0.94),
      "JPEG",
      0,
      0,
      width,
      height,
    );
  }
  return pdf.output("blob");
}
