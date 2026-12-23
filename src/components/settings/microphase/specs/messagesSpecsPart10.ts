import { MicrophaseSuiteSpec } from '../types'

export const MESSAGES_SPECS_PART_10: MicrophaseSuiteSpec[] = [
  {
    id: "m059",
    phase: "Phase 059 • Layer 232",
    title: "میکروفاز ۰۵۹: وب‌ویوهای تلگرام، احراز هویت URL و رمزنگاری سکرت‌چت (Messages Suite Part 27)",
    subtitle: "درخواست اجرای مینی‌اپ‌ها، تبادل کلید DH سکرت‌چت، احراز پیوند وب‌سایت‌ها و گزارش پیام تبلیغاتی: reportSponsoredMessage, requestAppWebView, requestChatJoinWebView, requestEncryption, requestMainWebView, requestSimpleWebView, requestUrlAuth",
    accent: "cyan",
    operations: [
      {
        id: "reportSponsoredMessageRaw_0",
        title: "۱. گزارش پیام اسپانسرشده (reportSponsoredMessage)",
        rpcName: "messages.reportSponsoredMessage",
        fields: [
          { key: "m059SponsoredRandomId", placeholder: "Random ID (Hex یا رشته)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reportSponsoredMessageRaw",
        buildArgs: (v, s) => [{
        randomId: String(v['m059SponsoredRandomId'] ?? '').trim(),
        option: String(v['m059SponsoredOption'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "requestAppWebViewRaw_1",
        title: "۲. وب‌ویو مستقیم مینی‌اپ (requestAppWebView)",
        rpcName: "messages.requestAppWebView",
        fields: [
          { key: "m059AppId", placeholder: "Bot App ID" },
          { key: "m059AppAccessHash", placeholder: "Access Hash" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "requestAppWebViewRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m059AppPeer'] ?? '').trim() || undefined,
        app: {
          id: String(v['m059AppId'] ?? '').trim(),
          accessHash: String(v['m059AppAccessHash'] ?? '').trim() || '0',
        },
        startParam: String(v['m059AppStartParam'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "requestChatJoinWebViewRaw_2",
        title: "۳. وب‌ویو صلاحیت عضویت چت (requestChatJoinWebView)",
        rpcName: "messages.requestChatJoinWebView",
        fields: [
          { key: "m059ChatJoinQueryId", placeholder: "Chat Join Query ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "requestChatJoinWebViewRaw",
        buildArgs: (v, s) => [{
        queryId: String(v['m059ChatJoinQueryId'] ?? '').trim(),
      }],
      },
      {
        id: "requestEncryptionRaw_3",
        title: "۴. درخواست سکرت‌چت رمزنگاری‌شده (requestEncryption)",
        rpcName: "messages.requestEncryption",
        fields: [
          { key: "m059EncUserId", placeholder: "User ID مخاطب" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "requestEncryptionRaw",
        buildArgs: (v, s) => [{
        userId: String(v['m059EncUserId'] ?? '').trim(),
      }],
      },
      {
        id: "requestMainWebViewRaw_4",
        title: "۵. بازکردن وب‌ویو اصلی ربات (requestMainWebView)",
        rpcName: "messages.requestMainWebView",
        fields: [
          { key: "m059MainBotId", placeholder: "Bot Username / ID" },
          { key: "m059MainStartParam", placeholder: "startapp param" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "requestMainWebViewRaw",
        buildArgs: (v, s) => [{
        botId: String(v['m059MainBotId'] ?? '').trim(),
        startParam: String(v['m059MainStartParam'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "requestSimpleWebViewRaw_5",
        title: "۶. وب‌ویو ساده URL ربات (requestSimpleWebView)",
        rpcName: "messages.requestSimpleWebView",
        fields: [
          { key: "m059SimpleBotId", placeholder: "Bot ID" },
          { key: "m059SimpleUrl", placeholder: "https://..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "requestSimpleWebViewRaw",
        buildArgs: (v, s) => [{
        botId: String(v['m059SimpleBotId'] ?? '').trim(),
        url: String(v['m059SimpleUrl'] ?? '').trim(),
      }],
      },
      {
        id: "requestUrlAuthRaw_6",
        title: "۷. احراز هویت لینک و دکمه ورود (requestUrlAuth)",
        rpcName: "messages.requestUrlAuth",
        fields: [
          { key: "m059UrlAuthPeer", placeholder: "شناسه گفتگو" },
          { key: "m059UrlAuthMsgId", type: "number", placeholder: "Msg ID" },
          { key: "m059UrlAuthButtonId", type: "number", placeholder: "Btn ID" },
          { key: "m059UrlAuthUrl", placeholder: "URL پیوند وب‌سایت" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "requestUrlAuthRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m059UrlAuthPeer'] ?? '').trim() || undefined,
        msgId: String(v['m059UrlAuthMsgId'] ?? '').trim() ? Number(String(v['m059UrlAuthMsgId'] ?? '').trim()) : undefined,
        buttonId: String(v['m059UrlAuthButtonId'] ?? '').trim() ? Number(String(v['m059UrlAuthButtonId'] ?? '').trim()) : undefined,
        url: String(v['m059UrlAuthUrl'] ?? '').trim() || undefined,
      }],
      },
    ],
  },
]
