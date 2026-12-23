import React, { useMemo, useState } from 'react'
import { AlertCircle, Check, AlertTriangle, RefreshCw, Terminal } from 'lucide-react'
import {
  MicrophaseAccent,
  MicrophaseFieldSpec,
  MicrophaseRpcOpSpec,
  MicrophaseSuiteSpec,
  MicrophaseValues,
} from './types'

interface MicrophaseRpcPanelProps {
  spec: MicrophaseSuiteSpec
  targetAccountId: string
}

const ACCENT_BADGE: Record<MicrophaseAccent, string> = {
  primary: 'bg-primary-500/10 text-primary-400 border-primary-500/20',
  cyan: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
  emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
  rose: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  sky: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  indigo: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20',
}

const BTN_VARIANT: Record<NonNullable<MicrophaseRpcOpSpec['variant']>, string> = {
  primary: 'bg-primary-600 hover:bg-primary-500 text-white',
  cyan: 'bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/30 text-cyan-300',
  emerald: 'bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300',
  amber: 'bg-amber-600/30 hover:bg-amber-600/50 border border-amber-500/40 text-amber-200',
  rose: 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300',
  purple: 'bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/30 text-purple-300',
  secondary: 'bg-white/10 hover:bg-white/15 border border-white/10 text-gray-200',
}

function buildInitialValues(spec: MicrophaseSuiteSpec): {
  shared: MicrophaseValues
  ops: Record<string, MicrophaseValues>
} {
  const shared: MicrophaseValues = {}
  for (const f of spec.sharedFields || []) {
    shared[f.key] = f.defaultValue ?? (f.type === 'checkbox' ? false : '')
  }
  const ops: Record<string, MicrophaseValues> = {}
  for (const op of spec.operations) {
    const vals: MicrophaseValues = {}
    for (const f of op.fields) {
      vals[f.key] = f.defaultValue ?? (f.type === 'checkbox' ? false : '')
    }
    ops[op.id] = vals
  }
  return { shared, ops }
}

const FieldControl: React.FC<{
  field: MicrophaseFieldSpec
  value: string | boolean
  onChange: (val: string | boolean) => void
}> = ({ field, value, onChange }) => {
  const spanClass =
    field.colSpan === 3 ? 'sm:col-span-3' : field.colSpan === 2 ? 'sm:col-span-2' : ''
  if (field.type === 'checkbox') {
    return (
      <label className={`flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer ${spanClass}`}>
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="rounded border-white/20 bg-dark-900 text-primary-500 focus:ring-0"
        />
        <span>{field.label || field.placeholder}</span>
      </label>
    )
  }
  const baseCls = `w-full px-2.5 py-1.5 bg-dark-900 border border-white/10 rounded-xl text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:border-primary-500/50 ${
    field.mono ? 'font-mono text-[11px]' : ''
  }`
  return (
    <div className={`space-y-1 ${spanClass}`}>
      {field.label && <label className="text-[10px] font-medium text-gray-400 block">{field.label}</label>}
      {field.type === 'textarea' ? (
        <textarea
          rows={2}
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          className={`${baseCls} resize-none`}
        />
      ) : field.type === 'select' ? (
        <select value={String(value)} onChange={(e) => onChange(e.target.value)} className={baseCls}>
          {(field.options || []).map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          type={field.type === 'number' ? 'number' : 'text'}
          value={String(value)}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder}
          className={baseCls}
        />
      )}
    </div>
  )
}

