import { useState, useEffect, useCallback } from 'react'
import { BusinessChatLink, BusinessProfile } from '../../../types/telegram'
import { useI18n } from '../../../i18n'

export interface WeeklyOpenItem {
  day: number
  name: string
  enabled: boolean
  start: string
  end: string
}

const DEFAULT_WEEKLY_OPEN: WeeklyOpenItem[] = [
  { day: 1, name: 'Monday', enabled: true, start: '09:00', end: '18:00' },
  { day: 2, name: 'Tuesday', enabled: true, start: '09:00', end: '18:00' },
  { day: 3, name: 'Wednesday', enabled: true, start: '09:00', end: '18:00' },
  { day: 4, name: 'Thursday', enabled: true, start: '09:00', end: '18:00' },
  { day: 5, name: 'Friday', enabled: true, start: '09:00', end: '18:00' },
  { day: 6, name: 'Saturday', enabled: false, start: '10:00', end: '15:00' },
  { day: 0, name: 'Sunday', enabled: false, start: '10:00', end: '15:00' },
]

export function useBusinessSettings(accountId: string) {
  const { t } = useI18n()
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null)
  const [isLoadingBusiness, setIsLoadingBusiness] = useState(false)
  const [businessIntroTitle, setBusinessIntroTitle] = useState('')
  const [businessIntroDesc, setBusinessIntroDesc] = useState('')
  const [businessAddress, setBusinessAddress] = useState('')
  const [businessLat, setBusinessLat] = useState<number | undefined>(undefined)
  const [businessLong, setBusinessLong] = useState<number | undefined>(undefined)
  const [businessTimezone, setBusinessTimezone] = useState('UTC')
  const [businessWeeklyOpen, setBusinessWeeklyOpen] = useState<WeeklyOpenItem[]>(DEFAULT_WEEKLY_OPEN)
  const [businessLinks, setBusinessLinks] = useState<BusinessChatLink[]>([])
  const [newLinkTitle, setNewLinkTitle] = useState('')
  const [newLinkMessage, setNewLinkMessage] = useState('')
  const [isCreatingLink, setIsCreatingLink] = useState(false)
  const [businessToast, setBusinessToast] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState<string | null>(null)

  const flashToast = useCallback(() => {
    setBusinessToast(t('business.saved_success'))
    setTimeout(() => setBusinessToast(null), 3000)
  }, [t])

  const loadBusinessProfile = useCallback(async () => {
    if (!accountId || !window.guidegram?.getBusinessProfile) return
    setIsLoadingBusiness(true)
    try {
      const p = await window.guidegram.getBusinessProfile(accountId)
      setBusinessProfile(p)
      if (p.intro) {
        setBusinessIntroTitle(p.intro.title || '')
        setBusinessIntroDesc(p.intro.description || '')
      }
      if (p.location) {
        setBusinessAddress(p.location.address || '')
        setBusinessLat(p.location.lat)
        setBusinessLong(p.location.long)
      }
      if (p.workHours) {
        setBusinessTimezone(p.workHours.timezoneId || 'UTC')
      }
      setBusinessLinks(p.links || [])
    } catch (err) {
      console.warn('[Settings] Failed to load business profile:', err)
    } finally {
      setIsLoadingBusiness(false)
    }
  }, [accountId])

  useEffect(() => {
    void loadBusinessProfile()
  }, [loadBusinessProfile])

  const handleSaveBusinessIntro = useCallback(async () => {
    if (!accountId || !window.guidegram?.updateBusinessIntro) return
    const ok = await window.guidegram.updateBusinessIntro(accountId, {
      title: businessIntroTitle,
      description: businessIntroDesc,
    })
    if (ok) flashToast()
  }, [accountId, businessIntroTitle, businessIntroDesc, flashToast])

  const handleSaveBusinessHours = useCallback(async () => {
    if (!accountId || !window.guidegram?.updateBusinessWorkHours) return
    const weeklyOpenItems: { startMinute: number; endMinute: number }[] = []
    businessWeeklyOpen.forEach((item) => {
      if (!item.enabled) return
      const [sh, sm] = item.start.split(':').map(Number)
      const [eh, em] = item.end.split(':').map(Number)
      const dayOffset = item.day === 0 ? 6 * 1440 : (item.day - 1) * 1440
      weeklyOpenItems.push({
        startMinute: dayOffset + (sh * 60 + (sm || 0)),
        endMinute: dayOffset + (eh * 60 + (em || 0)),
      })
    })
    const ok = await window.guidegram.updateBusinessWorkHours(accountId, {
      timezoneId: businessTimezone,
      weeklyOpen: weeklyOpenItems,
    })
    if (ok) flashToast()
  }, [accountId, businessTimezone, businessWeeklyOpen, flashToast])

  const handleSaveBusinessLocation = useCallback(async () => {
    if (!accountId || !window.guidegram?.updateBusinessLocation) return
    const ok = await window.guidegram.updateBusinessLocation(accountId, {
      address: businessAddress,
      lat: businessLat,
      long: businessLong,
    })
    if (ok) flashToast()
  }, [accountId, businessAddress, businessLat, businessLong, flashToast])

  const handleCreateBusinessLink = useCallback(async () => {
    if (!accountId || !newLinkMessage.trim() || !window.guidegram?.createBusinessChatLink) return
    setIsCreatingLink(true)
    try {
      const created = await window.guidegram.createBusinessChatLink(accountId, {
        message: newLinkMessage.trim(),
        title: newLinkTitle.trim() || undefined,
      })
      setBusinessLinks((prev) => [created, ...prev])
      setNewLinkMessage('')
      setNewLinkTitle('')
      flashToast()
    } catch (err) {
      console.warn('[Settings] Failed to create business link:', err)
    } finally {
      setIsCreatingLink(false)
    }
  }, [accountId, newLinkMessage, newLinkTitle, flashToast])

  const handleDeleteBusinessLink = useCallback(
    async (slug: string) => {
      if (!accountId || !window.guidegram?.deleteBusinessChatLink) return
      const ok = await window.guidegram.deleteBusinessChatLink(accountId, slug)
      if (ok) setBusinessLinks((prev) => prev.filter((l) => l.slug !== slug))
    },
    [accountId]
  )

  const handleEditBusinessLink = useCallback(
    async (slug: string) => {
      if (!accountId || !window.guidegram?.editBusinessChatLink) return
      const current = businessLinks.find((l) => l.slug === slug)
      const newMsg = prompt('Edit Business Link Message:', current?.message || '')
      if (newMsg === null) return
      const newTitle = prompt('Edit Business Link Title:', current?.title || '') || undefined
      try {
        const updated = await window.guidegram.editBusinessChatLink(accountId, slug, {
          message: newMsg.trim(),
          title: newTitle,
        })
        setBusinessLinks((prev) => prev.map((l) => (l.slug === slug ? updated : l)))
        flashToast()
      } catch (err) {
        console.warn('[Settings] Failed to edit business link:', err)
      }
    },
    [accountId, businessLinks, flashToast]
  )

  return {
    businessProfile,
    isLoadingBusiness,
    businessIntroTitle,
    setBusinessIntroTitle,
    businessIntroDesc,
    setBusinessIntroDesc,
    businessAddress,
    setBusinessAddress,
    businessLat,
    setBusinessLat,
    businessLong,
    setBusinessLong,
    businessTimezone,
    setBusinessTimezone,
    businessWeeklyOpen,
    setBusinessWeeklyOpen,
    businessLinks,
    newLinkTitle,
    setNewLinkTitle,
    newLinkMessage,
    setNewLinkMessage,
    isCreatingLink,
    businessToast,
    copiedLink,
    setCopiedLink,
    handleSaveBusinessIntro,
    handleSaveBusinessHours,
    handleSaveBusinessLocation,
    handleCreateBusinessLink,
    handleDeleteBusinessLink,
    handleEditBusinessLink,
  }
}
