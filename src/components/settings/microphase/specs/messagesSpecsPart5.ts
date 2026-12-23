import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_5: MicrophaseSuiteSpec[] = [
  {
    id: "m050",
    phase: "Phase 050 • Layer 232",
    title: "میکروفاز ۰۵۰: اینلاین وب‌اپ، پاسخ‌های سریع، لوکیشن‌ها، ری‌اکشن‌ها و ریپلای‌ها (Messages Suite Part 18)",
    subtitle: "پوشش کامل متدهای MTProto Layer 232: getPreparedInlineMessage, getQuickReplies, getQuickReplyMessages, getRecentLocations, getRecentReactions, getRecentStickers, getReplies",
    accent: "emerald",
    operations: [
      {
        id: "getPreparedInlineMessage_0",
        title: "۱. پیام آماده وب‌اپ اینلاین (getPreparedInlineMessage)",
        rpcName: "messages.getPreparedInlineMessage",
        fields: [
          { key: "m050PreparedBotId", placeholder: "شناسه ربات" },
          { key: "m050PreparedId", placeholder: "شناسه پیام آماده" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPreparedInlineMessage",
        buildArgs: (v, s) => [String(v['m050PreparedBotId'] ?? '').trim(), String(v['m050PreparedId'] ?? '').trim()],
      },
      {
        id: "getQuickRepliesRaw_1",
        title: "۲. شورت‌کات‌های پاسخ سریع (getQuickReplies)",
        rpcName: "messages.getQuickReplies",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getQuickRepliesRaw",
        buildArgs: (v, s) => [0],
      },
      {
        id: "getQuickReplyMessages_2",
        title: "۳. پیام‌های شورت‌کات پاسخ سریع (getQuickReplyMessages)",
        rpcName: "messages.getQuickReplyMessages",
        fields: [
          { key: "m050ShortcutId", placeholder: "شناسه شورت‌کات عددی" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getQuickReplyMessages",
        buildArgs: (v, s) => {
      const sId = parseInt(String(v['m050ShortcutId'] ?? '').trim(), 10)
      return [{ shortcutId: sId }]
    },
      },
      {
        id: "getRecentLocationsRaw_3",
        title: "۴. لوکیشن‌های اخیر گفتگو (getRecentLocations)",
        rpcName: "messages.getRecentLocations",
        fields: [
          { key: "m050LocationsPeer", placeholder: "شناسه گروه یا گفتگو" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getRecentLocationsRaw",
        buildArgs: (v, s) => [{ peerId: String(v['m050LocationsPeer'] ?? '').trim(), limit: 50 }],
      },
      {
        id: "getRecentReactions_4",
        title: "۵. ری‌اکشن‌های اخیر استفاده‌شده (getRecentReactions)",
        rpcName: "messages.getRecentReactions",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getRecentReactions",
        buildArgs: (v, s) => [50, 0],
      },
      {
        id: "getRecentStickersRaw_5",
        title: "۶. استیکرهای اخیر (getRecentStickers)",
        rpcName: "messages.getRecentStickers",
        fields: [
          { key: "m050RecentStickersAttached", type: "checkbox", label: "فقط استیکرهای ضمیمه‌شده به عکس/ویدیو (attached)", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getRecentStickersRaw",
        buildArgs: (v, s) => [bool(v, 'm050RecentStickersAttached'), 0],
      },
      {
        id: "getReplies_6",
        title: "۷. ریپلای‌ها و ترد گفتگو (getReplies)",
        rpcName: "messages.getReplies",
        fields: [
          { key: "m050RepliesPeer", placeholder: "شناسه گفتگو یا کانال" },
          { key: "m050RepliesMsgId", placeholder: "شناسه پیام والد" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getReplies",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m050RepliesMsgId'] ?? '').trim(), 10)
      return [{
        peerId: String(v['m050RepliesPeer'] ?? '').trim(),
        msgId: msgIdNum,
        limit: 50,
      }]
    },
      },
    ],
  },
  {
    id: "m051",
    phase: "Phase 051 • Layer 232",
    title: "میکروفاز ۰۵۱: پیام‌های غنی، گفتگوهای ذخیره‌شده، گیف‌ها، تاریخچه و پیام‌های زمان‌بندی‌شده (Messages Suite Part 19)",
    subtitle: "پوشش کامل متدهای MTProto Layer 232: getRichMessage, getSavedDialogs, getSavedDialogsByID, getSavedGifs, getSavedHistory, getSavedReactionTags, getScheduledHistory",
    accent: "emerald",
    operations: [
      {
        id: "getRichMessage_0",
        title: "۱. پیام غنی‌شده (getRichMessage)",
        rpcName: "messages.getRichMessage",
        fields: [
          { key: "m051RichPeer", placeholder: "شناسه مخاطب / چت" },
          { key: "m051RichId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getRichMessage",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m051RichId'] ?? '').trim(), 10)
      return [String(v['m051RichPeer'] ?? '').trim(), msgIdNum]
    },
      },
      {
        id: "getSavedDialogsRaw_1",
        title: "۲. گفتگوهای ذخیره‌شده (getSavedDialogs)",
        rpcName: "messages.getSavedDialogs",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSavedDialogsRaw",
        buildArgs: (v, s) => [{ limit: 50 }],
      },
      {
        id: "getSavedDialogsByID_2",
        title: "۳. گفتگوی ذخیره‌شده بر اساس شناسه (getSavedDialogsByID)",
        rpcName: "messages.getSavedDialogsByID",
        fields: [
          { key: "m051SavedDialogsByIdPeer", placeholder: "Parent Peer (اختیاری)" },
          { key: "m051SavedDialogsByIdIds", placeholder: "شناسه‌ها (با ویرگول جدا کنید)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSavedDialogsByID",
        buildArgs: (v, s) => {
      const ids = String(v['m051SavedDialogsByIdIds'] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      return [String(v['m051SavedDialogsByIdPeer'] ?? '').trim() || undefined, ids]
    },
      },
      {
        id: "getSavedGifsRaw_3",
        title: "۴. گیف‌های ذخیره‌شده (getSavedGifs)",
        rpcName: "messages.getSavedGifs",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSavedGifsRaw",
        buildArgs: (v, s) => [0],
      },
      {
        id: "getSavedHistory_4",
        title: "۵. تاریخچه ذخیره‌شده (getSavedHistory)",
        rpcName: "messages.getSavedHistory",
        fields: [
          { key: "m051SavedHistoryPeer", placeholder: "شناسه گفتگو / مخاطب (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSavedHistory",
        buildArgs: (v, s) => [{
        peerId: String(v['m051SavedHistoryPeer'] ?? '').trim() || undefined,
        limit: 50,
      }],
      },
      {
        id: "getSavedReactionTagsRaw_5",
        title: "۶. برچسب‌های ری‌اکشن ذخیره‌شده (getSavedReactionTags)",
        rpcName: "messages.getSavedReactionTags",
        fields: [
          { key: "m051SavedReactionTagsPeer", placeholder: "شناسه چت / مخاطب (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getSavedReactionTagsRaw",
        buildArgs: (v, s) => [String(v['m051SavedReactionTagsPeer'] ?? '').trim() || undefined, 0],
      },
      {
        id: "getScheduledHistory_6",
        title: "۷. تاریخچه پیام‌های زمان‌بندی‌شده (getScheduledHistory)",
        rpcName: "messages.getScheduledHistory",
        fields: [
          { key: "m051ScheduledHistoryPeer", placeholder: "شناسه چت / مخاطب" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getScheduledHistory",
        buildArgs: (v, s) => [String(v['m051ScheduledHistoryPeer'] ?? '').trim(), 0],
      },
    ],
  },
]
