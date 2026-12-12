export interface TelegramCloudLanguage {
  langCode: string
  name: string
  nativeName: string
  pluralCode?: string
  rtl?: boolean
  official?: boolean
  beta?: boolean
  stringsCount?: number
  translatedCount?: number
}

// Guidegram-exclusive feature key prefixes that stay on local curated dictionaries (en/fa)
export const GUIDEGRAM_CUSTOM_KEY_PREFIXES = [
  'ghost.',
  'shield.',
  'mcp.',
  'mcp_hub.',
  'radar.',
  'vault.',
  'anti_recall.',
  'passcode.',
  'steganography.',
  'whats_new.',
  'update.',
  'settings.features_',
  'settings.auto_migrated_',
  'settings.hud_',
  'settings.auditor_',
  'settings.notif_',
  'settings.font_',
  'settings.purge_failed',
  'welcome.',
  'mutual_groups.',
  'user_profile.',
  'notification_history.',
  'account_import.',
  'auto_delete.',
  'chat_theme.',
  'quick_replies.',
  'contact_changes.',
  'export_chat.',
  'game_score.',
  'shortcuts.',
  'media_preview.',
  'secret_chat.',
  'story_viewer.',
  'business_modal.',
  'proxy.',
]

// Maps Guidegram i18n keys -> Official Telegram Desktop (tdesktop) LangPack keys
export const GUIDEGRAM_TO_TDESKTOP_KEY: Record<string, string> = {
  'settings.language': 'lng_settings_language',
  'settings.language_desc': 'lng_languages',
  'settings.title': 'lng_menu_settings',
  'settings.notifications': 'lng_settings_section_notify',
  'settings.privacy': 'lng_settings_section_privacy',
  'settings.folders': 'lng_settings_section_filters',
  'settings.sessions': 'lng_settings_sessions_title',
  'settings.proxy': 'lng_proxy_settings',
  'settings.night_mode': 'lng_menu_night_mode',
  'app.saved_messages': 'lng_saved_messages',
  'menu.contacts': 'lng_menu_contacts',
  'menu.calls': 'lng_menu_calls',
  'menu.settings': 'lng_menu_settings',
  'menu.new_group': 'lng_create_group_title',
  'menu.new_channel': 'lng_create_channel_title',
  'menu.star_gifts': 'lng_gift_title',
  'common.cancel': 'lng_cancel',
  'common.save': 'lng_settings_save',
  'common.close': 'lng_close',
  'common.search': 'lng_dlg_filter',
  'common.delete': 'lng_context_delete_msg',
  'common.edit': 'lng_context_edit_msg',
  'common.reply': 'lng_context_reply_msg',
  'common.forward': 'lng_context_forward_msg',
  'common.copy': 'lng_context_copy_text',
  'common.pin': 'lng_context_pin_msg',
  'members.rights.change_info': 'lng_rights_chat_change_info',
  'members.rights.delete_messages': 'lng_rights_chat_delete_messages',
  'members.rights.ban_users': 'lng_rights_chat_ban_users',
  'members.rights.invite_users': 'lng_rights_chat_add_users',
  'members.rights.pin_messages': 'lng_rights_chat_pin_messages',
  'members.rights.add_admins': 'lng_rights_chat_add_admins',
  'members.rights.anonymous': 'lng_rights_chat_anonymous',
  'members.rights.manage_call': 'lng_rights_chat_manage_calls',
  'members.rights.manage_topics': 'lng_rights_chat_manage_topics',
  'members.rights.post_messages': 'lng_rights_channel_post',
  'members.rights.edit_messages': 'lng_rights_channel_edit',
  'members.rights.post_stories': 'lng_rights_channel_post_stories',
  'members.rights.edit_stories': 'lng_rights_channel_edit_stories',
  'members.rights.delete_stories': 'lng_rights_channel_delete_stories',
  'members.allow.send_messages': 'lng_rights_user_send_messages',
  'members.allow.send_media': 'lng_rights_user_send_media',
  'members.allow.send_stickers': 'lng_rights_user_send_stickers',
}

const LANG_LIST_CACHE_KEY = 'guidegram_cloud_languages_v1'
const PACK_CACHE_PREFIX = 'guidegram_cloud_langpack_v1_'

export function isCustomGuidegramKey(key: string): boolean {
  return GUIDEGRAM_CUSTOM_KEY_PREFIXES.some((p) => key.startsWith(p))
}

export function loadCachedLanguages(): TelegramCloudLanguage[] {
  try {
    const raw = localStorage.getItem(LANG_LIST_CACHE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed)) return parsed
    }
  } catch {
    // ignore
  }
  return []
}

export function saveCachedLanguages(langs: TelegramCloudLanguage[]): void {
  try {
    localStorage.setItem(LANG_LIST_CACHE_KEY, JSON.stringify(langs))
  } catch {
    // ignore
  }
}

export function loadCachedLangPack(langCode: string): Record<string, string> {
  try {
    const raw = localStorage.getItem(`${PACK_CACHE_PREFIX}${langCode}`)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') return parsed
    }
  } catch {
    // ignore
  }
  return {}
}

export function saveCachedLangPack(langCode: string, strings: Record<string, string>): void {
  try {
    localStorage.setItem(`${PACK_CACHE_PREFIX}${langCode}`, JSON.stringify(strings))
  } catch {
    // ignore
  }
}

export function parseTelegramLangPackDifference(diff: any): Record<string, string> {
  const out: Record<string, string> = {}
  const list = Array.isArray(diff?.strings) ? diff.strings : []
  for (const item of list) {
    if (!item?.key) continue
    if (typeof item.value === 'string' && item.value.length > 0) {
      out[item.key] = item.value
    } else if (typeof item.otherValue === 'string' && item.otherValue.length > 0) {
      out[item.key] = item.otherValue
    } else if (typeof item.oneValue === 'string' && item.oneValue.length > 0) {
      out[item.key] = item.oneValue
    }
  }
  return out
}
