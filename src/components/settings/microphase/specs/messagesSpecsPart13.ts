import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_13: MicrophaseSuiteSpec[] = [
  {
    id: "m063",
    phase: "Phase 063 • Layer 232",
    title: "میکروفاز ۰۶۳: واکنش پولی استارز، پاسخ سریع، نظرسنجی، اعلان اسکرین‌شات و وب‌اپ (Messages Suite Part 31)",
    subtitle: "امکانات تعاملی پیشرفته: واکنش‌های پولی استارز (Stars)، پاسخ‌های سریع شرت‌کات، ری‌اکشن‌های بزرگ، ارسال آنی پیام‌های زمان‌بندی‌شده، اعلان اسکرین‌شات چت، رأی نظرسنجی و دیتای وب‌اپلیکیشن: sendPaidReaction, sendQuickReplyMessages, sendReaction, sendScheduledMessages, sendScreenshotNotification, sendVote, sendWebViewData",
    accent: "amber",
    operations: [
      {
        id: "sendPaidReactionRaw_0",
        title: "۱. واکنش پولی استارز (sendPaidReaction)",
        rpcName: "messages.sendPaidReaction",
        fields: [
          { key: "m063PaidPeer", placeholder: "کانال / گروه" },
          { key: "m063PaidMsgId", type: "number", placeholder: "Msg ID" },
          { key: "m063PaidStarsCount", type: "number", placeholder: "تعداد ستاره", defaultValue: "1" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendPaidReactionRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m063PaidPeer'] ?? '').trim(),
        msgId: Number(String(v['m063PaidMsgId'] ?? '').trim()),
        count: Number(String(v['m063PaidStarsCount'] ?? '').trim()) || 1,
      }],
      },
      {
        id: "sendQuickReplyMessagesRaw_1",
        title: "۲. ارسال دسته‌ای پاسخ سریع (sendQuickReplyMessages)",
        rpcName: "messages.sendQuickReplyMessages",
        fields: [
          { key: "m063QuickReplyPeer", placeholder: "شناسه کاربر" },
          { key: "m063ShortcutId", type: "number", placeholder: "Shortcut ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendQuickReplyMessagesRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m063QuickReplyPeer'] ?? '').trim(),
        shortcutId: Number(String(v['m063ShortcutId'] ?? '').trim()),
      }],
      },
      {
        id: "sendReactionRaw_2",
        title: "۳. ارسال واکنش ایموجی (sendReaction)",
        rpcName: "messages.sendReaction",
        fields: [
          { key: "m063ReactionPeer", placeholder: "شناسه گفتگو" },
          { key: "m063ReactionMsgId", type: "number", placeholder: "Msg ID" },
          { key: "m063ReactionEmoji", placeholder: "ایموجی", defaultValue: "🔥" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendReactionRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m063ReactionPeer'] ?? '').trim(),
        msgId: Number(String(v['m063ReactionMsgId'] ?? '').trim()),
        reaction: [{ _: 'reactionEmoji', emoticon: String(v['m063ReactionEmoji'] ?? '').trim() || '👍' }],
        big: true,
        addToRecent: true,
      }],
      },
      {
        id: "sendScheduledMessagesRaw_3",
        title: "۴. ارسال آنی پیام زمان‌بندی‌شده (sendScheduledMessages)",
        rpcName: "messages.sendScheduledMessages",
        fields: [
          { key: "m063SchedPeer", placeholder: "گفتگوی مقصد" },
          { key: "m063SchedMsgId", type: "number", placeholder: "Sched ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendScheduledMessagesRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m063SchedPeer'] ?? '').trim(),
        id: [Number(String(v['m063SchedMsgId'] ?? '').trim())],
      }],
      },
      {
        id: "sendScreenshotNotificationRaw_4",
        title: "۵. اعلان اسکرین‌شات به طرف مقابل (sendScreenshotNotification)",
        rpcName: "messages.sendScreenshotNotification",
        fields: [
          { key: "m063ScreenshotPeer", placeholder: "شناسه کاربر مخاطب" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendScreenshotNotificationRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m063ScreenshotPeer'] ?? '').trim(),
        replyTo: { _: 'inputReplyToMessage', replyToMsgId: 0 },
      }],
      },
      {
        id: "sendVoteRaw_5",
        title: "۶. ثبت رأی در نظرسنجی (sendVote)",
        rpcName: "messages.sendVote",
        fields: [
          { key: "m063VotePeer", placeholder: "گفتگو" },
          { key: "m063VoteMsgId", type: "number", placeholder: "Poll Msg ID" },
          { key: "m063VoteOption", placeholder: "گزینه (0, 1...)", defaultValue: "0" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendVoteRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m063VotePeer'] ?? '').trim(),
        msgId: Number(String(v['m063VoteMsgId'] ?? '').trim()),
        options: [String(v['m063VoteOption'] ?? '').trim() || '0'],
      }],
      },
      {
        id: "sendWebViewDataRaw_6",
        title: "۷. مخابره داده‌های رویداد وب‌اپلیکیشن به ربات (sendWebViewData)",
        rpcName: "messages.sendWebViewData",
        fields: [
          { key: "m063WebviewBot", placeholder: "شناسه یا یوزرنیم ربات" },
          { key: "m063WebviewData", placeholder: "داده ارسالی وب‌اپ (JSON یا رشته متنی)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendWebViewDataRaw",
        buildArgs: (v, s) => [{
        botId: String(v['m063WebviewBot'] ?? '').trim(),
        buttonText: 'Guidegram WebApp',
        data: String(v['m063WebviewData'] ?? '').trim(),
      }],
      },
    ],
  },
  {
    id: "m064",
    phase: "Phase 064 • Layer 232",
    title: "میکروفاز ۰۶۴: کال‌بک ربات، مهمان، پیش‌خرید، حمل‌ونقل، واکنش‌ها و تم گفتگو (Messages Suite Part 32)",
    subtitle: "عملیات هسته پیام‌رسانی و ربات‌ها: تنظیم کال‌بک دکمه، ارسال نتیجه وب‌اپلیکیشن، تسویه‌حساب پیش‌خرید فروشگاهی، نتیجه چت مهمان، گزینه‌های شیپینگ و تم و واکنش‌های مجاز چت:",
    accent: "emerald",
    operations: [
      {
        id: "sendWebViewResultMessageRaw_0",
        title: "۱. ارسال نتیجه وب‌اپلیکیشن (sendWebViewResultMessage)",
        rpcName: "messages.sendWebViewResultMessage",
        fields: [
          { key: "m064WvQueryId", placeholder: "شناسه کوئری وب‌اپ (botQueryId)" },
          { key: "m064WvResult", placeholder: "متن پیام نتیجه..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendWebViewResultMessageRaw",
        buildArgs: (v, s) => [{
        botQueryId: String(v['m064WvQueryId'] ?? '').trim(),
        result: String(v['m064WvResult'] ?? '').trim() || 'OK',
      }],
      },
      {
        id: "setBotCallbackAnswerRaw_1",
        title: "۲. پاسخ کلیک دکمه ربات (setBotCallbackAnswer)",
        rpcName: "messages.setBotCallbackAnswer",
        fields: [
          { key: "m064CbQueryId", placeholder: "شناسه queryId" },
          { key: "m064CbMessage", placeholder: "پیام یا اعلان آلرت..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setBotCallbackAnswerRaw",
        buildArgs: (v, s) => [{
        queryId: String(v['m064CbQueryId'] ?? '').trim(),
        message: String(v['m064CbMessage'] ?? '').trim() || undefined,
        url: String(v['m064CbUrl'] ?? '').trim() || undefined,
        alert: bool(v, 'm064CbAlert'),
        cacheTime: 0,
      }],
      },
      {
        id: "setBotGuestChatResultRaw_2",
        title: "۳. نتیجه چت مهمان ربات (setBotGuestChatResult)",
        rpcName: "messages.setBotGuestChatResult",
        fields: [
          { key: "m064GuestQueryId", placeholder: "شناسه queryId" },
          { key: "m064GuestResult", placeholder: "نتیجه اینلاین مهمان..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setBotGuestChatResultRaw",
        buildArgs: (v, s) => [{
        queryId: String(v['m064GuestQueryId'] ?? '').trim(),
        result: String(v['m064GuestResult'] ?? '').trim() || 'GuestResult',
      }],
      },
      {
        id: "setBotPrecheckoutResultsRaw_3",
        title: "۴. نتیجه پیش‌خرید فروشگاهی (setBotPrecheckoutResults)",
        rpcName: "messages.setBotPrecheckoutResults",
        fields: [
          { key: "m064PrecheckoutQueryId", placeholder: "شناسه queryId" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setBotPrecheckoutResultsRaw",
        buildArgs: (v, s) => [{
        queryId: String(v['m064PrecheckoutQueryId'] ?? '').trim(),
        success: bool(v, 'm064PrecheckoutSuccess'),
        error: !bool(v, 'm064PrecheckoutSuccess') ? (String(v['m064PrecheckoutError'] ?? '').trim() || 'Payment rejected') : undefined,
      }],
      },
      {
        id: "setBotShippingResultsRaw_4",
        title: "۵. گزینه‌های حمل‌ونقل ربات (setBotShippingResults)",
        rpcName: "messages.setBotShippingResults",
        fields: [
          { key: "m064ShippingQueryId", placeholder: "شناسه سفارش (queryId)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setBotShippingResultsRaw",
        buildArgs: (v, s) => [{
        queryId: String(v['m064ShippingQueryId'] ?? '').trim(),
        error: String(v['m064ShippingError'] ?? '').trim() || undefined,
        shippingOptions: [],
      }],
      },
      {
        id: "setChatAvailableReactionsRaw_5",
        title: "۶. تنظیم واکنش‌های مجاز گفتگو (setChatAvailableReactions)",
        rpcName: "messages.setChatAvailableReactions",
        fields: [
          { key: "m064ReactionsPeer", placeholder: "شناسه یا یوزرنیم گفتگو" },
          { key: "m064ReactionsMode", type: "select", defaultValue: "all", options: [{"value":"all","label":"همه واکنش‌ها"},{"value":"some","label":"منتخب (۵ ایموجی)"},{"value":"none","label":"غیرفعال"}] },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setChatAvailableReactionsRaw",
        buildArgs: (v) => {
          const mode = String(v['m064ReactionsMode'] ?? 'all')
          const avReactions = mode === 'none' ? { _: 'chatReactionsNone' } : mode === 'some' ? { _: 'chatReactionsSome', reactions: [] } : { _: 'chatReactionsAll' }
          return [{
            peerId: String(v['m064ReactionsPeer'] ?? '').trim(),
            availableReactions: avReactions,
            paidEnabled: bool(v, 'm064PaidReactionsEnabled'),
          }]
        },
      },
      {
        id: "setChatThemeRaw_6",
        title: "۷. تنظیم تم و پوسته چت (setChatTheme)",
        rpcName: "messages.setChatTheme",
        fields: [
          { key: "m064ThemePeer", placeholder: "شناسه یا یوزرنیم چت مخاطب" },
          { key: "m064ThemeEmoticon", placeholder: "ایموجی تم (مانند 🌙، ☀️، 🌸)", defaultValue: "🌙" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setChatThemeRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m064ThemePeer'] ?? '').trim(),
        theme: String(v['m064ThemeEmoticon'] ?? '').trim() || undefined,
      }],
      },
    ],
  },
]
