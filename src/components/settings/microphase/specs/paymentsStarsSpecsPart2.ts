import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const PAYMENTS_STARS_SPECS_PART_2: MicrophaseSuiteSpec[] = [
  {
    id: "m096",
    phase: "Phase 096 • Layer 232",
    title: "🌟 مدیریت پیشرفته پرداخت و ستاره‌ها (فاز ۳) - حذف، واریز، نمایش و اشتراک‌ها",
    subtitle: "متدهای MTProto لایه ۲۳۲ تلگرام: حذف گیفت ستاره، حذف کلکسیون، واریز گیفت، پین در پروفایل، ویرایش ربات ارجاع، صدور فاکتور و تکمیل اشتراک ستاره‌ها",
    accent: "amber",
    operations: [
      {
        id: "paymentsDeleteStarGiftRaw_0",
        title: "۱. حذف و ابطال گیفت ستاره‌ای (payments.deleteStarGift)",
        rpcName: "payments.deleteStarGift",
        fields: [
          { key: "m096DeleteGiftInput", label: "Delete Star Gift", placeholder: "شناسه یا اسلاگ گیفت (e.g. gift_12345 or slug)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsDeleteStarGiftRaw",
        buildArgs: (v, s) => [{
        stargift: String(v['m096DeleteGiftInput'] ?? '').trim(),
      }],
      },
      {
        id: "paymentsDeleteStarGiftCollectionRaw_1",
        title: "۲. حذف کلکسیون گیفت‌های ستاره‌ای (payments.deleteStarGiftCollection)",
        rpcName: "payments.deleteStarGiftCollection",
        fields: [
          { key: "m096DeleteCollecPeerId", label: "Delete Collection", placeholder: "شناسه چت یا کانال (Peer ID)" },
          { key: "m096DeleteCollecId", type: "number", placeholder: "شناسه عددی کلکسیون (Collection ID)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsDeleteStarGiftCollectionRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m096DeleteCollecPeerId'] ?? '').trim(),
        collectionId: Number(String(v['m096DeleteCollecId'] ?? '')),
      }],
      },
      {
        id: "paymentsDepositStarGiftRaw_2",
        title: "۳. واریز و ثبت گیفت در حساب مقصد (payments.depositStarGift)",
        rpcName: "payments.depositStarGift",
        fields: [
          { key: "m096DepositPeerId", label: "Deposit Star Gift", placeholder: "شناسه مقصد (Peer ID e.g. me)" },
          { key: "m096DepositSlug", placeholder: "اسلاگ گیفت (Gift Slug)" },
          { key: "m096DepositHideSender", type: "checkbox", label: "ارسال به صورت مخفیانه و ناشناس (Hide Sender)", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsDepositStarGiftRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m096DepositPeerId'] ?? '').trim() || 'me',
        slug: String(v['m096DepositSlug'] ?? '').trim(),
        hideSender: bool(v, 'm096DepositHideSender'),
      }],
      },
      {
        id: "paymentsDisplayStarGiftRaw_3",
        title: "۴. تنظیم وضعیت نمایش گیفت در پروفایل (payments.displayStarGift)",
        rpcName: "payments.displayStarGift",
        fields: [
          { key: "m096DisplaySlug", label: "Display on Profile", placeholder: "اسلاگ گیفت برای نمایش (Gift Slug)" },
          { key: "m096DisplayPeerId", placeholder: "شناسه مقصد (اختیاری - پیش‌فرض پروفایل خود)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsDisplayStarGiftRaw",
        buildArgs: (v, s) => [{
        slug: String(v['m096DisplaySlug'] ?? '').trim(),
        peerId: String(v['m096DisplayPeerId'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "paymentsEditConnectedStarRefBotRaw_4",
        title: "۵. ویرایش وضعیت اتصال ربات ارجاع همکار (payments.editConnectedStarRefBot)",
        rpcName: "payments.editConnectedStarRefBot",
        fields: [
          { key: "m096EditRefPeerId", label: "Edit Referral Bot", placeholder: "شناسه چت (Peer ID)" },
          { key: "m096EditRefLink", placeholder: "لینک همکاری (Referral Link)" },
          { key: "m096EditRefRevoked", type: "checkbox", label: "لغو و ابطال پیوند ارجاع (Revoke Link)", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsEditConnectedStarRefBotRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m096EditRefPeerId'] ?? '').trim(),
        link: String(v['m096EditRefLink'] ?? '').trim(),
        revoked: bool(v, 'm096EditRefRevoked'),
      }],
      },
      {
        id: "paymentsExportInvoiceRaw_5",
        title: "۶. صدور لینک و مدیا فاکتور ستاره‌ای (payments.exportInvoice)",
        rpcName: "payments.exportInvoice",
        fields: [
          { key: "m096ExportInvoiceParam", label: "Export Invoice URL", placeholder: "شناسه یا اطلاعات فاکتور (Invoice Media / Slug)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsExportInvoiceRaw",
        buildArgs: (v, s) => [{
        invoiceMedia: String(v['m096ExportInvoiceParam'] ?? '').trim(),
      }],
      },
      {
        id: "paymentsFulfillStarsSubscriptionRaw_6",
        title: "۷. تکمیل و فعال‌سازی اشتراک ستاره‌ای (payments.fulfillStarsSubscription)",
        rpcName: "payments.fulfillStarsSubscription",
        fields: [
          { key: "m096FulfillPeerId", label: "Fulfill Subscription", placeholder: "شناسه چت مقصد (Peer ID e.g. channel)" },
          { key: "m096FulfillSubId", placeholder: "شناسه اشتراک (Subscription ID e.g. sub_123)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsFulfillStarsSubscriptionRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m096FulfillPeerId'] ?? '').trim(),
        subscriptionId: String(v['m096FulfillSubId'] ?? '').trim(),
      }],
      },
    ],
  },
  {
    id: "m097",
    phase: "Phase 097 • Layer 232",
    title: "💳 مدیریت پیشرفته پرداخت و ستاره‌ها (فاز ۴) - کارت بانکی، ربات‌های ارجاع، کرفت، نرخ ارزها، گیووی و Onramp",
    subtitle: "متدهای MTProto لایه ۲۳۲ تلگرام: استعلام کارت بانکی، ربات‌های ارجاع متصل، گیفت‌های قابل کرفت، نرخ لحظه‌ای ارزها، جزئیات گیووی و درگاه خرید Onramp",
    accent: "amber",
    operations: [
      {
        id: "paymentsGetBankCardDataRaw_0",
        title: "۱. استعلام کارت بانکی (payments.getBankCardData)",
        rpcName: "payments.getBankCardData",
        fields: [
          { key: "m097CardNumber", label: "شماره کارت بانکی (یا پیش‌شماره)", placeholder: "مثال: 411111111111" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsGetBankCardDataRaw",
        buildArgs: (v, s) => [{
        number: String(v['m097CardNumber'] ?? '').trim(),
      }],
      },
      {
        id: "paymentsGetConnectedStarRefBotRaw_1",
        title: "۲. استعلام ربات ارجاع متصل (payments.getConnectedStarRefBot)",
        rpcName: "payments.getConnectedStarRefBot",
        fields: [
          { key: "m097BotRefPeerId", label: "شناسه چت مالک (کانال یا کاربر)", placeholder: "مثال: me یا username کانال" },
          { key: "m097BotRefBotId", label: "شناسه ربات ارجاع (botId)", placeholder: "مثال: 123456789" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsGetConnectedStarRefBotRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m097BotRefPeerId'] ?? '').trim(),
        botId: String(v['m097BotRefBotId'] ?? '').trim(),
      }],
      },
      {
        id: "paymentsGetConnectedStarRefBotsRaw_2",
        title: "۳. لیست ربات‌های ارجاع متصل (payments.getConnectedStarRefBots)",
        rpcName: "payments.getConnectedStarRefBots",
        fields: [
          { key: "m097BotsPeerId", label: "شناسه چت (peerId)", placeholder: "پیش‌فرض: me یا شناسه کانال" },
          { key: "m097BotsLimit", type: "number", label: "حداکثر تعداد (Limit)", placeholder: "50", defaultValue: "50" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsGetConnectedStarRefBotsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m097BotsPeerId'] ?? '').trim() || 'me',
        limit: Number(String(v['m097BotsLimit'] ?? '')) || 50,
      }],
      },
      {
        id: "paymentsGetCraftStarGiftsRaw_3",
        title: "۴. استعلام گیفت‌های قابل کرفت (payments.getCraftStarGifts)",
        rpcName: "payments.getCraftStarGifts",
        fields: [
          { key: "m097CraftGiftId", label: "شناسه گیفت ستاره‌ای (giftId)", placeholder: "شناسه گیفت مبدا" },
          { key: "m097CraftLimit", type: "number", label: "حداکثر تعداد (Limit)", placeholder: "50", defaultValue: "50" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsGetCraftStarGiftsRaw",
        buildArgs: (v, s) => [{
        giftId: String(v['m097CraftGiftId'] ?? '').trim(),
        limit: Number(String(v['m097CraftLimit'] ?? '')) || 50,
      }],
      },
      {
        id: "paymentsGetCurrencyRatesRaw_4",
        title: "۵. استعلام نرخ لحظه‌ای ارزها و ستاره‌ها (payments.getCurrencyRates)",
        rpcName: "payments.getCurrencyRates",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsGetCurrencyRatesRaw",
        buildArgs: (v, s) => [],
      },
      {
        id: "paymentsGetGiveawayInfoRaw_5",
        title: "۶. اطلاعات و نتایج گیووی (payments.getGiveawayInfo)",
        rpcName: "payments.getGiveawayInfo",
        fields: [
          { key: "m097GiveawayPeerId", label: "شناسه چت ناشر (peerId)", placeholder: "شناسه کانال یا گروه گیووی" },
          { key: "m097GiveawayMsgId", type: "number", label: "شناسه پیام گیووی (msgId)", placeholder: "شناسه عددی پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsGetGiveawayInfoRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m097GiveawayPeerId'] ?? '').trim(),
        msgId: Number(String(v['m097GiveawayMsgId'] ?? '')) || 0,
      }],
      },
      {
        id: "paymentsGetOnrampAvailabilityRaw_6",
        title: "۷. بررسی درگاه خرید رمزارز (payments.getOnrampAvailability)",
        rpcName: "payments.getOnrampAvailability",
        fields: [
          { key: "m097OnrampProvider", label: "ارائه‌دهنده (Provider)", placeholder: "مثال: neocrypto", defaultValue: "neocrypto" },
          { key: "m097OnrampCrypto", label: "رمزارز درخواستی", placeholder: "مثال: TON", defaultValue: "TON" },
          { key: "m097OnrampBase", label: "ارز پایه (اختیاری)", placeholder: "مثال: USD", defaultValue: "USD" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsGetOnrampAvailabilityRaw",
        buildArgs: (v, s) => [{
        provider: String(v['m097OnrampProvider'] ?? '').trim(),
        cryptoCurrency: String(v['m097OnrampCrypto'] ?? '').trim(),
        baseCurrency: String(v['m097OnrampBase'] ?? '').trim() || undefined,
      }],
      },
    ],
  },
]
