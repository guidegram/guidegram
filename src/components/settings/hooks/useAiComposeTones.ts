import { useState, useEffect, useCallback } from 'react'

export function useAiComposeTones(targetAccountId: string, isPersian: boolean) {
  const [aiTonesList, setAiTonesList] = useState<any[] | null>(null)
  const [loadingAiTones, setLoadingAiTones] = useState(false)
  const [aiTonesError, setAiTonesError] = useState<string | null>(null)
  const [aiNewToneTitle, setAiNewToneTitle] = useState('')
  const [aiNewTonePrompt, setAiNewTonePrompt] = useState('')
  const [aiCreatingTone, setAiCreatingTone] = useState(false)
  const [selectedAiTone, setSelectedAiTone] = useState<any | null>(null)
  const [aiToneExample, setAiToneExample] = useState<string | null>(null)
  const [loadingAiExample, setLoadingAiExample] = useState(false)
  const [aiToneToast, setAiToneToast] = useState<string | null>(null)
  const [aiSavingDeleting, setAiSavingDeleting] = useState(false)

  const loadAiTones = useCallback(async () => {
    if (!targetAccountId) return
    setLoadingAiTones(true)
    setAiTonesError(null)
    try {
      const res = await (window as any).guidegram?.aicomposeGetTonesRaw?.(targetAccountId, {})
      const tones = res?.tones || res?.result || (Array.isArray(res) ? res : [])
      setAiTonesList(tones)
    } catch (err: any) {
      setAiTonesError(err?.message || (isPersian ? 'خطا در دریافت لحن‌های هوش مصنوعی' : 'Failed to load AI tones'))
    } finally {
      setLoadingAiTones(false)
    }
  }, [targetAccountId, isPersian])

  useEffect(() => {
    void loadAiTones()
  }, [loadAiTones])

  const handleCreateAiTone = useCallback(async () => {
    if (!targetAccountId || !aiNewToneTitle.trim() || !aiNewTonePrompt.trim()) return
    setAiCreatingTone(true)
    try {
      await (window as any).guidegram?.aicomposeCreateToneRaw?.(targetAccountId, {
        title: aiNewToneTitle.trim(),
        prompt: aiNewTonePrompt.trim(),
        displayAuthor: true,
      })
      setAiToneToast(isPersian ? 'لحن جدید در سرور تلگرام ایجاد شد' : 'Tone created successfully')
      setAiNewToneTitle('')
      setAiNewTonePrompt('')
      await loadAiTones()
    } catch (err: any) {
      setAiToneToast(err?.message || 'Error creating tone')
    } finally {
      setAiCreatingTone(false)
      setTimeout(() => setAiToneToast(null), 3000)
    }
  }, [targetAccountId, aiNewToneTitle, aiNewTonePrompt, isPersian, loadAiTones])

  const handleGetAiToneExample = useCallback(
    async (toneObj: any) => {
      if (!targetAccountId || !toneObj) return
      setLoadingAiExample(true)
      setAiToneExample(null)
      setSelectedAiTone(toneObj)
      try {
        const res = await (window as any).guidegram?.aicomposeGetToneExampleRaw?.(targetAccountId, {
          tone: toneObj,
          num: 1,
        })
        setAiToneExample(res?.text || res?.example || (typeof res === 'string' ? res : JSON.stringify(res, null, 2)))
      } catch (err: any) {
        setAiToneToast(err?.message || 'Error fetching tone example')
      } finally {
        setLoadingAiExample(false)
      }
    },
    [targetAccountId]
  )

  const handleSaveToggleAiTone = useCallback(
    async (toneObj: any, unsave = false) => {
      if (!targetAccountId || !toneObj) return
      setAiSavingDeleting(true)
      try {
        await (window as any).guidegram?.aicomposeSaveToneRaw?.(targetAccountId, { tone: toneObj, unsave })
        setAiToneToast(
          unsave
            ? isPersian
              ? 'لحن از لیست حذف شد'
              : 'Tone unsaved'
            : isPersian
            ? 'لحن در لیست ذخیره‌شده‌ها ذخیره شد'
            : 'Tone saved'
        )
        await loadAiTones()
      } catch (err: any) {
        setAiToneToast(err?.message || 'Error saving tone')
      } finally {
        setAiSavingDeleting(false)
        setTimeout(() => setAiToneToast(null), 3000)
      }
    },
    [targetAccountId, isPersian, loadAiTones]
  )

  const handleDeleteAiTone = useCallback(
    async (toneObj: any) => {
      if (!targetAccountId || !toneObj) return
      setAiSavingDeleting(true)
      try {
        await (window as any).guidegram?.aicomposeDeleteToneRaw?.(targetAccountId, { tone: toneObj })
        setAiToneToast(isPersian ? 'لحن با موفقیت حذف شد' : 'Tone deleted')
        if (selectedAiTone?.id === toneObj?.id) {
          setSelectedAiTone(null)
          setAiToneExample(null)
        }
        await loadAiTones()
      } catch (err: any) {
        setAiToneToast(err?.message || 'Error deleting tone')
      } finally {
        setAiSavingDeleting(false)
        setTimeout(() => setAiToneToast(null), 3000)
      }
    },
    [targetAccountId, isPersian, loadAiTones, selectedAiTone]
  )

  return {
    aiTonesList,
    loadingAiTones,
    aiTonesError,
    aiNewToneTitle,
    setAiNewToneTitle,
    aiNewTonePrompt,
    setAiNewTonePrompt,
    aiCreatingTone,
    selectedAiTone,
    aiToneExample,
    loadingAiExample,
    aiToneToast,
    setAiToneToast,
    aiSavingDeleting,
    loadAiTones,
    handleCreateAiTone,
    handleGetAiToneExample,
    handleSaveToggleAiTone,
    handleDeleteAiTone,
  }
}
