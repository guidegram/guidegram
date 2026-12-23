import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_14: MicrophaseSuiteSpec[] = [
  {
    id: "m065",
    phase: "Phase 065 • Layer 232",
    title: "میکروفاز ۰۶۵: والپیپر گفتگو، انقضای پیش‌فرض پیام‌ها، واکنش پیش‌فرض، تایپینگ محرمانه، امتیاز بازی و ربات اینلاین (Messages Suite Part 33)",
    subtitle: "کنترل‌های حریم خصوصی و رسانه‌ای پیشرفته تلگرام: شخصی‌سازی والپیپر دوطرفه، تایمر خودحذفی سراسری، واکنش پیش‌فرض دوکلیک، شبیه‌سازی تایپینگ در چت محرمانه، لیدربورد بازی‌های تعاملی و ثبت پاسخ‌های اینلاین ربات‌ها:",
    accent: "cyan",
    operations: [
      {
        id: "setChatWallPaperRaw_0",
        title: "۱. تنظیم والپیپر گفتگو (setChatWallPaper)",
        rpcName: "messages.setChatWallPaper",
        fields: [
          { key: "m065WpPeer", placeholder: "شناسه گفتگو..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setChatWallPaperRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m065WpPeer'] ?? '').trim(),
        forBoth: bool(v, 'm065WpForBoth'),
      }],
      },
      {
        id: "setDefaultHistoryTTLRaw_1",
        title: "۲. خودحذفی پیش‌فرض پیام‌ها (setDefaultHistoryTTL)",
        rpcName: "messages.setDefaultHistoryTTL",
        fields: [
          { key: "m065DefaultTTL", type: "select", defaultValue: "86400", options: [{"value":"0","label":"غیرفعال (همیشگی)"},{"value":"86400","label":"۱ روز (۲۴ ساعت)"},{"value":"604800","label":"۱ هفته (۷ روز)"},{"value":"2678400","label":"۱ ماه (۳۱ روز)"}] },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setDefaultHistoryTTLRaw",
        buildArgs: (v, s) => [{
        period: Number(String(v['m065DefaultTTL'] ?? '')) || 86400,
      }],
      },
      {
        id: "setDefaultReactionRaw_2",
        title: "۳. واکنش پیش‌فرض دوکلیک (setDefaultReaction)",
        rpcName: "messages.setDefaultReaction",
        fields: [
          { key: "m065DefaultReaction", placeholder: "ایموجی (مانند ❤️، 👍، 🔥)", defaultValue: "❤️" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setDefaultReactionRaw",
        buildArgs: (v, s) => [{
        reaction: String(v['m065DefaultReaction'] ?? '').trim() || '❤️',
      }],
      },
      {
        id: "setEncryptedTypingRaw_3",
        title: "۴. وضعیت تایپینگ چت محرمانه (setEncryptedTyping)",
        rpcName: "messages.setEncryptedTyping",
        fields: [
          { key: "m065EncPeer", placeholder: "شناسه چت محرمانه (Secret Chat ID)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setEncryptedTypingRaw",
        buildArgs: (v, s) => [{
        peer: Number(String(v['m065EncPeer'] ?? '').trim()) || String(v['m065EncPeer'] ?? '').trim(),
        typing: bool(v, 'm065EncTyping'),
      }],
      },
      {
        id: "setGameScoreRaw_4",
        title: "۵. ثبت امتیاز بازی تلگرام (setGameScore)",
        rpcName: "messages.setGameScore",
        fields: [
          { key: "m065GamePeer", placeholder: "شناسه گفتگو" },
          { key: "m065GameMsgId", placeholder: "پیام" },
          { key: "m065GameUserId", placeholder: "شناسه کاربر" },
          { key: "m065GameScore", placeholder: "امتیاز", defaultValue: "100" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setGameScoreRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m065GamePeer'] ?? '').trim(),
        id: Number(String(v['m065GameMsgId'] ?? '').trim()),
        userIdId: String(v['m065GameUserId'] ?? '').trim(),
        score: Number(String(v['m065GameScore'] ?? '')) || 0,
        editMessage: true,
      }],
      },
      {
        id: "setHistoryTTLRaw_5",
        title: "۶. تنظیم خودحذفی این گفتگو (setHistoryTTL)",
        rpcName: "messages.setHistoryTTL",
        fields: [
          { key: "m065TtlPeer", placeholder: "شناسه گفتگو..." },
          { key: "m065TtlPeriod", type: "select", defaultValue: "86400", options: [{"value":"0","label":"غیرفعال"},{"value":"86400","label":"۱ روز"},{"value":"604800","label":"۱ هفته"},{"value":"2678400","label":"۱ ماه"}] },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setHistoryTTLRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m065TtlPeer'] ?? '').trim(),
        period: Number(String(v['m065TtlPeriod'] ?? '')) || 86400,
      }],
      },
      {
        id: "setInlineBotResultsRaw_6",
        title: "۷. پاسخ به جستجوی اینلاین ربات (setInlineBotResults)",
        rpcName: "messages.setInlineBotResults",
        fields: [
          { key: "m065InlineQueryId", placeholder: "شناسه کوئری اینلاین (queryId)" },
          { key: "m065InlineTitle", placeholder: "عنوان نتیجه آزمایشی..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setInlineBotResultsRaw",
        buildArgs: (v) => [{
          queryId: String(v['m065InlineQueryId'] ?? '').trim(),
          results: [{ _: 'inputBotInlineResult', id: '1', type: 'article', title: String(v['m065InlineTitle'] ?? '').trim() }],
          cacheTime: 300,
        }],
      },
    ],
  },
  {
    id: "m066",
    phase: "Phase 066 • Layer 232",
    title: "میکروفاز ۰۶۶: امتیاز بازی اینلاین، تم اشتراکی، وضعیت تایپینگ، راه‌اندازی ربات، ایمپورت تاریخچه، خلاصه‌سازی هوشمند و منوی پیوست (Messages Suite Part 34)",
    subtitle: "عملیات‌های تعاملی و هوش مصنوعی تلگرام: ثبت رکوردهای گیم اینلاین، اشتراک‌گذاری تم‌های سفارشی، ارسال وضعیت‌های تایپ و ضبط، دیپ‌لینک استارت ربات‌ها، مهاجرت داده و تاریخچه، خلاصه‌سازی عصبی متون و مدیریت ادغام ربات‌ها در منوی گیره:",
    accent: "emerald",
    operations: [
      {
        id: "setInlineGameScoreRaw_0",
        title: "۱. امتیاز بازی اینلاین (setInlineGameScore)",
        rpcName: "messages.setInlineGameScore",
        fields: [
          { key: "m066InlineGameId", placeholder: "شناسه پیام اینلاین" },
          { key: "m066InlineGameUserId", placeholder: "کاربر" },
          { key: "m066InlineGameScore", placeholder: "امتیاز", defaultValue: "100" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setInlineGameScoreRaw",
        buildArgs: (v, s) => [{
        id: String(v['m066InlineGameId'] ?? '').trim(),
        userIdId: String(v['m066InlineGameUserId'] ?? '').trim(),
        score: Number(String(v['m066InlineGameScore'] ?? '')) || 0,
        editMessage: true,
      }],
      },
      {
        id: "setShareThemeRaw_1",
        title: "۲. تنظیم تم اشتراکی (setShareTheme)",
        rpcName: "messages.setShareTheme",
        fields: [
          { key: "m066ShareThemePeer", placeholder: "شناسه گفتگو..." },
          { key: "m066ShareThemeName", placeholder: "نام تم (مانند night)", defaultValue: "night" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setShareThemeRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m066ShareThemePeer'] ?? '').trim(),
        theme: { _: 'shareTheme', theme: String(v['m066ShareThemeName'] ?? '').trim() || 'default' },
      }],
      },
      {
        id: "setTypingRaw_2",
        title: "۳. ارسال وضعیت فعالیت (setTyping)",
        rpcName: "messages.setTyping",
        fields: [
          { key: "m066TypingPeer", placeholder: "شناسه گفتگو..." },
          { key: "m066TypingAction", type: "select", defaultValue: "sendMessageTypingAction", options: [{"value":"sendMessageTypingAction","label":"در حال نوشتن..."},{"value":"sendMessageRecordAudioAction","label":"ضبط صدا..."},{"value":"sendMessageUploadPhotoAction","label":"ارسال عکس..."},{"value":"sendMessageChooseStickerAction","label":"انتخاب استیکر..."}] },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "setTypingRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m066TypingPeer'] ?? '').trim(),
        action: { _: String(v['m066TypingAction'] ?? '') },
      }],
      },
      {
        id: "startBotRaw_3",
        title: "۴. راه‌اندازی ربات با دیپ‌لینک (startBot)",
        rpcName: "messages.startBot",
        fields: [
          { key: "m066StartBotId", placeholder: "یوزرنیم یا شناسه ربات" },
          { key: "m066StartParam", placeholder: "start_param اختیاری" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "startBotRaw",
        buildArgs: (v, s) => [{
        botId: String(v['m066StartBotId'] ?? '').trim(),
        startParam: String(v['m066StartParam'] ?? '').trim(),
      }],
      },
      {
        id: "startHistoryImportRaw_4",
        title: "۵. آغاز ایمپورت تاریخچه (startHistoryImport)",
        rpcName: "messages.startHistoryImport",
        fields: [
          { key: "m066ImportPeer", placeholder: "شناسه گفتگو مقصد" },
          { key: "m066ImportId", placeholder: "شناسه importId" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "startHistoryImportRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m066ImportPeer'] ?? '').trim(),
        importId: String(v['m066ImportId'] ?? '').trim(),
      }],
      },
      {
        id: "toggleBotInAttachMenuRaw_5",
        title: "۶. وضعیت ربات در منوی پیوست (toggleBotInAttachMenu)",
        rpcName: "messages.toggleBotInAttachMenu",
        fields: [
          { key: "m066AttachBotId", placeholder: "شناسه یا یوزرنیم ربات..." },
          { key: "m066AttachEnabled", type: "checkbox", label: "فعال", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "toggleBotInAttachMenuRaw",
        buildArgs: (v, s) => [{
        botId: String(v['m066AttachBotId'] ?? '').trim(),
        enabled: bool(v, 'm066AttachEnabled'),
        writeAllowed: true,
      }],
      },
      {
        id: "summarizeTextRaw_6",
        title: "۷. خلاصه‌سازی هوشمند متن پیام (summarizeText)",
        rpcName: "messages.summarizeText",
        fields: [
          { key: "m066SumPeer", label: "هوش مصنوعی تلگرام", placeholder: "شناسه چت..." },
          { key: "m066SumMsgId", placeholder: "شناسه پیام" },
          { key: "m066SumLang", placeholder: "زبان (fa)", defaultValue: "fa" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "summarizeTextRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m066SumPeer'] ?? '').trim(),
        id: Number(String(v['m066SumMsgId'] ?? '').trim()),
        toLang: String(v['m066SumLang'] ?? '').trim() || undefined,
      }],
      },
    ],
  },
]
