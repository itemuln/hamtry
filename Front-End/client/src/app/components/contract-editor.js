import { createElement as h, createRef, Component } from 'react'
import { createRoot } from 'react-dom/client'
import { DocxEditor, normalizeImageBytes } from '@docx-editor.dev/react'
import '@docx-editor.dev/core/styles/editor.css'

class EditorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error) { this.props.onError(error) }
  render() { return this.state.failed ? h('p', { role: 'alert' }, 'Гэрээг нээж чадсангүй. Өөр DOCX файл сонгоод дахин оролдоно уу.') : this.props.children }
}
export function mountContractEditor(container, bytes, options) {
  const root = createRoot(container), ref = createRef()
  root.render(h(EditorBoundary, { onError: options.onError }, h(DocxEditor, {
    ref, document: new Uint8Array(bytes), mode: 'edit', title: options.name,
    onChange: options.onChange, onReady: options.onReady, onSave: options.onSave,
    onOpen: options.onOpen, colorMode: 'light', rulers: false,
  })))
  return {
    async save() { const buffer = await ref.current?.save(); if (!buffer) throw new Error('Editor бэлэн болоогүй байна. Түр хүлээгээд дахин оролдоно уу.'); return buffer },
    insertText(text) { const result = ref.current?.exec({ type: 'insertText', text }); if (result?.ok) ref.current.focus(); return Boolean(result?.ok) },
    selectedSignature() {
      const image = ref.current?.getEditor()?.getSelectedImage()
      if (image?.title === 'Гарын үсэг' ||
        (image?.intrinsic?.pixelWidth === 440 && image.intrinsic.pixelHeight === 146)) return image.id
    },
    async insertSignature(bytes, drawingNodeId) {
      const image = normalizeImageBytes(bytes)
      if (!image.ok) throw new Error('Гарын үсгийн зургийг уншиж чадсангүй.')
      const data = { data: image.bytes, mime: image.mime }
      const result = await ref.current?.getEditor()?.executeImageCommand(drawingNodeId
        ? { type: 'replaceImage', ...data, drawingNodeId }
        : { type: 'insertImage', ...data, widthPoints: 180, heightPoints: 60, title: 'Гарын үсэг' })
      if (!result?.ok) throw new Error(drawingNodeId ? 'Гарын үсгийн хүрээг дахин сонгоно уу.' : 'Гэрээн дээр курсор байрлуулаад дахин оролдоно уу.')
    },
    focus() { ref.current?.focus() },
    dispose() { root.unmount() },
  }
}
