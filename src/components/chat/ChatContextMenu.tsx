import React from 'react'
import { AnimatePresence } from 'motion/react'
import {
  Bookmark, CheckSquare, Copy, Download, ExternalLink, FileText, Folder, Forward, Hash, Maximize2, Pencil, Pin, Quote, Reply, Search, Sparkles, Trash2, User,
} from 'lucide-react'
import { DialogItem, MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { copyImageToClipboard, copyTextToClipboard } from '../../utils/clipboard'
import { SmartContextMenu } from '../SmartContextMenu'
import { ChatContextMenuState } from './chatTypes'

interface ChatContextMenuProps {
  contextMenu: ChatContextMenuState | null
  setContextMenu: (v: ChatContextMenuState | null) => void
  chat: DialogItem
  messages: MessageItem[]
  downloadedMedia: Record<string, string>
  isFa: boolean
  quickForwardToSaved: boolean
  alwaysDeleteBoth: boolean
  hasQuickForwardHandler: boolean
  hasDeleteHandler: boolean
  canPinMessage: boolean
  canDeleteMessage: (m: MessageItem) => boolean
  isMessageSelected: (id: number) => boolean
  isMessagePinned: (id: number) => boolean
  onOpenMediaViewer: (msg: MessageItem, url?: string) => void
  onRequestMediaDownload: (msg: MessageItem, thumbOnly?: boolean, force?: boolean) => Promise<string | null>
  onSaveMedia: (msg: MessageItem) => Promise<void>
  onSafeOpenUrl: (url: string) => void
  onReply: (msg: MessageItem) => void
  onToggleSelect: (msgId: number) => void
  onStartEdit: (msg: MessageItem) => void
  onTogglePin: (msg: MessageItem) => Promise<void>
  onQuoteSelection: (quoteText: string) => void
  onOpenUserProfile: (sid: string, sname?: string) => void
  onSearchFromUser: (sid?: string, sname?: string) => void
  onOpenDirectForward: (msg: MessageItem) => void
  onQuickForwardToSaved?: (msg: MessageItem) => Promise<boolean> | void
  onDeleteWithThanos: (msg: MessageItem) => Promise<boolean | void>
  onDeleteMessage?: (msg: MessageItem) => Promise<boolean> | void
  onMergeHistoricalMessages?: (msgs: MessageItem[]) => void
  onShowToast: (msg: string) => void
}

export const ChatContextMenu: React.FC<ChatContextMenuProps> = (p) => {
  const { t } = useI18n()
  const { contextMenu, setContextMenu, chat } = p

  const showInFolder = async (msg: MessageItem) => {
    setContextMenu(null)
    try {
      const accId = msg.accountId || chat?.accountId, chatId = msg.chatId || chat?.id
      if (!accId || !chatId) return
      p.onShowToast(t('chat.locating_file') || 'Locating file...')
      const res = await window.guidegram?.showMediaInFolder?.(accId, chatId, msg.id)
      p.onShowToast(res?.success ? (t('chat.opened_in_folder') || 'Opened folder in File Explorer') : (res?.error || t('chat.file_not_found') || 'File not found on disk'))
    } catch (err: any) { p.onShowToast(err?.message || 'Failed to reveal in folder') }
  }

  return (
    <AnimatePresence>
      {contextMenu && (
        <>
          <div className="fixed inset-0 z-40 bg-black/10 backdrop-blur-[0.5px]" onClick={() => setContextMenu(null)} onContextMenu={(e) => { e.preventDefault(); setContextMenu(null) }} />
          <SmartContextMenu x={contextMenu.x} y={contextMenu.y}>
            {(() => {
              const msg = contextMenu.message
              const isDoc = msg.mediaType === 'document', isAud = msg.mediaType === 'audio' || msg.mediaType === 'voice', isVid = msg.mediaType === 'video' || (msg.mediaType as string) === 'round'
              const isPhoto = !isDoc && !isAud && !isVid && Boolean(msg.mediaType === 'photo' || (msg.mediaType as string) === 'image' || (msg.mediaUrl && !msg.isSticker && msg.mediaType !== 'sticker'))
              const photoUrl = p.downloadedMedia[msg.id] || msg.mediaUrl
              const hasMedia = Boolean((msg.mediaType && (msg.mediaType as string) !== 'text' && !msg.isService) || msg.mediaFileName || msg.mediaUrl)

              if (isPhoto) {
                return (
                  <>
                    <button type="button" onClick={() => { setContextMenu(null); p.onOpenMediaViewer(msg, photoUrl) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/20 text-left cursor-pointer font-medium"><Maximize2 className="w-3.5 h-3.5 shrink-0" /><span>{t('chat.open_image') || 'Open Image'}</span></button>
                    <button type="button" onClick={async () => {
                      setContextMenu(null); let url = photoUrl
                      if (!url) { p.onShowToast(t('chat.preparing_save') || 'Preparing image...'); url = (await p.onRequestMediaDownload(msg, false, true)) || undefined }
                      if (url) p.onShowToast((await copyImageToClipboard(url)) ? (t('chat.image_copied') || 'Image copied to clipboard') : 'Failed to copy image to clipboard')
                    }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><Copy className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>{t('chat.copy_image') || 'Copy Image'}</span></button>
                    <button type="button" onClick={() => void showInFolder(msg)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><Folder className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>{t('chat.show_in_folder') || 'Show in Folder'}</span></button>
                    <button type="button" onClick={async () => { setContextMenu(null); await p.onSaveMedia(msg) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><Download className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>{t('chat.save_image_as') || 'Save Image As...'}</span></button>
                    <div className="h-px bg-white/10 my-1 -mx-1" />
                  </>
                )
              }
              if (hasMedia) {
                return (
                  <>
                    <button type="button" onClick={async () => {
                      setContextMenu(null)
                      try {
                        const res = await window.guidegram?.openMediaFile?.(msg.accountId || chat?.accountId, msg.chatId || chat?.id, msg.id)
                        if (!res?.success) p.onShowToast(res?.error || t('chat.file_open_error') || 'Failed to open file')
                      } catch (err: any) { p.onShowToast(err?.message || 'Failed to open file') }
                    }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><FileText className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>{t('chat.open_file') || 'Open File'}</span></button>
                    <button type="button" onClick={() => void showInFolder(msg)} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><Folder className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>{t('chat.show_in_folder') || 'Show in Folder'}</span></button>
                    <button type="button" onClick={async () => { setContextMenu(null); await p.onSaveMedia(msg) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><Download className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>{t('chat.save_file_as') || 'Save File As...'}</span></button>
                    {msg.mediaFileName && <button type="button" onClick={async () => { await copyTextToClipboard(msg.mediaFileName!); setContextMenu(null); p.onShowToast(t('chat.filename_copied') || `Copied: ${msg.mediaFileName}`) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><Copy className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>{t('chat.copy_filename') || 'Copy Filename'}</span></button>}
                    <div className="h-px bg-white/10 my-1 -mx-1" />
                  </>
                )
              }
              return null
            })()}

            {contextMenu.linkUrl && (
              <>
                <button type="button" onClick={() => { const u = contextMenu.linkUrl!; setContextMenu(null); p.onSafeOpenUrl(u) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/20 text-left cursor-pointer font-medium"><ExternalLink className="w-3.5 h-3.5 shrink-0" /><span className="truncate">{contextMenu.linkUrl.startsWith('https://t.me/') || contextMenu.linkUrl.startsWith('tg://') ? (t('chat.open_telegram_link') || 'Open in Telegram') : (t('chat.open_link') || 'Open Link')}</span></button>
                <button type="button" onClick={async () => { await copyTextToClipboard(contextMenu.linkUrl!); setContextMenu(null); p.onShowToast(t('chat.link_copied') || 'Link copied to clipboard') }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-100 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><Copy className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>{t('chat.copy_link') || 'Copy Link'}</span></button>
                <div className="h-px bg-white/10 my-1 -mx-1" />
              </>
            )}

            {(() => {
              const single = contextMenu.clickedCustomEmoji || (!contextMenu.selectedCustomEmojis?.length && contextMenu.messageCustomEmojis?.length === 1 ? contextMenu.messageCustomEmojis[0] : null)
              const batch = contextMenu.selectedCustomEmojis && contextMenu.selectedCustomEmojis.length > 1 ? contextMenu.selectedCustomEmojis : (contextMenu.messageCustomEmojis && contextMenu.messageCustomEmojis.length > 1 ? contextMenu.messageCustomEmojis : null)
              if (!single && !batch) return null
              return (
                <>
                  {single && (
                    <>
                      <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-accent-cyan/10 border border-accent-cyan/20 text-accent-cyan text-xs font-mono select-none"><Sparkles className="w-3.5 h-3.5 shrink-0" /><span className="font-sans font-bold text-sm leading-none">{single.emoji}</span><span className="text-gray-300 truncate text-[11px]">ID: {single.documentId}</span></div>
                      <button type="button" onClick={async () => { const s = `${single.emoji}:${single.documentId}`; await copyTextToClipboard(s); setContextMenu(null); p.onShowToast(`Copied: ${s}`) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/20 text-left cursor-pointer font-medium"><Copy className="w-3.5 h-3.5 shrink-0" /><span className="truncate">Copy Emoji ID ({single.emoji}:{single.documentId.length > 10 ? `${single.documentId.slice(0, 10)}…` : single.documentId})</span></button>
                      <button type="button" onClick={async () => { await copyTextToClipboard(single.documentId); setContextMenu(null); p.onShowToast(`Copied Emoji ID: ${single.documentId}`) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer font-medium"><Hash className="w-3.5 h-3.5 shrink-0 text-primary-400" /><span className="truncate">Copy Raw ID ({single.documentId})</span></button>
                    </>
                  )}
                  {batch && <button type="button" onClick={async () => { await copyTextToClipboard(batch.map((e) => `${e.emoji}:${e.documentId}`).join('\n')); setContextMenu(null); p.onShowToast(`Copied ${batch.length} Emoji IDs`) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-amber-300 hover:text-white hover:bg-amber-500/20 text-left cursor-pointer font-medium"><Copy className="w-3.5 h-3.5 shrink-0 text-amber-400" /><span className="truncate">{contextMenu.selectedCustomEmojis && contextMenu.selectedCustomEmojis.length > 1 ? `Copy Selected Emoji IDs (${batch.length})` : `Copy All Emoji IDs (${batch.length})`}</span></button>}
                  <div className="h-px bg-white/10 my-1 -mx-1" />
                </>
              )
            })()}

            <button type="button" onClick={() => { const m = contextMenu.message; setContextMenu(null); p.onReply(m) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-primary-300 hover:text-white hover:bg-primary-600/30 text-left cursor-pointer"><Reply className="w-3.5 h-3.5 shrink-0 text-primary-400" /><span>{t('app.reply') || 'Reply'}</span></button>
            <button type="button" onClick={() => { const m = contextMenu.message; setContextMenu(null); p.onToggleSelect(m.id) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><CheckSquare className="w-3.5 h-3.5 shrink-0 text-primary-400" /><span>{p.isMessageSelected(contextMenu.message.id) ? (t('chat.deselect') || 'Deselect') : (t('chat.select') || 'Select')}</span></button>

            {!contextMenu.message.isService && (contextMenu.message.isOutgoing || chat?.isSavedMessages || chat?.id === 'saved_messages') && (Boolean(contextMenu.message.text?.trim()) || Boolean(contextMenu.message.mediaType || contextMenu.message.mediaUrl)) && (
              <button type="button" onClick={() => { const m = contextMenu.message; setContextMenu(null); p.onStartEdit(m) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/15 text-left cursor-pointer"><Pencil className="w-3.5 h-3.5 shrink-0" /><span>{!contextMenu.message.text?.trim() && (contextMenu.message.mediaType || contextMenu.message.mediaUrl) ? (t('chat.add_caption') || 'Add Caption') : (t('chat.edit_message') || 'Edit Message')}</span></button>
            )}
            {p.canPinMessage && <button type="button" onClick={async () => { const m = contextMenu.message; setContextMenu(null); await p.onTogglePin(m) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Pin className="w-3.5 h-3.5 shrink-0 text-amber-400" /><span>{p.isMessagePinned(contextMenu.message.id) ? 'Unpin Message' : 'Pin Message'}</span></button>}
            {contextMenu.selectedText && <button type="button" onClick={() => { const q = `> ${contextMenu.selectedText}\n`; setContextMenu(null); p.onQuoteSelection(q) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-primary-300 hover:text-white hover:bg-primary-600/30 text-left cursor-pointer"><Quote className="w-3.5 h-3.5 shrink-0 text-primary-400" /><span>Quote Selection</span></button>}
            {contextMenu.selectedText && <button type="button" onClick={async () => { await copyTextToClipboard(contextMenu.selectedText!); setContextMenu(null); p.onShowToast('Copied selected text') }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Copy className="w-3.5 h-3.5 shrink-0 text-gray-400" /><span>Copy Selected Text</span></button>}
            {contextMenu.message.text && <button type="button" onClick={async () => { await copyTextToClipboard(contextMenu.message.text || ''); setContextMenu(null); p.onShowToast(`Copied message #${contextMenu.message.id} text`) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Copy className="w-3.5 h-3.5 shrink-0 text-gray-400" /><span>{t('chat.copy_message_text') || 'Copy Message Text'}</span></button>}

            <button type="button" onClick={async () => { const link = chat.username ? `https://t.me/${chat.username}/${contextMenu.message.id}` : `https://t.me/c/${chat.id.replace(/^-100/, '')}/${contextMenu.message.id}`; await copyTextToClipboard(link); setContextMenu(null); p.onShowToast(t('chat.message_link_copied') || 'Copied link to message') }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><ExternalLink className="w-3.5 h-3.5 shrink-0 text-gray-400" /><span>{t('chat.copy_message_link') || 'Copy Message Link'}</span></button>
            <button type="button" onClick={async () => { await copyTextToClipboard(contextMenu.message.id.toString()); setContextMenu(null); p.onShowToast(`Copied Message ID #${contextMenu.message.id}`) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Hash className="w-3.5 h-3.5 shrink-0 text-primary-400" /><span>Copy Message ID (#{contextMenu.message.id})</span></button>
            {contextMenu.message.senderId && <button type="button" onClick={async () => { await copyTextToClipboard(contextMenu.message.senderId!); setContextMenu(null); p.onShowToast(`Copied User ID: ${contextMenu.message.senderId}`) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><User className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>Copy User ID ({contextMenu.message.senderId})</span></button>}
            {chat.isGroup && contextMenu.message.senderId && <button type="button" onClick={() => { const sid = contextMenu.message.senderId!, sn = contextMenu.message.senderName; setContextMenu(null); p.onOpenUserProfile(sid, sn) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><User className="w-3.5 h-3.5 shrink-0 text-primary-400" /><span>View profile of {contextMenu.message.senderName || 'user'}</span></button>}
            {chat.isGroup && (contextMenu.message.senderId || contextMenu.message.senderName) && <button type="button" onClick={() => { const sid = contextMenu.message.senderId, sn = contextMenu.message.senderName; setContextMenu(null); p.onSearchFromUser(sid, sn) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-cyan hover:text-white hover:bg-accent-cyan/15 text-left cursor-pointer"><Search className="w-3.5 h-3.5 shrink-0" /><span>Search messages from {contextMenu.message.senderName || 'this user'}</span></button>}
            <button type="button" onClick={() => { const m = contextMenu.message; setContextMenu(null); p.onOpenDirectForward(m) }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Forward className="w-3.5 h-3.5 shrink-0 text-gray-400" /><span>Forward (Alt+F)</span></button>

            {p.quickForwardToSaved && p.hasQuickForwardHandler && p.onQuickForwardToSaved && !chat?.isSavedMessages && chat?.id !== 'saved_messages' && (
              <button type="button" onClick={async () => { const m = contextMenu.message; setContextMenu(null); const ok = await p.onQuickForwardToSaved!(m); p.onShowToast(ok !== false ? 'Saved to Saved Messages!' : 'Failed to save message') }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-gray-200 hover:text-white hover:bg-white/10 text-left cursor-pointer"><Bookmark className="w-3.5 h-3.5 shrink-0 text-accent-cyan" /><span>Save to Saved Messages</span></button>
            )}
            <div className="h-px bg-white/5 my-1" />

            {contextMenu.message.isDeletedLocally ? (
              <button type="button" onClick={async () => {
                const m = contextMenu.message; setContextMenu(null)
                if (chat?.accountId && chat?.id && window.guidegram?.purgeSingleAuditMessage) await window.guidegram.purgeSingleAuditMessage(chat.accountId, chat.id, m.id)
                if (p.onDeleteMessage) p.onDeleteMessage(m)
                else p.onMergeHistoricalMessages?.(p.messages.filter((x) => x.id !== m.id))
                p.onShowToast(p.isFa ? `پیام #${m.id} از حافظه محلی حذف شد` : `Removed message #${m.id} from local vault`)
              }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-rose hover:bg-accent-rose/15 text-left cursor-pointer"><Trash2 className="w-3.5 h-3.5 shrink-0" /><span>{p.isFa ? 'حذف از حافظه محلی' : 'Remove from Local Vault'}</span></button>
            ) : (
              p.hasDeleteHandler && p.canDeleteMessage(contextMenu.message) && (
                <button type="button" onClick={async () => {
                  const m = contextMenu.message; setContextMenu(null)
                  const isSaved = Boolean(chat?.isSavedMessages || chat?.id === 'saved_messages')
                  const confirmMsg = isSaved ? `Delete message #${m.id} from Saved Messages?` : p.alwaysDeleteBoth ? `Delete message #${m.id} for both sides?` : `Delete message #${m.id}?`
                  if (window.confirm(confirmMsg)) { const ok = await p.onDeleteWithThanos(m); p.onShowToast(ok !== false ? `Deleted message #${m.id}` : 'Failed to delete message') }
                }} className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-accent-rose hover:bg-accent-rose/15 text-left cursor-pointer"><Trash2 className="w-3.5 h-3.5 shrink-0" /><span>{chat?.isSavedMessages || chat?.id === 'saved_messages' ? 'Delete from Saved Messages' : p.alwaysDeleteBoth ? 'Delete for Everyone' : 'Delete Message'}</span></button>
              )
            )}
          </SmartContextMenu>
        </>
      )}
    </AnimatePresence>
  )
}
