import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_9: MicrophaseSuiteSpec[] = [
  {
    id: "m058",
    phase: "Phase 058 • Layer 232",
    title: "میکروفاز ۰۵۸: گزارش تخلفات، اسپم، تحویل پیام و تله‌متری رسانه (Messages Suite Part 26)",
    subtitle: "گزارش تخلف محتوا، اسپم سکرت‌چت، تصدیق تحویل پیام‌ها، زمان گوش دادن به موزیک، ری‌اکشن‌های نامناسب و متریک‌های خواندن: report, reportEncryptedSpam, reportMessagesDelivery, reportMusicListen, reportReaction, reportReadMetrics, reportSpam",
    accent: "emerald",
    operations: [
      {
        id: "reportRaw_0",
        title: "۱. گزارش تخلف پیام‌ها (report)",
        rpcName: "messages.report",
        fields: [
          { key: "m058ReportPeer", placeholder: "شناسه گفتگو" },
          { key: "m058ReportIds", placeholder: "Msg IDs (با کاما)" },
          { key: "m058ReportMessage", placeholder: "متن گزارش / علت تخلف" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reportRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m058ReportIds'] ?? '').split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
      return [{
        peerId: String(v['m058ReportPeer'] ?? '').trim(),
        id: ids,
        option: String(v['m058ReportOption'] ?? '').trim() || undefined,
        message: String(v['m058ReportMessage'] ?? '').trim() || undefined,
      }]
    },
      },
      {
        id: "reportEncryptedSpamRaw_1",
        title: "۲. گزارش اسپم سکرت‌چت (reportEncryptedSpam)",
        rpcName: "messages.reportEncryptedSpam",
        fields: [
          { key: "m058ReportEncChatId", type: "number", placeholder: "Secret Chat ID" },
          { key: "m058ReportEncAccessHash", placeholder: "Access Hash" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reportEncryptedSpamRaw",
        buildArgs: (v, s) => [{
        chatId: Number(String(v['m058ReportEncChatId'] ?? '').trim()),
        accessHash: String(v['m058ReportEncAccessHash'] ?? '').trim() || '0',
      }],
      },
      {
        id: "reportMessagesDeliveryRaw_2",
        title: "۳. اعلام تله‌متری تحویل پیام (reportMessagesDelivery)",
        rpcName: "messages.reportMessagesDelivery",
        fields: [
          { key: "m058ReportDelivPush", type: "checkbox", defaultValue: false },
          { key: "m058ReportDelivPeer", placeholder: "شناسه گفتگو" },
          { key: "m058ReportDelivIds", placeholder: "Delivered IDs (با کاما)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reportMessagesDeliveryRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m058ReportDelivIds'] ?? '').split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
      return [{
        peerId: String(v['m058ReportDelivPeer'] ?? '').trim(),
        id: ids,
        push: bool(v, 'm058ReportDelivPush'),
      }]
    },
      },
      {
        id: "reportMusicListenRaw_3",
        title: "۴. تله‌متری شنیدن موزیک (reportMusicListen)",
        rpcName: "messages.reportMusicListen",
        fields: [
          { key: "m058MusicDocId", placeholder: "Doc ID" },
          { key: "m058MusicDuration", type: "number", placeholder: "ثانیه" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reportMusicListenRaw",
        buildArgs: (v, s) => [{
        id: {
          id: String(v['m058MusicDocId'] ?? '').trim(),
          accessHash: String(v['m058MusicAccessHash'] ?? '').trim() || '0',
        },
        listenedDuration: Number(String(v['m058MusicDuration'] ?? '').trim() || 30),
      }],
      },
      {
        id: "reportReactionRaw_4",
        title: "۵. گزارش ری‌اکشن مخرب (reportReaction)",
        rpcName: "messages.reportReaction",
        fields: [
          { key: "m058ReactionPeer", placeholder: "شناسه گفتگو" },
          { key: "m058ReactionMsgId", type: "number", placeholder: "Msg ID" },
          { key: "m058ReactionUserPeer", placeholder: "کاربر فرستنده ری‌اکشن" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reportReactionRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m058ReactionPeer'] ?? '').trim(),
        id: Number(String(v['m058ReactionMsgId'] ?? '').trim()),
        reactionPeerId: String(v['m058ReactionUserPeer'] ?? '').trim(),
      }],
      },
      {
        id: "reportReadMetricsRaw_5",
        title: "۶. ارسال متریک مطالعه پیام (reportReadMetrics)",
        rpcName: "messages.reportReadMetrics",
        fields: [
          { key: "m058MetricsPeer", placeholder: "شناسه گفتگو" },
          { key: "m058MetricsMsgId", type: "number", placeholder: "Msg ID" },
          { key: "m058MetricsDuration", type: "number", placeholder: "ثانیه" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reportReadMetricsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m058MetricsPeer'] ?? '').trim(),
        metrics: [
          {
            id: Number(String(v['m058MetricsMsgId'] ?? '').trim()),
            readDuration: Number(String(v['m058MetricsDuration'] ?? '').trim() || 5),
          },
        ],
      }],
      },
      {
        id: "reportSpamRaw_6",
        title: "۷. گزارش اسپم کامل گفتگو یا کاربر (reportSpam)",
        rpcName: "messages.reportSpam",
        fields: [
          { key: "m058SpamPeer", placeholder: "شناسه کاربر یا کانال / گروه ارسال‌کننده اسپم" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reportSpamRaw",
        buildArgs: (v, s) => [String(v['m058SpamPeer'] ?? '').trim()],
      },
    ],
  },
]
