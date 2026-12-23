import { MicrophaseSuiteSpec } from '../types'

export const CHANNELS_SPECS_PART_4: MicrophaseSuiteSpec[] = [
  {
    id: "m084",
    phase: "Phase 084 • Layer 232",
    title: "میکروفاز ۰۸۴: گزارش اسپم، تبلیغات اسپانسری، جستجو، بوست، گروه بحث و استیکر (Channels Part 6)",
    subtitle: "گزارش اسپم، مدیریت تبلیغات، جستجوی سراسری پست‌ها، تعیین بوست رفع محدودیت، پیوند گروه بحث، استیکر ایموجی و تب پیش‌فرض پروفایل:",
    accent: "amber",
    sharedFields: [
      { key: "m084ChannelId", label: "شناسه کانال هدف:", placeholder: "شناسه یا یوزرنیم کانال (مثلاً 123456789 یا @mychannel)..." },
    ],
    operations: [
      {
        id: "channelsReportSpamRaw_0",
        title: "۱. گزارش اسپم کاربر (reportSpam)",
        rpcName: "channels.reportSpam",
        fields: [
          { key: "m084ParticipantId", placeholder: "شناسه یا یوزرنیم فرستنده اسپم..." },
          { key: "m084SpamMsgIds", placeholder: "شناسه‌های پیام اسپم با کاما (مثلاً 12, 13)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsReportSpamRaw",
        buildArgs: (v, s) => {
      const msgIds = String(v['m084SpamMsgIds'] ?? '').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
      return [{
        channelId: String(s['m084ChannelId'] ?? '').trim(),
        participantId: String(v['m084ParticipantId'] ?? '').trim(),
        id: msgIds,
      }]
    },
      },
      {
        id: "channelsRestrictSponsoredMessagesRaw_1",
        title: "۲. تبلیغات اسپانسری (restrictSponsored)",
        rpcName: "channels.restrictSponsoredMessages",
        fields: [{ key: "restricted", type: "checkbox", label: "محدودسازی تبلیغات اسپانسری", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsRestrictSponsoredMessagesRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m084ChannelId'] ?? '').trim(),
        restricted: Boolean(v['restricted']),
      }],
      },
      {
        id: "channelsSearchPostsRaw_2",
        title: "۳. جستجوی سراسری پست‌ها (searchPosts)",
        rpcName: "channels.searchPosts",
        fields: [
          { key: "m084SearchQuery", placeholder: "عبارت جستجو..." },
          { key: "m084Hashtag", placeholder: "هشتگ اختیاری (مثلاً crypto#)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsSearchPostsRaw",
        buildArgs: (v, s) => [{
        query: String(v['m084SearchQuery'] ?? '').trim(),
        hashtag: String(v['m084Hashtag'] ?? '').trim() || undefined,
        limit: 20,
      }],
      },
      {
        id: "channelsSetBoostsToUnblockRestrictionsRaw_3",
        title: "۴. سطح بوست رفع محدودیت (setBoosts)",
        rpcName: "channels.setBoostsToUnblockRestrictions",
        fields: [
          { key: "m084Boosts", type: "number", placeholder: "تعداد بوست (مثلاً 4)...", defaultValue: "4" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsSetBoostsToUnblockRestrictionsRaw",
        buildArgs: (v, s) => {
      const boosts = parseInt(String(v['m084Boosts'] ?? '').trim(), 10)
      return [{
        channelId: String(s['m084ChannelId'] ?? '').trim(),
        boosts,
      }]
    },
      },
      {
        id: "channelsSetDiscussionGroupRaw_4",
        title: "۵. اتصال گروه بحث (setDiscussionGroup)",
        rpcName: "channels.setDiscussionGroup",
        fields: [
          { key: "m084GroupId", placeholder: "شناسه یا یوزرنیم سوپرگروه..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsSetDiscussionGroupRaw",
        buildArgs: (v, s) => [{
        broadcastId: String(s['m084ChannelId'] ?? '').trim(),
        groupId: String(v['m084GroupId'] ?? '').trim(),
      }],
      },
      {
        id: "channelsSetEmojiStickersRaw_5",
        title: "channels.setEmojiStickers & setMainProfileTab",
        rpcName: "channels.setEmojiStickers",
        fields: [
          { key: "m084StickerSetShortName", placeholder: "نام کوتاه پک ایموجی (خالی = حذف)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsSetEmojiStickersRaw",
        buildArgs: (v, s) => {
      const stickerset = String(v['m084StickerSetShortName'] ?? '').trim()
      return [{
        channelId: String(s['m084ChannelId'] ?? '').trim(),
        stickerset,
      }]
    },
      },
      {
        id: "channelsSetMainProfileTabRaw_6",
        title: "۷. تب پیش‌فرض پروفایل (setMainProfileTab)",
        rpcName: "channels.setMainProfileTab",
        fields: [{ key: "tab", type: "select", label: "تب پیش‌فرض", defaultValue: "posts", options: [{ value: "posts", label: "Posts" }, { value: "gifts", label: "Gifts" }, { value: "media", label: "Media" }] }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsSetMainProfileTabRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m084ChannelId'] ?? '').trim(),
        tabName: String(v['tab'] ?? 'posts'),
      }],
      },
    ],
  },
  {
    id: "m085",
    phase: "Phase 085 • Layer 232",
    title: "میکروفاز ۰۸۵: استیکر گروه، آنتی‌اسپم، ترجمه خودکار، فروم و حریم خصوصی اعضا (Channels Part 7)",
    subtitle: "تنظیم پک استیکر، آنتی‌اسپم هوشمند، ترجمه خودکار، تبدیل به فروم (تاپیک)، تایید عضویت ادمین، اجبار عضویت برای پیام و مخفی‌سازی لیست اعضا:",
    accent: "cyan",
    sharedFields: [
      { key: "m085ChannelId", label: "شناسه کانال/گروه:", placeholder: "مثال: -1001234567890 یا username..." },
    ],
    operations: [
      {
        id: "channelsSetStickersRaw_0",
        title: "۱. تنظیم استیکر گروه (setStickers)",
        rpcName: "channels.setStickers",
        fields: [
          { key: "m085StickersShortName", placeholder: "نام کوتاه پک (خالی = حذف)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsSetStickersRaw",
        buildArgs: (v, s) => {
      const stickerset = String(v['m085StickersShortName'] ?? '').trim()
      return [{
        channelId: String(s['m085ChannelId'] ?? '').trim(),
        stickerset,
      }]
    },
      },
      {
        id: "channelsToggleAntiSpamRaw_1",
        title: "۲. آنتی‌اسپم تهاجمی (toggleAntiSpam)",
        rpcName: "channels.toggleAntiSpam",
        fields: [{ key: "enabled", type: "checkbox", label: "فعال‌سازی آنتی‌اسپم", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleAntiSpamRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m085ChannelId'] ?? '').trim(),
        enabled: Boolean(v['enabled']),
      }],
      },
      {
        id: "channelsToggleAutotranslationRaw_2",
        title: "۳. ترجمه خودکار (toggleAutotranslation)",
        rpcName: "channels.toggleAutotranslation",
        fields: [{ key: "enabled", type: "checkbox", label: "فعال‌سازی ترجمه خودکار", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleAutotranslationRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m085ChannelId'] ?? '').trim(),
        enabled: Boolean(v['enabled']),
      }],
      },
      {
        id: "channelsToggleForumRaw_3",
        title: "۴. حالت تاپیک‌ها/فروم (toggleForum)",
        rpcName: "channels.toggleForum",
        fields: [{ key: "enabled", type: "checkbox", label: "فعال‌سازی حالت فروم", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleForumRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m085ChannelId'] ?? '').trim(),
        enabled: Boolean(v['enabled']),
        tabs: true,
      }],
      },
      {
        id: "channelsToggleJoinRequestRaw_4",
        title: "۵. تایید عضویت ادمین (toggleJoinRequest)",
        rpcName: "channels.toggleJoinRequest",
        fields: [{ key: "enabled", type: "checkbox", label: "فعال‌سازی تایید عضویت", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleJoinRequestRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m085ChannelId'] ?? '').trim(),
        enabled: Boolean(v['enabled']),
        applyToInvites: true,
      }],
      },
      {
        id: "channelsToggleJoinToSendRaw_5",
        title: "۶. اجبار عضویت برای پیام (toggleJoinToSend)",
        rpcName: "channels.toggleJoinToSend",
        fields: [{ key: "enabled", type: "checkbox", label: "اجبار عضویت قبل از ارسال", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleJoinToSendRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m085ChannelId'] ?? '').trim(),
        enabled: Boolean(v['enabled']),
      }],
      },
      {
        id: "channelsToggleParticipantsHiddenRaw_6",
        title: "۷. مخفی‌سازی لیست اعضا (toggleParticipantsHidden)",
        rpcName: "channels.toggleParticipantsHidden",
        fields: [{ key: "enabled", type: "checkbox", label: "مخفی کردن اعضا", defaultValue: true }],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsToggleParticipantsHiddenRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m085ChannelId'] ?? '').trim(),
        enabled: Boolean(v['enabled']),
      }],
      },
    ],
  },
]
