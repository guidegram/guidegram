import { useCallback, useEffect, useRef, useState } from 'react'
import { ChatDetails, DialogItem, MessageEntityItem, MessageItem, SendMediaOptions, StickerItem } from '../../../types/telegram'
import { useI18n } from '../../../i18n'
import { partitionMediaIntoTelegramAlbums } from '../../../utils/telegramMediaGroupEngine'
import { classifyDroppedFile } from '../chatDateHelpers'
import { StagedAttachment } from '../chatTypes'

export interface ParsedComposerBlockquotes {
  cleanText: string
  entities: MessageEntityItem[]
  remapOffset: (rawOffset: number) => number
}

/**
 * Converts Markdown blockquote syntax (`>` and `**>` / `||`) in composer input
 * into clean message text + Telegram `blockquote` / `expandable_blockquote` entities.
 * Respects fenced ``` code blocks and preserves exact UTF-16 offset mapping.
 */
export function parseComposerMarkdownBlockquotes(rawText: string): ParsedComposerBlockquotes {
  if (!rawText || (!rawText.includes('>') && !rawText.includes('**>'))) {
    return {
      cleanText: rawText,
      entities: [],
      remapOffset: (n: number) => n,
    }
  }

  const lines = rawText.split('\n')
  const outLines: string[] = []
  const entities: MessageEntityItem[] = []
  const lineRemaps: Array<{ rawStart: number; rawEnd: number; cleanStart: number; stripPrefix: number; cleanLen: number }> = []

  let rawCursor = 0
  let cleanCursor = 0
  let inFence = false
  let activeQuote: { type: 'blockquote' | 'expandable_blockquote'; start: number; end: number; lines: number } | null = null

  const flushQuote = () => {
    if (!activeQuote) return
    const length = activeQuote.end - activeQuote.start
    if (length > 0) {
      entities.push({
        type: activeQuote.type,
        offset: activeQuote.start,
        length,
      })
    }
    activeQuote = null
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const rawStart = rawCursor
    const rawEnd = rawStart + line.length
    const trimmedStart = line.trimStart()

    if (trimmedStart.startsWith('```')) {
      flushQuote()
      inFence = !inFence
      outLines.push(line)
      lineRemaps.push({ rawStart, rawEnd, cleanStart: cleanCursor, stripPrefix: 0, cleanLen: line.length })
      cleanCursor += line.length + (i < lines.length - 1 ? 1 : 0)
      rawCursor = rawEnd + 1
      continue
    }

    if (!inFence) {
      const expMatch = line.match(/^(\s*\*\*>\s?)(.*)$/)
      const qMatch = !expMatch ? line.match(/^(\s*>\s?)(.*)$/) : null

      if (expMatch || qMatch) {
        const prefix = (expMatch ? expMatch[1] : qMatch![1])
        let body = expMatch ? expMatch[2] : qMatch![2]
        const isExpStart = Boolean(expMatch)
        const nextLine = i + 1 < lines.length ? lines[i + 1] : ''
        const nextContinuesQuote = /^\s*(?:\*\*)?>/.test(nextLine)

        if (isExpStart && activeQuote && activeQuote.type === 'blockquote') {
          flushQuote()
        }
        if (!activeQuote) {
          activeQuote = {
            type: isExpStart ? 'expandable_blockquote' : 'blockquote',
            start: cleanCursor,
            end: cleanCursor,
            lines: 0,
          }
        } else if (isExpStart) {
          activeQuote.type = 'expandable_blockquote'
        }

        if (activeQuote.type === 'expandable_blockquote' && !nextContinuesQuote && body.endsWith('||')) {
          body = body.slice(0, -2)
        }

        outLines.push(body)
        lineRemaps.push({
          rawStart,
          rawEnd,
          cleanStart: cleanCursor,
          stripPrefix: prefix.length,
          cleanLen: body.length,
        })
        activeQuote.end = cleanCursor + body.length
        activeQuote.lines += 1
        cleanCursor += body.length + (i < lines.length - 1 ? 1 : 0)
        rawCursor = rawEnd + 1
        continue
      }
    }

    flushQuote()
    outLines.push(line)
    lineRemaps.push({ rawStart, rawEnd, cleanStart: cleanCursor, stripPrefix: 0, cleanLen: line.length })
    cleanCursor += line.length + (i < lines.length - 1 ? 1 : 0)
    rawCursor = rawEnd + 1
  }

  flushQuote()

  const cleanText = outLines.join('\n')
  const remapOffset = (rawOffset: number): number => {
    for (const seg of lineRemaps) {
      if (rawOffset <= seg.rawEnd) {
        const rel = Math.max(0, rawOffset - seg.rawStart - seg.stripPrefix)
        return seg.cleanStart + Math.min(rel, seg.cleanLen)
      }
    }
    return cleanText.length
  }

  return { cleanText, entities, remapOffset }
}

