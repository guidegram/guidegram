import React, { useState } from 'react'
import { ChevronRight } from 'lucide-react'

interface SettingsSectionProps {
  title?: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
}

/**
 * Minimal Telegram-Desktop-style settings section:
 * Teal section label above a flat, 1px-divided surface.
 */
export const SettingsSection: React.FC<SettingsSectionProps> = ({
  title,
  action,
  children,
  className = '',
}) => (
  <section className={`space-y-1.5 ${className}`}>
    {(title || action) && (
      <div className="flex items-center justify-between px-1">
        {title && (
          <h3 className="text-[12px] font-semibold text-primary-400 tracking-wide">
            {title}
          </h3>
        )}
        {action}
      </div>
    )}
    <div className="rounded-xl bg-dark-850/75 border border-white/[0.06] divide-y divide-white/[0.05] overflow-hidden">
      {children}
    </div>
  </section>
)

interface SettingsRowProps {
  icon?: React.ReactNode
  title: string
  subtitle?: string
  value?: React.ReactNode
  onClick?: () => void
  chevron?: boolean
  danger?: boolean
  className?: string
}

/**
 * Compact flat list row (44-50px): icon + 1-line title (+ optional 1-line hint) + right value/action.
 */
export const SettingsRow: React.FC<SettingsRowProps> = ({
  icon,
  title,
  subtitle,
  value,
  onClick,
  chevron = false,
  danger = false,
  className = '',
}) => {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      title={subtitle}
      className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
        onClick ? 'hover:bg-white/[0.04] active:bg-white/[0.06] cursor-pointer focus-visible:ring-2 focus-visible:ring-primary-400/60' : ''
      } ${className}`}
    >
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {icon && (
          <span className={`shrink-0 ${danger ? 'text-rose-400' : 'text-gray-400'}`}>
            {icon}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className={`text-[13px] font-medium truncate ${danger ? 'text-rose-400' : 'text-gray-100'}`}>
            {title}
          </div>
          {subtitle && (
            <div className="text-[11px] text-gray-500 truncate leading-tight mt-0.5">
              {subtitle}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {value !== undefined && (
          <span className="text-[12.5px] font-medium text-primary-400">{value}</span>
        )}
        {chevron && <ChevronRight className="w-4 h-4 text-gray-500" />}
      </div>
    </Tag>
  )
}

interface SettingsToggleRowProps {
  icon?: React.ReactNode
  title: string
  subtitle?: string
  checked: boolean
  onChange: (checked: boolean) => void
  className?: string
}

/**
 * Accessible Telegram-style flat toggle row.
 */
export const SettingsToggleRow: React.FC<SettingsToggleRowProps> = ({
  icon,
  title,
  subtitle,
  checked,
  onChange,
  className = '',
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    title={subtitle}
    onClick={() => onChange(!checked)}
    className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors cursor-pointer select-none focus-visible:ring-2 focus-visible:ring-primary-400/60 ${className}`}
  >
    <div className="flex items-center gap-3 min-w-0 flex-1">
      {icon && (
        <span className={`shrink-0 transition-colors ${checked ? 'text-primary-400' : 'text-gray-400'}`}>
          {icon}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-medium text-gray-100 truncate">{title}</div>
        {subtitle && (
          <div className="text-[11px] text-gray-500 truncate leading-tight mt-0.5">
            {subtitle}
          </div>
        )}
      </div>
    </div>

    <span
      aria-hidden="true"
      className={`w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
        checked ? 'bg-primary-600 justify-end' : 'bg-dark-950 justify-start border border-white/15'
      }`}
    >
      <span className="w-4 h-4 rounded-full bg-white shadow-sm transition-transform" />
    </span>
  </button>
)

interface SettingsCollapsibleGroupProps {
  title: string
  subtitle?: string
  badge?: string | number
  icon?: React.ReactNode
  defaultOpen?: boolean
  children: React.ReactNode
}

/**
 * Collapsible container for advanced / power / MTProto Layer 232 suites.
 * Keeps the settings viewport clean and scannable while preserving 100% of features.
 */
export const SettingsCollapsibleGroup: React.FC<SettingsCollapsibleGroupProps> = ({
  title,
  subtitle,
  badge,
  icon,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="rounded-xl bg-dark-850/75 border border-white/[0.06] overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/[0.04] transition-colors cursor-pointer select-none focus-visible:ring-2 focus-visible:ring-primary-400/60"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {icon && <span className="shrink-0 text-primary-400">{icon}</span>}
          <div className="min-w-0 flex-1">
            <div className="text-[13px] font-medium text-gray-100 truncate">{title}</div>
            {subtitle && (
              <div className="text-[11px] text-gray-500 truncate">{subtitle}</div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {badge !== undefined && (
            <span className="px-2 py-0.5 rounded-md bg-white/[0.06] text-[10.5px] font-mono text-gray-300">
              {badge}
            </span>
          )}
          <ChevronRight
            className={`w-4 h-4 text-gray-400 transition-transform duration-150 ${
              open ? 'rotate-90 text-primary-400' : ''
            }`}
          />
        </div>
      </button>
      {open && (
        <div className="p-3 pt-2 border-t border-white/[0.06] bg-dark-900/40 space-y-3">
          {children}
        </div>
      )}
    </div>
  )
}
