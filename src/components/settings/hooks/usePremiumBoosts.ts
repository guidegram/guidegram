import { useState, useEffect, useCallback } from 'react'

export function usePremiumBoosts(targetAccountId: string, isPersian: boolean) {
  const [myBoostsData, setMyBoostsData] = useState<any>(null)
  const [loadingMyBoosts, setLoadingMyBoosts] = useState(false)
  const [boostTargetPeer, setBoostTargetPeer] = useState('')
  const [boostSlotsCount, setBoostSlotsCount] = useState('1')
  const [boostsStatusData, setBoostsStatusData] = useState<any>(null)
  const [loadingBoostsStatus, setLoadingBoostsStatus] = useState(false)
  const [applyingBoost, setApplyingBoost] = useState(false)
  const [boostFeedback, setBoostFeedback] = useState<string | null>(null)
  const [boostsListData, setBoostsListData] = useState<any>(null)
  const [loadingBoostsList, setLoadingBoostsList] = useState(false)
  const [userBoostsTargetUser, setUserBoostsTargetUser] = useState('')
  const [userBoostsData, setUserBoostsData] = useState<any>(null)
  const [loadingUserBoosts, setLoadingUserBoosts] = useState(false)

  const loadMyBoosts = useCallback(async () => {
    if (!targetAccountId) return
    setLoadingMyBoosts(true)
    try {
      const api = (window as any).guidegram
      if (api?.premiumGetMyBoostsRaw) {
        const res = await api.premiumGetMyBoostsRaw(targetAccountId, {})
        setMyBoostsData(res)
      }
    } catch (_) {
    } finally {
      setLoadingMyBoosts(false)
    }
  }, [targetAccountId])

  useEffect(() => {
    void loadMyBoosts()
  }, [loadMyBoosts])

  const handleCheckBoostsStatus = useCallback(async () => {
    if (!targetAccountId || !boostTargetPeer.trim()) return
    setLoadingBoostsStatus(true)
    setBoostFeedback(null)
    try {
      const api = (window as any).guidegram
      if (api?.premiumGetBoostsStatusRaw) {
        const res = await api.premiumGetBoostsStatusRaw(targetAccountId, {
          peerId: boostTargetPeer.trim(),
        })
        setBoostsStatusData(res)
      }
    } catch (err: any) {
      setBoostFeedback(err?.message || 'Error checking boost status')
    } finally {
      setLoadingBoostsStatus(false)
    }
  }, [targetAccountId, boostTargetPeer])

  const handleApplyBoost = useCallback(async () => {
    if (!targetAccountId || !boostTargetPeer.trim()) return
    setApplyingBoost(true)
    setBoostFeedback(null)
    try {
      const api = (window as any).guidegram
      if (api?.premiumApplyBoostRaw) {
        await api.premiumApplyBoostRaw(targetAccountId, {
          peerId: boostTargetPeer.trim(),
          slots: parseInt(boostSlotsCount, 10) || 1,
        })
        setBoostFeedback(isPersian ? 'بوست با موفقیت اعمال شد' : 'Boost applied successfully')
        void loadMyBoosts()
        void handleCheckBoostsStatus()
      }
    } catch (err: any) {
      setBoostFeedback(err?.message || 'Failed to apply boost')
    } finally {
      setApplyingBoost(false)
    }
  }, [targetAccountId, boostTargetPeer, boostSlotsCount, isPersian, loadMyBoosts, handleCheckBoostsStatus])

  const handleGetBoostsList = useCallback(async () => {
    if (!targetAccountId || !boostTargetPeer.trim()) return
    setLoadingBoostsList(true)
    try {
      const api = (window as any).guidegram
      if (api?.premiumGetBoostsListRaw) {
        const res = await api.premiumGetBoostsListRaw(targetAccountId, {
          peerId: boostTargetPeer.trim(),
          limit: 30,
        })
        setBoostsListData(res)
      }
    } catch (_) {
    } finally {
      setLoadingBoostsList(false)
    }
  }, [targetAccountId, boostTargetPeer])

  const handleGetUserBoosts = useCallback(async () => {
    if (!targetAccountId || !boostTargetPeer.trim() || !userBoostsTargetUser.trim()) return
    setLoadingUserBoosts(true)
    try {
      const api = (window as any).guidegram
      if (api?.premiumGetUserBoostsRaw) {
        const res = await api.premiumGetUserBoostsRaw(targetAccountId, {
          peerId: boostTargetPeer.trim(),
          userIdId: userBoostsTargetUser.trim(),
        })
        setUserBoostsData(res)
      }
    } catch (_) {
    } finally {
      setLoadingUserBoosts(false)
    }
  }, [targetAccountId, boostTargetPeer, userBoostsTargetUser])

  return {
    myBoostsData,
    loadingMyBoosts,
    boostTargetPeer,
    setBoostTargetPeer,
    boostSlotsCount,
    setBoostSlotsCount,
    boostsStatusData,
    loadingBoostsStatus,
    applyingBoost,
    boostFeedback,
    boostsListData,
    loadingBoostsList,
    userBoostsTargetUser,
    setUserBoostsTargetUser,
    userBoostsData,
    loadingUserBoosts,
    loadMyBoosts,
    handleCheckBoostsStatus,
    handleApplyBoost,
    handleGetBoostsList,
    handleGetUserBoosts,
  }
}
