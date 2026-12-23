import { MicrophaseSuiteSpec } from '../types'

export const MESSAGES_SPECS_PART_12: MicrophaseSuiteSpec[] = [
  {
    id: "m062",
    phase: "Phase 062 • Layer 232",
    title: "میکروفاز ۰۶۲: ارسال پیشرفته پیام، رسانه، چت سکرت و اینلاین ربات (Messages Suite Part 30)",
    subtitle: "موتور اصلی ارسال پیام تلگرام: چت‌های رمزنگاری‌شده (سکرت چت)، نتایج اینلاین ربات، ارسال رسانه‌های مجزا، پیام‌های متنی و آلبوم چندرسانه‌ای: sendEncrypted, sendEncryptedFile, sendEncryptedService, sendInlineBotResult, sendMedia, sendMessage, sendMultiMedia",
    accent: "cyan",
    operations: [
      {
        id: "sendEncryptedRaw_0",
        title: "۱. ارسال پیام در گفتگوی رمزشده (sendEncrypted)",
        rpcName: "messages.sendEncrypted",
        fields: [
          { key: "m062EncryptedChatId", type: "number", placeholder: "Secret Chat ID" },
          { key: "m062EncryptedData", placeholder: "محتوا یا پی‌لود رمزشده" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendEncryptedRaw",
        buildArgs: (v, s) => [{
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(String(v['m062EncryptedChatId'] ?? '').trim()),
          accessHash: 0,
        },
        data: String(v['m062EncryptedData'] ?? '').trim() || 'Guidegram Encrypted Payload',
      }],
      },
      {
        id: "sendEncryptedFileRaw_1",
        title: "۲. ارسال فایل رمزشده سکرت چت (sendEncryptedFile)",
        rpcName: "messages.sendEncryptedFile",
        fields: [
          { key: "m062EncryptedFileChatId", type: "number", placeholder: "Secret Chat ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendEncryptedFileRaw",
        buildArgs: (v, s) => [{
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(String(v['m062EncryptedFileChatId'] ?? '').trim()),
          accessHash: 0,
        },
        file: {
          _: 'inputEncryptedFileEmpty',
        },
        data: 'Secret File Metadata',
      }],
      },
      {
        id: "sendEncryptedServiceRaw_2",
        title: "۳. ارسال سرویس سکرت چت (sendEncryptedService)",
        rpcName: "messages.sendEncryptedService",
        fields: [
          { key: "m062ServiceChatId", type: "number", placeholder: "Secret Chat ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendEncryptedServiceRaw",
        buildArgs: (v, s) => [{
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(String(v['m062ServiceChatId'] ?? '').trim()),
          accessHash: 0,
        },
        data: 'Service Action Signal',
      }],
      },
      {
        id: "sendInlineBotResultRaw_3",
        title: "۴. ارسال نتیجه اینلاین ربات (sendInlineBotResult)",
        rpcName: "messages.sendInlineBotResult",
        fields: [
          { key: "m062InlinePeer", placeholder: "گفتگوی مقصد" },
          { key: "m062InlineResultId", placeholder: "Result ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendInlineBotResultRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m062InlinePeer'] ?? '').trim(),
        queryId: String(v['m062InlineQueryId'] ?? '').trim() ? Number(String(v['m062InlineQueryId'] ?? '').trim()) : 0,
        id: String(v['m062InlineResultId'] ?? '').trim(),
      }],
      },
      {
        id: "sendMediaRaw_4",
        title: "۵. ارسال رسانه نیتیو (sendMedia)",
        rpcName: "messages.sendMedia",
        fields: [
          { key: "m062MediaPeer", placeholder: "شناسه مقصد" },
          { key: "m062MediaCaption", placeholder: "کپشن اختیاری" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendMediaRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m062MediaPeer'] ?? '').trim(),
        message: String(v['m062MediaCaption'] ?? '').trim() || undefined,
        media: { _: 'inputMediaEmpty' },
      }],
      },
      {
        id: "sendMessageRaw_5",
        title: "۶. مخابره مستقیم پیام متنی (sendMessage)",
        rpcName: "messages.sendMessage",
        fields: [
          { key: "m062MessagePeer", placeholder: "شناسه / یوزرنیم" },
          { key: "m062MessageText", placeholder: "متن پیام تلگرام..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendMessageRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m062MessagePeer'] ?? '').trim(),
        message: String(v['m062MessageText'] ?? '').trim(),
      }],
      },
      {
        id: "sendMultiMediaRaw_6",
        title: "۷. ارسال آلبوم چندرسانه‌ای (sendMultiMedia)",
        rpcName: "messages.sendMultiMedia",
        fields: [
          { key: "m062AlbumPeer", placeholder: "شناسه مقصد آلبوم" },
          { key: "m062AlbumCaption", placeholder: "کپشن آیتم‌های آلبوم..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendMultiMediaRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m062AlbumPeer'] ?? '').trim(),
        multiMedia: [
          {
            media: { _: 'inputMediaEmpty' },
            message: String(v['m062AlbumCaption'] ?? '').trim() || 'Guidegram Album Item 1',
          },
        ],
      }],
      },
    ],
  },
]
