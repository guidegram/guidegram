import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_2: MicrophaseSuiteSpec[] = [
  {
    id: "m044",
    phase: "Phase 044 • Layer 232",
    title: "کلیدواژه‌ها، دسته‌بندی و استیکرهای ایموجی",
    subtitle: "مجموعه ۷ متد MTProto Layer 232 برای کلیدواژه‌های چندزبانه، تفاوت نسخه‌ها و گروه‌های وضعیت",
    accent: "emerald",
    operations: [
      {
        id: "getEmojiKeywords_0",
        title: "۱. کلیدواژه‌های جستجوی ایموجی (getEmojiKeywords)",
        rpcName: "messages.getEmojiKeywords",
        fields: [
          { key: "m044KeywordsLang", placeholder: "کد زبان (مثلاً fa یا en)...", defaultValue: "en" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getEmojiKeywords",
        buildArgs: (v, s) => [String(v['m044KeywordsLang'] ?? '').trim() || undefined],
      },
      {
        id: "getEmojiKeywordsDifference_1",
        title: "۲. تفاوت نسخه‌های کلیدواژه (getEmojiKeywordsDifference)",
        rpcName: "messages.getEmojiKeywordsDifference",
        fields: [
          { key: "m044DiffLang", placeholder: "کد زبان...", defaultValue: "en" },
          { key: "m044DiffVersion", type: "number", placeholder: "از نسخه (from version)...", defaultValue: "0" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getEmojiKeywordsDifference",
        buildArgs: (v, s) => {
      const version = parseInt(String(v['m044DiffVersion'] ?? ''), 10) || 0
      return [String(v['m044DiffLang'] ?? '').trim() || undefined, version]
    },
      },
      {
        id: "getEmojiKeywordsLanguages_2",
        title: "۳. زبان‌های پشتیبانی‌شده ایموجی (getEmojiKeywordsLanguages)",
        rpcName: "messages.getEmojiKeywordsLanguages",
        fields: [
          { key: "m044LangCodes", placeholder: "کدهای فیلتر (مثلاً en,fa)...", defaultValue: "en,fa" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getEmojiKeywordsLanguages",
        buildArgs: (v, s) => [String(v['m044LangCodes'] ?? '').trim() || undefined],
      },
      {
        id: "getEmojiProfilePhotoGroups_3",
        title: "messages.getEmojiProfilePhotoGroups",
        rpcName: "messages.getEmojiProfilePhotoGroups",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getEmojiProfilePhotoGroups",
        buildArgs: (v, s) => {
      const hash = parseInt(String(v['m044ProfilePhotoHash'] ?? ''), 10) || 0
      return [hash]
    },
      },
      {
        id: "getEmojiStatusGroups_4",
        title: "messages.getEmojiStatusGroups",
        rpcName: "messages.getEmojiStatusGroups",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getEmojiStatusGroups",
        buildArgs: (v, s) => {
      const hash = parseInt(String(v['m044StatusHash'] ?? ''), 10) || 0
      return [hash]
    },
      },
      {
        id: "getEmojiStickerGroups_5",
        title: "messages.getEmojiStickerGroups",
        rpcName: "messages.getEmojiStickerGroups",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getEmojiStickerGroups",
        buildArgs: (v, s) => {
      const hash = parseInt(String(v['m044StickerHash'] ?? ''), 10) || 0
      return [hash]
    },
      },
      {
        id: "getEmojiStickers_6",
        title: "messages.getEmojiStickers",
        rpcName: "messages.getEmojiStickers",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getEmojiStickers",
        buildArgs: (v, s) => [0],
      },
    ],
  },
  {
    id: "m045",
    phase: "Phase 045 • Layer 232",
    title: "مدیریت لینک‌های دعوت، رسانه‌های پیشرفته و فکت‌چک (Layer 232)",
    subtitle: "دسترسی به متدهای MTProto برای استعلام لینک‌های دعوت، فکت‌چک، رسانه‌های تعمیم‌یافته و استیکرهای برگزیده",
    accent: "emerald",
    operations: [
      {
        id: "getEmojiURL_0",
        title: "۱. آدرس وب ایموجی (getEmojiURL)",
        rpcName: "messages.getEmojiURL",
        fields: [
          { key: "m045EmojiUrlLang", placeholder: "کد زبان (مثلاً en یا fa)", defaultValue: "en" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getEmojiURL",
        buildArgs: (v, s) => [String(v['m045EmojiUrlLang'] ?? '').trim() || 'en'],
      },
      {
        id: "getExportedChatInvite_1",
        title: "۲. جزئیات لینک دعوت (getExportedChatInvite)",
        rpcName: "messages.getExportedChatInvite",
        fields: [
          { key: "m045ExportedInvitePeer", placeholder: "شناسه گفتگو (Peer ID)" },
          { key: "m045ExportedInviteLink", placeholder: "لینک دعوت (https://t.me/+...)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getExportedChatInvite",
        buildArgs: (v, s) => [String(v['m045ExportedInvitePeer'] ?? '').trim() || undefined, String(v['m045ExportedInviteLink'] ?? '').trim() || undefined],
      },
      {
        id: "getExportedChatInvites_2",
        title: "۳. لیست لینک‌های دعوت صادر شده (getExportedChatInvites)",
        rpcName: "messages.getExportedChatInvites",
        fields: [
          { key: "m045ExportedInvitesPeer", placeholder: "شناسه گفتگو (Peer ID)" },
          { key: "m045ExportedInvitesRevoked", type: "checkbox", label: "فقط لینک‌های باطل‌شده (Revoked)", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getExportedChatInvites",
        buildArgs: (v, s) => [{
        peerId: String(v['m045ExportedInvitesPeer'] ?? '').trim(),
        revoked: bool(v, 'm045ExportedInvitesRevoked'),
        limit: 50,
      }],
      },
      {
        id: "getExtendedMedia_3",
        title: "۴. رسانه‌های گسترده پیام (getExtendedMedia)",
        rpcName: "messages.getExtendedMedia",
        fields: [
          { key: "m045ExtendedMediaPeer", placeholder: "شناسه گفتگو" },
          { key: "m045ExtendedMediaMsgId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getExtendedMedia",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m045ExtendedMediaMsgId'] ?? '').trim(), 10)
      return [String(v['m045ExtendedMediaPeer'] ?? '').trim(), isNaN(msgIdNum) ? [] : [msgIdNum]]
    },
      },
      {
        id: "getFactCheck_4",
        title: "۵. استعلام فکت‌چک پیام (getFactCheck)",
        rpcName: "messages.getFactCheck",
        fields: [
          { key: "m045FactCheckPeer", placeholder: "شناسه گفتگو" },
          { key: "m045FactCheckMsgId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getFactCheck",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m045FactCheckMsgId'] ?? '').trim(), 10)
      return [String(v['m045FactCheckPeer'] ?? '').trim(), isNaN(msgIdNum) ? [] : [msgIdNum]]
    },
      },
      {
        id: "getFavedStickers_5",
        title: "۶. استیکرهای برگزیده (getFavedStickers)",
        rpcName: "messages.getFavedStickers",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getFavedStickers",
        buildArgs: (v, s) => [0],
      },
      {
        id: "getFeaturedEmojiStickers_6",
        title: "۷. استیکرهای ایموجی ویژه و برتر (getFeaturedEmojiStickers)",
        rpcName: "messages.getFeaturedEmojiStickers",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getFeaturedEmojiStickers",
        buildArgs: (v, s) => [0],
      },
    ],
  },
]
