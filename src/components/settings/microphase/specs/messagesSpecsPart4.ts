import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_4: MicrophaseSuiteSpec[] = [
  {
    id: "m048",
    phase: "Phase 048 • Layer 232",
    title: "میکروفاز ۰۴۸: ری‌اکشن‌ها، بازدیدها، استیکرهای من و وضعیت آنلاین (Messages Suite Part 16)",
    subtitle: "پوشش کامل متدهای MTProto Layer 232: getMessagesReactions, getMessagesViews, getMyStickers, getOldFeaturedStickers, getOnlines, getOutboxReadDate, getPaidReactionPrivacy",
    accent: "cyan",
    operations: [
      {
        id: "getMessagesReactions_0",
        title: "۱. دریافت ری‌اکشن‌های چندگانه پیام‌ها (getMessagesReactions)",
        rpcName: "messages.getMessagesReactions",
        fields: [
          { key: "m048MsgReactionsPeer", placeholder: "شناسه گفتگو" },
          { key: "m048MsgReactionsIds", placeholder: "شناسه‌های پیام (جداشده با کاما: مثلاً 10, 11)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getMessagesReactions",
        buildArgs: (v, s) => {
      const ids = String(v['m048MsgReactionsIds'] ?? '').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
      return [String(v['m048MsgReactionsPeer'] ?? '').trim(), ids]
    },
      },
      {
        id: "getMessagesViews_1",
        title: "۲. آمار بازدید پیام‌ها (getMessagesViews)",
        rpcName: "messages.getMessagesViews",
        fields: [
          { key: "m048ViewsPeer", placeholder: "شناسه کانال یا سوپرگروه" },
          { key: "m048ViewsIds", placeholder: "شناسه‌ها (100, 101)" },
          { key: "m048ViewsIncrement", type: "checkbox", label: "ثبت بازدید جدید (Increment)", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getMessagesViews",
        buildArgs: (v, s) => {
      const ids = String(v['m048ViewsIds'] ?? '').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
      return [String(v['m048ViewsPeer'] ?? '').trim(), ids, bool(v, 'm048ViewsIncrement')]
    },
      },
      {
        id: "getMyStickers_2",
        title: "۳. بسته‌های استیکر اختصاصی من (getMyStickers)",
        rpcName: "messages.getMyStickers",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getMyStickers",
        buildArgs: (v, s) => [0, 50],
      },
      {
        id: "getOldFeaturedStickers_3",
        title: "۴. استیکرهای ویژه پیشین (getOldFeaturedStickers)",
        rpcName: "messages.getOldFeaturedStickers",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getOldFeaturedStickers",
        buildArgs: (v, s) => [0, 50, 0],
      },
      {
        id: "getOnlines_4",
        title: "۵. تعداد کاربران آنلاین گفتگو (getOnlines)",
        rpcName: "messages.getOnlines",
        fields: [
          { key: "m048OnlinesPeer", placeholder: "شناسه گروه یا کانال" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getOnlines",
        buildArgs: (v, s) => [String(v['m048OnlinesPeer'] ?? '').trim()],
      },
      {
        id: "getOutboxReadDate_5",
        title: "۶. زمان دقیق خوانده شدن پیام توسط مخاطب (getOutboxReadDate)",
        rpcName: "messages.getOutboxReadDate",
        fields: [
          { key: "m048OutboxPeer", placeholder: "شناسه کاربر مخاطب" },
          { key: "m048OutboxMsgId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getOutboxReadDate",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m048OutboxMsgId'] ?? '').trim(), 10)
      return [String(v['m048OutboxPeer'] ?? '').trim(), msgIdNum]
    },
      },
      {
        id: "getPaidReactionPrivacy_6",
        title: "۷. حریم خصوصی ری‌اکشن پولی (getPaidReactionPrivacy)",
        rpcName: "messages.getPaidReactionPrivacy",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPaidReactionPrivacy",
        buildArgs: (v, s) => [],
      },
    ],
  },
  {
    id: "m049",
    phase: "Phase 049 • Layer 232",
    title: "میکروفاز ۰۴۹: گفتگوهای همتا، کانال شخصی، پین‌ها و نظرسنجی‌ها (Messages Suite Part 17)",
    subtitle: "پوشش کامل متدهای MTProto Layer 232: getPeerDialogs, getPeerSettings, getPersonalChannelHistory, getPinnedDialogs, getPinnedSavedDialogs, getPollResults, getPollVotes",
    accent: "emerald",
    operations: [
      {
        id: "getPeerDialogs_0",
        title: "۱. استعلام گفتگوی همتا (getPeerDialogs)",
        rpcName: "messages.getPeerDialogs",
        fields: [
          { key: "m049PeerDialogsInput", placeholder: "شناسه گفتگو یا کانال" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPeerDialogs",
        buildArgs: (v, s) => [[String(v['m049PeerDialogsInput'] ?? '').trim()]],
      },
      {
        id: "getPeerSettings_1",
        title: "۲. تنظیمات اختصاصی همتا (getPeerSettings)",
        rpcName: "messages.getPeerSettings",
        fields: [
          { key: "m049PeerSettingsInput", placeholder: "شناسه کاربر یا گروه" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPeerSettings",
        buildArgs: (v, s) => [String(v['m049PeerSettingsInput'] ?? '').trim()],
      },
      {
        id: "getPersonalChannelHistory_2",
        title: "۳. تاریخچه کانال شخصی کاربر (getPersonalChannelHistory)",
        rpcName: "messages.getPersonalChannelHistory",
        fields: [
          { key: "m049PersonalChannelUser", placeholder: "شناسه کاربر" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPersonalChannelHistory",
        buildArgs: (v, s) => [{
        userIdId: String(v['m049PersonalChannelUser'] ?? '').trim(),
        limit: 20,
      }],
      },
      {
        id: "getPinnedDialogs_3",
        title: "۴. گفتگوهای سنجاق‌شده پوشه (getPinnedDialogs)",
        rpcName: "messages.getPinnedDialogs",
        fields: [
          { key: "m049PinnedFolderId", placeholder: "شناسه پوشه (۰ برای اصلی)", defaultValue: "0" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPinnedDialogs",
        buildArgs: (v, s) => {
      const folderNum = parseInt(String(v['m049PinnedFolderId'] ?? '').trim() || '0', 10)
      return [isNaN(folderNum) ? 0 : folderNum]
    },
      },
      {
        id: "getPinnedSavedDialogs_4",
        title: "۵. گفتگوهای سنجاق پیام‌های ذخیره (getPinnedSavedDialogs)",
        rpcName: "messages.getPinnedSavedDialogs",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPinnedSavedDialogs",
        buildArgs: (v, s) => [],
      },
      {
        id: "getPollResults_5",
        title: "۶. نتایج زنده نظرسنجی (getPollResults)",
        rpcName: "messages.getPollResults",
        fields: [
          { key: "m049PollPeer", placeholder: "شناسه گفتگو" },
          { key: "m049PollMsgId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPollResults",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m049PollMsgId'] ?? '').trim(), 10)
      return [String(v['m049PollPeer'] ?? '').trim(), msgIdNum]
    },
      },
      {
        id: "getPollVotes_6",
        title: "۷. آرای ثبت‌شده کاربران در نظرسنجی (getPollVotes)",
        rpcName: "messages.getPollVotes",
        fields: [
          { key: "m049VotesPeer", placeholder: "شناسه گفتگو" },
          { key: "m049VotesMsgId", placeholder: "شناسه پیام نظرسنجی" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getPollVotes",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m049VotesMsgId'] ?? '').trim(), 10)
      return [{
        peerId: String(v['m049VotesPeer'] ?? '').trim(),
        id: msgIdNum,
        limit: 50,
      }]
    },
      },
    ],
  },
]
