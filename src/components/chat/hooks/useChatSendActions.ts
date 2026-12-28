import { useCallback, useEffect, useRef, useState } from 'react'
import { ChatDetails, DialogItem, MessageEntityItem, MessageItem, SendMediaOptions, StickerItem } from '../../../types/telegram'
import { useI18n } from '../../../i18n'
import { partitionMediaIntoTelegramAlbums } from '../../../utils/telegramMediaGroupEngine'
import { classifyDroppedFile } from '../chatDateHelpers'
import { StagedAttachment } from '../chatTypes'

interface UseChatSendActionsParams {
  chat: DialogItem | null
  chatDetails: ChatDetails | null
  inputText: string
  setInputText: React.Dispatch<React.SetStateAction<string>>
  pendingCustomEmojis: Array<{ id: string; documentId: string; emoticon: string; offset?: number; length?: number }>
  setPendingCustomEmojis: React.Dispatch<React.SetStateAction<Array<{ id: string; documentId: string; emoticon: string; offset?: number; length?: number }>>>
  replyMessage: MessageItem | null
  setReplyMessage: React.Dispatch<React.SetStateAction<MessageItem | null>>
  editingMessage: MessageItem | null
  setEditingMessage: React.Dispatch<React.SetStateAction<MessageItem | null>>
  activeTopicId: number | null
  isMonoforumChat: boolean
  activeMonoforumPeerId: string | null
  isRecordingVoice: boolean
  slowModeSecondsLeft: number
  setSlowModeSecondsLeft: React.Dispatch<React.SetStateAction<number>>
  canSendMedia: boolean
  canSendStickers: boolean
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  fileInputRef: React.RefObject<HTMLInputElement | null>
  imageInputRef: React.RefObject<HTMLInputElement | null>
  audioInputRef: React.RefObject<HTMLInputElement | null>
  markDraftCleared: () => void
  setUploadProgress: React.Dispatch<React.SetStateAction<{ isUploading: boolean; percent: number; fileName?: string }>>
  setIsStickerDrawerOpen: React.Dispatch<React.SetStateAction<boolean>>
  setIsAttachMenuOpen: React.Dispatch<React.SetStateAction<boolean>>
  setIsSendMenuOpen: React.Dispatch<React.SetStateAction<boolean>>
  setDismissedComposerUrl: React.Dispatch<React.SetStateAction<string | null>>
  refreshScheduledMessages: () => void
  onSendMessage: (text: string, replyToMsgId?: number, options?: any) => void
  onSendMedia?: (filePath: string, options?: any) => Promise<void> | void
  onSendMediaGroup?: (items: any[], options?: SendMediaOptions) => Promise<any>
  onEditMessage?: (message: MessageItem, newText: string) => Promise<void> | void
  showToast: (msg: string, variant?: 'success' | 'error') => void
}

