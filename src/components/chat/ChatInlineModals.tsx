import React from 'react'
import { AlertTriangle, ChevronRight, Copy, History, Pin, PinOff, Search, Trash2, X } from 'lucide-react'
import { ChatDetails, DialogItem, MessageItem } from '../../types/telegram'
import { copyTextToClipboard } from '../../utils/clipboard'
import { safeOpenExternalUrl } from '../../utils/telegramLink'
import { ThanosDisintegrationOverlay } from '../effects/ThanosDisintegrationOverlay'
import { formatMessageTime } from './chatDateHelpers'

interface ChatInlineModalsProps {
  chat: DialogItem
  chatDetails: ChatDetails | null
  setChatDetails: React.Dispatch<React.SetStateAction<ChatDetails | null>>
  isFa: boolean
  showSeconds: boolean
  pendingExternalUrl: string | null
  setPendingExternalUrl: (u: string | null) => void
  isPinnedDrawerOpen: boolean
  setIsPinnedDrawerOpen: (v: boolean) => void
  pinnedSearchQuery: string
  setPinnedSearchQuery: (v: string) => void
  canPinMessage: boolean
  onScrollToReply: (msgId: number) => void
  viewingEditHistoryMsg: MessageItem | null
  setViewingEditHistoryMsg: (m: MessageItem | null) => void
  thanosTarget: { id: number; rect: DOMRect } | null
  setThanosTarget: (v: { id: number; rect: DOMRect } | null) => void
  isPurgeModalOpen: boolean
  setIsPurgeModalOpen: (v: boolean) => void
  isPurgingChat: boolean
  localDeletedCount: number
  onExecutePurge: () => Promise<void>
  onShowToast: (msg: string) => void
}

