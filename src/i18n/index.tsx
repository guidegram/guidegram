import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react'
import { Language, translations } from './translations'
import {
  TelegramCloudLanguage,
  GUIDEGRAM_TO_TDESKTOP_KEY,
  isCustomGuidegramKey,
  loadCachedLanguages,
  saveCachedLanguages,
  loadCachedLangPack,
  saveCachedLangPack,
  parseTelegramLangPackDifference,
} from './telegramLangPack'

interface I18nContextType {
  language: Language
  setLanguage: (lang: Language) => void
  t: (key: string, params?: Record<string, string | number>, fallback?: string) => string
  isRTL: boolean
  formatNumber: (n: number | string) => string
  formatSendersCount: (count: number) => string
  cloudLanguages: TelegramCloudLanguage[]
  isLoadingLanguages: boolean
  loadTelegramLanguages: (accountId: string) => Promise<TelegramCloudLanguage[]>
  selectTelegramLanguage: (accountId: string, langCode: string) => Promise<void>
}

const I18nContext = createContext<I18nContextType | null>(null)

const RTL_LANGS = new Set(['fa', 'ar', 'he', 'ur', 'ps', 'ckb', 'sd'])

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('guidegram_language')
      if (saved && saved.trim()) return saved
    } catch (_) {}
    return 'en'
  })
  const [cloudLanguages, setCloudLanguages] = useState<TelegramCloudLanguage[]>(() => loadCachedLanguages())
  const [cloudStrings, setCloudStrings] = useState<Record<string, string>>(() => loadCachedLangPack(language))
  const [isLoadingLanguages, setIsLoadingLanguages] = useState(false)

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang)
    setCloudStrings(loadCachedLangPack(lang))
    try {
      localStorage.setItem('guidegram_language', lang)
    } catch (_) {}
  }, [])

  const loadTelegramLanguages = useCallback(async (accountId: string): Promise<TelegramCloudLanguage[]> => {
    const api = (window as any).guidegram
    if (!api?.langpackGetLanguagesRaw || !accountId) return cloudLanguages
    setIsLoadingLanguages(true)
    try {
      const res = await api.langpackGetLanguagesRaw(accountId, { langPack: 'tdesktop' })
      if (Array.isArray(res) && res.length > 0) {
        const mapped: TelegramCloudLanguage[] = res
          .filter((l: any) => l?.langCode)
          .map((l: any) => ({
            langCode: String(l.langCode),
            name: String(l.name || l.langCode),
            nativeName: String(l.nativeName || l.name || l.langCode),
            pluralCode: l.pluralCode ? String(l.pluralCode) : undefined,
            rtl: Boolean(l.rtl),
            official: Boolean(l.official),
            beta: Boolean(l.beta),
            stringsCount: typeof l.stringsCount === 'number' ? l.stringsCount : undefined,
            translatedCount: typeof l.translatedCount === 'number' ? l.translatedCount : undefined,
          }))
        setCloudLanguages(mapped)
        saveCachedLanguages(mapped)
        return mapped
      }
    } catch {
      // fallback to cache
    } finally {
      setIsLoadingLanguages(false)
    }
    return cloudLanguages
  }, [cloudLanguages])

  const selectTelegramLanguage = useCallback(async (accountId: string, langCode: string): Promise<void> => {
    setLanguage(langCode)
    const api = (window as any).guidegram
    if (!api?.langpackGetLangPackRaw || !accountId) return
    setIsLoadingLanguages(true)
    try {
      const diff = await api.langpackGetLangPackRaw(accountId, { langPack: 'tdesktop', langCode })
      const parsed = parseTelegramLangPackDifference(diff)
      if (Object.keys(parsed).length > 0) {
        setCloudStrings(parsed)
        saveCachedLangPack(langCode, parsed)
      }
    } catch {
      // keep cached/local fallback
    } finally {
      setIsLoadingLanguages(false)
    }
  }, [setLanguage])

  const activeMeta = useMemo(
    () => cloudLanguages.find((l) => l.langCode === language),
    [cloudLanguages, language]
  )
  const isRTL = Boolean(activeMeta?.rtl) || RTL_LANGS.has(language.toLowerCase())

  useEffect(() => {
    document.documentElement.setAttribute('lang', language)
    document.documentElement.setAttribute('dir', isRTL ? 'rtl' : 'ltr')
    if (language === 'fa' || isRTL) {
      document.body.classList.add('font-persian')
      document.body.classList.remove('font-latin')
    } else {
      document.body.classList.add('font-latin')
      document.body.classList.remove('font-persian')
    }
  }, [language, isRTL])

  const t = useCallback((key: string, params?: Record<string, string | number>, fallback?: string): string => {
    const localDict = (translations as Record<string, Record<string, string>>)[language]
    let str: string | undefined

    if (isCustomGuidegramKey(key)) {
      str = (localDict && localDict[key]) || (isRTL ? translations.fa[key] : undefined) || translations.en[key]
    } else {
      const mappedTdKey = GUIDEGRAM_TO_TDESKTOP_KEY[key]
      const cloudVal = (mappedTdKey && cloudStrings[mappedTdKey]) || cloudStrings[key]
      if (language !== 'en' && language !== 'fa' && cloudVal) {
        str = cloudVal
      } else {
        str = (localDict && localDict[key]) || cloudVal || translations.en[key]
      }
    }

    if (!str) {
      return fallback !== undefined ? fallback : ''
    }

    if (params) {
      for (const [k, v] of Object.entries(params)) {
        str = str.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v))
      }
    }
    return str
  }, [language, isRTL, cloudStrings])

  const formatNumber = useCallback((n: number | string): string => {
    const str = String(n)
    if (language !== 'fa') return str
    const persianDigits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹']
    return str.replace(/\d/g, (d) => persianDigits[parseInt(d, 10)])
  }, [language])

  const formatSendersCount = useCallback((count: number): string => {
    if (count <= 1) return t('chat.sender_count_single')
    return t('chat.sender_count_multiple', { count: formatNumber(count) })
  }, [t, formatNumber])

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      isRTL,
      formatNumber,
      formatSendersCount,
      cloudLanguages,
      isLoadingLanguages,
      loadTelegramLanguages,
      selectTelegramLanguage,
    }),
    [language, setLanguage, t, isRTL, formatNumber, formatSendersCount, cloudLanguages, isLoadingLanguages, loadTelegramLanguages, selectTelegramLanguage]
  )

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export const useI18n = (): I18nContextType => {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    return {
      language: 'en',
      setLanguage: () => {},
      t: (k: string) => k,
      isRTL: false,
      formatNumber: (n) => String(n),
      formatSendersCount: (c) => `${c} people`,
      cloudLanguages: [],
      isLoadingLanguages: false,
      loadTelegramLanguages: async () => [],
      selectTelegramLanguage: async () => {},
    }
  }
  return ctx
}
