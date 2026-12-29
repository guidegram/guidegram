import { useEffect, useMemo } from 'react'
import { ChatDetails, DialogItem, InlineBotResultsPayload, MessageItem } from '../../../types/telegram'

interface UseChatComposerEffectsParams {
  chat: DialogItem | null
  chatDetails: ChatDetails | null
  messages: MessageItem[]
  isBotAccount: boolean
  canSendMessages: boolean
  inputText: string
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  inlineBotState: { botUsername: string; query: string; payload: InlineBotResultsPayload | null; isLoading: boolean } | null
  setInlineBotState: React.Dispatch<React.SetStateAction<{ botUsername: string; query: string; payload: InlineBotResultsPayload | null; isLoading: boolean } | null>>
}

export function useChatComposerEffects({
  chat, chatDetails, messages, isBotAccount, canSendMessages, inputText, textareaRef, inlineBotState, setInlineBotState,
}: UseChatComposerEffectsParams) {
  useEffect(() => {
    if (chat?.id && canSendMessages) {
      const tm = setTimeout(() => {
        const activeListbox = document.activeElement?.closest?.('[role="listbox"]') as HTMLElement | null
        const keyboardNavUntil = Number(activeListbox?.dataset?.keyboardNavUntil || '0')
        if (activeListbox && keyboardNavUntil > Date.now()) return
        textareaRef.current?.focus()
      }, 60)
      return () => clearTimeout(tm)
    }
  }, [chat?.id, canSendMessages])

  useEffect(() => {
    if (!chat?.id || !canSendMessages) return
    const onKey = (e: KeyboardEvent) => {
      const ae = document.activeElement
      if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || (ae as HTMLElement).isContentEditable)) return
      if (e.ctrlKey || e.altKey || e.metaKey || e.key.length > 1) return
      textareaRef.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [chat?.id, canSendMessages])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 24), 160)}px`
    el.style.overflowY = el.scrollHeight > 160 ? 'auto' : 'hidden'
  }, [inputText])

  useEffect(() => {
    if (!inlineBotState?.botUsername || !chat) return
    const tm = setTimeout(async () => {
      try {
        const res: any = await window.guidegram?.getInlineBotResults?.(chat.accountId, inlineBotState.botUsername, inlineBotState.query, '', chat.id)
        if (res) {
          setInlineBotState((p) => p ? {
            ...p,
            payload: {
              queryId: String(res.queryId || res.query_id || ''),
              nextOffset: res.nextOffset || res.next_offset,
              switchPm: res.switchPm || res.switch_pm,
              switchWebview: res.switchWebview || res.switch_webview,
              results: res.results || [],
              gallery: Boolean(res.gallery),
            },
            isLoading: false,
          } : null)
        }
      } catch {
        setInlineBotState((p) => (p ? { ...p, isLoading: false } : null))
      }
    }, 250)
    return () => clearTimeout(tm)
  }, [inlineBotState?.botUsername, inlineBotState?.query, chat?.accountId, chat?.id])

  const activeReplyMarkup = useMemo(() => {
    if (!chat?.isBot && !chatDetails?.isBot && !isBotAccount) return null
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m.replyMarkup?._ === 'replyKeyboardHide') return null
      if ((isBotAccount ? Boolean(m.isOutgoing) : !m.isOutgoing) && m.replyMarkup && (m.replyMarkup._ === 'replyKeyboardMarkup' || (!m.replyMarkup._ && m.replyMarkup.rows.length > 0)) && m.replyMarkup.rows?.length) {
        return {
          rows: m.replyMarkup.rows,
          resize: m.replyMarkup.resize ?? true,
          resize_keyboard: m.replyMarkup.resize ?? true,
          single_use: m.replyMarkup.singleUse,
          one_time_keyboard: m.replyMarkup.singleUse,
          selective: m.replyMarkup.selective,
          persistent: m.replyMarkup.persistent,
          placeholder: m.replyMarkup.placeholder,
        }
      }
    }
    return null
  }, [messages, chat?.isBot, chatDetails?.isBot, isBotAccount])

  return { activeReplyMarkup }
}