export const ChatInlineModals: React.FC<ChatInlineModalsProps> = (p) => {
  const pinnedList = p.chatDetails?.pinnedMessages || (p.chatDetails?.pinnedMessage ? [p.chatDetails.pinnedMessage] : [])
  const filteredPinned = p.pinnedSearchQuery.trim()
    ? pinnedList.filter((x) => (x.text || '').toLowerCase().includes(p.pinnedSearchQuery.toLowerCase()))
    : pinnedList

  return (
    <>
      {p.pendingExternalUrl && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-modal w-full max-w-sm rounded-3xl p-5 shadow-2xl border border-white/10 flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-300 flex items-center justify-center border border-amber-500/20 shrink-0"><AlertTriangle className="w-5 h-5" /></div>
              <div><h3 className="text-sm font-bold text-white">Open External Link?</h3><p className="text-[11px] text-gray-400">Telegram Desktop security check</p></div>
            </div>
            <div className="p-2.5 rounded-xl bg-dark-800 border border-white/5 font-mono text-xs text-accent-cyan break-all max-h-24 overflow-y-auto">{p.pendingExternalUrl}</div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button type="button" onClick={() => p.setPendingExternalUrl(null)} className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-gray-400 hover:text-white hover:bg-white/5 cursor-pointer">Cancel</button>
              <button type="button" onClick={() => { const u = p.pendingExternalUrl; p.setPendingExternalUrl(null); if (u) safeOpenExternalUrl(u) }} className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-primary-600 hover:bg-primary-500 text-white shadow-glow cursor-pointer">Open Link</button>
            </div>
          </div>
        </div>
      )}

      {p.isPinnedDrawerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150 select-none">
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md bg-dark-850 border border-white/10 rounded-3xl shadow-2xl p-5 flex flex-col gap-4 max-h-[80vh]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2"><div className="w-8 h-8 rounded-xl bg-accent-cyan/20 text-accent-cyan flex items-center justify-center"><Pin className="w-4 h-4" /></div><div><h3 className="text-sm font-bold text-white">Pinned Messages</h3><p className="text-[10px] text-gray-400">{p.chatDetails?.pinnedMessages?.length || 0} pinned in {p.chat?.title}</p></div></div>
              <button type="button" onClick={() => { p.setIsPinnedDrawerOpen(false); p.setPinnedSearchQuery('') }} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-dark-800 border border-white/5 focus-within:border-accent-cyan/50">
              <Search className="w-3.5 h-3.5 text-gray-400" />
              <input type="text" placeholder="Search in pinned messages..." value={p.pinnedSearchQuery} onChange={(e) => p.setPinnedSearchQuery(e.target.value)} className="flex-1 bg-transparent text-xs text-white placeholder-gray-500 focus:outline-none" />
              {p.pinnedSearchQuery && <button type="button" onClick={() => p.setPinnedSearchQuery('')} className="p-0.5 text-gray-400 hover:text-white"><X className="w-3 h-3" /></button>}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pr-1">
              {filteredPinned.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-500">{p.pinnedSearchQuery ? 'No matching pinned messages' : 'No pinned messages found'}</div>
              ) : filteredPinned.map((pm) => (
                <div key={pm.id} onClick={() => { p.setIsPinnedDrawerOpen(false); p.onScrollToReply(pm.id) }} className="p-3 rounded-2xl bg-dark-800 hover:bg-dark-750 border border-white/5 hover:border-accent-cyan/30 cursor-pointer group flex flex-col gap-1 text-left">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-accent-cyan">{pm.senderName ? `${pm.senderName} • ` : ''}#{pm.id} {pm.date ? `• ${new Date(pm.date < 1e11 ? pm.date * 1000 : pm.date).toLocaleDateString()}` : ''}</span>
                    <div className="flex items-center gap-1.5">
                      {p.canPinMessage && (
                        <button type="button" title="Unpin message" onClick={async (e) => {
                          e.stopPropagation()
                          try {
                            await window.guidegram.unpinMessage(p.chat.accountId, p.chat.id, pm.id)
                            const d = await window.guidegram.getChatDetails(p.chat.accountId, p.chat.id); if (d) p.setChatDetails(d)
                            p.onShowToast('Message unpinned')
                          } catch (err: any) { p.onShowToast(`Failed to unpin: ${err?.message || err}`) }
                        }} className="p-1 rounded-md text-gray-400 hover:text-accent-rose hover:bg-white/10"><PinOff className="w-3.5 h-3.5" /></button>
                      )}
                      <ChevronRight className="w-3.5 h-3.5 text-gray-500 group-hover:text-accent-cyan" />
                    </div>
                  </div>
                  <p className="text-xs text-gray-200 line-clamp-3 leading-relaxed break-words">{pm.text || `Message #${pm.id}`}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {p.viewingEditHistoryMsg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-in fade-in" onClick={() => p.setViewingEditHistoryMsg(null)}>
          <div className="w-full max-w-lg bg-dark-900 border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh] text-gray-100" onClick={(e) => e.stopPropagation()}>
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between bg-dark-800/80">
              <div className="flex items-center gap-2.5"><div className="p-2 rounded-xl bg-accent-cyan/15 border border-accent-cyan/30 text-accent-cyan"><History className="w-4 h-4" /></div><div><h3 className="text-sm font-bold text-white flex items-center gap-2"><span>Message Edit History</span><span className="font-mono text-xs px-2 py-0.5 rounded-full bg-black/30 border border-white/10 text-accent-cyan">#{p.viewingEditHistoryMsg.id}</span></h3><p className="text-[11px] text-gray-400">Chronological revision timeline ({(p.viewingEditHistoryMsg.editHistory?.length || 0) + 1} versions)</p></div></div>
              <button type="button" onClick={() => p.setViewingEditHistoryMsg(null)} className="p-1.5 rounded-lg hover:bg-white/10 text-gray-400 hover:text-white"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {p.viewingEditHistoryMsg.editHistory?.map((rev, idx) => (
                <div key={idx} className="p-3.5 rounded-xl bg-dark-800/60 border border-white/5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-gray-400 border-b border-white/5 pb-2">
                    <div className="flex items-center gap-2"><span className="px-2 py-0.5 rounded bg-white/5 font-semibold text-gray-300">{idx === 0 ? 'Original Version' : `Revision #${idx + 1}`}</span><span className="font-mono text-[10px]">{formatMessageTime(rev.date, p.showSeconds)}</span></div>
                    <button type="button" onClick={async () => { await copyTextToClipboard(rev.text); p.onShowToast('Copied revision text to clipboard') }} className="hover:text-accent-cyan p-1"><Copy className="w-3 h-3" /></button>
                  </div>
                  <div className="whitespace-pre-wrap break-words text-gray-200 leading-relaxed select-text">{rev.text || <span className="italic opacity-50">[Empty text]</span>}</div>
                </div>
              ))}
              <div className="p-3.5 rounded-xl bg-accent-cyan/10 border border-accent-cyan/30 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-accent-cyan border-b border-accent-cyan/20 pb-2">
                  <div className="flex items-center gap-2"><span className="px-2 py-0.5 rounded bg-accent-cyan/20 font-bold">Current Version</span><span className="font-mono text-[10px] text-gray-300">{formatMessageTime(p.viewingEditHistoryMsg.editDate || p.viewingEditHistoryMsg.date, p.showSeconds)}</span></div>
                  <button type="button" onClick={async () => { await copyTextToClipboard(p.viewingEditHistoryMsg!.text); p.onShowToast('Copied current text to clipboard') }} className="hover:text-accent-cyan p-1"><Copy className="w-3 h-3" /></button>
                </div>
                <div className="whitespace-pre-wrap break-words text-white leading-relaxed select-text font-medium">{p.viewingEditHistoryMsg.text || <span className="italic opacity-50">[Empty text]</span>}</div>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-white/10 bg-dark-800/80 flex justify-end"><button type="button" onClick={() => p.setViewingEditHistoryMsg(null)} className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white">Close</button></div>
          </div>
        </div>
      )}

      {p.thanosTarget && <ThanosDisintegrationOverlay targetRect={p.thanosTarget.rect} onComplete={() => p.setThanosTarget(null)} />}

      {p.isPurgeModalOpen && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 animate-in fade-in duration-150" role="dialog" aria-modal="true" onClick={() => !p.isPurgingChat && p.setIsPurgeModalOpen(false)}>
          <div className="w-full max-w-sm rounded-2xl bg-[#11151f]/95 border border-rose-500/25 shadow-2xl p-5 text-gray-100" dir={p.isFa ? 'rtl' : 'ltr'} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0 text-rose-400"><Trash2 className="w-5 h-5" /></div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-white">{p.isFa ? 'پاکسازی پیام‌های حذف‌شده' : 'Purge Deleted Messages'}</h3>
                <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{p.isFa ? `آیا از حذف کامل ${p.localDeletedCount} پیام دیلیت‌شده از حافظه محلی این چت اطمینان دارید؟ این عملیات قابل بازگشت نیست.` : `Permanently purge ${p.localDeletedCount} deleted message${p.localDeletedCount > 1 ? 's' : ''} from local memory of this chat? This cannot be undone.`}</p>
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button type="button" disabled={p.isPurgingChat} onClick={() => p.setIsPurgeModalOpen(false)} className="px-3.5 py-2 rounded-xl text-xs font-semibold text-gray-300 bg-white/5 hover:bg-white/10 border border-white/10 cursor-pointer disabled:opacity-50">{p.isFa ? 'انصراف' : 'Cancel'}</button>
              <button type="button" disabled={p.isPurgingChat} onClick={() => void p.onExecutePurge()} className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 shadow-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" /><span>{p.isPurgingChat ? (p.isFa ? 'در حال پاکسازی...' : 'Purging...') : (p.isFa ? `حذف (${p.localDeletedCount})` : `Purge (${p.localDeletedCount})`)}</span></button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
