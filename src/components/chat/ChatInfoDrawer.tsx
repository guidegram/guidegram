import React from 'react'
import { Bot, Cake, ChevronRight, Copy, Gift, Hash, Link as LinkIcon, Radio, RefreshCw, Settings, Sparkles, Tv, Users, X, Zap } from 'lucide-react'
import { ChannelBoostStatus, ChatDetails, DialogItem, StarGiftItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { copyTextToClipboard } from '../../utils/clipboard'
import { safeOpenExternalUrl } from '../../utils/telegramLink'
import { formatUserStatus, isRTL } from '../../utils/textUtils'
import { Avatar } from '../Avatar'
import { LiquidGiftOrbit } from '../effects/LiquidGiftOrbit'
import { ChatInfoDrawerCards } from './ChatInfoDrawerCards'
import { CustomEmojiView } from './CustomEmojiView'
import { FormattedText } from './FormattedText'

interface ChatInfoDrawerProps {
  isOpen: boolean
  onClose: () => void
  chat: DialogItem
  chatDetails: ChatDetails | null
  boostStatus: ChannelBoostStatus | null
  peerStarGifts: StarGiftItem[]
  inviteLink: string | null
  setInviteLink: (v: string | null) => void
  isExportingInvite: boolean
  setIsExportingInvite: (v: boolean) => void
  isFa: boolean
  isMuted: boolean
  localDeletedCount: number
  onOpenProfileAvatar: (peerId?: string, currentUrl?: string) => void
  onSelectStarGift: (g: StarGiftItem) => void
  onOpenStarGiftsModal: () => void
  onCopyChatId: () => void
  onOpenInviteLinksModal: () => void
  onPurgeChatDeleted: () => void
  onOpenStatsModal: () => void
  onOpenAdminLog: () => void
  onOpenChannelBoost: () => void
  onOpenStarSubscriptions: () => void
  onOpenBotMenuConfig: () => void
  onOpenPaidMediaComposer: () => void
  onOpenMembersModal: () => void
  onOpenChatSettingsModal: () => void
  onToggleNotifications: () => void
  onUseBotCommand: (cmd: string) => void
  onSafeOpenUrl: (url: string) => void
  onSelectUserOrChat?: (target: string) => void
  onShowToast: (msg: string) => void
}

export const ChatInfoDrawer: React.FC<ChatInfoDrawerProps> = (p) => {
  const { t, formatNumber: formatLocalizedNumber } = useI18n()
  if (!p.isOpen) return null
  const { chat, chatDetails, boostStatus } = p
  const isChannel = chat.isChannel, isGroup = chat.isGroup, isBot = chat.isBot
  const presence = formatUserStatus(chatDetails?.userStatus || chat?.userStatus, t, { isBot, isGroup, isChannel })

  const heroAvatar = (
    <Avatar
      accountId={chat.accountId} peerId={chat.id} title={chatDetails?.title || chat.title}
      initials={chat.avatarInitials} avatarUrl={chatDetails?.avatarUrl || chat.avatarUrl} size="xl"
      isChannel={chat.isChannel} isForum={Boolean(chatDetails?.isForum ?? chat?.isForum)}
      className="cursor-pointer hover:opacity-90 transition-opacity"
      onClick={() => p.onOpenProfileAvatar(chat.id, chatDetails?.avatarUrl || chat.avatarUrl)}
    />
  )

  return (
    <div className="absolute inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div onClick={(e) => e.stopPropagation()} className="w-80 md:w-96 h-full bg-dark-900 border-l border-white/10 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-250 select-none">
        <div className="h-16 px-5 border-b border-white/5 flex items-center justify-between shrink-0">
          <div className="text-sm font-bold text-gray-100">{isChannel ? t('info.channel') : isGroup ? t('info.group') : t('info.user')}</div>
          <button type="button" onClick={p.onClose} className="p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="flex flex-col items-center text-center">
            <div className="relative mb-3 flex items-center justify-center">
              {(chatDetails?.stargiftsCount ?? 0) > 0 ? (
                <LiquidGiftOrbit accountId={chat.accountId} starGifts={p.peerStarGifts.length > 0 ? p.peerStarGifts : Array.from({ length: Math.min(chatDetails?.stargiftsCount || 1, 3) }, (_, i) => ({ id: `placeholder_gift_${i}`, stars: 15, date: 0 }))} onSelectGift={(g) => { p.onSelectStarGift(g); p.onOpenStarGiftsModal() }} onOpenModal={p.onOpenStarGiftsModal}>
                  {heroAvatar}
                </LiquidGiftOrbit>
              ) : heroAvatar}
            </div>
            <div className="flex items-center justify-center gap-1.5 mb-1 px-2">
              <h3 dir={isRTL(chatDetails?.title || chat.title) ? 'rtl' : 'ltr'} className="text-base font-bold text-white">{chatDetails?.title || chat.title}</h3>
              {chatDetails?.customEmojiStatusId ? <CustomEmojiView accountId={chat.accountId} documentId={chatDetails.customEmojiStatusId} fallback="⭐" className="inline-block w-5 h-5 align-middle shrink-0" />
                : (chatDetails?.isPremium || chat.isPremium) ? <Sparkles className="w-4 h-4 text-accent-cyan fill-accent-cyan shrink-0" /> : null}
            </div>
            <div className="text-xs text-gray-400 flex items-center gap-1.5">
              {isChannel ? <span className="flex items-center gap-1 text-primary-400"><Radio className="w-3 h-3" /><span>{t('info.broadcast_channel')}</span></span>
                : isGroup ? <span className="flex items-center gap-1 text-accent-cyan"><Users className="w-3 h-3" /><span>{t('info.group_chat')}</span></span>
                : isBot ? <span className="flex items-center gap-1 text-accent-violet"><Bot className="w-3 h-3" /><span>{t('info.bot')}</span></span>
                : presence.isOnline ? <span className="flex items-center gap-1 text-emerald-400 font-medium"><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 online-badge-pulse" /><span>{presence.text}</span></span>
                : <span className="text-gray-300">{presence.text}</span>}
            </div>
          </div>

          {chatDetails?.personalChannelId && (
            <div onClick={() => safeOpenExternalUrl(`https://t.me/c/${chatDetails.personalChannelId}`)} className="p-3.5 rounded-2xl bg-primary-600/10 hover:bg-primary-600/20 border border-primary-500/20 cursor-pointer flex items-center justify-between">
              <div className="flex items-center gap-2.5"><div className="w-8 h-8 rounded-xl bg-primary-600/20 text-primary-400 flex items-center justify-center"><Tv className="w-4 h-4" /></div><div className="text-left"><div className="text-[10px] uppercase font-bold text-primary-400 tracking-wider">Personal Channel</div><div className="text-xs font-semibold text-white">{chatDetails.personalChannelTitle || `Channel #${chatDetails.personalChannelId}`}</div></div></div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
          )}

          {((chatDetails?.stargiftsCount ?? 0) > 0 || chatDetails?.birthday) && (
            <div className="grid grid-cols-2 gap-2">
              {(chatDetails?.stargiftsCount ?? 0) > 0 && (
                <div onClick={p.onOpenStarGiftsModal} className="p-3 rounded-2xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 cursor-pointer flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0"><Gift className="w-4 h-4" /></div>
                  <div className="text-left min-w-0"><div className="text-[9px] uppercase font-bold text-amber-400">Gifts</div><div className="text-xs font-bold text-white truncate">{chatDetails!.stargiftsCount} Gifts</div></div>
                </div>
              )}
              {chatDetails?.birthday && (
                <div className="p-3 rounded-2xl bg-accent-violet/10 border border-accent-violet/20 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-accent-violet/20 text-accent-violet flex items-center justify-center shrink-0"><Cake className="w-4 h-4" /></div>
                  <div className="text-left min-w-0"><div className="text-[9px] uppercase font-bold text-accent-violet">Birthday</div><div className="text-xs font-bold text-white truncate">{chatDetails.birthday}</div></div>
                </div>
              )}
            </div>
          )}

          {chatDetails?.membersCount != null && (
            <div className="p-3 rounded-2xl bg-dark-850/90 border border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-2 text-gray-400 text-xs"><Users className="w-4 h-4 text-primary-400" /><span>{isChannel ? t('info.subscribers') : t('info.members')}</span></div>
              <span className="text-xs font-bold text-gray-100">{formatLocalizedNumber(chatDetails.membersCount)}</span>
            </div>
          )}

          {boostStatus && (
            <div className="p-3.5 rounded-2xl bg-gradient-to-br from-dark-850 to-dark-800 border border-amber-500/20 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2"><div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0"><Zap className="w-4 h-4 fill-current" /></div><div className="text-left"><div className="text-xs font-bold text-white flex items-center gap-1.5"><span>Level {boostStatus.level}</span><span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-300 font-mono">{boostStatus.boosts} boosts</span></div><p className="text-[10px] text-gray-400">Channel Level &amp; Boosts</p></div></div>
                {boostStatus.boostUrl && <button type="button" onClick={() => safeOpenExternalUrl(boostStatus.boostUrl!)} className="text-[10px] text-accent-cyan hover:underline cursor-pointer">Boost Link</button>}
              </div>
              {boostStatus.nextLevelBoosts ? (
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-gray-400"><span>Progress to Level {boostStatus.level + 1}</span><span className="font-mono text-gray-300">{boostStatus.boosts} / {boostStatus.nextLevelBoosts}</span></div>
                  <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-amber-500 to-primary-500 rounded-full" style={{ width: `${Math.min(100, Math.round((boostStatus.boosts / boostStatus.nextLevelBoosts) * 100))}%` }} /></div>
                </div>
              ) : null}
            </div>
          )}

          {chatDetails?.username && (
            <div className="p-3 rounded-2xl bg-dark-850/90 border border-white/5 space-y-1">
              <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t('info.username')}</div>
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => safeOpenExternalUrl(`https://t.me/${chatDetails.username}`)} className="text-xs font-semibold text-accent-cyan hover:underline cursor-pointer">@{chatDetails.username}</button>
                <button type="button" onClick={async () => { await copyTextToClipboard(`@${chatDetails.username}`); p.onShowToast(`Copied @${chatDetails.username}`) }} className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 cursor-pointer" title={t('info.copy_username')}><Copy className="w-3.5 h-3.5" /></button>
              </div>
            </div>
          )}

          {chatDetails?.about && (
            <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-1">
              <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">{t('info.about')}</div>
              <div dir={isRTL(chatDetails.about) ? 'rtl' : 'ltr'} className="text-xs text-gray-200 leading-relaxed whitespace-pre-wrap select-text">
                <FormattedText text={chatDetails.about} accountId={chat.accountId} onSafeOpenUrl={p.onSafeOpenUrl} onSelectUserOrChat={p.onSelectUserOrChat} onSendCommand={p.onUseBotCommand} onShowToast={p.onShowToast} />
              </div>
            </div>
          )}

          <div className="p-3 rounded-2xl bg-dark-850/90 border border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-gray-400"><Hash className="w-4 h-4 text-primary-400" /><span>{chat.isUser ? t('info.numeric_user_id') : t('info.numeric_chat_id')}</span></div>
            <div className="flex items-center gap-1.5"><span className="font-mono text-xs font-bold text-gray-200">{chat.id}</span><button type="button" onClick={p.onCopyChatId} className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-dark-750 cursor-pointer" title={chat.isUser ? t('info.copy_user_id') : t('info.copy_chat_id')}><Copy className="w-3.5 h-3.5" /></button></div>
          </div>

          {(chat.isGroup || chat.isChannel) && (chat.isChannel ? chatDetails?.isAdmin || chatDetails?.isCreator : chatDetails?.permissionsMatrix?.inviteUsers !== false) && (
            <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] font-bold text-gray-400 uppercase tracking-wider"><LinkIcon className="w-3.5 h-3.5 text-accent-cyan" /><span>{t('info.invite_link')}</span></div>
                <button
                  type="button" disabled={p.isExportingInvite}
                  onClick={async () => {
                    if (p.inviteLink) { await copyTextToClipboard(p.inviteLink); p.onShowToast('Invite link copied'); return }
                    p.setIsExportingInvite(true)
                    try {
                      const link = await window.guidegram.exportChatInvite(chat.accountId, chat.id)
                      if (link) { p.setInviteLink(link); await copyTextToClipboard(link); p.onShowToast('Invite link created & copied') }
                      else p.onShowToast('Could not create invite link')
                    } catch (err: any) { p.onShowToast(`Failed to create invite link: ${err?.message || err}`) }
                    finally { p.setIsExportingInvite(false) }
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-accent-cyan/15 hover:bg-accent-cyan/25 border border-accent-cyan/25 text-accent-cyan text-[10px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {p.isExportingInvite ? <RefreshCw className="w-3 h-3 animate-spin" /> : p.inviteLink ? <Copy className="w-3 h-3" /> : <LinkIcon className="w-3 h-3" />}
                  <span>{p.inviteLink ? t('info.invite_copy') : t('info.invite_create')}</span>
                </button>
              </div>
              {p.inviteLink ? <div className="font-mono text-[11px] text-accent-cyan break-all select-text leading-relaxed">{p.inviteLink}</div> : <p className="text-[10px] text-gray-400 leading-normal">{t('info.invite_hint')}</p>}
              <button type="button" onClick={p.onOpenInviteLinksModal} className="w-full pt-2 mt-0.5 border-t border-white/5 flex items-center justify-between gap-2 text-[11px] font-bold text-gray-300 hover:text-white cursor-pointer">
                <span className="flex items-center gap-1.5"><Settings className="w-3.5 h-3.5 text-accent-cyan" />{t('info.invite_manage')}</span><ChevronRight className="w-3.5 h-3.5 text-gray-500" />
              </button>
            </div>
          )}

          <ChatInfoDrawerCards
            chat={chat} chatDetails={chatDetails} isFa={p.isFa} isMuted={p.isMuted} localDeletedCount={p.localDeletedCount}
            onCloseInfo={p.onClose} onPurgeChatDeleted={p.onPurgeChatDeleted} onOpenStatsModal={p.onOpenStatsModal}
            onOpenAdminLog={p.onOpenAdminLog} onOpenChannelBoost={p.onOpenChannelBoost}
            onOpenStarSubscriptions={p.onOpenStarSubscriptions} onOpenBotMenuConfig={p.onOpenBotMenuConfig}
            onOpenPaidMediaComposer={p.onOpenPaidMediaComposer} onOpenMembersModal={p.onOpenMembersModal}
            onOpenChatSettingsModal={p.onOpenChatSettingsModal} onToggleNotifications={p.onToggleNotifications}
            onUseBotCommand={p.onUseBotCommand}
          />
        </div>
      </div>
    </div>
  )
}
