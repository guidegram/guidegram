import React from 'react'
import { AlertTriangle, Check, Link2, Loader2, Search, X } from 'lucide-react'

interface CommunityModerationSectionProps {
  isPersian: boolean
  selectedCommunity: any | null
  peerLinkPeerId: string
  setPeerLinkPeerId: (v: string) => void
  communityRequests: any[] | null
  loadingCommunityRequests: boolean
  targetParticipantId: string
  setTargetParticipantId: (v: string) => void
  participantJoinedChats: any[] | null
  loadingParticipantChats: boolean
  actionProcessing: boolean
  onTogglePeerLink: (community: any, peerId: string, visible: boolean) => void
  onGetPeerLinkRequests: (community: any) => void
  onToggleAllApprovals: (community: any, reject: boolean) => void
  onTogglePeerLinkApproval: (community: any, peerId: string, reject: boolean) => void
  onGetParticipantJoinedChats: (community: any, participantId: string) => void
  onToggleParticipantBanned: (community: any, participantId: string, unban: boolean) => void
}

export const CommunityModerationSection: React.FC<CommunityModerationSectionProps> = ({
  isPersian,
  selectedCommunity,
  peerLinkPeerId,
  setPeerLinkPeerId,
  communityRequests,
  loadingCommunityRequests,
  targetParticipantId,
  setTargetParticipantId,
  participantJoinedChats,
  loadingParticipantChats,
  actionProcessing,
  onTogglePeerLink,
  onGetPeerLinkRequests,
  onToggleAllApprovals,
  onTogglePeerLinkApproval,
  onGetParticipantJoinedChats,
  onToggleParticipantBanned,
}) => (
  <>
    <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-200">
          {isPersian ? 'مدیریت پیوند پیر و کانال (Peer Link & Requests)' : 'Peer Link & Requests'}
        </span>
        <span className="text-[10px] text-gray-400 font-mono">
          {selectedCommunity ? `Selected: ${selectedCommunity?.title || selectedCommunity?.id || 'Active'}` : 'No community selected'}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="text"
          value={peerLinkPeerId}
          onChange={(e) => setPeerLinkPeerId(e.target.value)}
          placeholder={isPersian ? 'شناسه پیر/کانال (@channel یا ID)...' : 'Peer/Channel ID...'}
          className="bg-dark-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onTogglePeerLink(selectedCommunity, peerLinkPeerId, true)}
            disabled={actionProcessing || !selectedCommunity || !peerLinkPeerId.trim()}
            className="flex-1 px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-1 transition-all disabled:opacity-50 cursor-pointer"
          >
            {actionProcessing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5" />}
            <span>{isPersian ? 'پیوند پیر' : 'Link Peer'}</span>
          </button>
          <button
            type="button"
            onClick={() => onGetPeerLinkRequests(selectedCommunity)}
            disabled={loadingCommunityRequests || !selectedCommunity}
            className="px-2.5 py-1.5 rounded-xl bg-dark-900 hover:bg-dark-700 text-gray-300 border border-white/10 text-xs transition-all disabled:opacity-50 cursor-pointer"
          >
            <Search className={`w-3.5 h-3.5 ${loadingCommunityRequests ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
      {communityRequests && communityRequests.length > 0 && (
        <div className="pt-2 border-t border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-cyan-300">
              {isPersian ? 'درخواست‌های معلق پیوند:' : 'Pending Link Requests:'} ({communityRequests.length})
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" onClick={() => onToggleAllApprovals(selectedCommunity, false)} disabled={actionProcessing} className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-[10px] font-semibold cursor-pointer">
                {isPersian ? 'تأیید همه' : 'Approve All'}
              </button>
              <button type="button" onClick={() => onToggleAllApprovals(selectedCommunity, true)} disabled={actionProcessing} className="px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 text-[10px] font-semibold cursor-pointer">
                {isPersian ? 'رد همه' : 'Reject All'}
              </button>
            </div>
          </div>
          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {communityRequests.map((req: any, idx: number) => {
              const reqPeer = req?.peer || req?.peerId || req?.userId || `Peer #${idx + 1}`
              const reqPeerStr = typeof reqPeer === 'object' ? String(reqPeer?.userId || reqPeer?.channelId || idx) : String(reqPeer)
              return (
                <div key={req?.id || idx} className="p-2 rounded-lg bg-dark-900 border border-white/5 flex items-center justify-between text-xs">
                  <span className="font-mono text-gray-300 text-[11px]">{reqPeerStr}</span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => onTogglePeerLinkApproval(selectedCommunity, reqPeerStr, false)} disabled={actionProcessing} className="p-1 rounded bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 cursor-pointer">
                      <Check className="w-3 h-3" />
                    </button>
                    <button type="button" onClick={() => onTogglePeerLinkApproval(selectedCommunity, reqPeerStr, true)} disabled={actionProcessing} className="p-1 rounded bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 cursor-pointer">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>

    <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-gray-200">
          {isPersian ? 'بررسی چت‌ها و مدیریت اعضای جامعه (Participant Moderation)' : 'Participant Moderation'}
        </span>
        <span className="text-[10px] text-cyan-400 font-mono">communities.getParticipantJoinedChats</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <input
          type="text"
          value={targetParticipantId}
          onChange={(e) => setTargetParticipantId(e.target.value)}
          placeholder={isPersian ? 'شناسه کاربر (User ID)...' : 'Participant User ID...'}
          className="bg-dark-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500 font-mono sm:col-span-2"
        />
        <button
          type="button"
          onClick={() => onGetParticipantJoinedChats(selectedCommunity, targetParticipantId)}
          disabled={loadingParticipantChats || !selectedCommunity || !targetParticipantId.trim()}
          className="px-3 py-1.5 rounded-xl bg-dark-900 hover:bg-dark-700 border border-white/10 text-gray-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
        >
          {loadingParticipantChats ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
          <span>{isPersian ? 'استعلام چت‌ها' : 'Inspect Chats'}</span>
        </button>
      </div>
      {participantJoinedChats && participantJoinedChats.length > 0 && (
        <div className="p-2.5 rounded-xl bg-dark-900 border border-white/5 space-y-1.5">
          <div className="text-[11px] font-semibold text-gray-300">
            {isPersian ? 'چت‌های عضویت‌یافته کاربر در این جامعه:' : 'Chats joined by user in community:'}
          </div>
          <div className="space-y-1">
            {participantJoinedChats.map((chat: any, idx: number) => (
              <div key={chat?.id || idx} className="text-[11px] font-mono text-cyan-300 bg-dark-800 p-1.5 rounded">
                {chat?.title || chat?.id || JSON.stringify(chat)}
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/5">
        <button
          type="button"
          onClick={() => onToggleParticipantBanned(selectedCommunity, targetParticipantId, true)}
          disabled={actionProcessing || !selectedCommunity || !targetParticipantId.trim()}
          className="px-3 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1 disabled:opacity-50 cursor-pointer"
        >
          <Check className="w-3 h-3" />
          <span>{isPersian ? 'رفع بن کاربر' : 'Unban User'}</span>
        </button>
        <button
          type="button"
          onClick={() => onToggleParticipantBanned(selectedCommunity, targetParticipantId, false)}
          disabled={actionProcessing || !selectedCommunity || !targetParticipantId.trim()}
          className="px-3 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold flex items-center gap-1 disabled:opacity-50 cursor-pointer"
        >
          <AlertTriangle className="w-3 h-3" />
          <span>{isPersian ? 'بن کاربر از جامعه' : 'Ban User from Community'}</span>
        </button>
      </div>
    </div>
  </>
)
