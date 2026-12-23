import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const BOTS_SPECS_PART_3: MicrophaseSuiteSpec[] = [
  {
    id: "m092",
    phase: "Phase 092 • Layer 232",
    title: "پیکربندی هویت، دستورات، دکمه‌ها و اعتبارسنجی ربات (Bots Part 5) 7 RPCs",
    accent: "cyan",
    sharedFields: [
      { key: "m092BotId", label: "شناسه ربات (Bot Peer ID / Username)", placeholder: "اختیاری: @my_bot یا خالی برای خود اکانت ربات" },
      { key: "m092CommandsLang", label: "کد زبان دستورات و اطلاعات (Language Code)", placeholder: "fa یا en (خالی برای همه زبان‌ها)", defaultValue: "fa" },
      { key: "m092AdminDeleteMessages", type: "checkbox", label: "حذف پیام", defaultValue: true },
    ],
    operations: [
      {
        id: "botsSetBotCommandsRaw_0",
        title: "botsSetBotCommandsRaw",
        rpcName: "bots.setBotCommands",
        fields: [
          { key: "m092CommandsText", type: "textarea", label: "لیست دستورات (هر سطر یک دستور در قالب `command - description`):", placeholder: "start - شروع ربات&#10;help - راهنما", defaultValue: "start - شروع و راهنمای اولیه ربات\\nhelp - فهرست دستورات و راهنما\\nsettings - تنظیمات اختصاصی" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsSetBotCommandsRaw",
        buildArgs: (v, s) => {
      const parsedCommands = String(v['m092CommandsText'] ?? '')
      return [{
        commands: parsedCommands,
        langCode: String(s['m092CommandsLang'] ?? '').trim(),
      }]
    },
      },
      {
        id: "botsSetBotInfoRaw_1",
        title: "botsSetBotInfoRaw",
        rpcName: "bots.setBotInfo",
        fields: [
          { key: "m092BotName", placeholder: "نام نمایشی ربات (Name)" },
          { key: "m092BotAbout", placeholder: "درباره ربات (About)" },
          { key: "m092BotDescription", placeholder: "توضیحات قبل از شروع (Description)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsSetBotInfoRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m092BotId'] ?? '').trim() || undefined,
        langCode: String(s['m092CommandsLang'] ?? '').trim(),
        name: String(v['m092BotName'] ?? '').trim() || undefined,
        about: String(v['m092BotAbout'] ?? '').trim() || undefined,
        description: String(v['m092BotDescription'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "botsSetBotMenuButtonRaw_2",
        title: "botsSetBotMenuButtonRaw",
        rpcName: "bots.setBotMenuButton",
        fields: [
          { key: "m092MenuButtonType", type: "select", defaultValue: "default", options: [{"value":"default","label":"منوی پیش‌فرض (Default)"},{"value":"commands","label":"فهرست دستورات (Commands)"},{"value":"webApp","label":"مینی‌اپ وب‌ویو (Web App)"}] },
          { key: "m092MenuButtonText", placeholder: "متن روی دکمه", defaultValue: "ورود به اپ" },
          { key: "m092MenuButtonUrl", placeholder: "آدرس اینترنتی وب‌اپ (HTTPS)", defaultValue: "https://app.guidegram.io" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsSetBotMenuButtonRaw",
        buildArgs: (v, s) => {
          const t = String(v['m092MenuButtonType'] ?? 'default')
          const buttonObj = t === 'commands'
            ? { _: 'botMenuButtonCommands' }
            : t === 'webApp'
              ? { _: 'botMenuButton', text: String(v['m092MenuButtonText'] ?? 'ورود به اپ').trim(), url: String(v['m092MenuButtonUrl'] ?? '').trim() }
              : { _: 'botMenuButtonDefault' }
          return [{
            userId: String(s['m092BotId'] ?? '').trim() || undefined,
            button: buttonObj,
          }]
        },
      },
      {
        id: "botsSetBotBroadcastDefaultAdminRightsRaw_3",
        title: "botsSetBotBroadcastDefaultAdminRightsRaw",
        rpcName: "e.target",
        fields: [
          { key: "m092AdminPostMessages", type: "checkbox", label: "ارسال پیام", defaultValue: true },
          { key: "m092AdminEditMessages", type: "checkbox", label: "ویرایش پیام", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsSetBotBroadcastDefaultAdminRightsRaw",
        buildArgs: (v, s) => [{
        adminRights: {
          _: 'chatAdminRights',
          postMessages: bool(v, 'm092AdminPostMessages'),
          editMessages: bool(v, 'm092AdminEditMessages'),
          deleteMessages: bool(s, 'm092AdminDeleteMessages'),
        },
      }],
      },
      {
        id: "botsSetBotGroupDefaultAdminRightsRaw_4",
        title: "botsSetBotGroupDefaultAdminRightsRaw",
        rpcName: "botsSetBotGroupDefaultAdminRightsRaw",
        fields: [
          { key: "m092AdminBanUsers", type: "checkbox", label: "مسدودسازی کاربر", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsSetBotGroupDefaultAdminRightsRaw",
        buildArgs: (v, s) => [{
        adminRights: {
          _: 'chatAdminRights',
          banUsers: bool(v, 'm092AdminBanUsers'),
          deleteMessages: bool(s, 'm092AdminDeleteMessages'),
        },
      }],
      },
      {
        id: "botsSetCustomVerificationRaw_5",
        title: "botsSetCustomVerificationRaw",
        rpcName: "bots.setCustomVerification",
        fields: [
          { key: "m092VerifyPeerId", placeholder: "شناسه کاربر یا چت هدف (Peer ID)" },
          { key: "m092VerifyDesc", placeholder: "شرح اعتبارسنجی سفارشی", defaultValue: "تایید اصالت راهنماگرام" },
          { key: "m092VerifyEnabled", type: "checkbox", label: "وضعیت تایید فعال باشد", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsSetCustomVerificationRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m092BotId'] ?? '').trim(),
        peerId: String(v['m092VerifyPeerId'] ?? '').trim(),
        customDescription: String(v['m092VerifyDesc'] ?? '').trim() || undefined,
        enabled: bool(v, 'm092VerifyEnabled'),
      }],
      },
      {
        id: "botsSendCustomRequestRaw_6",
        title: "botsSendCustomRequestRaw",
        rpcName: "bots.sendCustomRequest",
        fields: [
          { key: "m092CustomMethod", placeholder: "نام متد سفارشی مانند my_custom_api_method" },
          { key: "m092CustomParams", placeholder: "پارامترها به صورت JSON: {\"key\": \"value\"}", defaultValue: "{}" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsSendCustomRequestRaw",
        buildArgs: (v, s) => {
      let parsedParams = {}
      try {
        parsedParams = JSON.parse(String(v['m092CustomParams'] ?? ''))
      } catch (_) {
        parsedParams = { raw: String(v['m092CustomParams'] ?? '') }
      }
      return [{
        customMethod: String(v['m092CustomMethod'] ?? '').trim(),
        params: parsedParams,
      }]
    },
      },
    ],
  },
  {
    id: "m093",
    phase: "Phase 093 • Layer 232",
    title: "Microphase 093: Bots Domain Suite Part 6 (5 RPCs)",
    accent: "amber",
    sharedFields: [
      { key: "m093BotId", label: "شناسه یا یوزرنیم ربات تحت مدیریت (Bot Identifier):", placeholder: "e.g. 123456789 or @MyAwesomeBot" },
    ],
    operations: [
      {
        id: "botsSetJoinChatResultsRaw_0",
        title: "۱. ثبت نتیجه درخواست عضویت چت (bots.setJoinChatResults)",
        rpcName: "bots.setJoinChatResults",
        fields: [
          { key: "m093JoinQueryId", label: "شناسه درخواست پیوستن (Query ID):", placeholder: "e.g. 9876543210123" },
          { key: "m093JoinDecision", type: "select", label: "تصمیم ربات (Decision / Result):", defaultValue: "approved", options: [{"value":"approved","label":"تأیید عضویت (Approved - joinChatBotResultOk)"},{"value":"declined","label":"رد درخواست (Declined - joinChatBotResultDeclined)"},{"value":"queued","label":"در صف انتظار (Queued - joinChatBotResultQueued)"},{"value":"webview","label":"هدایت به وب‌اپلیکیشن (WebView Result)"}] },
          { key: "m093JoinWebviewUrl", label: "آدرس وب‌ویو اعتبارسنجی (WebView URL):", placeholder: "https://t.me/bot?startapp=verify" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsSetJoinChatResultsRaw",
        buildArgs: (v) => {
          const d = String(v['m093JoinDecision'] ?? 'approved')
          const resultPayload = d === 'declined'
            ? { _: 'joinChatBotResultDeclined' }
            : d === 'queued'
              ? { _: 'joinChatBotResultQueued' }
              : d === 'webview'
                ? { _: 'joinChatBotResultWebView', url: String(v['m093JoinWebviewUrl'] ?? '').trim() }
                : { _: 'joinChatBotResultOk' }
          return [{
            queryId: String(v['m093JoinQueryId'] ?? '').trim(),
            result: resultPayload,
          }]
        },
      },
      {
        id: "botsToggleUserEmojiStatusPermissionRaw_1",
        title: "۲. تغییر مجوز تنظیم ایموجی استاتوس توسط ربات (bots.toggleUserEmojiStatusPermission)",
        rpcName: "bots.toggleUserEmojiStatusPermission",
        fields: [
          { key: "m093EmojiPermissionEnabled", type: "checkbox", label: "مجوز به ربات برای تغییر ایموجی استاتوس کاربر داده شود", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsToggleUserEmojiStatusPermissionRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m093BotId'] ?? '').trim(),
        enabled: bool(v, 'm093EmojiPermissionEnabled'),
      }],
      },
      {
        id: "botsToggleUsernameRaw_2",
        title: "۳. فعال/غیرفعال‌سازی نام کاربری ربات (bots.toggleUsername)",
        rpcName: "bots.toggleUsername",
        fields: [
          { key: "m093ToggleUsernameStr", label: "Multi-Username", placeholder: "نام کاربری بدون @ (e.g. MyBotAlternative)" },
          { key: "m093ToggleUsernameActive", type: "checkbox", label: "وضعیت فعال (Active)", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsToggleUsernameRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m093BotId'] ?? '').trim(),
        username: String(v['m093ToggleUsernameStr'] ?? '').trim(),
        active: bool(v, 'm093ToggleUsernameActive'),
      }],
      },
      {
        id: "botsUpdateStarRefProgramRaw_3",
        title: "۴. مدیریت برنامه بازاریابی و ریفرال ستاره‌ها (bots.updateStarRefProgram)",
        rpcName: "bots.updateStarRefProgram",
        fields: [
          { key: "m093StarRefCommission", type: "number", label: "کارمزد به هزارم (Permille - 100 = 10%):", placeholder: "100", defaultValue: "100" },
          { key: "m093StarRefDurationMonths", type: "number", label: "مدت اعتبار به ماه (اختیاری):", placeholder: "e.g. 12" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsUpdateStarRefProgramRaw",
        buildArgs: (v, s) => {
      const comm = parseInt(String(v['m093StarRefCommission'] ?? ''), 10) || 0
const dur = String(v['m093StarRefDurationMonths'] ?? '').trim() ? parseInt(String(v['m093StarRefDurationMonths'] ?? ''), 10) : undefined
      return [{
        botId: String(s['m093BotId'] ?? '').trim(),
        commissionPermille: comm,
        durationMonths: dur,
      }]
    },
      },
      {
        id: "botsUpdateUserEmojiStatusRaw_4",
        title: "۵. تنظیم مستقیم ایموجی استاتوس کاربر توسط ربات (bots.updateUserEmojiStatus)",
        rpcName: "bots.updateUserEmojiStatus",
        fields: [
          { key: "m093TargetUserId", label: "شناسه کاربر هدف (Target User ID):", placeholder: "e.g. 987654321" },
          { key: "m093EmojiStatusDocId", label: "شناسه داکیومنت ایموجی (Document ID):", placeholder: "خالی برای حذف / شناسه سفارشی" },
          { key: "m093EmojiStatusUntil", label: "تا تاریخ یونیکس (Until Timestamp):", placeholder: "اختیاری (e.g. 1798765432)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsUpdateUserEmojiStatusRaw",
        buildArgs: (v) => {
          const docId = String(v['m093EmojiStatusDocId'] ?? '').trim()
          const untilStr = String(v['m093EmojiStatusUntil'] ?? '').trim()
          const emojiStatusObj = docId
            ? { _: 'emojiStatus', documentId: docId, until: untilStr ? parseInt(untilStr, 10) : undefined }
            : { _: 'emojiStatusEmpty' }
          return [{
            userId: String(v['m093TargetUserId'] ?? '').trim(),
            emojiStatus: emojiStatusObj,
          }]
        },
      },
    ],
  },
]
