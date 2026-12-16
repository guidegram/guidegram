export type BotButtonVariant = 'rich' | 'inline' | 'reply'

/**
 * Shared modern glassmorphic button styling for RichMessage buttons,
 * Inline Keyboard buttons, and Reply Keyboard buttons.
 */
export function getBotButtonStyleClass(
  style?: string,
  variant: BotButtonVariant = 'inline'
): string {
  switch (style) {
    case 'primary':
      return 'bg-gradient-to-b from-[#38a3eb] to-[#237ec0] hover:from-[#4ab0f5] hover:to-[#2b8cd1] active:from-[#237ec0] active:to-[#1d6da8] text-white border-sky-300/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_14px_rgba(41,138,207,0.35)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_18px_rgba(41,138,207,0.45)]'
    case 'success':
      return 'bg-gradient-to-b from-emerald-500 to-emerald-600 hover:from-emerald-400 hover:to-emerald-500 active:from-emerald-600 active:to-emerald-700 text-white border-emerald-300/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_14px_rgba(16,185,129,0.3)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_18px_rgba(16,185,129,0.4)]'
    case 'danger':
      return 'bg-gradient-to-b from-rose-500 to-rose-600 hover:from-rose-400 hover:to-rose-500 active:from-rose-600 active:to-rose-700 text-white border-rose-300/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_14px_rgba(244,63,94,0.3)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_18px_rgba(244,63,94,0.4)]'
    default:
      if (variant === 'rich') {
        return 'bg-gradient-to-b from-white/[0.1] to-white/[0.04] hover:from-white/[0.16] hover:to-white/[0.08] active:from-white/[0.07] active:to-white/[0.03] text-gray-100 hover:text-white border-white/[0.12] hover:border-sky-400/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_6px_rgba(0,0,0,0.25)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_4px_14px_rgba(0,0,0,0.35)]'
      }
      if (variant === 'reply') {
        return 'bg-gradient-to-b from-dark-750/90 to-dark-850/95 hover:from-dark-700 hover:to-dark-800 text-gray-100 hover:text-white border-white/[0.1] hover:border-sky-400/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_2px_6px_rgba(0,0,0,0.25)]'
      }
      return 'bg-gradient-to-b from-dark-800/85 to-dark-900/90 hover:from-dark-750/95 hover:to-dark-850/95 text-gray-100 hover:text-white border-white/[0.1] hover:border-sky-400/35 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_2px_8px_rgba(0,0,0,0.28)] hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_4px_14px_rgba(0,0,0,0.38)]'
  }
}