export function useChatSendActions(p: UseChatSendActionsParams) {
  const { t } = useI18n()
  const [stagedAttachments, setStagedAttachments] = useState<StagedAttachment[]>([])
  const [editingAttachment, setEditingAttachment] = useState<{ index: number; attachment: StagedAttachment } | null>(null)
  const [sendMediaModalState, setSendMediaModalState] = useState<{ items: StagedAttachment[]; initialCaption?: string } | null>(null)
  const dragDepthRef = useRef(0)
  const [isDraggingOver, setIsDraggingOver] = useState(false)
  const inputTextRef = useRef(p.inputText)
  inputTextRef.current = p.inputText
  const chatIdRef = useRef(p.chat?.id ?? null)
  chatIdRef.current = p.chat?.id ?? null
  const showToastRef = useRef(p.showToast)
  showToastRef.current = p.showToast

  useEffect(() => {
    const handleTauriDrag = (e: Event) => {
      const detail = (e as CustomEvent<{ type?: string; paths?: string[] }>).detail
      if (!detail?.type) return

      if (detail.type === 'enter') {
        if (!chatIdRef.current) return
        dragDepthRef.current = 1
        setIsDraggingOver(true)
        return
      }

      if (detail.type === 'leave') {
        dragDepthRef.current = 0
        setIsDraggingOver(false)
        return
      }

      if (detail.type === 'drop') {
        dragDepthRef.current = 0
        setIsDraggingOver(false)
        if (!chatIdRef.current) return
        const paths = Array.isArray(detail.paths)
          ? detail.paths.filter((raw): raw is string => typeof raw === 'string' && raw.trim().length > 0)
          : []
        if (!paths.length) return

        const next: StagedAttachment[] = paths.map((nativePath) => {
          const name = nativePath.split(/[\\/]/).pop() || nativePath
          return {
            path: nativePath,
            name,
            size: 0,
            type: classifyDroppedFile({ name, type: '' } as File),
          }
        })

        if (next.some((a) => a.type === 'media')) {
          setSendMediaModalState({ items: next, initialCaption: inputTextRef.current.trim() })
        } else {
          setStagedAttachments((prev) => [...prev, ...next])
          showToastRef.current(`Added ${next.length} file(s) to send tray`)
          setTimeout(() => p.textareaRef.current?.focus(), 50)
        }
      }
    }

    window.addEventListener('guidegram:tauri-drag', handleTauriDrag)
    return () => {
      window.removeEventListener('guidegram:tauri-drag', handleTauriDrag)
    }
  }, [p.textareaRef])

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    if (e.dataTransfer?.types?.includes('Files')) { dragDepthRef.current += 1; if (dragDepthRef.current === 1) setIsDraggingOver(true) }
  }
  const handleDragOver = (e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy' }
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation()
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1)
    if (dragDepthRef.current === 0) setIsDraggingOver(false)
  }

  const handleDrop = async (e: React.DragEvent, forceType?: 'media' | 'document') => {
    e.preventDefault(); e.stopPropagation(); dragDepthRef.current = 0; setIsDraggingOver(false)
    const droppedFiles = Array.from(e.dataTransfer.files)
    if (!droppedFiles.length) return
    const next: StagedAttachment[] = []
    for (const file of droppedFiles) {
      let filePath = ''
      try { filePath = window.guidegram?.getPathForFile?.(file) || '' } catch {}
      if (!filePath && (file as any).path) filePath = (file as any).path
      if (!filePath && window.guidegram?.getPathForFile) {
        await Promise.resolve()
        try { filePath = window.guidegram.getPathForFile(file) || '' } catch {}
      }
      if (!filePath && window.guidegram?.saveTempFile) {
        try { filePath = await window.guidegram.saveTempFile({ buffer: await file.arrayBuffer(), filename: file.name }) } catch {}
      }
      next.push({ path: filePath || file.name, name: file.name, size: file.size, type: forceType || classifyDroppedFile(file) })
    }
    if (next.some((a) => a.type === 'media')) setSendMediaModalState({ items: next, initialCaption: p.inputText.trim() })
    else {
      setStagedAttachments((prev) => [...prev, ...next])
      p.showToast(`Added ${next.length} file(s) to send tray`)
      setTimeout(() => p.textareaRef.current?.focus(), 50)
    }
  }

  const handlePaste = useCallback(async (e: React.ClipboardEvent<HTMLTextAreaElement> | ClipboardEvent) => {
    const cd = (e as any).clipboardData
    if (!cd) return
    const next: StagedAttachment[] = []
    const files: File[] = cd.files?.length ? Array.from(cd.files) : Array.from(cd.items || []).filter((i: any) => i.kind === 'file').map((i: any) => i.getAsFile()).filter(Boolean)
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      let filePath = ''
      try { filePath = window.guidegram?.getPathForFile?.(file) || '' } catch {}
      if (!filePath) filePath = (file as any).path || ''
      if (!filePath && window.guidegram?.saveTempFile) {
        try {
          const ext = file.type.split('/')[1] || 'png'
          filePath = await window.guidegram.saveTempFile({ buffer: await file.arrayBuffer(), filename: file.name || `Pasted_Image_${Date.now()}_${i + 1}.${ext}` })
        } catch {}
      }
      if (!filePath && file.type?.startsWith('image/')) filePath = URL.createObjectURL(file)
      if (filePath) next.push({ path: filePath, name: file.name || `Pasted_Image_${Date.now()}_${i + 1}.png`, size: file.size, type: classifyDroppedFile(file) })
    }
    if (!next.length) return
    e.preventDefault()
    if (next.some((a) => a.type === 'media')) {
      setSendMediaModalState((prev) => !prev ? { items: next.slice(0, 10), initialCaption: p.inputText.trim() } : { ...prev, items: [...prev.items, ...next.filter((it) => !prev.items.some((x) => x.path === it.path))].slice(0, 10) })
    } else {
      setStagedAttachments((prev) => [...prev, ...next])
      p.showToast(`Attached ${next.length} item(s) from clipboard!`)
    }
  }, [p.inputText])

  const handleSendFromPreviewModal = async (mediaItems: StagedAttachment[], options: { caption: string; compress: boolean; isSpoiler?: boolean; groupInAlbum?: boolean }) => {
    setSendMediaModalState(null)
    const replyId = p.replyMessage?.id ?? (p.activeTopicId !== null ? p.activeTopicId : undefined)
    p.setPendingCustomEmojis([]); p.setInputText(''); p.setReplyMessage(null); p.markDraftCleared()
    p.setUploadProgress({ isUploading: true, percent: 5, fileName: mediaItems[0]?.name })
    try {
      const chunks = partitionMediaIntoTelegramAlbums(mediaItems)
      let overallIndex = 0
      for (const chunk of chunks) {
        const canGroup = options.groupInAlbum !== false && chunk.isGroup && chunk.items.length >= 2
        if (canGroup && (p.onSendMediaGroup || window.guidegram?.sendMediaGroup)) {
          window.guidegram?.sendTyping?.(p.chat?.accountId || '', p.chat?.id || '', options.compress ? 'upload_photo' : 'upload_document').catch(() => {})
          p.setUploadProgress({ isUploading: true, percent: Math.round(((overallIndex + chunk.items.length) / mediaItems.length) * 100), fileName: `Album (${chunk.items.length} items)` })
          const albumItems = chunk.items.map((item, idx) => ({ filePath: item.path, caption: overallIndex === 0 && idx === 0 ? options.caption : undefined, forceDocument: !options.compress, isSpoiler: options.isSpoiler }))
          overallIndex += chunk.items.length
          const groupOptions: SendMediaOptions = { replyToMsgId: replyId, forceDocument: !options.compress, isSpoiler: options.isSpoiler }
          if (p.onSendMediaGroup) await p.onSendMediaGroup(albumItems, groupOptions)
          else if (p.chat?.accountId && p.chat?.id) await window.guidegram.sendMediaGroup(p.chat.accountId, p.chat.id, albumItems, groupOptions)
        } else {
          for (const item of chunk.items) {
            const fileCaption = overallIndex === 0 ? options.caption : undefined
            overallIndex++
            p.setUploadProgress({ isUploading: true, percent: Math.round((overallIndex / mediaItems.length) * 100), fileName: mediaItems.length > 1 ? `[${overallIndex}/${mediaItems.length}] ${item.name}` : item.name })
            window.guidegram?.sendTyping?.(p.chat?.accountId || '', p.chat?.id || '', options.compress ? 'upload_photo' : 'upload_document').catch(() => {})
            const monoforumPeerId = p.isMonoforumChat ? (p.activeMonoforumPeerId || p.replyMessage?.savedPeerId || undefined) : undefined
            const sendOptions: SendMediaOptions = { caption: fileCaption, replyToMsgId: replyId, monoforumPeerId, forceDocument: !options.compress, isSpoiler: options.isSpoiler, groupedId: chunk.isGroup ? chunk.groupedId : undefined }
            if (p.onSendMedia) await p.onSendMedia(item.path, sendOptions)
            else if (p.chat?.accountId && p.chat?.id) await window.guidegram?.sendMedia?.(p.chat.accountId, p.chat.id, item.path, sendOptions)
          }
        }
      }
      if (p.chatDetails?.slowModeSeconds && !p.chatDetails.isAdmin && !p.chatDetails.isCreator) p.setSlowModeSecondsLeft(p.chatDetails.slowModeSeconds)
    } catch (err: any) {
      p.showToast(`Failed to send attachment: ${err?.message || err}`)
    } finally { p.setUploadProgress({ isUploading: false, percent: 0 }) }
  }

  const handleSend = async (e?: React.FormEvent, options?: { silent?: boolean; scheduleDate?: number }) => {
    if (e) e.preventDefault()
    if (p.isRecordingVoice) return
    p.setIsSendMenuOpen(false)
    if (p.slowModeSecondsLeft > 0) return p.showToast(`Slow mode is active. Please wait ${p.slowModeSecondsLeft}s before sending.`)

    if (p.editingMessage) {
      const newText = p.inputText.trim()
      if (!newText && !p.editingMessage.mediaType && !p.editingMessage.mediaUrl) return
      try {
        await p.onEditMessage?.(p.editingMessage, newText)
        p.setEditingMessage(null); p.setInputText(''); p.setDismissedComposerUrl(null); p.markDraftCleared()
        p.showToast(p.editingMessage.mediaType || p.editingMessage.mediaUrl ? 'Caption updated' : 'Message edited')
      } catch (err: any) { p.showToast(`Failed to edit message: ${err?.message || err}`) }
      return
    }

    if (stagedAttachments.length > 0) {
      const itemsToSend = [...stagedAttachments], caption = p.inputText.trim()
      const replyId = p.replyMessage?.id ?? p.activeTopicId ?? undefined
      setStagedAttachments([]); p.setPendingCustomEmojis([]); p.setInputText(''); p.setReplyMessage(null); p.markDraftCleared()
      p.setUploadProgress({ isUploading: true, percent: 5, fileName: itemsToSend[0].name })
      try {
        for (let i = 0; i < itemsToSend.length; i++) {
          const item = itemsToSend[i]
          p.setUploadProgress({ isUploading: true, percent: Math.round((i / itemsToSend.length) * 100), fileName: itemsToSend.length > 1 ? `[${i + 1}/${itemsToSend.length}] ${item.name}` : item.name })
          window.guidegram?.sendTyping?.(p.chat?.accountId || '', p.chat?.id || '', item.type === 'media' ? 'upload_photo' : 'upload_document').catch(() => {})
          const monoforumPeerId = p.isMonoforumChat ? (p.activeMonoforumPeerId || p.replyMessage?.savedPeerId || undefined) : undefined
          const opts = { caption: i === 0 ? caption : undefined, replyToMsgId: replyId, monoforumPeerId, forceDocument: item.type === 'document', silent: options?.silent, scheduleDate: options?.scheduleDate }
          if (p.onSendMedia) await p.onSendMedia(item.path, opts)
          else if (p.chat?.accountId && p.chat?.id) await window.guidegram?.sendMedia?.(p.chat.accountId, p.chat.id, item.path, opts)
        }
        if (options?.silent) p.showToast('Attachment sent without sound')
        else if (options?.scheduleDate) { p.showToast('Attachment scheduled'); setTimeout(() => p.refreshScheduledMessages(), 500) }
        if (p.chatDetails?.slowModeSeconds && !p.chatDetails.isAdmin && !p.chatDetails.isCreator) p.setSlowModeSecondsLeft(p.chatDetails.slowModeSeconds)
      } catch (err: any) { p.showToast(`Failed to send attachment: ${err.message || err}`) }
      finally { p.setUploadProgress({ isUploading: false, percent: 0 }) }
      return
    }

    if (!p.inputText.trim()) return
    const monoforumPeerId = p.isMonoforumChat ? (p.activeMonoforumPeerId || p.replyMessage?.savedPeerId || undefined) : undefined
    if (p.isMonoforumChat && !monoforumPeerId) return p.showToast(t('monoforum.select_thread_placeholder'))
    const rawText = p.inputText
    const leadingTrim = rawText.length - rawText.trimStart().length
    const textToSend = rawText.trim(), targetReplyId = p.replyMessage?.id ?? (p.activeTopicId !== null ? p.activeTopicId : undefined)
    let finalOptions: any = monoforumPeerId ? { ...(options || {}), monoforumPeerId } : options
    if (p.pendingCustomEmojis.length > 0) {
      const entities: MessageEntityItem[] = []
      let fallbackPos = 0
      for (const ce of p.pendingCustomEmojis) {
        if (typeof ce.offset === 'number') {
          const adjOffset = ce.offset - leadingTrim
          const len = ce.length ?? ce.emoticon.length
          if (adjOffset >= 0 && adjOffset + len <= textToSend.length && textToSend.slice(adjOffset, adjOffset + len) === ce.emoticon) {
            entities.push({ type: 'custom_emoji', offset: adjOffset, length: len, documentId: ce.documentId })
          }
        } else {
          const idx = textToSend.indexOf(ce.emoticon, fallbackPos)
          if (idx !== -1) {
            entities.push({ type: 'custom_emoji', offset: idx, length: ce.emoticon.length, documentId: ce.documentId })
            fallbackPos = idx + ce.emoticon.length
          }
        }
      }
      if (entities.length > 0) {
        entities.sort((a, b) => a.offset - b.offset)
        finalOptions = { ...(finalOptions || {}), entities }
      }
    }
    p.onSendMessage(textToSend, targetReplyId, finalOptions)
    p.setPendingCustomEmojis([]); p.setInputText(''); p.setReplyMessage(null); p.setDismissedComposerUrl(null); p.markDraftCleared()
    if (options?.silent) p.showToast('Message sent without sound')
    else if (options?.scheduleDate) {
      p.showToast(`Message scheduled for ${new Date(options.scheduleDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`)
      setTimeout(() => p.refreshScheduledMessages(), 500)
    }
    if (p.chatDetails?.slowModeSeconds && !p.chatDetails.isAdmin && !p.chatDetails.isCreator) p.setSlowModeSecondsLeft(p.chatDetails.slowModeSeconds)
  }

  const sendStickerOrGif = async (item: StickerItem, kind: 'sticker' | 'gif') => {
    if (!p.chat?.accountId || !p.chat?.id) return
    if (kind === 'sticker' && !p.canSendStickers) return p.showToast('Sending stickers is not allowed in this group.')
    if (kind === 'gif' && !p.canSendMedia) return p.showToast('Sending media is not allowed in this group.')
    if (p.slowModeSecondsLeft > 0) return p.showToast(`Slow mode is active. Please wait ${p.slowModeSecondsLeft}s before sending.`)
    const fn = kind === 'sticker' ? window.guidegram?.sendSticker : window.guidegram?.sendSavedGif
    if (!fn) return
    try {
      const replyId = p.replyMessage?.id ?? (p.activeTopicId !== null ? p.activeTopicId : undefined)
      await fn(p.chat.accountId, p.chat.id, item.id, item.accessHash, item.fileReferenceHex, replyId)
      if (p.chatDetails?.slowModeSeconds && !p.chatDetails.isAdmin && !p.chatDetails.isCreator) p.setSlowModeSecondsLeft(p.chatDetails.slowModeSeconds)
      p.setIsStickerDrawerOpen(false); p.setReplyMessage(null); p.showToast(kind === 'sticker' ? 'Sticker sent!' : 'GIF sent!')
    } catch (err: any) { p.showToast(`Failed to send ${kind}: ${err.message || err}`) }
  }

  const handleInsertEmoji = (emoji: string, customEmojiDocId?: string) => {
    const el = p.textareaRef.current
    const prevText = p.inputText
    const start = el ? (el.selectionStart ?? prevText.length) : prevText.length
    const end = el ? (el.selectionEnd ?? prevText.length) : prevText.length
    const nextText = prevText.slice(0, start) + emoji + prevText.slice(end)
    const delta = emoji.length - (end - start)
    p.setInputText(nextText)
    p.setPendingCustomEmojis((prev) => {
      const updated = prev.flatMap((ce) => {
        if (typeof ce.offset !== 'number') return [ce]
        const len = ce.length ?? ce.emoticon.length
        const ceEnd = ce.offset + len
        if (ceEnd <= start) return [ce]
        if (ce.offset >= end) return [{ ...ce, offset: ce.offset + delta }]
        return []
      })
      if (customEmojiDocId) {
        updated.push({
          id: `${Date.now()}_${Math.random()}`,
          documentId: customEmojiDocId,
          emoticon: emoji,
          offset: start,
          length: emoji.length,
        })
      }
      return updated
    })
    if (el) setTimeout(() => { el.focus(); el.setSelectionRange(start + emoji.length, start + emoji.length) }, 10)
  }

  const handleSendAsFile = async () => {
    if (!p.inputText.trim()) return
    const replyId = p.replyMessage?.id ?? p.activeTopicId ?? undefined
    try {
      p.showToast('Creating text document...')
      const tempPath = await window.guidegram?.saveTempFile?.({ buffer: new TextEncoder().encode(p.inputText).buffer, filename: `message_${Date.now()}.txt` })
      if (!tempPath) return p.showToast('Failed to create temporary file')
      const monoforumPeerId = p.isMonoforumChat ? (p.activeMonoforumPeerId || p.replyMessage?.savedPeerId || undefined) : undefined
      const opts = { caption: 'Sent as text file', replyToMsgId: replyId, monoforumPeerId, forceDocument: true }
      if (p.onSendMedia) await p.onSendMedia(tempPath, opts)
      else if (p.chat?.accountId && p.chat?.id) await window.guidegram?.sendMedia?.(p.chat.accountId, p.chat.id, tempPath, opts)
      p.setInputText(''); p.setReplyMessage(null); p.showToast('Text sent as file')
    } catch (err: any) { p.showToast(`Error sending as file: ${err.message || err}`) }
  }

  const handleSendSplit = async () => {
    if (!p.inputText.trim()) return
    const text = p.inputText, replyId = p.replyMessage?.id, chunks: string[] = []
    for (let i = 0; i < text.length; i += 4000) chunks.push(text.slice(i, i + 4000))
    p.setInputText(''); p.setReplyMessage(null)
    p.showToast(`Sending ${chunks.length} message parts...`)
    for (let c = 0; c < chunks.length; c++) await p.onSendMessage(chunks[c], c === 0 ? replyId : undefined)
  }

  return {
    stagedAttachments, setStagedAttachments, editingAttachment, setEditingAttachment,
    sendMediaModalState, setSendMediaModalState, isDraggingOver,
    handleDragEnter, handleDragOver, handleDragLeave, handleDrop, handlePaste,
    handleSendFromPreviewModal, handleSend,
    handleSendSticker: (s: StickerItem) => sendStickerOrGif(s, 'sticker'),
    handleSendGif: (g: StickerItem) => sendStickerOrGif(g, 'gif'),
    handleInsertEmoji, handleSendAsFile, handleSendSplit,
    handleRemoveStagedAttachment: (idx: number) => setStagedAttachments((prev) => prev.filter((_, i) => i !== idx)),
    handleSaveEditedImage: (editedPath: string, newName: string) => {
      if (!editingAttachment) return
      setStagedAttachments((prev) => prev.map((att, i) => (i === editingAttachment.index ? { ...att, path: editedPath, name: newName } : att)))
      setEditingAttachment(null); p.showToast('Photo edited and updated')
    },
  }
}
