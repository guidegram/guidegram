import React from 'react'
import { BarChart2, Bot, ChevronRight, Lock, Rocket, Settings, Shield, ShieldCheck, Star, Trash2, Users, Volume2, VolumeX } from 'lucide-react'
import { ChatDetails, DialogItem } from '../../types/telegram'
import { useI18n } from '../../i18n'
import { UserActivityRadar } from '../UserActivityRadar'

interface ChatInfoDrawerCardsProps {
  chat: DialogItem
  chatDetails: ChatDetails | null
  isFa: boolean
  isMuted: boolean
  localDeletedCount: number
  onCloseInfo: () => void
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
}

export const ChatInfoDrawerCards: React.FC<ChatInfoDrawerCardsProps> = (p) => {
  const { t, formatNumber: formatLocalizedNumber } = useI18n()
  const { chat, chatDetails } = p

  return (
    <>
      {p.localDeletedCount > 0 && (
        <button type="button" onClick={p.onPurgeChatDeleted} className="w-full p-3.5 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 font-semibold text-xs flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2.5"><Trash2 className="w-4 h-4 text-rose-400" /><span>{p.isFa ? 'پاکسازی پیام‌های دیلیت‌شده این چت' : 'Purge Deleted Messages in Chat'}</span></div>
          <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 font-mono font-bold">{p.localDeletedCount}</span>
        </button>
      )}

      {chat.isGroup && (
        <button type="button" onClick={() => { p.onCloseInfo(); p.onOpenStatsModal() }} className="w-full p-3.5 rounded-2xl bg-accent-cyan/15 hover:bg-accent-cyan/25 border border-accent-cyan/30 text-accent-cyan font-semibold text-xs flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2.5"><div className="w-8 h-8 rounded-xl bg-accent-cyan/20 flex items-center justify-center"><BarChart2 className="w-4 h-4 text-accent-cyan" /></div><div className="flex flex-col text-left"><span className="font-bold text-white">{t('stats.title')}</span><span className="text-[10px] text-gray-400">{t('stats.overview')}</span></div></div>
          <ChevronRight className="w-4 h-4 text-accent-cyan" />
        </button>
      )}

      {(chat.isGroup || chat.isChannel) && (chatDetails?.canViewAdminLog || chatDetails?.isCreator || chatDetails?.isAdmin) && (
        <button type="button" onClick={() => { p.onCloseInfo(); p.onOpenAdminLog() }} className="w-full p-3.5 rounded-2xl bg-accent-amber/15 hover:bg-accent-amber/25 border border-accent-amber/30 text-accent-amber font-semibold text-xs flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2.5"><div className="w-8 h-8 rounded-xl bg-accent-amber/20 flex items-center justify-center"><ShieldCheck className="w-4 h-4 text-accent-amber" /></div><div className="flex flex-col text-left"><span className="font-bold text-white">{t('admin_log.title')}</span><span className="text-[10px] text-gray-400">{t('admin_log.subtitle')}</span></div></div>
          <ChevronRight className="w-4 h-4 text-accent-amber" />
        </button>
      )}

      {chat.isChannel && (
        <button type="button" onClick={() => { p.onCloseInfo(); p.onOpenChannelBoost() }} className="w-full p-3.5 rounded-2xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-300 font-semibold text-xs flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2.5"><div className="w-8 h-8 rounded-xl bg-violet-500/20 flex items-center justify-center"><Rocket className="w-4 h-4 text-violet-400" /></div><div className="flex flex-col text-left"><span className="font-bold text-white">Channel Boosts</span><span className="text-[10px] text-gray-400">View level perks &amp; boost channel</span></div></div>
          <ChevronRight className="w-4 h-4 text-violet-400" />
        </button>
      )}

      <button type="button" onClick={() => { p.onCloseInfo(); p.onOpenStarSubscriptions() }} className="w-full p-3.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-semibold text-xs flex items-center justify-between cursor-pointer">
        <div className="flex items-center gap-2.5"><div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center"><Star className="w-4 h-4 text-amber-400 fill-current" /></div><div className="flex flex-col text-left"><span className="font-bold text-white">Star Subscriptions &amp; Monetization</span><span className="text-[10px] text-gray-400">Manage VIP passes &amp; creator revenue</span></div></div>
        <ChevronRight className="w-4 h-4 text-amber-400" />
      </button>

      {chat.isBot && (
        <button type="button" onClick={() => { p.onCloseInfo(); p.onOpenBotMenuConfig() }} className="w-full p-3.5 rounded-2xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 font-semibold text-xs flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2.5"><div className="w-8 h-8 rounded-xl bg-cyan-500/20 flex items-center justify-center"><Bot className="w-4 h-4 text-cyan-400" /></div><div className="flex flex-col text-left"><span className="font-bold text-white">Bot Menu Button</span><span className="text-[10px] text-gray-400">Configure WebApp launcher &amp; commands</span></div></div>
          <ChevronRight className="w-4 h-4 text-cyan-400" />
        </button>
      )}

      {(chat.isChannel || chat.isGroup) && (
        <button type="button" onClick={() => { p.onCloseInfo(); p.onOpenPaidMediaComposer() }} className="w-full p-3.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-semibold text-xs flex items-center justify-between cursor-pointer">
          <div className="flex items-center gap-2.5"><div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center"><Lock className="w-4 h-4 text-amber-400" /></div><div className="flex flex-col text-left"><span className="font-bold text-white">Post Paid Media</span><span className="text-[10px] text-gray-400">Lock photos &amp; videos behind Stars</span></div></div>
          <ChevronRight className="w-4 h-4 text-amber-400" />
        </button>
      )}

      {chat.isGroup && !chat.isChannel && !chatDetails?.isBroadcast && (
        <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-2.5">
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-between"><span>{t('info.chat_permissions')}</span><span className="text-[9px] text-gray-500 font-mono">{t('info.permissions_matrix')}</span></div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {[
              { key: 'sendMessages', label: 'info.perm_send_messages' }, { key: 'sendMedia', label: 'info.perm_send_media' },
              { key: 'sendStickers', label: 'info.perm_send_stickers' }, { key: 'sendPolls', label: 'info.perm_send_polls' },
              { key: 'embedLinks', label: 'info.perm_embed_links' }, { key: 'inviteUsers', label: 'info.perm_add_members' },
              { key: 'pinMessages', label: 'info.perm_pin_messages' }, { key: 'changeInfo', label: 'info.perm_change_info' },
            ].map((perm) => {
              const raw = chatDetails?.defaultRestrictions?.[perm.key as keyof NonNullable<typeof chatDetails.defaultRestrictions>]
              const allowed = raw !== undefined ? raw !== true : chatDetails?.permissionsMatrix ? chatDetails.permissionsMatrix[perm.key as keyof typeof chatDetails.permissionsMatrix] !== false : chatDetails?.canSendMessages !== false
              return (
                <div key={perm.key} className="flex items-center justify-between p-1.5 rounded-lg bg-dark-800/80 border border-white/5">
                  <span className="text-[11px] text-gray-300 truncate">{t(perm.label)}</span>
                  <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border ${allowed ? 'bg-accent-emerald/15 text-accent-emerald border-accent-emerald/30' : 'bg-accent-rose/15 text-accent-rose border-accent-rose/30'}`}>{allowed ? t('info.allowed') : t('info.restricted')}</span>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {(chat.isBot || chatDetails?.isBot) && (
        <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-2.5">
          <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5"><Shield className="w-3.5 h-3.5 text-accent-violet" /><span>Bot Privacy &amp; Commands</span></div>
          <div className="p-2.5 rounded-xl bg-dark-800/90 border border-white/5 space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-300 font-semibold">Privacy Mode</span>
              <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${chatDetails?.botInfo?.privacyMode !== false ? 'bg-accent-emerald/15 text-accent-emerald border-accent-emerald/30' : 'bg-amber-500/15 text-amber-300 border-amber-500/30'}`}>{chatDetails?.botInfo?.privacyMode !== false ? 'Enabled' : 'Disabled'}</span>
            </div>
            <p className="text-[10px] text-gray-400 leading-normal">{chatDetails?.botInfo?.privacyMode !== false ? 'Bot only sees messages starting with /, replies, and mentions.' : 'Bot has direct access to all messages in groups.'}</p>
          </div>
          {chatDetails?.botInfo?.commands?.length ? (
            <div className="space-y-1.5">
              <div className="text-[10px] font-semibold text-gray-400">Available Commands</div>
              <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
                {chatDetails.botInfo.commands.map((cmd) => (
                  <div key={cmd.command} onClick={() => p.onUseBotCommand(`/${cmd.command} `)} className="p-1.5 rounded-lg bg-dark-800/80 hover:bg-dark-750 flex items-center justify-between cursor-pointer">
                    <span className="font-mono text-xs font-bold text-accent-cyan">/{cmd.command}</span>
                    <span className="text-[10px] text-gray-400 truncate max-w-[160px]">{cmd.description}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      )}

      {(chat.isGroup || chat.isChannel) && (
        <button type="button" onClick={p.onOpenMembersModal} className="w-full p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 hover:border-primary-500/30 flex items-center gap-3 text-start cursor-pointer">
          <div className="w-9 h-9 rounded-xl bg-primary-500/15 border border-primary-500/25 flex items-center justify-center text-primary-400 shrink-0"><Users className="w-4 h-4" /></div>
          <div className="flex-1 min-w-0">
            <div className="text-xs font-bold text-gray-100">{chatDetails?.canManageMembers ? t('members.manage_title') : t('members.open')}</div>
            <div className="text-[10px] text-gray-500 truncate">{chatDetails?.canManageMembers ? t('members.manage_subtitle') : (chatDetails?.isChannel ?? chat.isChannel) ? t('chat.subscribers_count', { count: formatLocalizedNumber(chatDetails?.membersCount || 0) }) : t('chat.members_count', { count: formatLocalizedNumber(chatDetails?.membersCount || 0) })}</div>
          </div>
          <ChevronRight className="w-4 h-4 text-gray-500 rtl:rotate-180 shrink-0" />
        </button>
      )}

      {chatDetails && (chatDetails.canChangeInfo || chatDetails.canSetDescription || chatDetails.canSetSlowMode || chatDetails.canManageJoinRequests) && (
        <button type="button" onClick={p.onOpenChatSettingsModal} className="w-full p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 hover:border-accent-cyan/30 flex items-center gap-3 text-start cursor-pointer">
          <div className="w-9 h-9 rounded-xl bg-accent-cyan/15 border border-accent-cyan/25 flex items-center justify-center text-accent-cyan shrink-0"><Settings className="w-4 h-4" /></div>
          <div className="flex-1 min-w-0"><div className="text-xs font-bold text-gray-100">{t('chat_settings.open')}</div><div className="text-[10px] text-gray-500 truncate">{t('chat_settings.open_hint')}</div></div>
          <ChevronRight className="w-4 h-4 text-gray-500 rtl:rotate-180 shrink-0" />
        </button>
      )}

      <div className="p-3 rounded-2xl bg-dark-850/90 border border-white/5 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-gray-300">{p.isMuted ? <VolumeX className="w-4 h-4 text-accent-rose" /> : <Volume2 className="w-4 h-4 text-accent-emerald" />}<span>{t('info.notifications')}</span></div>
        <button type="button" onClick={p.onToggleNotifications} className={`px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer ${p.isMuted ? 'bg-accent-rose/20 text-accent-rose border border-accent-rose/30' : 'bg-accent-emerald/20 text-accent-emerald border border-accent-emerald/30'}`}>{p.isMuted ? t('info.muted') : t('info.enabled')}</button>
      </div>

      {chat.isUser && <UserActivityRadar accountId={chat.accountId} userId={chat.id} userName={chatDetails?.title || chat.title} avatarUrl={chatDetails?.avatarUrl || chat.avatarUrl} currentStatus={chatDetails?.userStatus?.status || chat.userStatus?.status} lastSeen={chatDetails?.userStatus?.lastOnline || chat.userStatus?.lastOnline} />}
    </>
  )
}
