import { MicrophaseSuiteSpec } from '../types'

export const BOTS_SPECS_PART_2: MicrophaseSuiteSpec[] = [
  {
    id: "m090",
    phase: "Phase 090 • Layer 232",
    title: "میکروفاز ۰۹۰: دستورات، اطلاعات و برنامه‌های محبوب ربات (Bots Domain Part 3)",
    subtitle: "استعلام متادیتا، بیوگرافی، توضیحات چندزبانه و دکمه منوی وب‌اپلیکیشن (Mini App Menu Button) مستقیم از تلگرام.",
    accent: "amber",
    sharedFields: [
      { key: "m090BotId", placeholder: "شناسه یا یوزرنیم ربات (مانند @BotFather)..." },
      { key: "m090LangCode", placeholder: "کد زبان (مثلاً fa یا en)..." },
    ],
    operations: [
      {
        id: "botsGetBotInfoRaw_0",
        title: "۱. پروفایل کامل، توضیحات و دکمه منوی ربات (Bot Info & Menu)",
        rpcName: "bots.getBotInfo",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetBotInfoRaw",
        buildArgs: (v, s) => [{
        bot: String(s['m090BotId'] ?? '').trim(),
        langCode: String(s['m090LangCode'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "botsGetBotMenuButtonRaw_1",
        title: "botsGetBotMenuButtonRaw",
        rpcName: "d.trim",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetBotMenuButtonRaw",
        buildArgs: (v, s) => [{
        userId: String(s['m090BotId'] ?? '').trim(),
      }],
      },
      {
        id: "botsGetBotCommandsRaw_2",
        title: "۲. دستورات ربات و پیش‌نمایش رسانه‌ای (Commands & Media)",
        rpcName: "bots.getBotCommands",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetBotCommandsRaw",
        buildArgs: (v, s) => [{
        scope: { _: 'botCommandScopeDefault' },
        langCode: String(s['m090LangCode'] ?? '').trim(),
      }],
      },
      {
        id: "botsGetPreviewMediasRaw_3",
        title: "botsGetPreviewMediasRaw",
        rpcName: "d.trim",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetPreviewMediasRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m090BotId'] ?? '').trim(),
      }],
      },
      {
        id: "botsGetPopularAppBotsRaw_4",
        title: "۳. برنامه‌های محبوب و ربات‌های پیشنهادی (Popular Apps & Recommendations)",
        rpcName: "bots.getPopularAppBots",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetPopularAppBotsRaw",
        buildArgs: (v, s) => [{
        limit: 20,
      }],
      },
      {
        id: "botsGetBotRecommendationsRaw_5",
        title: "botsGetBotRecommendationsRaw",
        rpcName: "d.trim",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetBotRecommendationsRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m090BotId'] ?? '').trim(),
      }],
      },
    ],
  },
  {
    id: "m091",
    phase: "Phase 091 • Layer 232",
    title: "وب‌ویو سفارشی، یوزرنیم‌ها و دکمه‌های ربات (Bots Domain Suite Part 4) 7 RPCs",
    subtitle: "مدیریت متدهای سفارشی وب‌ویو، حذف و مرتب‌سازی نام‌های کاربری، تنظیم دکمه‌های وب‌اپلیکیشن و ریست دستورات",
    accent: "amber",
    sharedFields: [
      { key: "m091BotId", label: "شناسه یا یوزرنیم ربات (Bot ID / Username):", placeholder: "e.g. 123456789 یا @MySuperBot" },
    ],
    operations: [
      {
        id: "botsInvokeWebViewCustomMethodRaw_0",
        title: "۱. اجرای متد سفارشی وب‌ویو (bots.invokeWebViewCustomMethod)",
        rpcName: "bots.invokeWebViewCustomMethod",
        fields: [
          { key: "m091CustomMethod", placeholder: "نام متد سفارشی (e.g. getMiniAppConfig)" },
          { key: "m091CustomParams", placeholder: "پارامترها به‌صورت JSON (e.g. {\"version\": 1})", defaultValue: "{}" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsInvokeWebViewCustomMethodRaw",
        buildArgs: (v, s) => {
      let parsedParams = {}
      try {
        parsedParams = JSON.parse(String(v['m091CustomParams'] ?? '') || '{}')
      } catch {
        parsedParams = String(v['m091CustomParams'] ?? '')
      }
      return [{
        botId: String(s['m091BotId'] ?? '').trim(),
        customMethod: String(v['m091CustomMethod'] ?? '').trim(),
        params: parsedParams,
      }]
    },
      },
      {
        id: "botsRemoveUsernameRaw_1",
        title: "botsRemoveUsernameRaw",
        rpcName: "e.target",
        fields: [
          { key: "m091UsernameToRemove", label: "حذف نام کاربری اختصاص‌یافته:", placeholder: "@old_username" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsRemoveUsernameRaw",
        buildArgs: (v, s) => {
      const cleanUsername = String(v['m091UsernameToRemove'] ?? '').trim().replace(/^@/, '')
      return [{
        botId: String(s['m091BotId'] ?? '').trim(),
        username: cleanUsername,
      }]
    },
      },
      {
        id: "botsReorderUsernamesRaw_2",
        title: "botsReorderUsernamesRaw",
        rpcName: "e.target",
        fields: [
          { key: "m091UsernamesOrder", label: "مرتب‌سازی ترتیب یوزرنیم‌ها (جداشده با ویرگول):", placeholder: "user1, user2, user3" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsReorderUsernamesRaw",
        buildArgs: (v, s) => {
      const order = String(v['m091UsernamesOrder'] ?? '')
      return [{
        botId: String(s['m091BotId'] ?? '').trim(),
        order,
      }]
    },
      },
      {
        id: "botsResetBotCommandsRaw_3",
        title: "۳. وب‌اپلیکیشن، دکمه وب‌ویو و ریست دستورات",
        rpcName: "bots.requestWebViewButton",
        fields: [
          { key: "m091ResetLangCode", label: "کد زبان ریست دستورات:", placeholder: "fa / en (خالی = همه)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsResetBotCommandsRaw",
        buildArgs: (v, s) => [{
        scope: { _: 'botCommandScopeDefault' },
        langCode: String(v['m091ResetLangCode'] ?? '').trim(),
      }],
      },
      {
        id: "botsRequestWebViewButtonRaw_4",
        title: "botsRequestWebViewButtonRaw",
        rpcName: "e.target",
        fields: [
          { key: "m091ButtonText", placeholder: "متن دکمه وب‌ویو", defaultValue: "شروع برنامه" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsRequestWebViewButtonRaw",
        buildArgs: (v, s) => {
      const buttonObj = String(v['m091ButtonUrl'] ?? '').trim()
      return [{
        botId: String(s['m091BotId'] ?? '').trim(),
        button: buttonObj,
      }]
    },
      },
      {
        id: "botsGetRequestedWebViewButtonRaw_5",
        title: "botsGetRequestedWebViewButtonRaw",
        rpcName: "e.target",
        fields: [
          { key: "m091WebappReqId", placeholder: "شناسه درخواست (webappReqId)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetRequestedWebViewButtonRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m091BotId'] ?? '').trim(),
        webappReqId: String(v['m091WebappReqId'] ?? '').trim(),
      }],
      },
    ],
  },
]
