import React from 'react'
import { CornerUpLeft } from 'lucide-react'
import { MessageItem } from '../../types/telegram'
import { isRTL } from '../../utils/textUtils'
import { FormattedText } from './FormattedText'
import { getTelegramPeerBorderClass, getTelegramPeerColorClass } from './peerColors'

interface MessageReplyQuoteProps {
  msg: MessageItem
  messages: MessageItem[]
  accountId: string
  searchQuery: string
  downloadedMedia: Record<string, string>
  onScrollToReply: (id: number) => void
  onSafeOpenUrl: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onSendCommand: (cmd: string) => void
  onShowToast: (msg: string) => void
}

export const MessageReplyQuote: React.FC<MessageReplyQuoteProps> = ({
  msg, messages, accountId, searchQuery, downloadedMedia,
  onScrollToReply, onSafeOpenUrl, onSelectUserOrChat, onSendCommand, onShowToast,
}) => {
  if (!msg.replyToMsgId) return null
  const repliedMsg = messages.find((m) => m.id === msg.replyToMsgId)
  const rName = msg.replyTo?.senderName || repliedMsg?.senderName || 'Reply'
  const rSenderId = msg.replyTo?.senderId || repliedMsg?.senderId
  const rText = msg.replyTo?.text || repliedMsg?.text
  const rMediaType = msg.replyTo?.mediaType || repliedMsg?.mediaType
  const rIsVoice = msg.replyTo?.isVoice || repliedMsg?.isVoice || rMediaType === 'voice'
  const rIsSticker = msg.replyTo?.isSticker || repliedMsg?.isSticker || rMediaType === 'sticker'
  const rThumb =
    msg.replyTo?.strippedThumb ||
    repliedMsg?.strippedThumb ||
    msg.replyTo?.mediaThumbnailUrl ||
    (repliedMsg ? downloadedMedia[`${repliedMsg.id}_thumb`] || downloadedMedia[repliedMsg.id] || repliedMsg.mediaUrl : undefined)

  const hasMediaThumb = Boolean(rThumb || rMediaType === 'photo' || rMediaType === 'video' || rIsSticker)

  return (
    <div
      onClick={(e) => { e.stopPropagation(); onScrollToReply(msg.replyToMsgId!) }}
      dir={isRTL(rText || '') ? 'rtl' : 'ltr'}
      className={`mb-2 p-1.5 px-2.5 rounded-xl bg-black/25 hover:bg-black/35 border-l-2 ${getTelegramPeerBorderClass(rSenderId)} cursor-pointer transition-colors flex items-center gap-2.5 text-left w-full`}
    >
      {hasMediaThumb && (
        <div className="w-8 h-8 rounded-lg overflow-hidden bg-black/40 border border-white/10 shrink-0 flex items-center justify-center">
          {rThumb ? (
            <img src={rThumb} alt="" onError={(e) => { (e.currentTarget as HTMLElement).style.display = 'none' }} className="w-full h-full object-cover" />
          ) : (
            <div className="w-3 h-3 border border-primary-400 border-t-transparent rounded-full animate-spin" />
          )}
        </div>
      )}
      <div className="min-w-0 flex-1 flex flex-col justify-center">
        <div className={`text-[10px] font-bold ${getTelegramPeerColorClass(rSenderId)} flex items-center gap-1 truncate`}>
          <CornerUpLeft className="w-2.5 h-2.5 shrink-0" />
          <span>{rName}</span>
        </div>
        <div className="text-[11px] text-gray-300 truncate font-normal">
          {rText ? (
            <FormattedText
              text={rText}
              entities={msg.replyTo?.entities || repliedMsg?.entities}
              accountId={accountId}
              searchQuery={searchQuery}
              onSafeOpenUrl={onSafeOpenUrl}
              onSelectUserOrChat={onSelectUserOrChat}
              onSendCommand={onSendCommand}
              onShowToast={onShowToast}
            />
          ) : rIsVoice ? (
            <span className="inline-flex items-center gap-1 text-accent-cyan font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-cyan inline-block" />
              <span>Voice message</span>
            </span>
          ) : rMediaType === 'photo' ? <span className="text-gray-300">Photo</span>
            : rMediaType === 'video' ? <span className="text-gray-300">Video</span>
            : rIsSticker ? <span className="text-gray-300">Sticker</span>
            : rMediaType === 'document' ? <span className="text-gray-300">Document</span>
            : <span className="text-gray-400">Message</span>}
        </div>
      </div>
    </div>
  )
}
