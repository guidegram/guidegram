import React from 'react'
import { AlertCircle, AlertTriangle, CheckCircle2, Loader2, LogOut, Play, Radio, RefreshCw, Search, X } from 'lucide-react'
import { useI18n } from '../../../i18n'
import { useSmsJobs } from '../hooks/useSmsJobs'
import { SettingsTabProps } from '../types'

const SmsJobsTab: React.FC<SettingsTabProps> = ({ targetAccountId }) => {
  const { language } = useI18n()
  const isPersian = language === 'fa'
  const s = useSmsJobs(targetAccountId, isPersian)

  return (
    <div className="space-y-5 animate-in fade-in duration-100">
      {s.smsFeedbackToast && (
        <div className="p-3 rounded-xl bg-primary-950/80 border border-primary-500/40 text-xs text-primary-200 flex items-center justify-between shadow-lg">
          <span>{s.smsFeedbackToast}</span>
          <button type="button" onClick={() => s.setSmsFeedbackToast(null)} className="text-primary-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
            <div>
              <div className="text-xs font-bold text-gray-200">
                {isPersian ? 'شبکه توزیع و رله پیامک تلگرام (Telegram SMS Relay Jobs)' : 'Telegram SMS Relay Jobs Network'}
              </div>
              <div className="text-[11px] text-gray-400">
                {isPersian
                  ? 'پروتکل رله پیامک احراز هویت تلگرام برای کسب پاداش و ستاره'
                  : 'Telegram Auth SMS Relay network for earning rewards & stars'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              void s.checkSmsEligibility()
              void s.loadSmsStatus()
            }}
            disabled={s.loadingEligibility || s.loadingSmsStatus}
            className="p-1.5 rounded-lg bg-dark-900 border border-white/5 text-gray-400 hover:text-white transition-colors"
            title={isPersian ? 'بروزرسانی وضعیت' : 'Refresh Status'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${s.loadingEligibility || s.loadingSmsStatus ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <div className="p-2.5 rounded-xl bg-dark-900/60 border border-white/5">
            <div className="text-gray-400 text-[10px]">{isPersian ? 'وضعیت واجد شرایط' : 'Eligibility'}</div>
            <div className="font-bold text-xs mt-0.5 text-gray-200 flex items-center gap-1.5">
              {s.loadingEligibility ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />
              ) : s.smsEligibility === true ? (
                <span className="text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> {isPersian ? 'تأیید شده' : 'Eligible'}
                </span>
              ) : s.smsEligibility === false ? (
                <span className="text-rose-400 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {isPersian ? 'غیرمجاز / غیرفعال' : 'Not Eligible'}
                </span>
              ) : (
                <span className="text-amber-400 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {isPersian ? 'نامشخص / نیاز به بررسی' : 'Unknown / Check'}
                </span>
              )}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-dark-900/60 border border-white/5">
            <div className="text-gray-400 text-[10px]">{isPersian ? 'وضعیت عضویت' : 'Relay Active'}</div>
            <div className="font-bold text-xs mt-0.5 text-gray-200">
              {s.loadingSmsStatus ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />
              ) : s.smsStatus?.active ? (
                <span className="text-emerald-400 font-semibold">{isPersian ? 'متصل و فعال' : 'Active'}</span>
              ) : (
                <span className="text-gray-400 font-normal">{isPersian ? 'غیرفعال' : 'Inactive'}</span>
              )}
            </div>
          </div>

          <div className="p-2.5 rounded-xl bg-dark-900/60 border border-white/5">
            <div className="text-gray-400 text-[10px]">{isPersian ? 'پیامک‌های پردازش‌شده' : 'Sent SMS'}</div>
            <div className="font-bold text-xs mt-0.5 text-primary-400 font-mono">{s.smsStatus?.sent_sms_count ?? 0}</div>
          </div>

          <div className="p-2.5 rounded-xl bg-dark-900/60 border border-white/5">
            <div className="text-gray-400 text-[10px]">{isPersian ? 'پاداش دریافتی' : 'Earned Stars/Ton'}</div>
            <div className="font-bold text-xs mt-0.5 text-amber-300 font-mono">
              {s.smsStatus?.rewards ? `${s.smsStatus.rewards}` : '0'}
            </div>
          </div>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={s.handleJoinSms}
              disabled={s.isJoiningLeavingSms}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-glow disabled:opacity-50"
            >
              {s.isJoiningLeavingSms ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPersian ? 'پیوستن به شبکه رله (join)' : 'Join Relay Network'}</span>
            </button>
            <button
              type="button"
              onClick={s.handleLeaveSms}
              disabled={s.isJoiningLeavingSms}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold flex items-center gap-1.5 transition-all disabled:opacity-50"
            >
              {s.isJoiningLeavingSms ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogOut className="w-3.5 h-3.5" />}
              <span>{isPersian ? 'خروج از شبکه (leave)' : 'Leave Network'}</span>
            </button>
          </div>

          <label className="flex items-center gap-2 cursor-pointer select-none group">
            <input
              type="checkbox"
              checked={s.smsAllowInternational}
              onChange={(e) => s.handleToggleSmsInternational(e.target.checked)}
              disabled={s.isUpdatingSmsSettings}
              className="sr-only"
            />
            <span
              className={`w-4 h-4 rounded-md border flex items-center justify-center transition-colors ${
                s.smsAllowInternational
                  ? 'bg-emerald-500 border-emerald-500 text-white'
                  : 'bg-dark-900 border-white/20 group-hover:border-white/40'
              } ${s.isUpdatingSmsSettings ? 'opacity-50' : ''}`}
            >
              {s.smsAllowInternational && (
                <svg className="w-3 h-3" viewBox="0 0 12 12" fill="none">
                  <path d="M2.5 6L5 8.5L9.5 3.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            <span className="text-xs text-gray-300">
              {isPersian ? 'اجازه ارسال به شماره‌های بین‌المللی' : 'Allow International SMS'}
            </span>
            {s.isUpdatingSmsSettings && <Loader2 className="w-3 h-3 animate-spin text-primary-400" />}
          </label>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-dark-800 border border-white/5 space-y-3">
        <div className="flex items-center gap-2">
          <Search className="w-4 h-4 text-primary-400" />
          <span className="text-xs font-bold text-gray-200">
            {isPersian ? 'استعلام و تکمیل جاب پیامک (getSmsJob / finishJob)' : 'Inspect & Settle SMS Relay Job'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={s.smsJobId}
            onChange={(e) => s.setSmsJobId(e.target.value)}
            placeholder={isPersian ? 'شناسه جاب (Job ID)...' : 'Job ID...'}
            className="flex-1 bg-dark-900 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary-500 font-mono"
          />
          <button
            type="button"
            onClick={s.handleFetchSmsJob}
            disabled={s.loadingSmsJob || !s.smsJobId.trim()}
            className="px-3 py-1.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            {s.loadingSmsJob ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
            <span>{isPersian ? 'استعلام جاب' : 'Fetch Job'}</span>
          </button>
        </div>

        {s.smsJobData && (
          <div className="p-3 rounded-xl bg-dark-900/70 border border-white/5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-gray-300">{isPersian ? 'جزئیات جاب پیامک' : 'Job Details'}</span>
              <span className="font-mono text-[10px] text-gray-400">ID: {s.smsJobData.jobId || s.smsJobId}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded-lg bg-dark-800 border border-white/5">
                <span className="text-gray-400 block text-[10px]">{isPersian ? 'شماره مقصد' : 'Phone Number'}</span>
                <span className="font-mono font-bold text-gray-200 mt-0.5 block">{s.smsJobData.phone || 'N/A'}</span>
              </div>
              <div className="p-2 rounded-lg bg-dark-800 border border-white/5">
                <span className="text-gray-400 block text-[10px]">{isPersian ? 'متن پیامک' : 'SMS Text'}</span>
                <span className="font-mono text-gray-200 mt-0.5 block truncate">{s.smsJobData.text || 'N/A'}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-white/5 space-y-2">
              <input
                type="text"
                value={s.smsJobErrorMsg}
                onChange={(e) => s.setSmsJobErrorMsg(e.target.value)}
                placeholder={isPersian ? 'علت خطا (در صورت شکست، اختیاری)' : 'Error reason (if reporting failure)'}
                className="w-full bg-dark-800 border border-white/10 rounded-xl px-2.5 py-1 text-xs text-white focus:outline-none focus:border-rose-500 font-mono text-[11px]"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => s.handleFinishSmsJob(true)}
                  disabled={s.isFinishingJob}
                  className="px-3 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-semibold flex items-center gap-1 transition-all disabled:opacity-50"
                >
                  {s.isFinishingJob ? <Loader2 className="w-3 h-3 animate-spin" /> : <AlertTriangle className="w-3 h-3" />}
                  <span>{isPersian ? 'گزارش عدم ارسال' : 'Report Failure'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => s.handleFinishSmsJob(false)}
                  disabled={s.isFinishingJob}
                  className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1 transition-all shadow-glow disabled:opacity-50"
                >
                  {s.isFinishingJob ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
                  <span>{isPersian ? 'ثبت ارسال موفق' : 'Mark Completed'}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default SmsJobsTab