export const MicrophaseRpcPanel: React.FC<MicrophaseRpcPanelProps> = ({ spec, targetAccountId }) => {
  const initial = useMemo(() => buildInitialValues(spec), [spec])
  const [sharedValues, setSharedValues] = useState<MicrophaseValues>(initial.shared)
  const [opValues, setOpValues] = useState<Record<string, MicrophaseValues>>(initial.ops)
  const [loadingOp, setLoadingOp] = useState<string | null>(null)
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null)
  const [lastResult, setLastResult] = useState<unknown>(undefined)

  const accent = spec.accent || 'primary'

  const handleRun = async (op: MicrophaseRpcOpSpec) => {
    const api = window.guidegram as unknown as Record<string, ((...a: unknown[]) => Promise<unknown>) | undefined>
    const fn = api?.[op.ipcMethod]
    if (!targetAccountId || typeof fn !== 'function') {
      setStatus({ type: 'error', message: `متد ${op.ipcMethod} در دسترس نیست یا حساب فعال انتخاب نشده است.` })
      return
    }
    const vals = opValues[op.id] || {}
    setLoadingOp(op.id)
    setStatus(null)
    try {
      const args = op.buildArgs(vals, sharedValues)
      const res = await fn(targetAccountId, ...args)
      setLastResult(res)
      const msg = op.formatSuccess
        ? op.formatSuccess(res, vals, sharedValues)
        : `عملیات ${op.rpcName} با موفقیت اجرا شد.`
      setStatus({ type: 'success', message: msg })
      if (op.clearOnSuccess?.length) {
        setOpValues((prev) => {
          const next = { ...(prev[op.id] || {}) }
          for (const k of op.clearOnSuccess || []) next[k] = ''
          return { ...prev, [op.id]: next }
        })
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err || '')
      setStatus({ type: 'error', message: msg || op.errorLabel || `خطا در ${op.rpcName}` })
    } finally {
      setLoadingOp(null)
    }
  }

  return (
    <div className="p-4 bg-dark-850/80 rounded-2xl border border-white/10 space-y-3.5" dir={spec.dir || 'rtl'}>
      <div className="flex items-center justify-between border-b border-white/10 pb-2.5 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 ${ACCENT_BADGE[accent]}`}>
            <Terminal className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-bold text-gray-100 truncate">{spec.title}</div>
            {spec.subtitle && <div className="text-[10px] text-gray-400 truncate">{spec.subtitle}</div>}
          </div>
        </div>
        <span className={`text-[10px] px-2 py-0.5 rounded-full border font-mono shrink-0 ${ACCENT_BADGE[accent]}`}>
          {spec.phase}
        </span>
      </div>

      {spec.sharedFields && spec.sharedFields.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {spec.sharedFields.map((f) => (
            <FieldControl
              key={f.key}
              field={f}
              value={sharedValues[f.key] ?? ''}
              onChange={(val) => setSharedValues((prev) => ({ ...prev, [f.key]: val }))}
            />
          ))}
        </div>
      )}

      {loadingOp && (
        <div className="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-xs flex items-center gap-2">
          <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span>در حال ارسال درخواست به تلگرام ({loadingOp})...</span>
        </div>
      )}

      {!loadingOp && !status && lastResult === undefined && (
        <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 text-gray-400 text-[11px] flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>{spec.emptyHint || 'برای اجرای متدهای این ماژول، مقادیر مورد نیاز را وارد کرده و دکمه اجرا را بزنید.'}</span>
        </div>
      )}

      {status && (
        <div
          className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
            status.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/20 text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {status.type === 'success' ? (
              <Check className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="break-words">{status.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatus(null)}
            className="text-[10px] underline shrink-0 opacity-80 hover:opacity-100 cursor-pointer"
          >
            {status.type === 'error' ? 'تلاش مجدد' : 'بستن'}
          </button>
        </div>
      )}

      <div className="space-y-2.5">
        {spec.operations.map((op) => {
          const vals = opValues[op.id] || {}
          const missingRequired = (op.requiredKeys || []).some((k) => {
            const v = vals[k] !== undefined ? vals[k] : sharedValues[k]
            return typeof v === 'string' ? !v.trim() : !v
          })
          return (
            <form
              key={op.id}
              onSubmit={(e) => {
                e.preventDefault()
                void handleRun(op)
              }}
              className="p-3 bg-dark-800/55 rounded-xl border border-white/5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-gray-200">{op.title}</span>
                <span className="text-[9px] text-gray-500 font-mono shrink-0">{op.rpcName}</span>
              </div>
              {op.fields.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {op.fields.map((f) => (
                    <FieldControl
                      key={f.key}
                      field={f}
                      value={vals[f.key] ?? ''}
                      onChange={(val) =>
                        setOpValues((prev) => ({
                          ...prev,
                          [op.id]: { ...(prev[op.id] || {}), [f.key]: val },
                        }))
                      }
                    />
                  ))}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loadingOp === op.id || missingRequired}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all disabled:opacity-40 cursor-pointer ${
                    BTN_VARIANT[op.variant || 'primary']
                  }`}
                >
                  {loadingOp === op.id ? op.loadingLabel || 'در حال اجرا...' : op.buttonLabel}
                </button>
              </div>
            </form>
          )
        })}
      </div>

      {lastResult !== undefined && lastResult !== null && (
        <div className="bg-black/30 p-2.5 rounded-xl border border-white/10 text-[11px] font-mono text-cyan-300 text-left overflow-x-auto max-h-36" dir="ltr">
          <pre>{typeof lastResult === 'string' ? lastResult : JSON.stringify(lastResult, null, 2)}</pre>
        </div>
      )}
    </div>
  )
}
