import React from 'react'
import { AtSign, Ban, ChevronLeft, Copy, ExternalLink, Hash, MessageSquare, Phone, Radio, Search, Sparkles, User, UserCheck, X } from 'lucide-react'
import { ChatDetails, DialogItem } from '../../types/telegram'
import { copyTextToClipboard } from '../../utils/clipboard'
import { isRTL } from '../../utils/textUtils'
import { Avatar } from '../Avatar'
import { UserActivityRadar } from '../UserActivityRadar'
import { CustomEmojiView } from './CustomEmojiView'

interface UserProfileDrawerPanelProps {
  chat: DialogItem
  userProfilePeerId: string | null
  userProfileDetails: ChatDetails | null
  setUserProfilePeerId: (id: string | null) => void
  setUserProfileDetails: React.Dispatch<React.SetStateAction<ChatDetails | null>>
  setChatDetails: React.Dispatch<React.SetStateAction<ChatDetails | null>>
  onOpenProfileAvatar: (peerId?: string, currentUrl?: string) => void
  onSelectUserOrChat?: (target: string, targetMsgId?: number) => void
  onSearchFromUser: (senderId?: string, senderName?: string) => void
  onMentionUser: (mention: string) => void
  onShowToast: (msg: string) => void
}

export const UserProfileDrawerPanel: React.FC<UserProfileDrawerPanelProps> = ({
  chat, userProfilePeerId, userProfileDetails, setUserProfilePeerId, setUserProfileDetails,
  setChatDetails, onOpenProfileAvatar, onSelectUserOrChat, onSearchFromUser, onMentionUser, onShowToast,
}) => {
  if (!userProfilePeerId) return null

  return (
    <div className="absolute inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div onClick={(e) => e.stopPropagation()} className="w-80 md:w-96 h-full bg-dark-900 border-l border-white/10 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-250 select-none">
        <div className="h-16 px-5 border-b border-white/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setUserProfilePeerId(null)} className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><ChevronLeft className="w-5 h-5" /></button>
            <span className="text-sm font-bold text-gray-100">User Profile</span>
          </div>
          <button type="button" onClick={() => setUserProfilePeerId(null)} className="p-1.5 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-4 h-4" /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="flex flex-col items-center text-center">
            <Avatar accountId={chat.accountId} peerId={userProfilePeerId} title={userProfileDetails?.title || 'User'} avatarUrl={userProfileDetails?.avatarUrl} size="xl" className="mb-3 cursor-pointer hover:opacity-90" onClick={() => onOpenProfileAvatar(userProfilePeerId, userProfileDetails?.avatarUrl)} />
            <div className="flex items-center justify-center gap-1.5 mb-1 px-2">
              <h3 dir={isRTL(userProfileDetails?.title || '') ? 'rtl' : 'ltr'} className="text-base font-bold text-white">{userProfileDetails?.title || 'User'}</h3>
              {userProfileDetails?.customEmojiStatusId ? <CustomEmojiView accountId={chat.accountId} documentId={userProfileDetails.customEmojiStatusId} fallback="⭐" className="inline-block w-5 h-5 align-middle shrink-0" />
                : userProfileDetails?.isPremium ? <Sparkles className="w-4 h-4 text-accent-cyan fill-accent-cyan shrink-0" /> : null}
              {userProfileDetails?.verified && <span className="text-primary-400 text-xs" title="Verified">✓</span>}
            </div>
            <div className="text-xs text-gray-400 flex items-center gap-1.5"><User className="w-3 h-3 text-accent-cyan" /><span>Personal Profile</span></div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button type="button" onClick={() => { const t = userProfileDetails?.username || userProfilePeerId; setUserProfilePeerId(null); onSelectUserOrChat?.(t) }} className="p-2.5 rounded-xl bg-primary-600/20 hover:bg-primary-600/35 border border-primary-500/30 text-primary-300 hover:text-white flex flex-col items-center gap-1 text-xs font-semibold cursor-pointer"><MessageSquare className="w-4 h-4" /><span className="text-[10px]">Message</span></button>
            <button type="button" onClick={() => { setUserProfilePeerId(null); onSearchFromUser(userProfilePeerId, userProfileDetails?.title) }} className="p-2.5 rounded-xl bg-accent-cyan/15 hover:bg-accent-cyan/30 border border-accent-cyan/30 text-accent-cyan hover:text-white flex flex-col items-center gap-1 text-xs font-semibold cursor-pointer"><Search className="w-4 h-4" /><span className="text-[10px]">Search</span></button>
            <button type="button" onClick={() => { const m = userProfileDetails?.username ? `@${userProfileDetails.username} ` : `${userProfileDetails?.title || 'User'} `; setUserProfilePeerId(null); onMentionUser(m) }} className="p-2.5 rounded-xl bg-accent-violet/15 hover:bg-accent-violet/30 border border-accent-violet/30 text-accent-violet hover:text-white flex flex-col items-center gap-1 text-xs font-semibold cursor-pointer"><AtSign className="w-4 h-4" /><span className="text-[10px]">Mention</span></button>
          </div>

          {userProfilePeerId !== chat?.id && !userProfileDetails?.isBot && (
            <button
              type="button"
              onClick={async () => {
                const nextBlocked = !userProfileDetails?.isBlocked
                try {
                  await window.guidegram.blockUser(chat.accountId, userProfilePeerId, nextBlocked)
                  const details = await window.guidegram.getChatDetails(chat.accountId, userProfilePeerId)
                  if (details) setUserProfileDetails(details)
                  if (String(chat.id) === String(userProfilePeerId)) {
                    const current = await window.guidegram.getChatDetails(chat.accountId, chat.id)
                    if (current) setChatDetails(current)
                  }
                  onShowToast(nextBlocked ? 'User blocked' : 'User unblocked')
                } catch (err: any) { onShowToast(`Failed to ${nextBlocked ? 'block' : 'unblock'} user: ${err?.message || err}`) }
              }}
              className={`w-full p-3 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer ${userProfileDetails?.isBlocked ? 'bg-accent-emerald/10 hover:bg-accent-emerald/20 border-accent-emerald/25 text-accent-emerald' : 'bg-accent-rose/10 hover:bg-accent-rose/20 border-accent-rose/25 text-accent-rose'}`}
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold">{userProfileDetails?.isBlocked ? <UserCheck className="w-4 h-4" /> : <Ban className="w-4 h-4" />}<span>{userProfileDetails?.isBlocked ? 'Unblock User' : 'Block User'}</span></span>
              <span className="text-[10px] opacity-70">{userProfileDetails?.isBlocked ? 'Restore contact' : 'Stop messages'}</span>
            </button>
          )}

          {userProfileDetails?.about && (
            <div className="p-3.5 rounded-2xl bg-dark-850/90 border border-white/5 space-y-1">
              <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Bio</div>
              <p dir={isRTL(userProfileDetails.about) ? 'rtl' : 'ltr'} className="text-xs text-gray-200 whitespace-pre-wrap select-text leading-relaxed">{userProfileDetails.about}</p>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between p-3 rounded-2xl bg-dark-850/90 border border-white/5">
              <div className="flex items-center gap-2"><Hash className="w-4 h-4 text-accent-cyan shrink-0" /><div className="flex flex-col"><span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">User ID</span><span className="font-mono text-xs text-gray-200">{userProfilePeerId}</span></div></div>
              <button type="button" onClick={async () => { await copyTextToClipboard(userProfilePeerId); onShowToast(`Copied User ID: ${userProfilePeerId}`) }} title="Copy User ID" className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
            </div>
            {userProfileDetails?.username && (
              <div className="flex items-center justify-between p-3 rounded-2xl bg-dark-850/90 border border-white/5">
                <div className="flex items-center gap-2"><AtSign className="w-4 h-4 text-accent-cyan shrink-0" /><div className="flex flex-col"><span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Username</span><span className="text-xs text-gray-200">@{userProfileDetails.username}</span></div></div>
                <button type="button" onClick={async () => { await copyTextToClipboard(`@${userProfileDetails.username}`); onShowToast(`Copied @${userProfileDetails.username}`) }} title="Copy Username" className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
              </div>
            )}
            {userProfileDetails?.phone && (
              <div className="flex items-center justify-between p-3 rounded-2xl bg-dark-850/90 border border-white/5">
                <div className="flex items-center gap-2"><Phone className="w-4 h-4 text-accent-emerald shrink-0" /><div className="flex flex-col"><span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Phone</span><span className="text-xs text-gray-200">{userProfileDetails.phone}</span></div></div>
                <button type="button" onClick={async () => { await copyTextToClipboard(userProfileDetails.phone!); onShowToast('Copied Phone Number') }} title="Copy Phone" className="p-1.5 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white cursor-pointer"><Copy className="w-3.5 h-3.5" /></button>
              </div>
            )}
          </div>

          {userProfileDetails?.personalChannelId && (
            <div onClick={() => { if (onSelectUserOrChat) { setUserProfilePeerId(null); onSelectUserOrChat(userProfileDetails.personalChannelId!) } }} className="p-3 rounded-2xl bg-gradient-to-r from-primary-950/40 via-dark-850/90 to-dark-850 border border-primary-500/20 hover:border-primary-500/40 cursor-pointer space-y-1 group">
              <div className="text-[10px] font-bold text-primary-400 uppercase tracking-wider flex items-center justify-between"><span className="flex items-center gap-1"><Radio className="w-3 h-3" /><span>Personal Channel</span></span><ExternalLink className="w-3 h-3 opacity-60 group-hover:opacity-100" /></div>
              <div className="text-xs font-semibold text-white truncate">{userProfileDetails.personalChannelTitle || `Channel #${userProfileDetails.personalChannelId}`}</div>
            </div>
          )}

          <UserActivityRadar accountId={chat.accountId} userId={userProfilePeerId} userName={userProfileDetails?.title || 'User'} avatarUrl={userProfileDetails?.avatarUrl} currentStatus={userProfileDetails?.userStatus?.status} lastSeen={userProfileDetails?.userStatus?.lastOnline} />
        </div>
      </div>
    </div>
  )
}
