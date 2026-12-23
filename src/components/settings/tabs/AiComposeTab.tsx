import React from 'react'
import { Info, Loader2, Plus, RefreshCw, Sparkles, Trash2 } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { useAiComposeTones } from '../hooks/useAiComposeTones'
import { SettingsTabProps } from '../types'

const AiComposeTab: React.FC<SettingsTabProps> = ({ targetAccountId, onOpenSystemTools }) => {
  const { language } = useI18n()
  const isPersian = language === 'fa'
  const a = useAiComposeTones(targetAccountId, isPersian)

  return (
    <div className="space-y-5 animate-in fade-in duration-100">
      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-gray-200">
                {isPersian ? 'لحن و نگارش هوشمند تلگرام (AI Compose & Tones)' : 'Telegram AI Compose & Tones'}
              </div>
              <div className="text-[11px] text-gray-400">
                {isPersian
                  ? 'مدیریت لحن‌های هوش مصنوعی (AI Tones)، ساخت و تست نمونه پاسخ و نگارش خودکار لایه ۲۳۲'
                  : 'Manage AI composition tones, test samples and craft custom communication prompts'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={a.loadAiTones}
            disabled={a.loadingAiTones}
            className="p-1.5 rounded-lg bg-dark-900 border border-white/10 text-gray-300 hover:text-white transition-all disabled:opacity-50"
            title={isPersian ? 'بروزرسانی لیست لحن‌ها' : 'Refresh AI Tones'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${a.loadingAiTones ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {a.aiToneToast && (
          <div className="mt-2 p-2 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-300 text-xs flex items-center gap-2">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>{a.aiToneToast}</span>
          </div>
        )}

        <div className="pt-2 border-t border-white/5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              const langs = await (window as any).guidegram?.messagesGetTranscriptionLangsRaw?.(targetAccountId)
              a.setAiToneToast(
                `Transcription Langs (${Array.isArray(langs) ? langs.length : 0}): ${
                  Array.isArray(langs) ? langs.slice(0, 8).join(', ') : 'none'
                }`
              )
            }}
            className="px-2.5 py-1 rounded-lg bg-dark-900 border border-white/10 text-[11px] text-gray-200 hover:text-white cursor-pointer"
          >
            {isPersian ? 'زبان‌های تبدیل ویس' : 'Transcription Langs'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const models = await (window as any).guidegram?.messagesGetTranscriptionModelsRaw?.(targetAccountId, 0)
              a.setAiToneToast(`Transcription Models: ${Array.isArray(models) ? models.length : 0}`)
            }}
            className="px-2.5 py-1 rounded-lg bg-dark-900 border border-white/10 text-[11px] text-gray-200 hover:text-white cursor-pointer"
          >
            {isPersian ? 'مدل‌های ترنسکریپشن' : 'Transcription Models'}
          </button>
          <button
            type="button"
            onClick={async () => {
              const voip = await (window as any).guidegram?.messagesGetVoipModelsRaw?.(targetAccountId, 0)
              a.setAiToneToast(`VoIP Models: ${Array.isArray(voip) ? voip.length : 0}`)
            }}
            className="px-2.5 py-1 rounded-lg bg-dark-900 border border-white/10 text-[11px] text-gray-200 hover:text-white cursor-pointer"
          >
            {isPersian ? 'مدل‌های تماس VoIP' : 'VoIP Models'}
          </button>
          <button
            type="button"
            onClick={onOpenSystemTools}
            className="px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-500/30 text-[11px] text-cyan-300 hover:bg-cyan-500/30 cursor-pointer"
          >
            {isPersian ? 'ابزارهای سیستم، پاسپورت و بکاپ' : 'System, Passport & Takeout'}
          </button>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-gray-200">
            {isPersian ? 'ساخت لحن جدید (Create Custom AI Tone)' : 'Create Custom AI Tone'}
          </span>
          <span className="text-[10px] text-purple-400 font-mono">aicompose.createTone</span>
        </div>
        <div className="space-y-2">
          <input
            type="text"
            value={a.aiNewToneTitle}
            onChange={(e) => a.setAiNewToneTitle(e.target.value)}
            placeholder={
              isPersian ? 'عنوان لحن (مثلاً: اداری و رسمی، طنزآمیز، خلاصه و تلگرافی)' : 'Tone Title (e.g. Formal, Casual, Concise)'
            }
            className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
          />
          <textarea
            value={a.aiNewTonePrompt}
            onChange={(e) => a.setAiNewTonePrompt(e.target.value)}
            rows={2}
            placeholder={
              isPersian
                ? 'دستور پرامپت هوش مصنوعی تلگرام (مثلاً: پاسخ‌ها را کوتاه و صریح بنویس)'
                : 'System prompt instruction for Telegram AI'
            }
            className="w-full bg-dark-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 resize-none font-mono text-[11px]"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={a.handleCreateAiTone}
              disabled={a.aiCreatingTone || !a.aiNewToneTitle.trim() || !a.aiNewTonePrompt.trim()}
              className="px-4 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-glow disabled:opacity-50"
            >
              {a.aiCreatingTone ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{isPersian ? 'ثبت و ساخت لحن' : 'Create Tone'}</span>
            </button>
          </div>
        </div>
      </div>

      {a.selectedAiTone && (
        <div className="p-4 rounded-2xl bg-dark-800 border border-purple-500/30 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-400" />
              <span className="font-semibold text-gray-200">
                {isPersian ? 'نمونه خروجی لحن:' : 'Sample Tone Output:'}{' '}
                {a.selectedAiTone.title || a.selectedAiTone.name || 'Selected Tone'}
              </span>
            </div>
            <span className="text-[10px] text-gray-400 font-mono">aicompose.getToneExample</span>
          </div>
          <div className="p-3 rounded-xl bg-dark-900 border border-white/5 text-xs text-gray-200">
            {a.loadingAiExample ? (
              <div className="flex items-center gap-2 text-gray-400 py-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" />
                <span>
                  {isPersian ? 'در حال دریافت نمونه نگارش از سرور تلگرام...' : 'Generating sample from Telegram...'}
                </span>
              </div>
            ) : (
              <div className="whitespace-pre-wrap font-sans leading-relaxed">
                {a.aiToneExample || (isPersian ? 'نمونه‌ای یافت نشد.' : 'No example returned.')}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-200">
              {isPersian ? 'لحن‌های موجود (Available AI Tones)' : 'Available AI Tones'}
            </span>
            {a.aiTonesList && (
              <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-purple-500/10 text-purple-300">
                {a.aiTonesList.length}
              </span>
            )}
          </div>
          <span className="text-[10px] text-gray-400 font-mono">aicompose.getTones</span>
        </div>

        {a.loadingAiTones ? (
          <div className="p-6 text-center text-xs text-gray-400 flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-purple-400" />
            <span>{isPersian ? 'در حال بارگذاری لحن‌های هوش مصنوعی...' : 'Loading AI tones...'}</span>
          </div>
        ) : a.aiTonesError ? (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs flex items-center justify-between">
            <span>{a.aiTonesError}</span>
            <button
              type="button"
              onClick={a.loadAiTones}
              className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 font-semibold"
            >
              {isPersian ? 'تلاش مجدد' : 'Retry'}
            </button>
          </div>
        ) : !a.aiTonesList || a.aiTonesList.length === 0 ? (
          <div className="p-6 text-center rounded-xl bg-dark-900/60 border border-white/5 text-gray-400 text-xs space-y-1">
            <Sparkles className="w-6 h-6 mx-auto text-gray-500 mb-1" />
            <div>{isPersian ? 'هیچ لحن هوش مصنوعی هنوز ثبت نشده است' : 'No AI tones registered yet'}</div>
            <div className="text-[11px] text-gray-500">
              {isPersian ? 'می‌توانید با فرم بالا لحن سفارشی جدیدی ایجاد کنید.' : 'Create a custom tone above to start.'}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {a.aiTonesList.map((tone: any, idx: number) => {
              const toneTitle = tone?.title || tone?.name || `Tone #${idx + 1}`
              const tonePrompt = tone?.prompt || tone?.description || ''
              const isSaved = Boolean(tone?.saved)
              return (
                <div
                  key={tone?.id || idx}
                  className="p-3 rounded-xl bg-dark-900 border border-white/5 hover:border-purple-500/30 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-gray-200">{toneTitle}</span>
                      {isSaved && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                          {isPersian ? 'ذخیره‌شده' : 'Saved'}
                        </span>
                      )}
                    </div>
                    {tonePrompt && <p className="text-[11px] text-gray-400 line-clamp-1 font-mono">{tonePrompt}</p>}
                  </div>
                  <div className="flex items-center gap-1.5 self-end sm:self-auto shrink-0">
                    <button
                      type="button"
                      onClick={() => a.handleGetAiToneExample(tone)}
                      disabled={a.loadingAiExample}
                      className="px-2.5 py-1 rounded-lg bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/30 text-[11px] font-medium flex items-center gap-1 transition-all"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>{isPersian ? 'نمونه' : 'Sample'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => a.handleSaveToggleAiTone(tone, isSaved)}
                      disabled={a.aiSavingDeleting}
                      className="px-2.5 py-1 rounded-lg bg-dark-800 hover:bg-dark-700 text-gray-300 text-[11px] font-medium border border-white/5 transition-all"
                    >
                      {isSaved ? (isPersian ? 'حذف ذخیره' : 'Unsave') : isPersian ? 'ذخیره' : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => a.handleDeleteAiTone(tone)}
                      disabled={a.aiSavingDeleting}
                      className="p-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-all"
                      title={isPersian ? 'حذف لحن' : 'Delete tone'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

export default AiComposeTab
