import { MicrophaseSuiteSpec } from '../types'

export const MESSAGES_SPECS_PART_6: MicrophaseSuiteSpec[] = [
  {
    id: "m052",
    phase: "Phase 052 • Layer 232",
    title: "میکروفاز ۰۵۲: پیام‌های زمان‌بندی، شمارنده‌ها، تقویم و موقعیت جستجو، پس‌زمینه‌ها، اسپلیت و اسپانسر (Messages Suite Part 20)",
    subtitle: "پوشش کامل متدهای MTProto Layer 232: getScheduledMessages, getSearchCounters, getSearchResultsCalendar, getSearchResultsPositions, getShareThemeBackdrops, getSplitRanges, getSponsoredMessages",
    accent: "cyan",
    operations: [
      {
        id: "getScheduledMessagesRaw_0",
        title: "۱. پیام‌های زمان‌بندی‌شده بر اساس شناسه (getScheduledMessages)",
        rpcName: "messages.getScheduledMessages",
        fields: [
          { key: "m052ScheduledPeer", placeholder: "شناسه مخاطب / گفتگو" },
          { key: "m052ScheduledIds", placeholder: "شناسه‌ها (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getScheduledMessagesRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m052ScheduledIds'] ?? '').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
      return [String(v['m052ScheduledPeer'] ?? '').trim(), ids.length ? ids : undefined]
    },
      },
      {
        id: "getSearchCounters_1",
        title: "۲. شمارنده‌های نتایج جستجو (getSearchCounters)",
        rpcName: "messages.getSearchCounters",
        fields: [
          { key: "m052CountersPeer", placeholder: "شناسه گفتگو / مخاطب" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSearchCounters",
        buildArgs: (v, s) => [{
        peerId: String(v['m052CountersPeer'] ?? '').trim(),
      }],
      },
      {
        id: "getSearchResultsCalendar_2",
        title: "۳. تقویم نتایج جستجو (getSearchResultsCalendar)",
        rpcName: "messages.getSearchResultsCalendar",
        fields: [
          { key: "m052CalendarPeer", placeholder: "شناسه گفتگو" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSearchResultsCalendar",
        buildArgs: (v, s) => [{
        peerId: String(v['m052CalendarPeer'] ?? '').trim(),
      }],
      },
      {
        id: "getSearchResultsPositions_3",
        title: "۴. موقعیت نتایج جستجو (getSearchResultsPositions)",
        rpcName: "messages.getSearchResultsPositions",
        fields: [
          { key: "m052PositionsPeer", placeholder: "شناسه گفتگو" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSearchResultsPositions",
        buildArgs: (v, s) => [{
        peerId: String(v['m052PositionsPeer'] ?? '').trim(),
        limit: 50,
      }],
      },
      {
        id: "getShareThemeBackdrops_4",
        title: "۵. پس‌زمینه‌های تم اشتراکی (getShareThemeBackdrops)",
        rpcName: "messages.getShareThemeBackdrops",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getShareThemeBackdrops",
        buildArgs: (v, s) => [],
      },
      {
        id: "getSplitRanges_5",
        title: "۶. بازه‌های تفکیک تاریخچه (getSplitRanges)",
        rpcName: "messages.getSplitRanges",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSplitRanges",
        buildArgs: (v, s) => [],
      },
      {
        id: "getSponsoredMessagesRaw_6",
        title: "۷. پیام‌های اسپانسر و تبلیغاتی (getSponsoredMessages)",
        rpcName: "messages.getSponsoredMessages",
        fields: [
          { key: "m052SponsoredPeer", placeholder: "شناسه کانال" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSponsoredMessagesRaw",
        buildArgs: (v, s) => [String(v['m052SponsoredPeer'] ?? '').trim()],
      },
    ],
  },
  {
    id: "m053",
    phase: "Phase 053 • Layer 232",
    title: "میکروفاز ۰۵۳: استیکرها، پکیج استیکر، فیلترهای پیشنهادی، ری‌اکشن‌های برتر، منشن‌ها، آرا و ری‌اکشن‌های خوانده‌نشده (Messages Suite Part 21)",
    subtitle: "پوشش کامل متدهای MTProto Layer 232: getStickers, getStickerSet, getSuggestedDialogFilters, getTopReactions, getUnreadMentions, getUnreadPollVotes, getUnreadReactions",
    accent: "rose",
    operations: [
      {
        id: "getStickersRaw_0",
        title: "۱. استیکرهای متناظر با ایموجی (getStickers)",
        rpcName: "messages.getStickers",
        fields: [
          { key: "m053StickersEmoticon", placeholder: "ایموجی (پیش‌فرض 👍)", defaultValue: "👍" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getStickersRaw",
        buildArgs: (v, s) => [String(v['m053StickersEmoticon'] ?? '').trim() || '👍'],
      },
      {
        id: "getStickerSetRaw_1",
        title: "۲. اطلاعات و اسناد پکیج استیکر (getStickerSet)",
        rpcName: "messages.getStickerSet",
        fields: [
          { key: "m053StickerSetName", placeholder: "نام کوتاه پکیج (مثال: Animals)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getStickerSetRaw",
        buildArgs: (v, s) => [String(v['m053StickerSetName'] ?? '').trim()],
      },
      {
        id: "getSuggestedDialogFiltersRaw_2",
        title: "۳. پوشه‌ها و فیلترهای پیشنهادی (getSuggestedDialogFilters)",
        rpcName: "messages.getSuggestedDialogFilters",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSuggestedDialogFiltersRaw",
        buildArgs: (v, s) => [],
      },
      {
        id: "getTopReactions_3",
        title: "۴. برترین واکنش‌های پرکاربرد (getTopReactions)",
        rpcName: "messages.getTopReactions",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getTopReactions",
        buildArgs: (v, s) => [20],
      },
      {
        id: "getUnreadMentions_4",
        title: "۵. منشن‌های خوانده‌نشده در گفتگو (getUnreadMentions)",
        rpcName: "messages.getUnreadMentions",
        fields: [
          { key: "m053MentionsPeer", placeholder: "شناسه گفتگو / گروه" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getUnreadMentions",
        buildArgs: (v, s) => [{
        peerId: String(v['m053MentionsPeer'] ?? '').trim(),
        limit: 50,
      }],
      },
      {
        id: "getUnreadPollVotes_5",
        title: "۶. آرای خوانده‌نشده نظرسنجی (getUnreadPollVotes)",
        rpcName: "messages.getUnreadPollVotes",
        fields: [
          { key: "m053PollVotesPeer", placeholder: "شناسه گفتگو" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getUnreadPollVotes",
        buildArgs: (v, s) => [{
        peerId: String(v['m053PollVotesPeer'] ?? '').trim(),
        limit: 50,
      }],
      },
      {
        id: "getUnreadReactions_6",
        title: "۷. واکنش‌های خوانده‌نشده در گفتگو (getUnreadReactions)",
        rpcName: "messages.getUnreadReactions",
        fields: [
          { key: "m053UnreadReactionsPeer", placeholder: "شناسه گفتگو" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getUnreadReactions",
        buildArgs: (v, s) => [{
        peerId: String(v['m053UnreadReactionsPeer'] ?? '').trim(),
        limit: 50,
      }],
      },
    ],
  },
]
