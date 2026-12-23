import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const BOTS_SPECS_PART_1: MicrophaseSuiteSpec[] = [
  {
    id: "m088",
    phase: "Phase 088 • Layer 232",
    title: "میکروفاز ۰۸۸: مدیریت پیشرفته ربات‌ها - بخش ۱ (Bots Domain Part 1)",
    accent: "amber",
    sharedFields: [
      { key: "m088BotId", label: "شناسه یا یوزرنیم ربات (Bot ID / Username):", placeholder: "مثال: 123456789 یا @mybot" },
    ],
    operations: [
      {
        id: "botsCheckUsernameRaw_0",
        title: "botsCheckUsernameRaw",
        rpcName: "e.target",
        fields: [
          { key: "m088CheckUsernameVal", label: "بررسی دسترسی یوزرنیم ربات (Check Username):", placeholder: "یوزرنیم ربات..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsCheckUsernameRaw",
        buildArgs: (v, s) => [{
        username: String(v['m088CheckUsernameVal'] ?? '').trim(),
      }],
      },
      {
        id: "botsCanSendMessageRaw_1",
        title: "مجوزهای ارسال پیام ربات (Messaging Permissions)",
        rpcName: "d.trim",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsCanSendMessageRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m088BotId'] ?? '').trim(),
      }],
      },
      {
        id: "botsAllowSendMessageRaw_2",
        title: "botsAllowSendMessageRaw",
        rpcName: "d.trim",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsAllowSendMessageRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m088BotId'] ?? '').trim(),
      }],
      },
      {
        id: "botsAddUsernameRaw_3",
        title: "افزودن نام‌کاربری فرعی به ربات (Add Username)",
        rpcName: "e.target",
        fields: [
          { key: "m088AdditionalUsername", placeholder: "یوزرنیم جدید بدون @..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsAddUsernameRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m088BotId'] ?? '').trim(),
        username: String(v['m088AdditionalUsername'] ?? '').trim(),
      }],
      },
      {
        id: "botsCheckDownloadFileParamsRaw_4",
        title: "اعتبارسنجی دانلود فایل ربات (Check File Params)",
        rpcName: "e.target",
        fields: [
          { key: "m088DownloadUrl", placeholder: "آدرس دانلود (URL)..." },
          { key: "m088DownloadFileName", placeholder: "نام فایل (اختیاری)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsCheckDownloadFileParamsRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m088BotId'] ?? '').trim(),
        fileName: String(v['m088DownloadFileName'] ?? '').trim() || 'file.bin',
        url: String(v['m088DownloadUrl'] ?? '').trim(),
      }],
      },
      {
        id: "botsAnswerWebhookJSONQueryRaw_5",
        title: "پاسخ وب‌هوک JSON ربات (Answer Webhook)",
        rpcName: "e.target",
        fields: [
          { key: "m088WebhookQueryId", placeholder: "شناسه کوئری (Query ID)..." },
          { key: "m088WebhookData", placeholder: "دیتا (JSON string)...", defaultValue: "{\"status\":\"ok\"}" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsAnswerWebhookJSONQueryRaw",
        buildArgs: (v, s) => [{
        queryId: String(v['m088WebhookQueryId'] ?? '').trim(),
        data: String(v['m088WebhookData'] ?? ''),
      }],
      },
    ],
  },
  {
    id: "m089",
    phase: "Phase 089 • Layer 232",
    title: "میکروفاز ۰۸۹: ساخت، توکن و دسترسی‌های ربات (Bots Domain Part 2)",
    subtitle: "ایجاد مستقیم ربات روی هسته تلگرام بدون نیاز به BotFather، با ثبت مستقیم در دیتابیس هویت‌ها.",
    accent: "amber",
    sharedFields: [
      { key: "m089BotId", label: "exportBotToken • accessSettings", placeholder: "شناسه یا یوزرنیم ربات هدف..." },
    ],
    operations: [
      {
        id: "botsCreateBotRaw_0",
        title: "۱. ساخت ربات جدید نیتیو تلگرام (createBot)",
        rpcName: "bots.createBot",
        fields: [
          { key: "m089NewBotName", placeholder: "نام نمایشی ربات (Bot Name)..." },
          { key: "m089NewBotUsername", placeholder: "نام‌کاربری با پسوند bot (مانند my_sample_bot)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsCreateBotRaw",
        buildArgs: (v, s) => [{
        name: String(v['m089NewBotName'] ?? '').trim(),
        username: String(v['m089NewBotUsername'] ?? '').trim(),
      }],
      },
      {
        id: "botsGetAdminedBotsRaw_1",
        title: "۲. ربات‌های مدیریت‌شده توسط کاربر (getAdminedBots)",
        rpcName: "bots.getAdminedBots",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetAdminedBotsRaw",
        buildArgs: (v, s) => [],
      },
      {
        id: "botsExportBotTokenRaw_2",
        title: "۳. صدور توکن و تنظیمات دسترسی (Token & Access)",
        rpcName: "bots.exportBotToken",
        fields: [
          { key: "m089ExportRevoke", type: "checkbox", label: "ابطال توکن قبلی", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsExportBotTokenRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m089BotId'] ?? '').trim(),
        revoke: bool(v, 'm089ExportRevoke'),
      }],
      },
      {
        id: "botsGetAccessSettingsRaw_3",
        title: "botsGetAccessSettingsRaw",
        rpcName: "e.target",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsGetAccessSettingsRaw",
        buildArgs: (v, s) => [{
        botId: String(s['m089BotId'] ?? '').trim(),
      }],
      },
      {
        id: "botsEditAccessSettingsRaw_4",
        title: "botsEditAccessSettingsRaw",
        rpcName: "e.target",
        fields: [
          { key: "m089AccessRestricted", type: "checkbox", label: "محدودسازی دسترسی به ربات (Restricted Access)", defaultValue: false },
          { key: "m089AccessUsers", placeholder: "کاربران مجاز (با کاما جدا کنید)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "botsEditAccessSettingsRaw",
        buildArgs: (v, s) => {
      const usersList = String(v['m089AccessUsers'] ?? '').split(',').map((u) => u.trim()).filter(Boolean)
      return [{
        botId: String(s['m089BotId'] ?? '').trim(),
        restricted: bool(v, 'm089AccessRestricted'),
        addUsers: usersList.length > 0 ? usersList : undefined,
      }]
    },
      },
    ],
  },
]
