import { useState, useEffect, useCallback } from 'react'

export function useCommunities(targetAccountId: string, isPersian: boolean) {
  const [joinedCommunitiesList, setJoinedCommunitiesList] = useState<any[] | null>(null)
  const [loadingCommunities, setLoadingCommunities] = useState(false)
  const [communitiesError, setCommunitiesError] = useState<string | null>(null)
  const [newCommunityTitle, setNewCommunityTitle] = useState('')
  const [newCommunityAbout, setNewCommunityAbout] = useState('')
  const [newCommunityHidden, setNewCommunityHidden] = useState(false)
  const [creatingCommunity, setCreatingCommunity] = useState(false)
  const [selectedCommunity, setSelectedCommunity] = useState<any | null>(null)
  const [communityRequests, setCommunityRequests] = useState<any[] | null>(null)
  const [loadingCommunityRequests, setLoadingCommunityRequests] = useState(false)
  const [peerLinkPeerId, setPeerLinkPeerId] = useState('')
  const [targetParticipantId, setTargetParticipantId] = useState('')
  const [participantJoinedChats, setParticipantJoinedChats] = useState<any[] | null>(null)
  const [loadingParticipantChats, setLoadingParticipantChats] = useState(false)
  const [communitiesToast, setCommunitiesToast] = useState<string | null>(null)
  const [actionProcessing, setActionProcessing] = useState(false)

  const loadJoinedCommunities = useCallback(async () => {
    if (!targetAccountId) return
    setLoadingCommunities(true)
    setCommunitiesError(null)
    try {
      const res = await (window as any).guidegram?.communitiesGetJoinedCommunitiesRaw?.(targetAccountId, {})
      const list = res?.communities || res?.chats || res?.result || (Array.isArray(res) ? res : [])
      setJoinedCommunitiesList(list)
    } catch (err: any) {
      setCommunitiesError(err?.message || (isPersian ? 'خطا در بارگذاری جامعه‌ها' : 'Failed to load communities'))
    } finally {
      setLoadingCommunities(false)
    }
  }, [targetAccountId, isPersian])

  useEffect(() => {
    void loadJoinedCommunities()
  }, [loadJoinedCommunities])

  const handleCreateCommunity = useCallback(async () => {
    if (!targetAccountId || !newCommunityTitle.trim()) return
    setCreatingCommunity(true)
    try {
      await (window as any).guidegram?.communitiesCreateRaw?.(targetAccountId, {
        title: newCommunityTitle.trim(),
        about: newCommunityAbout.trim() || undefined,
        hidden: newCommunityHidden,
      })
      setCommunitiesToast(isPersian ? 'جامعه جدید با موفقیت ایجاد شد' : 'Community created successfully')
      setNewCommunityTitle('')
      setNewCommunityAbout('')
      await loadJoinedCommunities()
    } catch (err: any) {
      setCommunitiesToast(err?.message || 'Error creating community')
    } finally {
      setCreatingCommunity(false)
      setTimeout(() => setCommunitiesToast(null), 3000)
    }
  }, [targetAccountId, newCommunityTitle, newCommunityAbout, newCommunityHidden, isPersian, loadJoinedCommunities])

  const handleToggleCommunityCollapsed = useCallback(
    async (communityObj: any, collapsed: boolean) => {
      if (!targetAccountId || !communityObj) return
      setActionProcessing(true)
      try {
        await (window as any).guidegram?.communitiesToggleCommunityCollapsedInDialogsRaw?.(targetAccountId, {
          community: communityObj,
          collapsed,
        })
        setCommunitiesToast(isPersian ? 'وضعیت جمع‌شدن جامعه تغییر کرد' : 'Collapse status updated')
        await loadJoinedCommunities()
      } catch (err: any) {
        setCommunitiesToast(err?.message || 'Error toggling collapsed state')
      } finally {
        setActionProcessing(false)
        setTimeout(() => setCommunitiesToast(null), 3000)
      }
    },
    [targetAccountId, isPersian, loadJoinedCommunities]
  )

  const handleGetPeerLinkRequests = useCallback(
    async (communityObj: any) => {
      if (!targetAccountId || !communityObj) return
      setSelectedCommunity(communityObj)
      setLoadingCommunityRequests(true)
      setCommunityRequests(null)
      try {
        const res = await (window as any).guidegram?.communitiesGetPeerLinkRequestsRaw?.(targetAccountId, {
          community: communityObj,
          limit: 50,
        })
        const reqs = res?.requests || res?.users || (Array.isArray(res) ? res : [])
        setCommunityRequests(reqs)
      } catch (err: any) {
        setCommunitiesToast(err?.message || 'Error fetching link requests')
      } finally {
        setLoadingCommunityRequests(false)
      }
    },
    [targetAccountId]
  )

  const handleTogglePeerLink = useCallback(
    async (communityObj: any, peerId: string, visible: boolean, hidden?: boolean, deleted?: boolean) => {
      if (!targetAccountId || !communityObj || !peerId) return
      setActionProcessing(true)
      try {
        await (window as any).guidegram?.communitiesTogglePeerLinkRaw?.(targetAccountId, {
          community: communityObj,
          peerId,
          visible,
          hidden,
          deleted,
        })
        setCommunitiesToast(isPersian ? 'پیوند گفتگو با جامعه به‌روز شد' : 'Peer link updated')
      } catch (err: any) {
        setCommunitiesToast(err?.message || 'Error toggling peer link')
      } finally {
        setActionProcessing(false)
        setTimeout(() => setCommunitiesToast(null), 3000)
      }
    },
    [targetAccountId, isPersian]
  )

  const handleTogglePeerLinkApproval = useCallback(
    async (communityObj: any, peerId: string, reject = false) => {
      if (!targetAccountId || !communityObj || !peerId) return
      setActionProcessing(true)
      try {
        await (window as any).guidegram?.communitiesTogglePeerLinkRequestApprovalRaw?.(targetAccountId, {
          community: communityObj,
          peerId,
          reject,
        })
        setCommunitiesToast(
          reject
            ? isPersian
              ? 'درخواست اتصال رد شد'
              : 'Request rejected'
            : isPersian
            ? 'درخواست اتصال تایید شد'
            : 'Request approved'
        )
        await handleGetPeerLinkRequests(communityObj)
      } catch (err: any) {
        setCommunitiesToast(err?.message || 'Error updating link approval')
      } finally {
        setActionProcessing(false)
        setTimeout(() => setCommunitiesToast(null), 3000)
      }
    },
    [targetAccountId, isPersian, handleGetPeerLinkRequests]
  )

  const handleToggleAllApprovals = useCallback(
    async (communityObj: any, reject = false) => {
      if (!targetAccountId || !communityObj) return
      setActionProcessing(true)
      try {
        await (window as any).guidegram?.communitiesToggleAllPeerLinkRequestApprovalRaw?.(targetAccountId, {
          community: communityObj,
          reject,
        })
        setCommunitiesToast(
          reject
            ? isPersian
              ? 'تمام درخواست‌ها رد شدند'
              : 'All requests rejected'
            : isPersian
            ? 'تمام درخواست‌ها تایید شدند'
            : 'All requests approved'
        )
        await handleGetPeerLinkRequests(communityObj)
      } catch (err: any) {
        setCommunitiesToast(err?.message || 'Error updating all link approvals')
      } finally {
        setActionProcessing(false)
        setTimeout(() => setCommunitiesToast(null), 3000)
      }
    },
    [targetAccountId, isPersian, handleGetPeerLinkRequests]
  )

  const handleGetParticipantJoinedChats = useCallback(
    async (communityObj: any, participantId: string) => {
      if (!targetAccountId || !communityObj || !participantId) return
      setLoadingParticipantChats(true)
      setParticipantJoinedChats(null)
      try {
        const res = await (window as any).guidegram?.communitiesGetParticipantJoinedChatsRaw?.(targetAccountId, {
          community: communityObj,
          participantId,
        })
        const chats = res?.chats || res?.result || (Array.isArray(res) ? res : [])
        setParticipantJoinedChats(chats)
      } catch (err: any) {
        setCommunitiesToast(err?.message || 'Error fetching participant chats')
      } finally {
        setLoadingParticipantChats(false)
      }
    },
    [targetAccountId]
  )

  const handleToggleParticipantBanned = useCallback(
    async (communityObj: any, participantId: string, unban = false) => {
      if (!targetAccountId || !communityObj || !participantId) return
      setActionProcessing(true)
      try {
        await (window as any).guidegram?.communitiesToggleParticipantBannedRaw?.(targetAccountId, {
          community: communityObj,
          participantId,
          unban,
        })
        setCommunitiesToast(
          unban
            ? isPersian
              ? 'کاربر از بن خارج شد'
              : 'Participant unbanned'
            : isPersian
            ? 'کاربر در جامعه بن شد'
            : 'Participant banned'
        )
      } catch (err: any) {
        setCommunitiesToast(err?.message || 'Error banning/unbanning participant')
      } finally {
        setActionProcessing(false)
        setTimeout(() => setCommunitiesToast(null), 3000)
      }
    },
    [targetAccountId, isPersian]
  )

  return {
    joinedCommunitiesList,
    loadingCommunities,
    communitiesError,
    newCommunityTitle,
    setNewCommunityTitle,
    newCommunityAbout,
    setNewCommunityAbout,
    newCommunityHidden,
    setNewCommunityHidden,
    creatingCommunity,
    selectedCommunity,
    setSelectedCommunity,
    communityRequests,
    loadingCommunityRequests,
    peerLinkPeerId,
    setPeerLinkPeerId,
    targetParticipantId,
    setTargetParticipantId,
    participantJoinedChats,
    loadingParticipantChats,
    communitiesToast,
    actionProcessing,
    loadJoinedCommunities,
    handleCreateCommunity,
    handleToggleCommunityCollapsed,
    handleGetPeerLinkRequests,
    handleTogglePeerLink,
    handleTogglePeerLinkApproval,
    handleToggleAllApprovals,
    handleGetParticipantJoinedChats,
    handleToggleParticipantBanned,
  }
}
