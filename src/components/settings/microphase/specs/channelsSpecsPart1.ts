import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const CHANNELS_SPECS_PART_1: MicrophaseSuiteSpec[] = [
  {
    id: "m079",
    phase: "Phase 079 • Layer 232",
    title: "میکروفاز ۰۷۹: ساخت و مدیریت کانال و سوپرگروه (Channels Domain Part 1)",
    subtitle: "ایجاد کانال/سوپرگروه، اعتبارسنجی نام کاربری، ارتقا به گیگاباکس، حذف تاریخچه و حذف کانال:",
    accent: "cyan",
    sharedFields: [
      { key: "m079ChannelId", label: "شناسه کانال هدف:", placeholder: "شناسه یا یوزرنیم کانال (مثلاً 123456789 یا @mychannel)..." },
    ],
    operations: [
      {
        id: "channelsCreateChannelRaw_0",
        title: "۱. ساخت کانال/سوپرگروه (createChannel)",
        rpcName: "channels.createChannel",
        fields: [
          { key: "m079CreateTitle", placeholder: "عنوان کانال..." },
          { key: "m079CreateAbout", placeholder: "درباره کانال (اختیاری)..." },
          { key: "m079IsMegagroup", type: "checkbox", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsCreateChannelRaw",
        buildArgs: (v, s) => [{
        title: String(v['m079CreateTitle'] ?? '').trim(),
        about: String(v['m079CreateAbout'] ?? '').trim() || undefined,
        broadcast: !bool(v, 'm079IsMegagroup'),
        megagroup: bool(v, 'm079IsMegagroup'),
      }],
      },
      {
        id: "channelsCheckUsernameRaw_1",
        title: "۲. بررسی یوزرنیم (checkUsername)",
        rpcName: "channels.checkUsername",
        fields: [
          { key: "m079Username", placeholder: "نام کاربری جدید..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsCheckUsernameRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m079ChannelId'] ?? '').trim(),
        username: String(v['m079Username'] ?? '').trim().replace(/^@/, ''),
      }],
      },
      {
        id: "channelsCheckSearchPostsFloodRaw_2",
        title: "۳. فلود جستجو (checkSearchPostsFlood)",
        rpcName: "channels.checkSearchPostsFlood",
        fields: [
          { key: "m079SearchQuery", placeholder: "عبارت جستجو..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsCheckSearchPostsFloodRaw",
        buildArgs: (v, s) => [{
        query: String(v['m079SearchQuery'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "channelsConvertToGigagroupRaw_3",
        title: "۴. تبدیل به گیگاباکس (convertToGigagroup)",
        rpcName: "channels.convertToGigagroup",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsConvertToGigagroupRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m079ChannelId'] ?? '').trim(),
      }],
      },
      {
        id: "channelsDeactivateAllUsernamesRaw_4",
        title: "۵. غیرفعال‌سازی نام‌ها (deactivateAllUsernames)",
        rpcName: "channels.deactivateAllUsernames",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsDeactivateAllUsernamesRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m079ChannelId'] ?? '').trim(),
      }],
      },
      {
        id: "channelsDeleteHistoryRaw_5",
        title: "۶. حذف تاریخچه (deleteHistory)",
        rpcName: "channels.deleteHistory",
        fields: [
          { key: "m079DeleteMaxId", type: "number", placeholder: "حداکثر شناسه پیام (0 = کل تاریخچه)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsDeleteHistoryRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m079ChannelId'] ?? '').trim(),
        maxId: parseInt(String(v['m079DeleteMaxId'] ?? '')) || 0,
        forEveryone: true,
      }],
      },
      {
        id: "channelsDeleteChannelRaw_6",
        title: "۷. حذف کامل کانال (deleteChannel)",
        rpcName: "channels.deleteChannel",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsDeleteChannelRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m079ChannelId'] ?? '').trim(),
      }],
      },
    ],
  },
]
