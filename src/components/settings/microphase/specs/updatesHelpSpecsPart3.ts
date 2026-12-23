import { MicrophaseSuiteSpec } from '../types'

export const UPDATES_HELP_SPECS_PART_3: MicrophaseSuiteSpec[] = [
  {
    id: "m078",
    phase: "Phase 078 • Layer 232",
    title: "میکروفاز ۰۷۸: اطلاعات کاربر، مدیریت پروموشن و لاگ‌ها (Help Domain Part 4)",
    subtitle: "استعلام اطلاعات و یادداشت پشتیبانی کاربر، مخفی‌سازی پروموشن، ارسال لاگ کلاینت و وضعیت ربات:",
    accent: "cyan",
    operations: [
      {
        id: "helpGetUserInfoRaw_0",
        title: "۱. اطلاعات کاربر (getUserInfo)",
        rpcName: "help.getUserInfo",
        fields: [
          { key: "m078UserId", placeholder: "شناسه کاربر (خالی = اکانت جاری)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "helpGetUserInfoRaw",
        buildArgs: (v, s) => [{
        userId: String(v['m078UserId'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "helpHidePromoDataRaw_1",
        title: "۲. مخفی‌سازی پروموشن (hidePromoData)",
        rpcName: "help.hidePromoData",
        fields: [
          { key: "m078PromoPeer", placeholder: "شناسه پیر یا کانال پروموت‌شده..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "helpHidePromoDataRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m078PromoPeer'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "helpSaveAppLogRaw_2",
        title: "۳. ثبت لاگ تشخیصی کلاینت (saveAppLog)",
        rpcName: "help.saveAppLog",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "helpSaveAppLogRaw",
        buildArgs: (v, s) => [{
        events: [
          {
            time: Math.floor(Date.now() / 1000),
            type: 'guidegram_health_ping',
            peer: 0,
            data: JSON.stringify({ source: 'guidegram_desktop', layer: 232 }),
          },
        ],
      }],
      },
      {
        id: "helpSetBotUpdatesStatusRaw_3",
        title: "۴. وضعیت آپدیت‌های ربات (setBotUpdatesStatus)",
        rpcName: "help.setBotUpdatesStatus",
        fields: [
          { key: "m078BotPendingCount", type: "number", placeholder: "تعداد معوق...", defaultValue: "0" },
          { key: "m078BotMessage", placeholder: "پیام وضعیت...", defaultValue: "OK" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "helpSetBotUpdatesStatusRaw",
        buildArgs: (v, s) => [{
        pendingUpdatesCount: parseInt(String(v['m078BotPendingCount'] ?? '')) || 0,
        message: String(v['m078BotMessage'] ?? '').trim() || 'OK',
      }],
      },
    ],
  },
]
