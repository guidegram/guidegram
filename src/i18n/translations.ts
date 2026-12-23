import type { Language, TranslationDictionary } from './types'
import { enCommon } from './locales/en/common'
import { enChat } from './locales/en/chat'
import { enSettings } from './locales/en/settings'
import { enStoriesStickers } from './locales/en/storiesStickers'
import { enAdminBusiness } from './locales/en/adminBusiness'
import { enMcpAdvanced } from './locales/en/mcpAdvanced'
import { faCommon } from './locales/fa/common'
import { faChat } from './locales/fa/chat'
import { faSettings } from './locales/fa/settings'
import { faStoriesStickers } from './locales/fa/storiesStickers'
import { faAdminBusiness } from './locales/fa/adminBusiness'
import { faMcpAdvanced } from './locales/fa/mcpAdvanced'

export type { Language, TranslationDictionary }

const en = {
  ...enCommon,
  ...enChat,
  ...enSettings,
  ...enStoriesStickers,
  ...enAdminBusiness,
  ...enMcpAdvanced,
} as const

export type TranslationKey = keyof typeof en

const fa: Record<TranslationKey, string> = {
  ...faCommon,
  ...faChat,
  ...faSettings,
  ...faStoriesStickers,
  ...faAdminBusiness,
  ...faMcpAdvanced,
}

export const translations: Record<'en' | 'fa', TranslationDictionary> = {
  en,
  fa,
}
