import React, { useState } from 'react'
import { AlertCircle, BatteryCharging, Check, Code, Download, Globe, Heart, Minimize2, PauseCircle, Power, RefreshCw, ShieldCheck } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { useIsMobile } from '../../../utils/useIsMobile'
import { SettingsToggleRow } from '../SettingsPrimitives'
import { SettingsTabProps } from '../types'

const GeneralTab: React.FC<SettingsTabProps> = ({ targetAccountId, draft, updateDraft, onOpenSupport }) => {
  const { t, language, setLanguage, cloudLanguages, isLoadingLanguages, loadTelegramLanguages, selectTelegramLanguage } = useI18n()
  const isPersian = language === 'fa'
  const isMobile = useIsMobile(768)

  const [pauseAnimatedAvatars, setPauseAnimatedAvatars] = useState<boolean>(() =>
    draft.pauseAnimatedAvatars ?? (typeof window !== 'undefined' && localStorage.getItem('guidegram_pause_animated_avatars') === '1')
  )

  const [langPackPlatform, setLangPackPlatform] = useState('tdesktop')
  const [langPackCode, setLangPackCode] = useState('fa')
  const [langPackFromVersion, setLangPackFromVersion] = useState(0)
  const [langPackQueryKeys, setLangPackQueryKeys] = useState('lng_intro, lng_settings_general')
  const [langPackLanguagesList, setLangPackLanguagesList] = useState<any[]>([])
  const [langPackActiveLanguageInfo, setLangPackActiveLanguageInfo] = useState<any>(null)
  const [langPackStringsResult, setLangPackStringsResult] = useState<any[]>([])
  const [langPackDiffResult, setLangPackDiffResult] = useState<any>(null)
  const [langPackLoadingOp, setLangPackLoadingOp] = useState<string | null>(null)
  const [langPackStatus, setLangPackStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)

  const runLangpackOp = async (op: string, fn: () => Promise<void>, errLabel: string) => {
    if (!targetAccountId) return
    setLangPackLoadingOp(op)
    setLangPackStatus(null)
    try {
      await fn()
    } catch (err: any) {
      setLangPackStatus({ type: 'error', message: err?.message || errLabel })
    } finally {
      setLangPackLoadingOp(null)
    }
  }

  const handleLangpackGetLanguages = () =>
    runLangpackOp('getLanguages', async () => {
      const res = await window.guidegram?.langpackGetLanguagesRaw?.(targetAccountId, { langPack: langPackPlatform.trim() || 'tdesktop' })
      const list = Array.isArray(res) ? res : Array.isArray(res?.languages) ? res.languages : []
      setLangPackLanguagesList(list)
      setLangPackStatus({ type: 'success', message: isPersian ? `تعداد ${list.length} زبان رسمی تلگرام دریافت شد (langpack.getLanguages)` : `Fetched ${list.length} official Telegram languages (langpack.getLanguages)` })
    }, isPersian ? 'خطا در دریافت زبان‌ها' : 'Failed to fetch languages')

  const handleLangpackGetLanguage = () =>
    runLangpackOp('getLanguage', async () => {
      const res = await window.guidegram?.langpackGetLanguageRaw?.(targetAccountId, { langPack: langPackPlatform.trim() || 'tdesktop', langCode: langPackCode.trim() || 'fa' })
      setLangPackActiveLanguageInfo(res)
      setLangPackStatus({ type: 'success', message: isPersian ? `مشخصات زبان ${res?.name || langPackCode} دریافت شد (langpack.getLanguage)` : `Fetched language info for ${res?.name || langPackCode} (langpack.getLanguage)` })
    }, isPersian ? 'خطا در دریافت مشخصات زبان' : 'Failed to fetch language info')

  const handleLangpackGetStrings = () => {
    const keys = langPackQueryKeys.split(/[,;\s]+/).map((k) => k.trim()).filter(Boolean)
    if (keys.length === 0) {
      setLangPackStatus({ type: 'error', message: isPersian ? 'حداقل یک کلید ترجمه الزامی است' : 'At least one translation key is required' })
      return
    }
    return runLangpackOp('getStrings', async () => {
      const res = await window.guidegram?.langpackGetStringsRaw?.(targetAccountId, { langPack: langPackPlatform.trim() || 'tdesktop', langCode: langPackCode.trim() || 'fa', keys })
      const strings = Array.isArray(res) ? res : []
      setLangPackStringsResult(strings)
      setLangPackStatus({ type: 'success', message: isPersian ? `تعداد ${strings.length} رشته ترجمه دریافت شد (langpack.getStrings)` : `Fetched ${strings.length} translation strings (langpack.getStrings)` })
    }, isPersian ? 'خطا در استعلام رشته‌های ترجمه' : 'Failed to query translation strings')
  }

  const handleLangpackGetDifference = () =>
    runLangpackOp('getDifference', async () => {
      const res = await window.guidegram?.langpackGetDifferenceRaw?.(targetAccountId, { langPack: langPackPlatform.trim() || 'tdesktop', langCode: langPackCode.trim() || 'fa', fromVersion: Number(langPackFromVersion) || 0 })
      setLangPackDiffResult(res)
      const count = Array.isArray(res?.strings) ? res.strings.length : 0
      setLangPackStatus({ type: 'success', message: isPersian ? `تفاوت‌های نسخه با ${count} رشته جدید دریافت شد (langpack.getDifference)` : `Fetched version diff with ${count} new strings (langpack.getDifference)` })
    }, isPersian ? 'خطا در دریافت تفاوت‌های بسته زبان' : 'Failed to fetch language pack difference')

  const handleLangpackGetLangPack = () =>
    runLangpackOp('getLangPack', async () => {
      const res = await window.guidegram?.langpackGetLangPackRaw?.(targetAccountId, { langPack: langPackPlatform.trim() || 'tdesktop', langCode: langPackCode.trim() || 'fa' })
      setLangPackDiffResult(res)
      const count = Array.isArray(res?.strings) ? res.strings.length : 0
      setLangPackStatus({ type: 'success', message: isPersian ? `کل بسته زبان با ${count} رشته دانلود شد (langpack.getLangPack)` : `Downloaded full language pack with ${count} strings (langpack.getLangPack)` })
    }, isPersian ? 'خطا در دریافت کامل بسته زبان' : 'Failed to download full language pack')

  const handleTogglePauseAnimatedAvatars = (next: boolean) => {
    setPauseAnimatedAvatars(next)
    if (typeof window !== 'undefined') {
      localStorage.setItem('guidegram_pause_animated_avatars', next ? '1' : '0')
      document.documentElement.setAttribute('data-pause-animated-avatars', next ? 'true' : 'false')
      window.dispatchEvent(new CustomEvent('guidegram:power-usage-changed', { detail: { pauseAnimatedAvatars: next } }))
    }
    updateDraft({ pauseAnimatedAvatars: next })
  }

  return (
    <div className="space-y-5 animate-in fade-in duration-100">
      {/* Power Usage Settings (CAP-034) */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-gray-200 flex items-center gap-2">
              <BatteryCharging className="w-4 h-4 text-emerald-400" />
              <span>{isPersian ? 'مصرف انرژی (Power Usage)' : 'Power Usage'}</span>
            </div>
            <div className="text-[11px] text-gray-400">
              {isPersian ? 'کاهش مصرف CPU/باتری با توقف انیمیشن‌های پروفایل در چت‌ها' : 'Save CPU & battery by pausing animated media in chats'}
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
            {pauseAnimatedAvatars ? (isPersian ? 'بهینه' : 'Power Saving') : (isPersian ? 'عادی' : 'Standard')}
          </span>
        </div>
        <div className="rounded-xl bg-dark-850/80 border border-white/5">
          <SettingsToggleRow
            title={isPersian ? 'توقف تصاویر پروفایل متحرک' : 'Pause animated profile pictures'}
            subtitle={isPersian ? 'فریز کردن ویدیو/گیف آواتار کاربران و گروه‌ها روی فریم اول' : 'Freeze animated user & chat profile avatars on their first frame'}
            icon={<PauseCircle className="w-4 h-4 text-amber-400" />}
            checked={pauseAnimatedAvatars}
            onChange={handleTogglePauseAnimatedAvatars}
          />
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-gray-200">{t('settings.language')}</div>
            <div className="text-[11px] text-gray-400">{t('settings.language_desc')}</div>
          </div>
          <Globe className="w-4 h-4 text-primary-400" />
        </div>
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button type="button" onClick={() => setLanguage('en')} className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all flex items-center justify-center gap-2 cursor-pointer ${language === 'en' ? 'bg-primary-600 text-white border-primary-500 shadow-glow' : 'bg-dark-850 text-gray-400 border-white/5 hover:text-white'}`}>
            <span>🇬🇧 {t('settings.lang_en')}</span>
          </button>
          <button type="button" onClick={() => setLanguage('fa')} className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all flex items-center justify-center gap-2 cursor-pointer font-persian ${language === 'fa' ? 'bg-primary-600 text-white border-primary-500 shadow-glow' : 'bg-dark-850 text-gray-400 border-white/5 hover:text-white'}`}>
            <span>🇮🇷 {t('settings.lang_fa')}</span>
          </button>
        </div>
        <div className="pt-3 border-t border-white/5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-gray-300">{isPersian ? 'زبان‌های ابری رسمی تلگرام (LangPack)' : 'Telegram Cloud Languages (LangPack)'}</span>
            <button type="button" disabled={isLoadingLanguages} onClick={() => void loadTelegramLanguages(targetAccountId)} className="px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 text-[11px] font-medium flex items-center gap-1 cursor-pointer disabled:opacity-50">
              <RefreshCw className={`w-3 h-3 ${isLoadingLanguages ? 'animate-spin' : ''}`} />
              <span>{isPersian ? 'دریافت از تلگرام' : 'Sync from Telegram'}</span>
            </button>
          </div>
          {cloudLanguages.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-44 overflow-y-auto pr-1">
              {cloudLanguages.map((lang) => (
                <button key={lang.langCode} type="button" onClick={() => void selectTelegramLanguage(targetAccountId, lang.langCode)} className={`px-2.5 py-1.5 rounded-lg text-[11px] border text-left truncate transition cursor-pointer ${language === lang.langCode ? 'bg-sky-500/25 border-sky-400 text-white font-semibold' : 'bg-dark-900 border-white/5 text-gray-300 hover:text-white'}`} title={`${lang.name} (${lang.langCode})`}>
                  {lang.nativeName} <span className="opacity-60">({lang.langCode})</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Microphase 114: Native Telegram MTProto Langpack Domain Suite */}
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-gray-200 flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-400" />
              <span>{isPersian ? 'پروتکل رسمی بسته‌های زبان تلگرام (Langpack Domain Suite - Microphase 114)' : 'Official Telegram Langpack Protocol (Langpack Domain Suite - Microphase 114)'}</span>
            </div>
            <div className="text-[11px] text-gray-400">{isPersian ? 'همگام‌سازی مستقیم بسته‌های محلی‌سازی، استعلام رشته‌های ترجمه و اطلاعات زبان‌ها با سرور MTProto تلگرام' : 'Direct localization pack sync, translation string queries, and language metadata with Telegram MTProto servers'}</div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">Layer 232 • 5 RPCs</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          <div>
            <label className="block text-[11px] text-gray-400 mb-1">{isPersian ? 'شناسه پلتفرم (Platform Pack)' : 'Platform Pack'}</label>
            <input type="text" value={langPackPlatform} onChange={(e) => setLangPackPlatform(e.target.value)} placeholder="tdesktop / android / ios" className="w-full px-2.5 py-1.5 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-200 font-mono focus:outline-none focus:border-sky-500" />
          </div>
          <div>
            <label className="block text-[11px] text-gray-400 mb-1">{isPersian ? 'کد زبان (Language Code)' : 'Language Code'}</label>
            <input type="text" value={langPackCode} onChange={(e) => setLangPackCode(e.target.value)} placeholder="fa / en / ar" className="w-full px-2.5 py-1.5 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-200 font-mono focus:outline-none focus:border-sky-500" />
          </div>
          <div>
            <label className="block text-[11px] text-gray-400 mb-1">{isPersian ? 'نسخه پایه تفاوت (From Version)' : 'From Version'}</label>
            <input type="number" value={langPackFromVersion} onChange={(e) => setLangPackFromVersion(Number(e.target.value) || 0)} placeholder="0" className="w-full px-2.5 py-1.5 rounded-xl bg-dark-900 border border-white/10 text-xs text-gray-200 font-mono focus:outline-none focus:border-sky-500" />
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <button type="button" onClick={handleLangpackGetLanguages} disabled={langPackLoadingOp === 'getLanguages'} className="py-2 px-3 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/20 text-sky-300 text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50">
            <Globe className="w-3.5 h-3.5" /><span>{isPersian ? 'زبان‌های رسمی' : 'Official Languages'}</span>
          </button>
          <button type="button" onClick={handleLangpackGetLanguage} disabled={langPackLoadingOp === 'getLanguage'} className="py-2 px-3 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/20 text-indigo-300 text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50">
            <ShieldCheck className="w-3.5 h-3.5" /><span>{isPersian ? 'مشخصات زبان' : 'Language Info'}</span>
          </button>
          <button type="button" onClick={handleLangpackGetDifference} disabled={langPackLoadingOp === 'getDifference'} className="py-2 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-300 text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50">
            <RefreshCw className={`w-3.5 h-3.5 ${langPackLoadingOp === 'getDifference' ? 'animate-spin' : ''}`} /><span>{isPersian ? 'تفاوت نسخه' : 'Version Diff'}</span>
          </button>
          <button type="button" onClick={handleLangpackGetLangPack} disabled={langPackLoadingOp === 'getLangPack'} className="py-2 px-3 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/20 text-purple-300 text-xs font-medium transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50">
            <Download className="w-3.5 h-3.5" /><span>{isPersian ? 'دانلود کل پَک' : 'Download Full Pack'}</span>
          </button>
        </div>
        <div className="p-3 rounded-xl bg-dark-900/60 border border-white/5 space-y-2">
          <div className="text-[11px] font-semibold text-gray-300 flex items-center gap-1.5">
            <Code className="w-3.5 h-3.5 text-amber-400" />
            <span>{isPersian ? 'استعلام رشته‌های مشخص زبان (langpack.getStrings)' : 'Query Specific Language Strings (langpack.getStrings)'}</span>
          </div>
          <div className="flex items-center gap-2">
            <input type="text" value={langPackQueryKeys} onChange={(e) => setLangPackQueryKeys(e.target.value)} placeholder="lng_intro, lng_settings_general" className="flex-1 px-3 py-1.5 rounded-xl bg-dark-850 border border-white/10 text-xs text-gray-200 font-mono focus:outline-none focus:border-amber-500" />
            <button type="button" onClick={handleLangpackGetStrings} disabled={langPackLoadingOp === 'getStrings'} className="py-1.5 px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50 whitespace-nowrap">
              <Code className="w-3.5 h-3.5" /><span>{isPersian ? 'استعلام رشته‌ها' : 'Query Strings'}</span>
            </button>
          </div>
        </div>
        {langPackStatus && (
          <div className={`p-2.5 rounded-xl text-xs flex items-center gap-2 ${langPackStatus.type === 'success' ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-300' : 'bg-rose-500/10 border border-rose-500/20 text-rose-300'}`}>
            {langPackStatus.type === 'success' ? <Check className="w-4 h-4 shrink-0 text-emerald-400" /> : <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />}
            <span>{langPackStatus.message}</span>
          </div>
        )}
        {langPackLanguagesList.length > 0 && (
          <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-1.5 rounded-xl bg-dark-900 border border-white/5">
            {langPackLanguagesList.map((l: any, i: number) => (
              <button key={i} type="button" onClick={() => setLangPackCode(l.lang_code || l.langCode || '')} className="px-2 py-0.5 rounded-lg bg-dark-800 hover:bg-sky-500/20 border border-white/5 text-[10px] text-gray-300 font-mono cursor-pointer">
                {l.name || l.native_name || l.nativeName} ({l.lang_code || l.langCode})
              </button>
            ))}
          </div>
        )}
        {langPackActiveLanguageInfo && (
          <div className="p-2.5 rounded-xl bg-dark-900 border border-white/5 font-mono text-[11px] text-gray-300">
            {langPackActiveLanguageInfo.name} ({langPackActiveLanguageInfo.lang_code || langPackActiveLanguageInfo.langCode}) • RTL: {langPackActiveLanguageInfo.rtl ? 'Yes' : 'No'}
          </div>
        )}
        {langPackStringsResult.length > 0 && (
          <div className="space-y-1 max-h-32 overflow-y-auto p-2 rounded-xl bg-dark-900 border border-white/5 text-xs font-mono">
            {langPackStringsResult.map((s: any, idx: number) => (
              <div key={idx} className="p-1.5 rounded-lg bg-dark-850 border border-white/5">
                <span className="text-sky-400 font-semibold">{s.key}: </span>
                <span className="text-gray-200 font-sans text-[11px]">{s.value || s.zero_value || s.one_value || s.other_value || JSON.stringify(s)}</span>
              </div>
            ))}
          </div>
        )}
        {langPackDiffResult && (
          <div className="p-2.5 rounded-xl bg-dark-900 border border-white/5 font-mono text-[11px] text-gray-300">
            Version: <span className="text-emerald-400 font-bold">{langPackDiffResult.version}</span> • Strings: <span className="text-sky-400">{Array.isArray(langPackDiffResult.strings) ? langPackDiffResult.strings.length : 0}</span>
          </div>
        )}
      </div>

      {!isMobile && (
        <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-gray-200">When clicking the Close (X) button</div>
              <div className="text-[11px] text-gray-400">Control application lifecycle behavior</div>
            </div>
            <Power className="w-4 h-4 text-primary-400" />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1">
            {([
              { id: 'ask' as const, label: 'Ask every time', Icon: RefreshCw },
              { id: 'minimize' as const, label: 'Minimize', Icon: Minimize2 },
              { id: 'quit' as const, label: 'Quit', Icon: Power },
            ]).map(({ id, label, Icon }) => (
              <button key={id} type="button" onClick={() => { updateDraft({ closeAction: id }); window.guidegram?.updateConfig?.({ closeAction: id, rememberCloseAction: true }) }} className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${draft.closeAction === id ? (id === 'quit' ? 'bg-accent-rose/20 text-accent-rose border-accent-rose/50 shadow-glow' : 'bg-primary-600/20 text-primary-300 border-primary-500/50 shadow-glow') : 'bg-dark-850 text-gray-400 border-white/5 hover:text-white'}`}>
                <Icon className="w-3.5 h-3.5" /><span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-500/15 via-rose-500/5 to-transparent bg-dark-800 border border-pink-500/20 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-pink-500/20 text-pink-400 border border-pink-500/30 flex items-center justify-center shrink-0">
            <Heart className="w-5 h-5 fill-pink-500/30 text-pink-400" />
          </div>
          <div>
            <div className="text-xs font-bold text-gray-100 flex items-center gap-1.5">
              <span>{t('support.title')}</span>
              <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-pink-500/20 text-pink-400 border border-pink-500/30">Community</span>
            </div>
            <div className="text-[11px] text-gray-400 leading-snug mt-0.5">{t('support.desc')}</div>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-white/5">
          <span className="text-[11px] text-pink-300/80 font-mono">TON (GRAM) • Tron (TRX/USDT)</span>
          <button type="button" onClick={() => onOpenSupport?.()} className="py-1.5 px-3.5 rounded-xl text-xs font-bold bg-pink-600 hover:bg-pink-500 text-white shadow-md shadow-pink-600/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer self-start sm:self-auto">
            <Heart className="w-3.5 h-3.5 fill-white" /><span>{t('menu.support_guidegram')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default GeneralTab
