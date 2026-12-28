import { request } from '../../../../shared/http/client.js'
import {
  exampleId,
  exampleName,
  fillContractDocx,
  getDocument,
  getExampleDocument,
  listDocuments,
} from '../../../documents/services/document-store.js'

export function setupContracts({ session, root, page, find, listen, deals, sharedIdentity, status, listingPlace }) {
  const tools = find('.chat-tools-menu'),
    more = find('.chat-more')
  const contractInput = find('.chat-contract-input')
  const contractDialog = find('.chat-contract-dialog'),
    contractList = find('.chat-contract-files')
  const contractFeedback = find('.chat-contract-feedback')
  const contractPicker = find('.chat-contract-picker'),
    contractPreview = find('.chat-contract-preview')
  const contractFrame = contractPreview.querySelector('iframe'),
    contractPrint = find('[data-contract-print]'),
    contractDone = find('[data-contract-done]')
  const contractMissing = find('.chat-contract-missing')
  const signatureDialog = find('.chat-contract-signature')
  const signatureCanvas = signatureDialog.querySelector('canvas')
  const signatureFeedback = signatureDialog.querySelector('.chat-signature-feedback')
  const ink = signatureCanvas.getContext('2d')
  const applySignature = find('[data-contract-apply]')
  const clearSignature = () => {
    ink.clearRect(0, 0, signatureCanvas.width, signatureCanvas.height)
    signatureFeedback.hidden = true
    applySignature.disabled = true
  }
  let contractThread,
    contractTerms = null,
    preparingContract = false
  const currentContract = (context) =>
    Boolean(
      context &&
        contractThread === context &&
        contractDialog.open &&
        !page.hidden &&
        (context.lease ? root.state.route.get().section === 'leases' : session.selected === context.id) &&
        session.userId === context.userId &&
        root.state.user.get()?.id === session.userId,
    )
  // terms: тохирсон түрээсийн нөхцөл; байхгүй бол зарын үнийг ашиглана.
  const showContracts = async (terms = null, lease = null) => {
    if (lease && root.state.route.get().section !== 'leases') return
    if (preparingContract) return
    contractTerms = terms
    const thread = lease || session.chats.find((item) => item.id === session.selected)
    if (!thread || !session.userId) {
      status('Гэрээ бэлдэхийн тулд харилцан яриагаа нээнэ үү.')
      return
    }
    const context = (contractThread = { id: lease?.chat_id || thread.id, userId: session.userId, lease })
    contractDialog.querySelector('[data-contract-sign]').hidden = Boolean(lease)
    contractList.replaceChildren()
    contractFeedback.textContent = 'Баримт бичгүүдийг ачаалж байна…'
    contractDialog.showModal()
    // Хэлэлцээрээс нээвэл загвар сонгуулахгүй, тухайн түрээслэгчийн гэрээг шууд бөглөж харуулна.
    if (terms) return prepareContract(exampleId)
    try {
      // Жишээ гэрээ хадгалсан эсэхээс үл хамааран үргэлж эхэнд харагдана.
      const documents = [
        { id: exampleId, name: exampleName },
        ...(await listDocuments(context.userId)).filter((record) => record.id !== exampleId),
      ]
      if (!currentContract(context)) return
      for (const record of documents) {
        const button = document.createElement('hamtry-button')
        button.setAttribute('type', 'button')
        button.setAttribute('variant', 'outline')
        button.dataset.contractId = record.id
        button.textContent = record.local ? `${record.name} · Энэ хөтөч дээр` : record.name
        contractList.append(button)
      }
      contractFeedback.textContent = documents.length ? '' : 'Хадгалсан баримт бичиг алга.'
    } catch (error) {
      if (currentContract(context)) contractFeedback.textContent = error.message
    }
  }
  const closeTools = () => {
    tools.hidden = true
    more.setAttribute('aria-expanded', 'false')
  }
  listen(more, 'click', () => {
    tools.querySelector('[data-chat-action="block"]').hidden = !session.selected
    tools.hidden = !tools.hidden
    more.setAttribute('aria-expanded', String(!tools.hidden))
  })
  listen(page, 'click', (event) => {
    if (!tools.contains(event.target) && !more.contains(event.target)) closeTools()
  })
  listen(page, 'keydown', (event) => {
    if (event.key === 'Escape' && !tools.hidden) {
      closeTools()
      more.focus()
    }
  })
  listen(tools, 'click', (event) => {
    const action = event.target.closest('[data-chat-action]')?.dataset.chatAction
    if (!action) return
    closeTools()
    if (action === 'block') {
      if (!session.selected) return
      more.focus()
      find('.chat-peer-block-dialog').showModal()
      find('[data-block-cancel]').focus()
      return
    }
    if (action === 'price') deals.propose()
    else if (action === 'terms') deals.propose(true)
    else if (action === 'contract') void showContracts()
    else if (action === 'file') find('.chat-file-input').click()
    else find('.chat-context-link').click()
  })
  const prepareContract = async (selection) => {
    const context = contractThread
    if (preparingContract || !currentContract(context)) return
    const thread = context.lease || session.chats.find((item) => item.id === session.selected)
    const account = root.state.user.get()
    if (!thread || account?.id !== session.userId) {
      contractFeedback.textContent = 'Гэрээ бөглөхийн тулд харилцан яриагаа нээнэ үү.'
      return
    }
    const isOwner = thread.owner_id === session.userId
    const mayShowOtherName = sharedIdentity(thread)
    const otherName = mayShowOtherName ? thread.other_name : undefined
    const owner = contractTerms?.owner || (isOwner ? account.name : otherName)
    const tenant = contractTerms?.tenant || (isOwner ? otherName : account.name)
    preparingContract = true
    contractFeedback.textContent = 'Гэрээг бөглөж байна…'
    const buttons = [...contractDialog.querySelectorAll('hamtry-button')]
    for (const button of buttons) button.disabled = true
    try {
      await request('/api/v1/chats/' + encodeURIComponent(context.id) + '/contract-access')
      if (!currentContract(context)) return
      const saved =
        selection === exampleId
          ? await getExampleDocument(context.userId)
          : typeof selection === 'string'
            ? await getDocument(selection, context.userId)
            : null
      if (!currentContract(context)) return
      if (typeof selection === 'string' && !saved) throw new Error('Баримт бичиг олдсонгүй.')
      const file = saved ? new File([saved.buffer], saved.name) : selection
      const listing = listingPlace(thread.listing_id)
      const signatureMarkers = { owner: 'HAMTRY_OWNER_SIGNATURE', tenant: 'HAMTRY_TENANT_SIGNATURE' }
      const { blob, missing } = await fillContractDocx(file, {
        'owner.name': owner,
        'tenant.name': tenant,
        'listing.title': thread.listing_title,
        name: tenant,
        'owner.signature': signatureMarkers.owner,
        'tenant.signature': signatureMarkers.tenant,
        'listing.address': listing?.address || '',
        'rent.amount': String(contractTerms?.rent ?? listing?.price ?? ''),
        'deposit.amount': String(contractTerms?.deposit ?? listing?.depositAmount ?? ''),
        ...(contractTerms && {
          'lease.start_date': contractTerms['lease.start_date'],
          'lease.end_date': contractTerms['lease.end_date'],
          'lease.terms': contractTerms['lease.terms'],
        }),
      })
      const { docxToPrintHtml, contractPreviewHtml } = await import('../../../documents/services/document-pdf.js')
      let html = await docxToPrintHtml(await blob.arrayBuffer(), {}, { signatureSlots: true })
      for (const [role, marker] of Object.entries(signatureMarkers)) {
        html = html.replace(
          new RegExp(`${marker}(?:_W(\\d{2,3}))?`, 'g'),
          (_, width = '220') => {
            const saved = contractTerms?.signatures?.[role]
            // saved нь серверт шалгагдсан PNG data URL тул attribute-д шууд орно.
            return saved && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(saved)
              ? `<img data-signature-role="${role}" data-signature-width="${width}" width="${width}" alt="Гарын үсэг" src="${saved}">`
              : `<span data-signature-role="${role}" data-signature-width="${width}">____________________</span>`
          },
        )
      }
      const currentThread = context.lease || session.chats.find((item) => item.id === session.selected)
      if (!currentContract(context) || !currentThread) return
      if (mayShowOtherName && !sharedIdentity(currentThread)) {
        contractFeedback.textContent = 'Харилцагчийн мэдээлэл өөрчлөгдсөн байна. Гэрээг дахин сонгоно уу.'
        return
      }
      contractPrint.disabled = true
      contractMissing.textContent = missing.length
        ? `Мэдээлэл дутуу ${missing.length} талбарыг undefined гэж харуулав.`
        : ''
      contractFrame.srcdoc = contractPreviewHtml(html, file.name)
      contractPicker.hidden = true
      contractPreview.hidden = false
    } catch (error) {
      if (currentContract(context)) contractFeedback.textContent = error.message
    } finally {
      preparingContract = false
      for (const button of buttons) if (button !== contractPrint) button.disabled = false
    }
  }
  listen(contractFrame, 'load', () => {
    if (!contractPreview.hidden && contractFrame.hasAttribute('srcdoc')) {
      contractPrint.disabled = false
      showContractActions()
      const primary = contractPrint.hidden ? contractDone : contractPrint
      primary.focus()
    }
  })
  // Хэлэлцээрийн гэрээнд хоёр тал гарын үсэг зурсны дараа л PDF татна; түүнээс өмнө "Болсон" гарна.
  const showContractActions = () => {
    const signatures = contractTerms?.signatures
    const ready = !contractTerms?.sign || Boolean(signatures?.owner && signatures?.tenant)
    contractPrint.hidden = !ready
    contractDone.hidden = ready
  }
  listen(contractDone, 'click', () => contractDialog.close())
  listen(contractPrint, 'click', async () => {
    const context = contractThread
    if (!currentContract(context) || contractPrint.disabled) return
    const preview = contractFrame.contentDocument
    contractPrint.disabled = true
    contractPrint.textContent = 'PDF бэлдэж байна…'
    try {
      const { renderContractPdf, downloadContractPdf } = await import('../../../documents/services/document-pdf.js')
      const pdf = await renderContractPdf(preview)
      if (!currentContract(context) || contractFrame.contentDocument !== preview) return
      downloadContractPdf(pdf, preview.title || 'Гэрээ')
      contractPrint.dispatchEvent(new Event('hamtry-contract-pdf-saved', { bubbles: true }))
    } catch (error) {
      if (currentContract(context)) contractMissing.textContent = error.message || 'PDF үүсгэж чадсангүй.'
    } finally {
      contractPrint.textContent = 'PDF хадгалах'
      if (currentContract(context)) contractPrint.disabled = false
    }
  })
  // Баримт бичгийн editor-т ижил нэртэй товч бий тул зөвхөн чатын гэрээний цонхоос хайна.
  listen(contractDialog.querySelector('[data-contract-sign]'), 'click', () => {
    clearSignature()
    signatureDialog.showModal()
  })
  listen(find('[data-contract-clear]'), 'click', clearSignature)
  for (const eventName of ['pointerdown', 'pointermove']) {
    listen(signatureCanvas, eventName, (event) => {
      const bounds = signatureCanvas.getBoundingClientRect()
      const x = ((event.clientX - bounds.left) * signatureCanvas.width) / bounds.width
      const y = ((event.clientY - bounds.top) * signatureCanvas.height) / bounds.height
      if (eventName === 'pointerdown') {
        signatureCanvas.setPointerCapture(event.pointerId)
        ink.beginPath()
        ink.moveTo(x, y)
        ink.lineWidth = 4
        ink.lineCap = 'round'
        ink.lineTo(x + 0.1, y)
        applySignature.disabled = false
      } else if (signatureCanvas.hasPointerCapture(event.pointerId)) ink.lineTo(x, y)
      else return
      ink.stroke()
    })
  }
  listen(applySignature, 'click', async () => {
    const context = contractThread
    if (!currentContract(context)) return
    const preview = contractFrame.contentDocument
    const thread = session.chats.find((item) => item.id === session.selected)
    const role = thread?.owner_id === session.userId ? 'owner' : 'tenant'
    const slot = preview?.querySelector(`[data-signature-role="${role}"]`)
    if (!slot) {
      signatureFeedback.textContent =
        'Таны гарын үсгийн хүрээ олдсонгүй. Гэрээний editor дээр өөрийн талын хүрээг оруулаад дахин нээнэ үү.'
      signatureFeedback.hidden = false
      return
    }
    const signature = preview.createElement('img')
    signature.alt = `Гарын үсэг · ${root.state.user.get().name}`
    signature.style.maxWidth = '100%'
    signature.src = signatureCanvas.toDataURL('image/png')
    if (contractTerms?.sign) {
      // Хэлэлцээрийн гэрээнд зурсан гарын үсгийг хадгалж, нөгөө талд харагдуулна.
      applySignature.disabled = true
      try {
        await request(contractTerms.sign, { method: 'POST', body: { action: 'sign', signature: signature.src } })
      } catch (error) {
        signatureFeedback.textContent = error.message
        signatureFeedback.hidden = false
        return
      } finally {
        applySignature.disabled = false
      }
      if (!currentContract(context)) return
      contractTerms.signatures = { ...contractTerms.signatures, [role]: signature.src }
      showContractActions()
    }
    if (slot.tagName === 'IMG') {
      slot.src = signature.src
      slot.alt = signature.alt
      signatureDialog.close()
      return
    }
    signature.width = Number(slot.dataset.signatureWidth || 220)
    slot.replaceChildren(signature)
    signatureDialog.close()
  })
  listen(contractDialog, 'hamtry-dialog-close', () => {
    contractThread = undefined
    contractList.replaceChildren()
    contractPreview.hidden = true
    signatureDialog.close()
    contractPicker.hidden = false
    contractFrame.removeAttribute('srcdoc')
    contractPrint.disabled = true
  })
  listen(contractList, 'click', (event) => {
    const id = event.target.closest('[data-contract-id]')?.dataset.contractId
    if (id) void prepareContract(id)
  })
  listen(find('[data-contract-local]'), 'click', () => contractInput.click())
  listen(contractInput, 'change', () => {
    const file = contractInput.files[0]
    contractInput.value = ''
    if (file) void prepareContract(file)
  })
  return { contractDialog, showContracts, closeTools, isLeaseContract: () => Boolean(contractThread?.lease) }
}
