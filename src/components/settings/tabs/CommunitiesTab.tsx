import React from 'react'
import { AlertTriangle, Info, Loader2, Plus, RefreshCw, Users } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { useCommunities } from '../hooks/useCommunities'
import { SettingsTabProps } from '../types'
import { CommunityModerationSection } from './CommunityModerationSection'

const CommunitiesTab: React.FC<SettingsTabProps> = ({ targetAccountId }) => {
  const { language } = useI18n()
  const isPersian = language === 'fa'
  const c = useCommunities(targetAccountId, isPersian)

  return (
    <div className="space-y-5 animate-in fade-in duration-100">
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-gray-200">
                {isPersian ? 'جامعه‌ها و هاب‌های تلگرام (Communities & Hubs)' : 'Telegram Communities & Hubs'}
              </div>
              <div className="text-[11px] text-gray-400">
                {isPersian
                  ? 'مدیریت هاب‌های گفتگو، لینک کانال‌ها، پیوند پیرها و کنترل عضویت لایه ۲۳۲'
                  : 'Manage conversation hubs, link channels/peers, handle join requests, and moderate participants'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={c.loadJoinedCommunities}
            disabled={c.loadingCommunities}
            className="p-1.5 rounded-lg bg-dark-900 border border-white/10 text-gray-300 hover:text-white transition-all disabled:opacity-50 cursor-pointer"
            title={isPersian ? 'بروزرسانی لیست جامعه‌ها' : 'Refresh Communities'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${c.loadingCommunities ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {c.communitiesToast && (
          <div className="mt-2 p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-xs flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{c.communitiesToast}</span>
          </div>
        )}
        {c.communitiesError && (
          <div className="mt-2 p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{c.communitiesError}</span>
          </div>
        )}
      </div>

      {/* Create New Community */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-200">
            {isPersian ? 'ساخت جامعه جدید (Create Community Hub)' : 'Create Community Hub'}
          </span>
          <span className="text-[10px] text-cyan-400 font-mono">communities.create</span>
        </div>
        <div className="space-y-2">
          <input
            type="text"
            value={c.newCommunityTitle}
            onChange={(e) => c.setNewCommunityTitle(e.target.value)}
            placeholder={isPersian ? 'نام جامعه (مثلاً: توسعه‌دهندگان، کتاب‌خوانان)' : 'Community Title (e.g. Developers Hub)'}
            className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500"
          />
          <textarea
            value={c.newCommunityAbout}
            onChange={(e) => c.setNewCommunityAbout(e.target.value)}
            rows={2}
            placeholder={isPersian ? 'توضیحات و مرام‌نامه جامعه...' : 'Community description / mission...'}
            className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-cyan-500 resize-none font-mono text-[11px]"
          />
          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 cursor-pointer text-xs text-gray-400">
              <input
                type="checkbox"
                checked={c.newCommunityHidden}
                onChange={(e) => c.setNewCommunityHidden(e.target.checked)}
                className="rounded border-white/10 text-cyan-600 focus:ring-0"
              />
              <span>{isPersian ? 'مخفی در لیست عمومی (Hidden)' : 'Hidden from public directory'}</span>
            </label>
            <button
              type="button"
              onClick={c.handleCreateCommunity}
              disabled={c.creatingCommunity || c.actionProcessing || !c.newCommunityTitle.trim()}
              className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-glow disabled:opacity-50 cursor-pointer"
            >
              {c.creatingCommunity ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isPersian ? 'ایجاد جامعه' : 'Create Community'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Joined Communities */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-200">
              {isPersian ? 'جامعه‌های من (Joined Communities)' : 'Joined Communities'}
            </span>
            {c.joinedCommunitiesList && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-cyan-500/10 text-cyan-300">
                {c.joinedCommunitiesList.length}
              </span>
            )}
          </div>
          <span className="text-[10px] text-gray-400 font-mono">communities.getJoinedCommunities</span>
        </div>

        {c.loadingCommunities ? (
          <div className="py-6 flex items-center justify-center gap-2 text-xs text-gray-400">
            <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
            <span>{isPersian ? 'در حال دریافت لیست جامعه‌ها...' : 'Loading joined communities...'}</span>
          </div>
        ) : !c.joinedCommunitiesList || c.joinedCommunitiesList.length === 0 ? (
          <div className="p-4 rounded-xl bg-dark-900/40 border border-white/5 text-center space-y-1">
            <div className="text-xs text-gray-400">{isPersian ? 'هیچ جامعه‌ای یافت نشد.' : 'No joined communities found.'}</div>
            <div className="text-[11px] text-gray-500">
              {isPersian ? 'با فرم بالا اولین جامعه خود را بسازید.' : 'Create a community above to get started.'}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {c.joinedCommunitiesList.map((comm: any, idx: number) => {
              const commId = String(comm?.id || comm?.communityId || idx + 1)
              const title = comm?.title || comm?.name || `Community #${commId}`
              const isSelected =
                c.selectedCommunity &&
                (c.selectedCommunity?.id === comm?.id || c.selectedCommunity === comm || c.selectedCommunity === commId)
              const isCollapsed = Boolean(comm?.collapsed)
              return (
                <div
                  key={commId}
                  className={`p-3 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                    isSelected ? 'bg-cyan-950/20 border-cyan-500/40 shadow-sm' : 'bg-dark-900 border-white/5 hover:border-cyan-500/20'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-gray-200">{title}</span>
                      <span className="text-[10px] text-gray-500 font-mono">ID: {commId}</span>
                    </div>
                    {comm?.about && <p className="text-[11px] text-gray-400 line-clamp-1">{comm.about}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => c.handleToggleCommunityCollapsed(comm, !isCollapsed)}
                      disabled={c.actionProcessing}
                      className="px-2.5 py-1 rounded-lg bg-dark-800 hover:bg-dark-700 text-gray-300 border border-white/10 text-[11px] font-medium transition-all cursor-pointer"
                    >
                      {isCollapsed ? (isPersian ? 'بازکردن' : 'Expand') : isPersian ? 'بستن' : 'Collapse'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        c.setSelectedCommunity(comm)
                        void c.handleGetPeerLinkRequests(comm)
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-all cursor-pointer ${
                        isSelected ? 'bg-cyan-600 text-white' : 'bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 border border-cyan-500/30'
                      }`}
                    >
                      <span>{isPersian ? 'مدیریت و لینک‌ها' : 'Manage Links'}</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <CommunityModerationSection
        isPersian={isPersian}
        selectedCommunity={c.selectedCommunity}
        peerLinkPeerId={c.peerLinkPeerId}
        setPeerLinkPeerId={c.setPeerLinkPeerId}
        communityRequests={c.communityRequests}
        loadingCommunityRequests={c.loadingCommunityRequests}
        targetParticipantId={c.targetParticipantId}
        setTargetParticipantId={c.setTargetParticipantId}
        participantJoinedChats={c.participantJoinedChats}
        loadingParticipantChats={c.loadingParticipantChats}
        actionProcessing={c.actionProcessing}
        onTogglePeerLink={c.handleTogglePeerLink}
        onGetPeerLinkRequests={c.handleGetPeerLinkRequests}
        onToggleAllApprovals={c.handleToggleAllApprovals}
        onTogglePeerLinkApproval={c.handleTogglePeerLinkApproval}
        onGetParticipantJoinedChats={c.handleGetParticipantJoinedChats}
        onToggleParticipantBanned={c.handleToggleParticipantBanned}
      />
    </div>
  )
}

export default CommunitiesTab
