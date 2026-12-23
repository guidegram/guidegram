import { MicrophaseSuiteSpec } from '../types'

export const MESSAGES_SPECS_PART_11: MicrophaseSuiteSpec[] = [
  {
    id: "m060",
    phase: "Phase 060 • Layer 232",
    title: "میکروفاز ۰۶۰: وب‌ویو ربات، پیش‌نویس ابری، استیکر و جستجوی پیام (Messages Suite Part 28)",
    subtitle: "وب‌ویوی تعاملی، هویت فرستنده پیش‌فرض، پیش‌نویس ابری، گیف و استیکر اخیر و سرچ پیام‌ها: requestWebView, saveDefaultSendAs, saveDraft, saveGif, savePreparedInlineMessage, saveRecentSticker, search",
    accent: "emerald",
    operations: [
      {
        id: "requestWebViewRaw_0",
        title: "۱. نشست وب‌ویو ربات (requestWebView)",
        rpcName: "messages.requestWebView",
        fields: [
          { key: "m060WebViewPeer", placeholder: "شناسه گفتگو" },
          { key: "m060WebViewBot", placeholder: "Bot Username / ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "requestWebViewRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m060WebViewPeer'] ?? '').trim(),
        botId: String(v['m060WebViewBot'] ?? '').trim(),
        url: String(v['m060WebViewUrl'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "saveDefaultSendAsRaw_1",
        title: "۲. هویت ارسال پیش‌فرض گروه (saveDefaultSendAs)",
        rpcName: "messages.saveDefaultSendAs",
        fields: [
          { key: "m060DefaultPeer", placeholder: "شناسه گروه" },
          { key: "m060DefaultSendAs", placeholder: "Send As Peer ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "saveDefaultSendAsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m060DefaultPeer'] ?? '').trim(),
        sendAsId: String(v['m060DefaultSendAs'] ?? '').trim(),
      }],
      },
      {
        id: "saveDraftRaw_2",
        title: "۳. ذخیره پیش‌نویس ابری پیام (saveDraft)",
        rpcName: "messages.saveDraft",
        fields: [
          { key: "m060DraftPeer", placeholder: "شناسه گفتگو" },
          { key: "m060DraftText", placeholder: "متن پیش‌نویس..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "saveDraftRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m060DraftPeer'] ?? '').trim(),
        message: String(v['m060DraftText'] ?? '').trim(),
      }],
      },
      {
        id: "saveGifRaw_3",
        title: "۴. ذخیره گیف متحرک (saveGif)",
        rpcName: "messages.saveGif",
        fields: [
          { key: "m060GifDocId", placeholder: "GIF Document ID" },
          { key: "m060GifAccessHash", placeholder: "Access Hash" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "saveGifRaw",
        buildArgs: (v, s) => [{
        id: {
          id: String(v['m060GifDocId'] ?? '').trim(),
          accessHash: String(v['m060GifAccessHash'] ?? '').trim() || '0',
        },
        unsave: false,
      }],
      },
      {
        id: "savePreparedInlineMessageRaw_4",
        title: "۵. ذخیره پیام اینلاین آماده (savePreparedInlineMessage)",
        rpcName: "messages.savePreparedInlineMessage",
        fields: [
          { key: "m060PreparedResultId", placeholder: "Result ID" },
          { key: "m060PreparedUserId", placeholder: "Target User ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "savePreparedInlineMessageRaw",
        buildArgs: (v, s) => [{
        result: {
          _: 'inputBotInlineResult',
          id: String(v['m060PreparedResultId'] ?? '').trim(),
          type: 'article',
          sendMessage: { _: 'inputBotInlineMessageText', message: 'Prepared message from Guidegram' },
        },
        userId: String(v['m060PreparedUserId'] ?? '').trim(),
      }],
      },
      {
        id: "saveRecentStickerRaw_5",
        title: "۶. ذخیره استیکر اخیر (saveRecentSticker)",
        rpcName: "messages.saveRecentSticker",
        fields: [
          { key: "m060StickerDocId", placeholder: "Sticker Doc ID" },
          { key: "m060StickerAccessHash", placeholder: "Access Hash" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "saveRecentStickerRaw",
        buildArgs: (v, s) => [{
        id: {
          id: String(v['m060StickerDocId'] ?? '').trim(),
          accessHash: String(v['m060StickerAccessHash'] ?? '').trim() || '0',
        },
        unsave: false,
      }],
      },
      {
        id: "searchMessagesRaw_6",
        title: "۷. جستجوی پیشرفته پیام‌های گفتگو (messages.search)",
        rpcName: "messages.search",
        fields: [
          { key: "m060SearchPeer", placeholder: "شناسه گفتگو (خالی = همه چت‌های خصوصی)" },
          { key: "m060SearchQuery", placeholder: "کلمه کلیدی جستجو..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "searchMessagesRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m060SearchPeer'] ?? '').trim() || undefined,
        q: String(v['m060SearchQuery'] ?? '').trim(),
        limit: 10,
      }],
      },
    ],
  },
  {
    id: "m061",
    phase: "Phase 061 • Layer 232",
    title: "میکروفاز ۰۶۱: جستجوی پیشرفته استیکر، ایموجی و تحویل گفتگوی ربات (Messages Suite Part 29)",
    subtitle: "سرچ سراسری، ایموجی سفارشی، پک‌های استیکر، مدیاهای ارسالی و دکمه انتخاب چت ربات: searchCustomEmoji, searchEmojiStickerSets, searchGlobal, searchSentMedia, searchStickerSets, searchStickers, sendBotRequestedPeer",
    accent: "emerald",
    operations: [
      {
        id: "searchCustomEmojiRaw_0",
        title: "۱. سرچ ایموجی سفارشی با کاراکتر (searchCustomEmoji)",
        rpcName: "messages.searchCustomEmoji",
        fields: [
          { key: "m061CustomEmojiChar", placeholder: "کاراکتر ایموجی (مثل 👍 یا ❤️)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "searchCustomEmojiRaw",
        buildArgs: (v, s) => [{
        emoticon: String(v['m061CustomEmojiChar'] ?? '').trim(),
      }],
      },
      {
        id: "searchEmojiStickerSetsRaw_1",
        title: "۲. سرچ پک‌های ایموجی متحرک (searchEmojiStickerSets)",
        rpcName: "messages.searchEmojiStickerSets",
        fields: [
          { key: "m061EmojiSetQuery", placeholder: "کلمه کلیدی پک ایموجی..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "searchEmojiStickerSetsRaw",
        buildArgs: (v, s) => [{
        q: String(v['m061EmojiSetQuery'] ?? '').trim(),
      }],
      },
      {
        id: "searchGlobalRaw_2",
        title: "۳. جستجوی سراسری پیام‌های تلگرام (searchGlobal)",
        rpcName: "messages.searchGlobal",
        fields: [
          { key: "m061GlobalQuery", placeholder: "جستجو در کل تلگرام..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "searchGlobalRaw",
        buildArgs: (v, s) => [{
        q: String(v['m061GlobalQuery'] ?? '').trim(),
        limit: 15,
      }],
      },
      {
        id: "searchSentMediaRaw_3",
        title: "۴. سرچ رسانه‌های ارسالی اخیر (searchSentMedia)",
        rpcName: "messages.searchSentMedia",
        fields: [
          { key: "m061SentMediaQuery", placeholder: "فیلتر اختیاری متن رسانه..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "searchSentMediaRaw",
        buildArgs: (v, s) => [{
        q: String(v['m061SentMediaQuery'] ?? '').trim() || undefined,
        limit: 15,
      }],
      },
      {
        id: "searchStickerSetsRaw_4",
        title: "۵. سرچ همگانی پک استیکر (searchStickerSets)",
        rpcName: "messages.searchStickerSets",
        fields: [
          { key: "m061StickerSetQuery", placeholder: "کلمه جستجوی پک استیکر..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "searchStickerSetsRaw",
        buildArgs: (v, s) => [{
        q: String(v['m061StickerSetQuery'] ?? '').trim(),
      }],
      },
      {
        id: "searchStickersRaw_5",
        title: "۶. سرچ استیکرهای مجزا (searchStickers)",
        rpcName: "messages.searchStickers",
        fields: [
          { key: "m061StickersQuery", placeholder: "متن جستجو" },
          { key: "m061StickersEmoticon", placeholder: "ایموجی" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "searchStickersRaw",
        buildArgs: (v, s) => [{
        q: String(v['m061StickersQuery'] ?? '').trim() || undefined,
        emoticon: String(v['m061StickersEmoticon'] ?? '').trim() || undefined,
        limit: 20,
      }],
      },
      {
        id: "sendBotRequestedPeerRaw_6",
        title: "۷. ارسال گفتگوی درخواستی به ربات (sendBotRequestedPeer)",
        rpcName: "messages.sendBotRequestedPeer",
        fields: [
          { key: "m061BotPeer", placeholder: "شناسه یا یوزرنیم ربات" },
          { key: "m061ButtonId", type: "number", placeholder: "Button ID" },
          { key: "m061RequestedPeers", placeholder: "شناسه‌های انتخاب‌شده (با ویرگول)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "sendBotRequestedPeerRaw",
        buildArgs: (v, s) => {
      const peers = String(v['m061RequestedPeers'] ?? '').split(',').map(s => s.trim()).filter(Boolean)
      return [{
        peerId: String(v['m061BotPeer'] ?? '').trim(),
        buttonId: Number(String(v['m061ButtonId'] ?? '').trim()),
        requestedPeers: peers,
      }]
    },
      },
    ],
  },
]
