import { loadingSkeleton } from "../../../../shared/molecules/loading-skeleton/loading-skeleton.js";
import { onCleanup, useEffect } from "@hamtry/library";
import {
  readDocx,
  listDocuments,
  putDocument,
  getDocument,
  deleteDocument,
  exampleId,
  exampleName,
  getExampleDocument,
} from "../../services/document-store.js";
import { placeholderText } from "../../services/document-keys.js";
import "./contract-documents.css";

const fileIcon =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M14 3H5v18h14V8Z"/><path d="M14 3v6h5M8 13h8M8 17h5"/></svg>';
const deleteIcon =
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 7V4h4v3m4 0-1 14H7L6 7m4 4v6m4-6v6"/></svg>';
export function documentsMarkup() {
  return `<section class="contract-documents" data-provider-section="documents" aria-labelledby="documents-title" hidden>
    <header class="contract-heading"><div><h1 id="documents-title" tabindex="-1">Гэрээ, баримт бичиг</h1><p>Гэрээний загвараа сонгож эсвэл өөрийн файлыг оруулаарай.</p></div></header>
    <input class="contract-file-input" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" aria-label="DOCX гэрээ сонгох" hidden>
    <p class="contract-error" role="alert" hidden></p>
    <div class="contract-library">
      <section class="contract-saved"><h2>Гэрээний загвар</h2>
        <button type="button" class="contract-file contract-example" data-contract-example>${fileIcon}<span><strong>${exampleName}</strong><small>Бэлэн загвар · DOCX</small></span><span class="contract-template-action">Үүсгэх →</span></button>
      </section>
      <section class="contract-dropzone">${fileIcon}<div><h2>Өөрийн гэрээ</h2><p>DOCX файл чирж оруулах эсвэл сонгох · 20 MB хүртэл</p></div><hamtry-button size="sm" data-contract-upload>Байршуулах</hamtry-button></section>
      <section class="contract-saved contract-my-files"><h2>Миний баримт бичгүүд</h2><div class="contract-file-list"></div></section>
    </div>
    <hamtry-dialog class="contract-editor-dialog" heading="Гэрээ засварлах"><section class="contract-editor-panel"><header class="contract-editor-actions"><div>${fileIcon}<div><strong data-document-name></strong><span class="contract-save-state" role="status" aria-live="polite"></span></div></div><div><details class="contract-actions-menu"><summary aria-label="Үйлдлүүд"><svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg></summary><div class="contract-actions-list"><button type="button" data-contract-save disabled>Хадгалах</button><button type="button" data-contract-sign disabled>Гарын үсэг зурах</button><button type="button" data-contract-pdf disabled>PDF татах</button></div></details><button type="button" class="contract-editor-close" data-contract-close aria-label="Цонх хаах">×</button></div></header><p class="contract-error" role="alert" hidden></p><div class="contract-editor-workspace"><aside class="contract-key-panel" aria-labelledby="contract-key-title"><h2 id="contract-key-title">Гэрээний түлхүүрүүд</h2><p>Гэрээнд курсор байрлуулаад түлхүүр сонгоно уу.</p><div class="contract-key-list"></div></aside><div class="contract-editor-mount"></div></div></section><div class="toast contract-toast" role="status" aria-live="polite" hidden></div></hamtry-dialog>
    <hamtry-dialog class="contract-signature-dialog" heading="Гарын үсэг зурах"><div class="contract-signature-panel"><p>Сонгосон хүрээнд оруулах гарын үсгээ хуруу эсвэл хулганаар зурна уу.</p><canvas width="600" height="200" aria-label="Гарын үсэг зурах талбар"></canvas><p class="contract-signature-error" role="alert" hidden></p><div><button type="button" data-signature-clear>Арилгах</button><button type="button" data-signature-cancel>Болих</button><button type="button" data-signature-insert>Гэрээнд нэмэх</button></div></div></hamtry-dialog>
    <hamtry-dialog class="contract-delete-dialog" heading="Баримт бичиг устгах"><p><strong data-contract-delete-name></strong> файлыг устгах уу?</p><p>Энэ үйлдлийг буцаах боломжгүй.</p><div class="contract-delete-actions"><hamtry-button size="sm" variant="outline" data-contract-delete-cancel>Болих</hamtry-button><hamtry-button size="sm" variant="destructive" data-contract-delete-confirm>Устгах</hamtry-button></div></hamtry-dialog>

  </section>`;
}
export function setupDocuments(root, listen, user) {
  const page = root.querySelector(".contract-documents"),
    input = page.querySelector('input[type="file"]');
  const example = page.querySelector("[data-contract-example]");
  const errors = page.querySelectorAll(".contract-error"),
    status = page.querySelector(".contract-save-state");
  const saveButton = page.querySelector("[data-contract-save]"),
    pdfButton = page.querySelector("[data-contract-pdf]"),
    signButton = page.querySelector("[data-contract-sign]");
  const mount = page.querySelector(".contract-editor-mount"),
    dropzone = page.querySelector(".contract-dropzone");
  const keyList = page.querySelector(".contract-key-list");
  const editorDialog = page.querySelector(".contract-editor-dialog"),
    deleteDialog = page.querySelector(".contract-delete-dialog"),
    signatureDialog = page.querySelector(".contract-signature-dialog");
  const notifyEditorReady = () =>
    editorDialog.dispatchEvent(
      new Event("hamtry-contract-opened", { bubbles: true }),
    );
  let active = true,
    editor,
    current,
    dirty = false,
    revision = 0,
    ready = false,
    timer,
    saving,
    exporting = false,
    importing = false;
  let request = 0,
    deleting = false,
    pendingDelete = null;
  const savedToast = page.querySelector(".contract-toast");
  let toastTimer, owner;
  const showSavedToast = () => {
    clearTimeout(toastTimer);
    savedToast.textContent = "Гэрээ хадгалагдлаа.";
    savedToast.hidden = false;
    toastTimer = setTimeout(() => {
      savedToast.hidden = true;
    }, 3500);
  };
  const report = (message) => {
    if (!active) return;
    errors.forEach((error) => {
      error.textContent = message;
      error.hidden = !message;
    });
  };
  const controls = () => {
    saveButton.disabled = !ready || exporting || deleting || Boolean(saving);
    pdfButton.disabled = !ready || exporting || deleting || Boolean(saving);
    signButton.disabled = !ready || exporting || deleting || Boolean(saving);
    page.querySelector("[data-contract-upload]").disabled =
      importing || exporting || deleting;
    example.disabled = importing || exporting || deleting;
    keyList.querySelectorAll("button").forEach((button) => {
      button.disabled =
        !ready || importing || exporting || deleting || Boolean(saving);
    });
    page.querySelectorAll("[data-document-delete]").forEach((button) => {
      button.disabled = importing || exporting || deleting;
    });
  };
  const refreshKeys = () => {
    keyList.replaceChildren();
    const labels = {
      name: "Нэр",
      "owner.name": "Түрээслүүлэгчийн нэр",
      "tenant.name": "Түрээслэгчийн нэр",
      "listing.title": "Зарын нэр",
      "lease.start_date": "Түрээс эхлэх өдөр",
      "lease.end_date": "Түрээс дуусах өдөр",
      "lease.terms": "Нэмэлт нөхцөл",
      living_conditions: "Амьдрах нөхцөл",
      "owner.signature": "Түрээслүүлэгчийн гарын үсэг",
      "tenant.signature": "Түрээслэгчийн гарын үсэг",
    };
    const inserted = new Set(current?.insertedKeys || []);
    const keys = [
      ...Object.keys(labels),
      ...(Array.isArray(current?.placeholderKeys) ?
        current.placeholderKeys
      : []),
    ];
    for (const key of keys) {
      if (typeof key !== "string" || !placeholderText(key)) continue;
      if (keyList.querySelector(`[data-contract-key="${key}"]`)) continue;
      const button = window.document.createElement("button"),
        label = window.document.createElement("span"),
        code = window.document.createElement("code");
      button.type = "button";
      button.className = "contract-key-item";
      button.dataset.contractKey = key;
      button.toggleAttribute("data-in-document", inserted.has(key));
      label.textContent = labels[key] || key;
      code.textContent = placeholderText(key);
      button.append(label, code);
      keyList.append(button);
    }
    controls();
  };
  const refreshList = async () => {
    const account = owner;
    const documents =
      account ?
        (await listDocuments(account)).filter(
          (document) => document.id !== exampleId,
        )
      : [];
    if (!active || owner !== account) return;
    const list = page.querySelector(".contract-file-list");
    list.replaceChildren();
    if (!documents.length) {
      const empty = window.document.createElement("p");
      empty.className = "contract-no-files";
      empty.textContent = "Хадгалсан баримт бичиг байхгүй.";
      list.append(empty);
    }
    for (const document of documents) {
      const button = window.document.createElement("button");
      button.type = "button";
      button.className = "contract-file";
      button.dataset.documentId = document.id;
      if (document.id === current?.id)
        button.setAttribute("aria-current", "true");
      button.innerHTML = `${fileIcon}<span><strong></strong><small></small></span><span aria-hidden="true">↗</span>`;
      button.querySelector("strong").textContent = document.name;
      button.querySelector("small").textContent =
        `${(document.size / 1024).toFixed(0)} KB · ${new Date(document.updatedAt).toLocaleDateString("mn-MN")}${document.local ? " · Энэ хөтөч дээр" : ""}`;
      const row = window.document.createElement("div");
      row.className = "contract-file-row";
      const remove = window.document.createElement("button");
      remove.type = "button";
      remove.className = "contract-file-delete";
      remove.dataset.documentDelete = document.id;
      remove.innerHTML = deleteIcon;
      remove.setAttribute("aria-label", `${document.name} устгах`);
      remove.disabled = importing || exporting || deleting;
      row.append(button, remove);
      list.append(row);
    }
  };
  const saveCurrent = async (force = false) => {
    if (saving) await saving;
    if (deleting) return current?.buffer;
    if (!editor || !current || !ready)
      throw new Error("Editor бэлэн болоогүй байна.");
    if (!dirty && !force) return current.buffer;
    const document = current,
      version = revision,
      account = owner;
    saving = (async () => {
      status.textContent = "Хадгалж байна…";
      const buffer = await editor.save();
      if (!active || owner !== account)
        throw new Error("Бүртгэл солигдсон байна.");
      const record = {
        ...document,
        buffer,
        size: buffer.byteLength,
        updatedAt: Date.now(),
      };
      delete record.unsaved;
      const { documentKeys } = await import("../../services/document-pdf.js");
      const keys = await documentKeys(buffer).catch(() => null);
      if (!active || owner !== account)
        throw new Error("Бүртгэл солигдсон байна.");
      if (keys && revision === version) {
        record.insertedKeys = keys.map((key) =>
          key.replace(/(\.signature)\.w\d+$/, "$1"),
        );
        record.placeholderKeys = [
          ...new Set([...(document.placeholderKeys || []), ...keys]),
        ];
        if (current?.id === document.id) {
          current.insertedKeys = record.insertedKeys;
          current.placeholderKeys = record.placeholderKeys;
          refreshKeys();
        }
      }
      const saved = await putDocument(record, {
        owner: account,
        create: document.unsaved === true,
      });
      record.local = Boolean(saved?.local);
      if (active && current?.id === document.id) {
        current = record;
        dirty = revision !== version;
        status.textContent =
          dirty ? "Шинэ өөрчлөлт хадгалагдаж байна…"
          : record.local ? "Энэ хөтөч дээр хадгалсан"
          : "Хадгалсан";
        await refreshList();
      }
      return buffer;
    })();
    controls();
    try {
      return await saving;
    } catch (failure) {
      if (active) status.textContent = "Хадгалж чадсангүй";
      throw failure;
    } finally {
      saving = null;
      if (active) controls();
    }
  };
  const changed = () => {
    if (!active || !ready || deleting) return;
    dirty = true;
    revision++;
    status.textContent = "Өөрчлөлттэй";
    clearTimeout(timer);
    timer = setTimeout(() => {
      void saveCurrent().catch((failure) => report(failure.message));
    }, 1000);
  };
  const openDocument = async (id, loaded) => {
    if (importing || exporting || deleting) return;
    if (current?.id === id) {
      editorDialog.showModal();
      if (ready) notifyEditorReady();
      return;
    }
    if (dirty) await saveCurrent();
    if (deleting || !active) return;
    const ticket = ++request;
    const record = loaded || (await getDocument(id, owner));
    if (!record) throw new Error("Баримт бичиг олдсонгүй.");
    const { documentKeys } = await import("../../services/document-pdf.js");
    const detectedKeys = await documentKeys(record.buffer);
    record.placeholderKeys = [
      ...new Set([...(record.placeholderKeys || []), ...detectedKeys]),
    ];
    record.insertedKeys = detectedKeys.map((key) =>
      key.replace(/(\.signature)\.w\d+$/, "$1"),
    );
    const { mountContractEditor } =
      await import("../contract-editor/contract-editor.js");
    if (!active || request !== ticket) return;
    clearTimeout(timer);
    editor?.dispose();
    mount.replaceChildren();
    current = record;
    ready = false;
    dirty = false;
    revision = 0;
    refreshKeys();
    page.querySelector(".contract-editor-panel").dataset.loading = "true";
    page.querySelector("[data-document-name]").textContent = record.name;
    status.textContent = "Нээж байна…";
    report("");
    controls();
    editorDialog.showModal();
    editor = mountContractEditor(mount, record.buffer, {
      name: record.name,
      onChange: changed,
      onSave: () => {
        void saveCurrent(true).catch((failure) => report(failure.message));
      },
      onOpen: () => input.click(),
      onReady: () => {
        if (!active || current?.id !== record.id) return;
        ready = true;
        delete page.querySelector(".contract-editor-panel").dataset.loading;
        status.textContent =
          current.unsaved ? "Хадгалаагүй загвар"
          : current.local ? "Энэ хөтөч дээр хадгалсан"
          : "Хадгалсан";
        controls();
        if (editorDialog.open) notifyEditorReady();
      },
      onError: (failure) => {
        if (active) {
          ready = false;
          delete page.querySelector(".contract-editor-panel").dataset.loading;
          controls();
          report(`Гэрээг нээж чадсангүй. ${failure.message || ""}`);
        }
      },
    });
    await refreshList();
  };
  const removeDocument = async (id) => {
    if (deleting || importing || exporting) return;
    const account = owner;
    deleting = true;
    request++;
    clearTimeout(timer);
    report("");
    controls();
    mount.inert = true;
    try {
      // Хадгалалт дууссаны дараа устгаж, файлыг дахин үүсэхээс хамгаална.
      if (saving) await saving.catch(() => {});
      if (!active || owner !== account) return;
      await deleteDocument(id, account);
      if (!active) return;
      if (current?.id === id) {
        ready = false;
        dirty = false;
        current = null;
        refreshKeys();
        editor?.dispose();
        editor = null;
        mount.replaceChildren();
        editorDialog.close();
        page.querySelector("[data-document-name]").textContent = "";
        status.textContent = "";
      }
      await refreshList();
      page.querySelector("[data-contract-upload]").focus();
    } catch (failure) {
      report(`Файлыг устгаж чадсангүй. ${failure.message}`);
    } finally {
      deleting = false;
      mount.inert = false;
      if (active) {
        controls();
        if (dirty)
          timer = setTimeout(() => {
            void saveCurrent().catch((failure) => report(failure.message));
          }, 1000);
      }
    }
  };
  const openExample = async () => {
    if (importing || exporting || deleting) return;
    if (current?.id === exampleId) {
      await openDocument(exampleId);
      return;
    }
    const account = owner;
    importing = true;
    report("");
    controls();
    try {
      const record = await getExampleDocument(account);
      importing = false;
      if (active && owner === account) await openDocument(exampleId, record);
    } catch (failure) {
      report(failure.message);
    } finally {
      importing = false;
      if (active) controls();
    }
  };
  const upload = async (file) => {
    if (!file || importing || exporting || deleting) return;
    const account = owner;
    importing = true;
    report("");
    controls();
    try {
      const buffer = await readDocx(file);
      const record = {
        id: `document-${crypto.randomUUID()}`,
        name: file.name.slice(0, 180),
        size: buffer.byteLength,
        buffer,
        updatedAt: Date.now(),
      };
      if (!active || owner !== account) return;
      await putDocument(record, { create: true, owner: account });
      await refreshList();
      importing = false;
      if (active && owner === account) await openDocument(record.id);
    } catch (failure) {
      report(failure.message);
    } finally {
      importing = false;
      input.value = "";
      if (active) controls();
    }
  };
  listen(page.querySelector("[data-contract-upload]"), "click", () =>
    input.click(),
  );
  listen(example, "click", () => {
    void openExample();
  });
  listen(input, "change", () => {
    void upload(input.files[0]);
  });
  listen(dropzone, "dragover", (event) => {
    event.preventDefault();
    dropzone.dataset.dragging = "true";
  });
  listen(dropzone, "dragleave", () => {
    delete dropzone.dataset.dragging;
  });
  listen(dropzone, "drop", (event) => {
    event.preventDefault();
    delete dropzone.dataset.dragging;
    void upload(event.dataTransfer.files[0]);
  });
  listen(page.querySelector(".contract-file-list"), "click", (event) => {
    const remove = event.target.closest("[data-document-delete]");
    if (remove) {
      if (deleting || importing || exporting) return;
      pendingDelete = remove.dataset.documentDelete;
      const name = remove
        .closest(".contract-file-row")
        .querySelector("strong").textContent;
      deleteDialog.querySelector("[data-contract-delete-name]").textContent =
        `“${name}”`;
      deleteDialog.showModal();
      return;
    }
    const button = event.target.closest("[data-document-id]");
    if (button)
      void openDocument(button.dataset.documentId).catch((failure) =>
        report(failure.message),
      );
  });
  listen(
    deleteDialog.querySelector("[data-contract-delete-cancel]"),
    "click",
    () => deleteDialog.close(),
  );
  listen(
    deleteDialog.querySelector("[data-contract-delete-confirm]"),
    "click",
    () => {
      const id = pendingDelete;
      if (!id) return;
      pendingDelete = null;
      deleteDialog.close();
      void removeDocument(id).catch((failure) => report(failure.message));
    },
  );
  listen(deleteDialog, "hamtry-dialog-close", () => {
    pendingDelete = null;
  });
  const actionsMenu = page.querySelector(".contract-actions-menu");
  listen(actionsMenu, "mousedown", (event) => {
    if (event.target.closest(".contract-actions-list button"))
      event.preventDefault();
  });
  listen(actionsMenu, "click", (event) => {
    if (event.target.closest(".contract-actions-list button"))
      actionsMenu.open = false;
  });
  listen(actionsMenu, "keydown", (event) => {
    if (event.key === "Escape" && actionsMenu.open) {
      event.stopPropagation();
      actionsMenu.open = false;
      actionsMenu.querySelector("summary").focus();
    }
  });
  listen(document, "click", (event) => {
    if (!event.composedPath().includes(actionsMenu)) actionsMenu.open = false;
  });
  listen(page.querySelector("[data-contract-close]"), "click", () =>
    editorDialog.close(),
  );
  listen(editorDialog, "hamtry-dialog-close", () => {
    actionsMenu.open = false;
    clearTimeout(toastTimer);
    savedToast.hidden = true;
    if (active && dirty && ready) {
      clearTimeout(timer);
      void saveCurrent().catch((failure) => report(failure.message));
    }
  });
  listen(saveButton, "click", async () => {
    report("");
    try {
      await saveCurrent(true);
      if (active && editorDialog.open) {
        showSavedToast();
        saveButton.dispatchEvent(
          new Event("hamtry-contract-saved", { bubbles: true }),
        );
      }
    } catch (failure) {
      report(failure.message);
    }
  });
  const canvas = signatureDialog.querySelector("canvas"),
    context = canvas.getContext("2d");
  const signatureError = signatureDialog.querySelector(
    ".contract-signature-error",
  );
  let strokePointer = null,
    hasSignature = false,
    signatureBusy = false,
    signatureDocument = null;
  let signatureTarget;
  const clearSignature = () => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    hasSignature = false;
    signatureError.hidden = true;
  };
  const point = (event) => {
    const bounds = canvas.getBoundingClientRect();
    return [
      ((event.clientX - bounds.left) * canvas.width) / bounds.width,
      ((event.clientY - bounds.top) * canvas.height) / bounds.height,
    ];
  };
  listen(signButton, "click", () => {
    if (!ready || !current || saving) return;
    signatureTarget = editor?.selectedSignature();
    if (!signatureTarget) {
      report("Баримт дээрх «Гарын үсэг» хүрээг эхлээд сонгоно уу.");
      return;
    }
    signatureDocument = current.id;
    clearSignature();
    signatureDialog.showModal();
  });
  listen(canvas, "pointerdown", (event) => {
    if (signatureBusy || strokePointer !== null) return;
    strokePointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    const [x, y] = point(event);
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x + 0.1, y + 0.1);
    context.lineWidth = 4;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = "#111827";
    context.stroke();
    hasSignature = true;
    signatureError.hidden = true;
  });
  listen(canvas, "pointermove", (event) => {
    if (event.pointerId !== strokePointer) return;
    const [x, y] = point(event);
    context.lineTo(x, y);
    context.stroke();
  });
  for (const type of ["pointerup", "pointercancel"])
    listen(canvas, type, (event) => {
      if (event.pointerId === strokePointer) strokePointer = null;
    });
  listen(
    signatureDialog.querySelector("[data-signature-clear]"),
    "click",
    clearSignature,
  );
  listen(
    signatureDialog.querySelector("[data-signature-cancel]"),
    "click",
    () => signatureDialog.close(),
  );
  listen(signatureDialog, "hamtry-dialog-close", () => {
    if (active && editorDialog.open) editor?.focus();
  });
  listen(
    signatureDialog.querySelector("[data-signature-insert]"),
    "click",
    async () => {
      if (signatureBusy) return;
      if (!hasSignature) {
        signatureError.textContent = "Эхлээд гарын үсгээ зурна уу.";
        signatureError.hidden = false;
        return;
      }
      if (!ready || current?.id !== signatureDocument) return;
      const targetEditor = editor,
        targetAccount = owner;
      signatureBusy = true;
      const button = signatureDialog.querySelector("[data-signature-insert]");
      button.disabled = true;
      try {
        if (saving) await saving.catch(() => {});
        const blob = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/png"),
        );
        if (!blob) throw new Error("Гарын үсгийг зураг болгож чадсангүй.");
        const bytes = new Uint8Array(await blob.arrayBuffer());
        if (
          !active ||
          !ready ||
          editor !== targetEditor ||
          owner !== targetAccount ||
          !signatureDialog.open
        )
          return;
        await targetEditor.insertSignature(bytes, signatureTarget);
        if (!active || editor !== targetEditor || owner !== targetAccount)
          return;
        button.dispatchEvent(
          new Event("hamtry-contract-signed", { bubbles: true }),
        );
        signatureDialog.close();
        report("");
        changed();
      } catch (failure) {
        signatureError.textContent = failure.message;
        signatureError.hidden = false;
      } finally {
        signatureBusy = false;
        button.disabled = false;
      }
    },
  );
  listen(keyList, "mousedown", (event) => {
    if (event.target.closest("button")) event.preventDefault();
  });
  listen(keyList, "click", async (event) => {
    const button = event.target.closest("[data-contract-key]");
    if (!button || !ready || importing || exporting || deleting || saving)
      return;
    const key = button.dataset.contractKey;
    if (key === "owner.signature" || key === "tenant.signature") {
      const targetEditor = editor,
        targetDocument = current;
      try {
        const role = key.startsWith("owner.") ? "owner" : "tenant";
        const { signatureBoxUrl } = await import("../../services/document-pdf.js");
        const response = await fetch(signatureBoxUrl(role));
        if (!response.ok)
          throw new Error("Гарын үсгийн хүрээг ачаалж чадсангүй.");
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (
          editor !== targetEditor ||
          current?.id !== targetDocument?.id ||
          !editorDialog.open
        )
          return;
        await targetEditor.insertSignature(bytes);
        if (editor === targetEditor && current?.id === targetDocument?.id) {
          button.setAttribute("data-in-document", "");
          changed();
        }
      } catch (error) {
        report(error.message);
      }
      return;
    }
    const text = placeholderText(key);
    if (!text) return;
    if (!editor?.insertText(text)) {
      report("Гэрээн дотор cursor байрлуулаад дахин оролдоно уу.");
      return;
    }
    button.setAttribute("data-in-document", "");
    report("");
  });
  listen(pdfButton, "click", async () => {
    if (!ready || exporting || deleting) return;
    const targetEditor = editor,
      account = owner,
      name = current.name;
    let frame;
    exporting = true;
    report("");
    controls();
    pdfButton.textContent = "PDF үүсгэж байна…";
    try {
      const {
        docxToPrintHtml,
        contractPreviewHtml,
        renderContractPdf,
        downloadContractPdf,
      } = await import("../../services/document-pdf.js");
      const html = await docxToPrintHtml(await targetEditor.save());
      if (!active || owner !== account || editor !== targetEditor) return;
      frame = document.createElement("iframe");
      frame.setAttribute("sandbox", "allow-same-origin");
      frame.setAttribute("aria-hidden", "true");
      frame.tabIndex = -1;
      frame.style.cssText =
        "position:fixed;left:-1200px;top:0;width:1100px;height:900px;pointer-events:none;";
      frame.srcdoc = contractPreviewHtml(html, name);
      await new Promise((resolve) => {
        frame.addEventListener("load", resolve, { once: true });
        document.body.append(frame);
      });
      const pdf = await renderContractPdf(frame.contentDocument);
      if (active && owner === account && editor === targetEditor)
        downloadContractPdf(pdf, name);
    } catch (failure) {
      report(failure.message);
    } finally {
      frame?.remove();
      exporting = false;
      if (active) {
        pdfButton.textContent = "PDF татах ↗";
        controls();
      }
    }
  });
  listen(window, "beforeunload", (event) => {
    if (dirty) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
  useEffect(() => {
    const account = user.get()?.id;
    if (owner === account) return;
    owner = account;
    request++;
    clearTimeout(timer);
    current = null;
    dirty = false;
    ready = false;
    editor?.dispose();
    editor = null;
    mount.replaceChildren();
    editorDialog.close();
    deleteDialog.close();
    signatureDialog.close();
    page.querySelector(".contract-file-list").replaceChildren(...(account ? [loadingSkeleton("documents")] : []));
    controls();
    void refreshList().catch((failure) => {
      if (owner === account) report(failure.message);
    });
  });
  onCleanup(() => {
    active = false;
    request++;
    clearTimeout(timer);
    clearTimeout(toastTimer);
    editorDialog.close();
    deleteDialog.close();
    signatureDialog.close();
    editor?.dispose();
  });
}
