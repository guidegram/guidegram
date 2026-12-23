import { useEffect, useRef } from 'react'
import { DialogItem, MessageItem } from '../../../types/telegram'

interface UseChatDraftsParams {
  chat: DialogItem | null
  inputText: string
  setInputText: React.Dispatch<React.SetStateAction<string>>
  replyMessage: MessageItem | null
  canSendMessages: boolean
}

export function useChatDrafts({
  chat,
  inputText,
  setInputText,
  replyMessage,
  canSendMessages,
}: UseChatDraftsParams) {
  const activeChatKeyRef = useRef<string>('')
  const lastCloudDraftRef = useRef<string>('')
  const isInputDirtyRef = useRef<boolean>(false)
  const currentInputTextRef = useRef<string>('')
  const currentReplyRef = useRef<MessageItem | null>(null)
  const draftDebounceRef = useRef<NodeJS.Timeout | null>(null)

  currentInputTextRef.current = inputText
  currentReplyRef.current = replyMessage

  const markDraftCleared = () => {
    isInputDirtyRef.current = false
    lastCloudDraftRef.current = ''
    if (chat && window.guidegram?.saveDraft) {
      window.guidegram.saveDraft(chat.accountId, chat.id, '').catch(() => {})
    }
  }

  useEffect(() => {
    if (!chat?.id || !chat?.accountId) return
    const newChatKey = `${chat.accountId}_${chat.id}`

    if (activeChatKeyRef.current && activeChatKeyRef.current !== newChatKey && isInputDirtyRef.current) {
      const prevParts = activeChatKeyRef.current.split('_')
      const prevAccId = prevParts[0]
      const prevChatId = prevParts.slice(1).join('_')
      if (prevAccId && prevChatId && window.guidegram?.saveDraft) {
        window.guidegram.saveDraft(prevAccId, prevChatId, currentInputTextRef.current, currentReplyRef.current?.id).catch(() => {})
      }
    }

    if (draftDebounceRef.current) {
      clearTimeout(draftDebounceRef.current)
      draftDebounceRef.current = null
    }

    activeChatKeyRef.current = newChatKey
    const initialDraft = chat?.draft?.text || ''
    lastCloudDraftRef.current = initialDraft
    isInputDirtyRef.current = false
    setInputText(initialDraft)
  }, [chat?.id, chat?.accountId])

  useEffect(() => {
    if (!chat?.id || !chat?.accountId) return
    const cloudText = chat.draft?.text || ''
    if (!isInputDirtyRef.current || currentInputTextRef.current === lastCloudDraftRef.current) {
      if (currentInputTextRef.current !== cloudText) {
        setInputText(cloudText)
        lastCloudDraftRef.current = cloudText
        isInputDirtyRef.current = false
      }
    }
  }, [chat?.draft?.text, chat?.draft?.date])

  useEffect(() => {
    if (!chat?.id || !chat?.accountId) return
    if (chat.isChannel && !canSendMessages) return
    if (!isInputDirtyRef.current || inputText === lastCloudDraftRef.current) return

    if (draftDebounceRef.current) clearTimeout(draftDebounceRef.current)
    draftDebounceRef.current = setTimeout(() => {
      if (window.guidegram?.saveDraft) {
        window.guidegram
          .saveDraft(chat.accountId, chat.id, inputText, replyMessage?.id)
          .then(() => {
            lastCloudDraftRef.current = inputText
          })
          .catch(() => {})
      }
    }, 750)

    return () => {
      if (draftDebounceRef.current) clearTimeout(draftDebounceRef.current)
    }
  }, [inputText, chat?.id, chat?.accountId, chat?.isChannel, canSendMessages, replyMessage?.id])

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (chat && isInputDirtyRef.current && currentInputTextRef.current !== lastCloudDraftRef.current) {
        window.guidegram?.saveDraft?.(chat.accountId, chat.id, currentInputTextRef.current, currentReplyRef.current?.id)
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
      if (chat && isInputDirtyRef.current && currentInputTextRef.current !== lastCloudDraftRef.current) {
        window.guidegram?.saveDraft?.(chat.accountId, chat.id, currentInputTextRef.current, currentReplyRef.current?.id)
      }
    }
  }, [chat?.id, chat?.accountId])

  return { isInputDirtyRef, markDraftCleared }
}
