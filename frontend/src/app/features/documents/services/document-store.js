import { request } from "../../../shared/http/client.js";
import { fillTextSegments, keysInText } from "./document-keys.js";

export const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
export const MAX_DOCX_SIZE = 20 * 1024 * 1024;
export function docxFileError(file) {
  if (!file || !/\.docx$/i.test(file.name))
    return "Зөвхөн .docx файл байршуулна уу.";
  if (!file.size) return "Хоосон файл байна.";
  if (file.size > MAX_DOCX_SIZE)
    return "Файлын хэмжээ 20 MB-аас хэтэрсэн байна.";
  return "";
}
async function openDocx(bytes) {
  const { default: JSZip } = await import("jszip");
  let archive;
  try {
    archive = await JSZip.loadAsync(bytes);
  } catch {
    throw new Error("Файл зөв DOCX бүтэцтэй биш эсвэл гэмтсэн байна.");
  }
  if (
    !archive.file("[Content_Types].xml") ||
    !archive.file("word/document.xml") ||
    archive.file("word/vbaProject.bin")
  )
    throw new Error(
      "Зөв Word .docx файл сонгоно уу. Macro болон бусад формат дэмжихгүй.",
    );
  return archive;
}
export async function readDocx(file) {
  const error = docxFileError(file);
  if (error) throw new Error(error);
  const bytes = await file.arrayBuffer();
  await openDocx(bytes);
  return bytes;
}

export async function fillContractDocx(file, values) {
  const error = docxFileError(file);
  if (error) throw new Error(error);
  const archive = await openDocx(await file.arrayBuffer());
  const parser = new DOMParser(),
    serializer = new XMLSerializer();
  const missing = new Set();
  for (const entry of archive.file(
    /^word\/(?:document|header\d+|footer\d+|footnotes|endnotes)\.xml$/,
  )) {
    const xml = parser.parseFromString(
      await entry.async("string"),
      "application/xml",
    );
    if (xml.querySelector("parsererror"))
      throw new Error("Гэрээний DOCX бүтэц гэмтсэн байна.");
    const ns = xml.documentElement.namespaceURI;
    let modified = false;
    for (const paragraph of xml.getElementsByTagNameNS(ns, "p")) {
      const nodes = [...paragraph.getElementsByTagNameNS(ns, "t")].filter(
        (node) => node.closest("p") === paragraph,
      );
      const segments = nodes.map((node) => node.textContent);
      const replacements = Object.create(null);
      for (const key of keysInText(segments.join(""))) {
        const sizedSignature = key.match(
          /^((?:owner|tenant)\.signature)\.w(\d{2,3})$/,
        );
        const marker = sizedSignature && values[sizedSignature[1]];
        const width = sizedSignature && Number(sizedSignature[2]);
        const value =
          marker && width >= 60 && width <= 360 ? `${marker}_W${width}`
          : Object.hasOwn(values, key) ? values[key]
          : undefined;
        if (value == null || String(value).trim() === "") {
          missing.add(key);
          replacements[key] = "undefined";
        } else replacements[key] = String(value);
      }
      fillTextSegments(segments, replacements).forEach((value, index) => {
        if (value === segments[index]) return;
        nodes[index].textContent = value;
        nodes[index].setAttributeNS(
          "http://www.w3.org/XML/1998/namespace",
          "xml:space",
          "preserve",
        );
        modified = true;
      });
    }
    if (modified) {
      archive.file(entry.name, serializer.serializeToString(xml));
    }
  }
  return {
    blob: await archive.generateAsync({
      type: "blob",
      mimeType: DOCX_MIME,
      compression: "DEFLATE",
    }),
    missing: [...missing],
  };
}
const collection = "/api/v1/me/documents";
const documentPath = (id) => `${collection}/${encodeURIComponent(id)}`;
export const exampleName = "Өрөө түрээслэх жишээ гэрээ";
// Гэрээний ID нь эзэмшигч бүрийн хүрээнд давтагдашгүй.
export const exampleId = "document-6c4d3c40-6bc5-468b-8b4d-cc12e7108030";

export async function getExampleDocument(owner) {
  const saved = await getDocument(exampleId, owner).catch((error) => {
    if (error.status >= 500) return undefined;
    throw error;
  });
  if (saved) return saved;
  const response = await fetch("/contracts/room-rental-example.docx");
  if (!response.ok) throw new Error("Жишээ гэрээг нээж чадсангүй.");
  const name = `${exampleName}.docx`;
  const buffer = await readDocx(new File([await response.blob()], name));
  return {
    id: exampleId,
    name,
    buffer,
    size: buffer.byteLength,
    updatedAt: Date.now(),
    unsaved: true,
  };
}

// shortcut: Хөтчийн түр хадгалалт, production D1 migration ажилласны дараа устгана.
async function localDocuments(owner, mode, action) {
  const database = await new Promise((resolve, reject) => {
    const open = indexedDB.open(`hamtry-contract-preview-${owner}`, 1);
    open.onupgradeneeded = () =>
      open.result.createObjectStore("documents", { keyPath: "id" });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction("documents", mode);
      const operation = action(transaction.objectStore("documents"));
      transaction.oncomplete = () => resolve(operation.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

async function withDocumentPreview(owner, remote, local) {
  try {
    return await remote();
  } catch (error) {
    if (!owner || error.code !== "CONTRACT_STORAGE_PENDING") throw error;
    return local();
  }
}

export const listDocuments = (owner) =>
  withDocumentPreview(
    owner,
    async () => (await request(collection)).data,
    async () =>
      (await localDocuments(owner, "readonly", (store) => store.getAll()))
        .map(({ id, name, size, updatedAt }) => ({
          id,
          name,
          size,
          updatedAt,
          local: true,
        }))
        .sort((a, b) => b.updatedAt - a.updatedAt),
  );

export function getDocument(id, owner) {
  return withDocumentPreview(
    owner,
    async () => {
      const response = await fetch(documentPath(id), { cache: "no-store" });
      if (response.status === 404) return undefined;
      if (!response.ok) {
        const result = await response.json().catch(() => null);
        throw Object.assign(
          new Error(result?.error?.message || "Баримт бичгийг нээж чадсангүй."),
          {
            status: response.status,
            code: result?.error?.code,
          },
        );
      }
      const filename = response.headers
        .get("Content-Disposition")
        .split("''")[1];
      const buffer = await response.arrayBuffer();
      return {
        id,
        buffer,
        name: decodeURIComponent(filename),
        size: buffer.byteLength,
        updatedAt: Number(response.headers.get("X-Document-Updated-At")),
      };
    },
    () => localDocuments(owner, "readonly", (store) => store.get(id)),
  );
}

export function putDocument(record, { create = false, owner } = {}) {
  return withDocumentPreview(
    owner,
    () => {
      const body = new FormData();
      body.append(
        "file",
        new Blob([record.buffer], { type: DOCX_MIME }),
        record.name,
      );
      return request(documentPath(record.id), {
        method: create ? "POST" : "PUT",
        body,
      });
    },
    async () => {
      try {
        await localDocuments(owner, "readwrite", (store) =>
          create ?
            store.add({ ...record, local: true })
          : store.put({ ...record, local: true }),
        );
        return { local: true };
      } catch (error) {
        if (error?.name === "ConstraintError")
          throw Object.assign(new Error(error.message), { status: 409 });
        throw error;
      }
    },
  );
}

export const deleteDocument = (id, owner) =>
  withDocumentPreview(
    owner,
    () => request(documentPath(id), { method: "DELETE" }),
    () => localDocuments(owner, "readwrite", (store) => store.delete(id)),
  );
