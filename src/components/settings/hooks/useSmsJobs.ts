import { useState, useEffect, useCallback } from 'react'

export function useSmsJobs(targetAccountId: string, isPersian: boolean) {
  const [smsEligibility, setSmsEligibility] = useState<any>(null)
  const [loadingEligibility, setLoadingEligibility] = useState(false)
  const [smsStatus, setSmsStatus] = useState<any>(null)
  const [loadingSmsStatus, setLoadingSmsStatus] = useState(false)
  const [smsAllowInternational, setSmsAllowInternational] = useState(false)
  const [isUpdatingSmsSettings, setIsUpdatingSmsSettings] = useState(false)
  const [smsJobId, setSmsJobId] = useState('')
  const [smsJobData, setSmsJobData] = useState<any>(null)
  const [loadingSmsJob, setLoadingSmsJob] = useState(false)
  const [smsJobErrorMsg, setSmsJobErrorMsg] = useState('')
  const [isFinishingJob, setIsFinishingJob] = useState(false)
  const [isJoiningLeavingSms, setIsJoiningLeavingSms] = useState(false)
  const [smsFeedbackToast, setSmsFeedbackToast] = useState<string | null>(null)

  const checkSmsEligibility = useCallback(async () => {
    if (!targetAccountId) return
    setLoadingEligibility(true)
    try {
      const res = await (window as any).guidegram?.smsjobsIsEligibleToJoinRaw?.(targetAccountId, {})
      if (res !== undefined) setSmsEligibility(res ?? false)
    } catch (_) {
    } finally {
      setLoadingEligibility(false)
    }
  }, [targetAccountId])

  const loadSmsStatus = useCallback(async () => {
    if (!targetAccountId) return
    setLoadingSmsStatus(true)
    try {
      const res = await (window as any).guidegram?.smsjobsGetStatusRaw?.(targetAccountId, {})
      setSmsStatus(res)
      if (res && typeof res.allow_international === 'boolean') {
        setSmsAllowInternational(res.allow_international)
      }
    } catch (_) {
    } finally {
      setLoadingSmsStatus(false)
    }
  }, [targetAccountId])

  useEffect(() => {
    void checkSmsEligibility()
    void loadSmsStatus()
  }, [checkSmsEligibility, loadSmsStatus])

  const handleJoinSms = useCallback(async () => {
    if (!targetAccountId) return
    setIsJoiningLeavingSms(true)
    setSmsFeedbackToast(null)
    try {
      const ok = await (window as any).guidegram?.smsjobsJoinRaw?.(targetAccountId, {})
      if (ok) {
        setSmsFeedbackToast(isPersian ? 'با موفقیت به شبکه رله پیامک متصل شدید' : 'Successfully joined SMS Relay Jobs')
        await loadSmsStatus()
      } else {
        setSmsFeedbackToast(isPersian ? 'خطا در پیوستن به شبکه' : 'Failed to join SMS network')
      }
    } catch (err: any) {
      setSmsFeedbackToast(err?.message || 'Error joining')
    } finally {
      setIsJoiningLeavingSms(false)
      setTimeout(() => setSmsFeedbackToast(null), 3500)
    }
  }, [targetAccountId, isPersian, loadSmsStatus])

  const handleLeaveSms = useCallback(async () => {
    if (!targetAccountId) return
    setIsJoiningLeavingSms(true)
    setSmsFeedbackToast(null)
    try {
      const ok = await (window as any).guidegram?.smsjobsLeaveRaw?.(targetAccountId, {})
      if (ok) {
        setSmsFeedbackToast(isPersian ? 'از شبکه رله پیامک خارج شدید' : 'Successfully left SMS Relay Jobs')
        await loadSmsStatus()
      } else {
        setSmsFeedbackToast(isPersian ? 'خطا در خروج از شبکه' : 'Failed to leave SMS network')
      }
    } catch (err: any) {
      setSmsFeedbackToast(err?.message || 'Error leaving')
    } finally {
      setIsJoiningLeavingSms(false)
      setTimeout(() => setSmsFeedbackToast(null), 3500)
    }
  }, [targetAccountId, isPersian, loadSmsStatus])

  const handleToggleSmsInternational = useCallback(
    async (val: boolean) => {
      if (!targetAccountId) return
      setIsUpdatingSmsSettings(true)
      try {
        const ok = await (window as any).guidegram?.smsjobsUpdateSettingsRaw?.(targetAccountId, {
          allowInternational: val,
        })
        if (ok) {
          setSmsAllowInternational(val)
          setSmsFeedbackToast(isPersian ? 'تنظیمات ارسال بین‌المللی ذخیره شد' : 'International SMS setting updated')
        } else {
          setSmsFeedbackToast(
            isPersian
              ? 'تغییر این تنظیم فقط پس از عضویت در شبکه رله امکان‌پذیر است'
              : 'You must join the SMS relay network before updating settings'
          )
        }
      } catch (err: any) {
        setSmsFeedbackToast(err?.message || 'Error updating settings')
      } finally {
        setIsUpdatingSmsSettings(false)
        setTimeout(() => setSmsFeedbackToast(null), 3000)
      }
    },
    [targetAccountId, isPersian]
  )

  const handleFetchSmsJob = useCallback(async () => {
    if (!targetAccountId || !smsJobId.trim()) return
    setLoadingSmsJob(true)
    setSmsJobData(null)
    try {
      const res = await (window as any).guidegram?.smsjobsGetSmsJobRaw?.(targetAccountId, {
        jobId: smsJobId.trim(),
      })
      setSmsJobData(res)
    } catch (_) {
    } finally {
      setLoadingSmsJob(false)
    }
  }, [targetAccountId, smsJobId])

  const handleFinishSmsJob = useCallback(
    async (hasError: boolean) => {
      if (!targetAccountId || !smsJobId.trim()) return
      setIsFinishingJob(true)
      try {
        const ok = await (window as any).guidegram?.smsjobsFinishJobRaw?.(targetAccountId, {
          jobId: smsJobId.trim(),
          error: hasError ? smsJobErrorMsg.trim() || 'JOB_FAILED' : undefined,
        })
        if (ok) {
          setSmsFeedbackToast(
            hasError
              ? isPersian
                ? 'گزارش خطای پیامک ثبت شد'
                : 'Job failure reported'
              : isPersian
              ? 'تکمیل موفقیت‌آمیز پیامک ثبت شد'
              : 'Job marked as finished'
          )
          setSmsJobData(null)
          await loadSmsStatus()
        }
      } catch (err: any) {
        setSmsFeedbackToast(err?.message || 'Error finishing job')
      } finally {
        setIsFinishingJob(false)
        setTimeout(() => setSmsFeedbackToast(null), 3000)
      }
    },
    [targetAccountId, smsJobId, smsJobErrorMsg, isPersian, loadSmsStatus]
  )

  return {
    smsEligibility,
    loadingEligibility,
    smsStatus,
    loadingSmsStatus,
    smsAllowInternational,
    isUpdatingSmsSettings,
    smsJobId,
    setSmsJobId,
    smsJobData,
    loadingSmsJob,
    smsJobErrorMsg,
    setSmsJobErrorMsg,
    isFinishingJob,
    isJoiningLeavingSms,
    smsFeedbackToast,
    setSmsFeedbackToast,
    checkSmsEligibility,
    loadSmsStatus,
    handleJoinSms,
    handleLeaveSms,
    handleToggleSmsInternational,
    handleFetchSmsJob,
    handleFinishSmsJob,
  }
}
