import React, { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'

export const TelegramBlockquote: React.FC<{
  children: React.ReactNode
  isRtl: boolean
  isExpandable?: boolean
}> = ({ children, isRtl, isExpandable }) => {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      className={`my-1.5 p-2.5 rounded-lg bg-accent-cyan/[0.08] text-gray-200 relative group/quote transition-all ${
        isRtl
          ? 'border-r-[3px] border-accent-cyan rounded-r-xs rounded-l-lg pr-3 pl-2.5 text-right font-persian'
          : 'border-l-[3px] border-accent-cyan rounded-l-xs rounded-r-lg pl-3 pr-2.5 text-left font-latin'
      } ${collapsed ? 'max-h-24 overflow-hidden' : ''}`}
    >
      <div className="text-xs leading-relaxed break-words whitespace-pre-wrap select-text">
        {children}
      </div>

      {isExpandable && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            setCollapsed(!collapsed)
          }}
          className={`mt-1.5 flex items-center gap-1 text-[11px] font-semibold text-accent-cyan hover:text-cyan-300 cursor-pointer select-none ${
            isRtl ? 'mr-auto' : 'ml-auto'
          }`}
        >
          <span>{collapsed ? 'Show more' : 'Show less'}</span>
          {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      )}
    </div>
  )
}
