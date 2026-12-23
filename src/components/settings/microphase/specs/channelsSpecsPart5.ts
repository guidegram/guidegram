import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const CHANNELS_SPECS_PART_5: MicrophaseSuiteSpec[] = [
  {
    id: "m086",
    phase: "Phase 086 • Layer 232",
    title: "تنظیمات پیشرفته کانال و سوپرگروه — بخش ۸ (Microphase 086)",
    accent: "cyan",
    sharedFields: [
      { key: "m086ChannelId", label: "شناسه کانال/گروه:", placeholder: "مثال: -1001234567890 یا username..." },
    ],
    operations: [
      {
        id: "channelsTogglePreHistoryHiddenRaw_0",
        title: "۱. پنهان‌سازی تاریخچه پیام (togglePreHistoryHidden)",
        rpcName: "channels.togglePreHistoryHidden",
        fields: [{ key: "enabled", type: "checkbox", label: "پنهان‌سازی تاریخچه قبل از عضویت", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsTogglePreHistoryHiddenRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m086ChannelId'] ?? '').trim(),
        enabled: Boolean(v['enabled']),
      }],
      },
      {
        id: "channelsToggleSignaturesRaw_1",
        title: "۲. امضای پیام‌های کانال (toggleSignatures)",
        rpcName: "channels.toggleSignatures",
        fields: [
          { key: "signaturesEnabled", type: "checkbox", label: "نمایش امضای ادمین", defaultValue: true },
          { key: "profilesEnabled", type: "checkbox", label: "لینک پروفایل ادمین", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleSignaturesRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m086ChannelId'] ?? '').trim(),
        signaturesEnabled: Boolean(v['signaturesEnabled']),
        profilesEnabled: Boolean(v['profilesEnabled']),
      }],
      },
      {
        id: "channelsToggleSlowModeRaw_2",
        title: "۳. حالت آرام سوپرگروه (toggleSlowMode)",
        rpcName: "channels.toggleSlowMode",
        fields: [{ key: "seconds", type: "number", label: "ثانیه تاخیر (۰ = خاموش)", defaultValue: "10" }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleSlowModeRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m086ChannelId'] ?? '').trim(),
        seconds: Number(v['seconds'] ?? 0) || 0,
      }],
      },
      {
        id: "channelsToggleUsernameRaw_3",
        title: "۴. فعال/غیرفعال نام کاربری (toggleUsername)",
        rpcName: "channels.toggleUsername",
        fields: [
          { key: "m086Username", placeholder: "نام کاربری (بدون @)..." },
          { key: "active", type: "checkbox", label: "فعال", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleUsernameRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m086ChannelId'] ?? '').trim(),
        username: String(v['m086Username'] ?? '').trim(),
        active: Boolean(v['active']),
      }],
      },
      {
        id: "channelsToggleViewForumAsMessagesRaw_4",
        title: "۵. نمایش فروم به صورت چت معمولی (toggleViewForumAsMessages)",
        rpcName: "channels.toggleViewForumAsMessages",
        fields: [{ key: "enabled", type: "checkbox", label: "نمایش به صورت پیام", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleViewForumAsMessagesRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m086ChannelId'] ?? '').trim(),
        enabled: Boolean(v['enabled']),
      }],
      },
      {
        id: "channelsUpdateColorRaw_5",
        title: "channels.updateColor & 7. updateEmojiStatus",
        rpcName: "channels.updateColor",
        fields: [
          { key: "m086Color", type: "number", label: "کد رنگ (۱-۷):", defaultValue: "1" },
          { key: "forProfile", type: "checkbox", label: "برای پروفایل", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsUpdateColorRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m086ChannelId'] ?? '').trim(),
        color: String(v['m086Color'] ?? ''),
        forProfile: Boolean(v['forProfile']),
      }],
      },
      {
        id: "channelsUpdateEmojiStatusRaw_6",
        title: "channelsUpdateEmojiStatusRaw",
        rpcName: "e.target",
        fields: [
          { key: "m086EmojiDocumentId", placeholder: "آیدی سند ایموجی (خالی = حذف)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsUpdateEmojiStatusRaw",
        buildArgs: (v, s) => {
      const emojiStatus = String(v['m086EmojiDocumentId'] ?? '').trim()
      return [{
        channelId: String(s['m086ChannelId'] ?? '').trim(),
        emojiStatus,
      }]
    },
      },
    ],
  },
  {
    id: "m087",
    phase: "Phase 087 • Layer 232",
    title: "میکروفاز ۰۸۷: پیام‌های پولی و نام‌کاربری کانال (تکمیل ۱۰۰٪ Channels)",
    subtitle: "تعیین هزینه ستاره‌های تلگرام برای ارسال پیام‌های غیرعضو یا اختصاصی به کانال.",
    accent: "amber",
    sharedFields: [
      { key: "m087ChannelId", label: "شناسه یا یوزرنیم کانال / ابرگروه (Channel ID / Username):", placeholder: "مثال: -1001234567890 یا mychannel" },
    ],
    operations: [
      {
        id: "channelsUpdatePaidMessagesPriceRaw_0",
        title: "channelsUpdatePaidMessagesPriceRaw",
        rpcName: "channels.updatePaidMessagesPrice",
        fields: [
          { key: "m087PaidStars", type: "number", placeholder: "تعداد ستاره...", defaultValue: "10" },
          { key: "m087BroadcastAllowed", type: "checkbox", label: "مجوز برودکست", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsUpdatePaidMessagesPriceRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m087ChannelId'] ?? '').trim(),
        stars: BigInt(String(v['m087PaidStars'] ?? '') || 0),
        broadcastAllowed: bool(v, 'm087BroadcastAllowed'),
      }],
      },
      {
        id: "channelsUpdateUsernameRaw_1",
        title: "channelsUpdateUsernameRaw",
        rpcName: "channels.updateUsername",
        fields: [
          { key: "m087Username", placeholder: "نام‌کاربری جدید بدون @..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsUpdateUsernameRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m087ChannelId'] ?? '').trim(),
        username: String(v['m087Username'] ?? '').trim(),
      }],
      },
    ],
  },
]
