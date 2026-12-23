import React from 'react'
import { ExternalLink } from 'lucide-react'
import { DialogItem, MessageItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { getBotButtonStyleClass } from '../../utils/botButtonStyles'
import { copyTextToClipboard } from '../../utils/clipboard'
import { isRTL } from '../../utils/textUtils'
import { FlagText } from '../common/FlagText'
import { CustomEmojiView } from './CustomEmojiView'

interface InlineKeyboardMarkupProps {
  msg: MessageItem
  chat: DialogItem
  callingBotBtnId: string | null
  setCallingBotBtnId: (id: string | null) => void
  copyCallbackData: boolean
  setInputText: (val: string) => void
  onLaunchMiniApp: (url?: string, title?: string) => void
  onSafeOpenUrl: (url: string) => void
  onOpenGameScore: (msgId: number, title: string) => void
  onShowToast: (msg: string) => void
}

export const InlineKeyboardMarkup: React.FC<InlineKeyboardMarkupProps> = ({
  msg, chat, callingBotBtnId, setCallingBotBtnId, copyCallbackData,
  setInputText, onLaunchMiniApp, onSafeOpenUrl, onOpenGameScore, onShowToast,
}) => {
  const { t } = useI18n()
  if (!msg.replyMarkup || msg.replyMarkup._ === 'replyKeyboardMarkup' || !msg.replyMarkup.rows?.length) return null

  return (
    <div className="mt-1.5 w-full space-y-1.5">
      {msg.replyMarkup.rows.map((row, rIdx) => (
        <div key={rIdx} className="grid gap-1.5 w-full" style={{ gridTemplateColumns: `repeat(${Math.max(1, row.length)}, minmax(0, 1fr))` }}>
          {row.map((btn, bIdx) => {
            const btnId = `${msg.id}_${rIdx}_${bIdx}`
            const isCalling = callingBotBtnId === btnId
            const styleClass = getBotButtonStyleClass(btn.style, 'inline')
            return (
              <button
                key={bIdx} dir={isRTL(btn.text) ? 'rtl' : 'ltr'} type="button" disabled={isCalling}
                onClick={async (e) => {
                  e.stopPropagation()
                  if (btn.url) {
                    if (btn.webAppUrl || (btn as any).isMiniApp || btn.url.includes('#tgWebAppData') || btn.url.includes('tgWebApp')) {
                      onLaunchMiniApp(btn.webAppUrl || btn.url, btn.text); return
                    }
                    onSafeOpenUrl(btn.url); return
                  }
                  if (btn.type === 'switch_inline' || btn.switchInlineQuery !== undefined) {
                    const botHandle = chat?.username ? `@${chat.username}` : (msg.senderName ? `@${msg.senderName}` : '@bot')
                    const q = `${botHandle} ${btn.switchInlineQuery || ''}`.trim() + ' '
                    if (btn.switchInlineQueryCurrentChat) { setInputText(q); onShowToast(`Inline query: ${q}`) }
                    else { await copyTextToClipboard(q); onShowToast(`Copied inline query: ${q}`) }
                    return
                  }
                  if (btn.type === 'buy') { onShowToast(`Invoice Checkout: ${btn.text} (Telegram Payments & Star Invoices)`); return }
                  if (btn.type === 'game' || btn.type === 'callback_game' || (btn as any).isGame) { onOpenGameScore(msg.id, btn.text || 'Game'); return }
                  if (btn.type === 'copy' || (btn as any).copyText !== undefined) {
                    await copyTextToClipboard((btn as any).copyText || btn.text); onShowToast(t('common.copied') || 'Copied to clipboard'); return
                  }
                  setCallingBotBtnId(btnId)
                  try {
                    const res = await window.guidegram?.sendBotCallbackQuery?.(msg.accountId, msg.chatId, msg.id, btn.data || '', rIdx, bIdx)
                    if (res?.alert && res.message) alert(res.message)
                    else if (res?.message) onShowToast(res.message)
                    else if (res?.url) onSafeOpenUrl(res.url)
                  } catch (err: any) { onShowToast(t('bot.callback_error', { error: err?.message || 'Unknown' })) }
                  finally { setCallingBotBtnId(null) }
                }}
                onContextMenu={async (e) => {
                  if (btn.data && copyCallbackData) {
                    e.preventDefault(); e.stopPropagation()
                    await copyTextToClipboard(btn.data)
                    onShowToast(`Copied callback data: "${btn.data}"`)
                  }
                }}
                title={btn.data ? `Callback: ${btn.data} (Click to execute)` : btn.url ? `Open ${btn.url}` : undefined}
                className={`w-full min-w-0 min-h-[38px] px-3 py-2 rounded-xl text-xs font-semibold transition-all duration-200 active:scale-[0.97] border flex items-center justify-center gap-1.5 cursor-pointer select-none ${styleClass}`}
              >
                {isCalling && <div className="w-3.5 h-3.5 border-2 border-primary-400 border-t-transparent rounded-full animate-spin shrink-0" />}
                {btn.iconCustomEmojiId && <CustomEmojiView accountId={msg.accountId || chat?.accountId || ''} documentId={btn.iconCustomEmojiId} className="w-4 h-4 inline-block align-middle shrink-0" />}
                <span className="truncate"><FlagText text={btn.text} /></span>
                {btn.url && <ExternalLink className="w-3 h-3 text-gray-300 shrink-0" />}
                {btn.data && copyCallbackData && <span className="text-[9px] px-1 py-0.2 bg-black/40 rounded text-accent-cyan font-mono shrink-0">DATA</span>}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