function toRawTlEntities(entities: MessageEntityItem[]): Array<Record<string, unknown>> {
  return entities
    .filter((e) => e.length > 0)
    .map((e) => {
      if (e.type === 'blockquote' || e.type === 'expandable_blockquote') {
        return {
          _: 'messageEntityBlockquote',
          collapsed: e.type === 'expandable_blockquote',
          offset: e.offset,
          length: e.length,
        }
      }
      if (e.type === 'custom_emoji' && e.documentId) {
        return {
          _: 'messageEntityCustomEmoji',
          offset: e.offset,
          length: e.length,
          documentId: e.documentId,
        }
      }
      return {
        _: `messageEntity${e.type.charAt(0).toUpperCase()}${e.type.slice(1)}`,
        offset: e.offset,
        length: e.length,
      }
    })
}

export const EDIT_GIF_STAGED_EVENT = 'guidegram:edit-gif-staged'
const stagedEditGifByMessageKey = new Map<string, StickerItem | null>()

export function getStagedEditGif(accountId?: string, chatId?: string, messageId?: number): StickerItem | null {
  if (!accountId || !chatId || !messageId) return null
  return stagedEditGifByMessageKey.get(`${accountId}:${chatId}:${messageId}`) || null
}

export function setStagedEditGif(accountId: string, chatId: string, messageId: number, gif: StickerItem | null): void {
  const key = `${accountId}:${chatId}:${messageId}`
  if (gif) stagedEditGifByMessageKey.set(key, gif)
  else stagedEditGifByMessageKey.delete(key)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EDIT_GIF_STAGED_EVENT, { detail: { key, gif } }))
  }
}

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
  const [editingReplacementGif, setEditingReplacementGif] = useState<StickerItem | null>(null)
  const dragDepthRef = useRef(0)

  useEffect(() => {
    if (!p.editingMessage) {
      setEditingReplacementGif(null)
      return
    }
    const accId = p.chat?.accountId || p.editingMessage.accountId
    const cId = p.chat?.id || p.editingMessage.chatId
    const mId = p.editingMessage.id
    const sync = () => setEditingReplacementGif(getStagedEditGif(accId, cId, mId))
    sync()
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ key?: string; gif?: StickerItem | null }>).detail
      if (detail?.key === `${accId}:${cId}:${mId}`) {
        setEditingReplacementGif(detail.gif || null)
      }
    }
    window.addEventListener(EDIT_GIF_STAGED_EVENT, handler)
    return () => {
      window.removeEventListener(EDIT_GIF_STAGED_EVENT, handler)
      stagedEditGifByMessageKey.delete(`${accId}:${cId}:${mId}`)
    }
  }, [p.editingMessage?.id, p.chat?.accountId, p.chat?.id])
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
      const rawEditText = p.inputText.trim()
      const parsedEdit = parseComposerMarkdownBlockquotes(rawEditText)
      const cleanEditText = parsedEdit.entities.length > 0 ? parsedEdit.cleanText : rawEditText
      const activeEditGif =
        editingReplacementGif ||
        getStagedEditGif(p.chat?.accountId || p.editingMessage.accountId, p.chat?.id || p.editingMessage.chatId, p.editingMessage.id)

      if (!cleanEditText && !p.editingMessage.mediaType && !p.editingMessage.mediaUrl && !activeEditGif) return

      try {
        const accId = p.chat?.accountId || p.editingMessage.accountId
        const chatId = p.chat?.id || p.editingMessage.chatId
        if ((activeEditGif || parsedEdit.entities.length > 0) && accId && window.guidegram?.invokeMtprotoRpc) {
          const rpcParams: Record<string, unknown> = {
            peer: chatId,
            id: p.editingMessage.id,
            message: cleanEditText,
          }
          if (parsedEdit.entities.length > 0) {
            rpcParams.entities = toRawTlEntities(parsedEdit.entities)
          }
          if (activeEditGif) {
            rpcParams.media = {
              _: 'inputMediaDocument',
              id: {
                _: 'inputDocument',
                id: activeEditGif.id,
                accessHash: activeEditGif.accessHash,
                fileReference: activeEditGif.fileReferenceHex || '',
              },
            }
          }
          await window.guidegram.invokeMtprotoRpc(accId, 'messages.editMessage', rpcParams)
        } else {
          await p.onEditMessage?.(p.editingMessage, cleanEditText)
        }
        if (accId) setStagedEditGif(accId, chatId, p.editingMessage.id, null)
        setEditingReplacementGif(null)
        p.setEditingMessage(null); p.setInputText(''); p.setDismissedComposerUrl(null); p.markDraftCleared()
        p.showToast(
          activeEditGif
            ? 'Media replaced with saved GIF'
            : p.editingMessage.mediaType || p.editingMessage.mediaUrl
            ? 'Caption updated'
            : 'Message edited'
        )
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
    const trimmedRawText = rawText.trim()
    const parsedQuotes = parseComposerMarkdownBlockquotes(trimmedRawText)
    const textToSend = parsedQuotes.entities.length > 0 && parsedQuotes.cleanText.trim().length > 0
      ? parsedQuotes.cleanText
      : trimmedRawText
    const targetReplyId = p.replyMessage?.id ?? (p.activeTopicId !== null ? p.activeTopicId : undefined)
    let finalOptions: any = monoforumPeerId ? { ...(options || {}), monoforumPeerId } : options
    const entities: MessageEntityItem[] = [...parsedQuotes.entities]
    if (p.pendingCustomEmojis.length > 0) {
      let fallbackPos = 0
      for (const ce of p.pendingCustomEmojis) {
        if (typeof ce.offset === 'number') {
          const adjOffset = ce.offset - leadingTrim
          const finalOffset = parsedQuotes.entities.length > 0 ? parsedQuotes.remapOffset(adjOffset) : adjOffset
          const len = ce.length ?? ce.emoticon.length
          if (finalOffset >= 0 && finalOffset + len <= textToSend.length && textToSend.slice(finalOffset, finalOffset + len) === ce.emoticon) {
            entities.push({ type: 'custom_emoji', offset: finalOffset, length: len, documentId: ce.documentId })
          }
        } else {
          const idx = textToSend.indexOf(ce.emoticon, fallbackPos)
          if (idx !== -1) {
            entities.push({ type: 'custom_emoji', offset: idx, length: ce.emoticon.length, documentId: ce.documentId })
            fallbackPos = idx + ce.emoticon.length
          }
        }
      }
    }
    if (entities.length > 0) {
      entities.sort((a, b) => a.offset - b.offset)
      finalOptions = { ...(finalOptions || {}), entities }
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
    if (kind === 'gif' && p.editingMessage) {
      if (!p.canSendMedia) return p.showToast('Sending media is not allowed in this group.')
      setEditingReplacementGif(item)
      setStagedEditGif(p.chat.accountId, p.chat.id, p.editingMessage.id, item)
      p.setIsStickerDrawerOpen(false)
      p.showToast('Saved GIF staged to replace media — click Save to apply')
      return
    }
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
    sendMediaModalState, setSendMediaModalState, editingReplacementGif, setEditingReplacementGif,
    isDraggingOver,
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
