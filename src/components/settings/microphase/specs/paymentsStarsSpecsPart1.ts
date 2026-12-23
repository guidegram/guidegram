import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const PAYMENTS_STARS_SPECS_PART_1: MicrophaseSuiteSpec[] = [
  {
    id: "m094",
    phase: "Phase 094 • Layer 232",
    title: "Microphase 094: Payments Domain Suite Part 1 (7 RPCs)",
    accent: "amber",
    operations: [
      {
        id: "paymentsApplyGiftCodeRaw_0",
        title: "۱. فعال‌سازی و ریدیم کد هدیه تلگرام (payments.applyGiftCode)",
        rpcName: "payments.applyGiftCode",
        fields: [
          { key: "m094GiftSlug", label: "Gift Codes & Premium", placeholder: "کد یا اسلاگ هدیه (e.g. gift-xyz123)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsApplyGiftCodeRaw",
        buildArgs: (v, s) => [{
        slug: String(v['m094GiftSlug'] ?? '').trim(),
      }],
      },
      {
        id: "paymentsAssignAppStoreTransactionRaw_1",
        title: "۲. ثبت رسید تراکنش App Store اپل (payments.assignAppStoreTransaction)",
        rpcName: "payments.assignAppStoreTransaction",
        fields: [
          { key: "m094AppStoreReceipt", label: "Apple In-App Purchase", placeholder: "رسید Base64 خرید اپ استور (Receipt Data)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsAssignAppStoreTransactionRaw",
        buildArgs: (v, s) => [{
        receipt: String(v['m094AppStoreReceipt'] ?? '').trim(),
        purpose: { _: 'inputStorePaymentPurposeStars', currency: 'USD', amount: 0 },
      }],
      },
      {
        id: "paymentsAssignPlayMarketTransactionRaw_2",
        title: "۳. ثبت رسید تراکنش Google Play Market (payments.assignPlayMarketTransaction)",
        rpcName: "payments.assignPlayMarketTransaction",
        fields: [
          { key: "m094PlayMarketReceipt", label: "Google Play Billing", placeholder: "اطلاعات توکن و رسید خرید گوگل پلی" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsAssignPlayMarketTransactionRaw",
        buildArgs: (v, s) => [{
        receipt: String(v['m094PlayMarketReceipt'] ?? '').trim(),
        purpose: { _: 'inputStorePaymentPurposeStars', currency: 'USD', amount: 0 },
      }],
      },
      {
        id: "paymentsBotCancelStarsSubscriptionRaw_3",
        title: "۴. لغو یا احیای اشتراک ستاره ربات (payments.botCancelStarsSubscription)",
        rpcName: "payments.botCancelStarsSubscription",
        fields: [
          { key: "m094BotCancelUserId", label: "شناسه کاربر مشترک (User ID):", placeholder: "e.g. 123456789" },
          { key: "m094BotCancelChargeId", label: "شناسه شارژ تراکنش (Charge ID):", placeholder: "e.g. ch_star_98765" },
          { key: "m094BotCancelRestore", type: "checkbox", label: "احیا و بازگردانی اشتراک (Restore Subscription)", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsBotCancelStarsSubscriptionRaw",
        buildArgs: (v, s) => [{
        userId: String(v['m094BotCancelUserId'] ?? '').trim(),
        chargeId: String(v['m094BotCancelChargeId'] ?? '').trim(),
        restore: bool(v, 'm094BotCancelRestore'),
      }],
      },
      {
        id: "paymentsCanPurchaseStoreRaw_4",
        title: "۵. بررسی امکان خرید از استور (payments.canPurchaseStore)",
        rpcName: "payments.canPurchaseStore",
        fields: [
          { key: "m094StoreCurrency", label: "واحد پولی (Currency):", placeholder: "USD / EUR", defaultValue: "USD" },
          { key: "m094StoreAmount", type: "number", label: "مبلغ به سنت/کوچکترین واحد (Amount):", placeholder: "1000", defaultValue: "1000" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsCanPurchaseStoreRaw",
        buildArgs: (v, s) => {
      const amt = parseInt(String(v['m094StoreAmount'] ?? ''), 10) || 1000
      return [{
        purpose: {
          _: 'inputStorePaymentPurposeStars',
          currency: String(v['m094StoreCurrency'] ?? '').trim() || 'USD',
          amount: amt,
        },
      }]
    },
      },
      {
        id: "paymentsChangeStarsSubscriptionRaw_5",
        title: "۶. تغییر وضعیت اشتراک ستاره‌ها (payments.changeStarsSubscription)",
        rpcName: "payments.changeStarsSubscription",
        fields: [
          { key: "m094SubPeerId", label: "شناسه کانال/ربات (Peer ID / Username):", placeholder: "@channel or ID" },
          { key: "m094SubscriptionId", label: "شناسه اشتراک (Subscription ID):", placeholder: "sub_star_12345" },
          { key: "m094SubCanceled", type: "checkbox", label: "لغو اشتراک دوره بعدی (Cancel Auto-Renewal)", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsChangeStarsSubscriptionRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m094SubPeerId'] ?? '').trim(),
        subscriptionId: String(v['m094SubscriptionId'] ?? '').trim(),
        canceled: bool(v, 'm094SubCanceled'),
      }],
      },
      {
        id: "paymentsCheckCanSendGiftRaw_6",
        title: "۷. بررسی امکان ارسال گیفت تلگرام (payments.checkCanSendGift)",
        rpcName: "payments.checkCanSendGift",
        fields: [
          { key: "m094GiftId", label: "Telegram Gifts & Collectibles", placeholder: "شناسه عددی گیفت (Gift ID e.g. 523412341)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsCheckCanSendGiftRaw",
        buildArgs: (v, s) => [{
        giftId: String(v['m094GiftId'] ?? '').trim(),
      }],
      },
    ],
  },
  {
    id: "m095",
    phase: "Phase 095 • Layer 232",
    title: "💳 مدیریت پیشرفته پرداخت و ستاره‌ها (فاز ۲) - هدایا، آن‌رمپ و پاکسازی",
    subtitle: "متدهای MTProto لایه ۲۳۲ تلگرام: بررسی کد هدیه، پاکسازی کارت، اتصال ربات ارجاع، تبدیل و کرافت گیفت، جلسه آن‌رمپ رمزارز و کلکسیون گیفت",
    accent: "amber",
    operations: [
      {
        id: "paymentsCheckGiftCodeRaw_0",
        title: "۱. استعلام و بررسی کد هدیه تلگرام (payments.checkGiftCode)",
        rpcName: "payments.checkGiftCode",
        fields: [
          { key: "m095CheckGiftSlug", label: "Gift Code Metadata", placeholder: "اسلاگ کد هدیه (Gift Slug e.g. tg-gift-abc123xyz)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsCheckGiftCodeRaw",
        buildArgs: (v, s) => [{
        slug: String(v['m095CheckGiftSlug'] ?? '').trim(),
      }],
      },
      {
        id: "paymentsClearSavedInfoRaw_1",
        title: "۲. پاکسازی اطلاعات مالی و صورتحساب ذخیره شده (payments.clearSavedInfo)",
        rpcName: "payments.clearSavedInfo",
        fields: [
          { key: "m095ClearCredentials", type: "checkbox", label: "پاکسازی اطلاعات کارت بانکی (Credentials)", defaultValue: true },
          { key: "m095ClearInfo", type: "checkbox", label: "پاکسازی آدرس و اطلاعات صورتحساب (Info)", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsClearSavedInfoRaw",
        buildArgs: (v, s) => [{
        credentials: bool(v, 'm095ClearCredentials'),
        info: bool(v, 'm095ClearInfo'),
      }],
      },
      {
        id: "paymentsConnectStarRefBotRaw_2",
        title: "۳. اتصال ربات افیلیت ارجاع ستاره‌ها (payments.connectStarRefBot)",
        rpcName: "payments.connectStarRefBot",
        fields: [
          { key: "m095RefPeerId", label: "Star Referral Bot", placeholder: "شناسه کانال یا گروه مقصد (Peer ID)" },
          { key: "m095RefBotId", placeholder: "شناسه یا یوزرنیم ربات ارجاع (Bot ID)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsConnectStarRefBotRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m095RefPeerId'] ?? '').trim(),
        botId: String(v['m095RefBotId'] ?? '').trim(),
      }],
      },
      {
        id: "paymentsConvertStarGiftRaw_3",
        title: "۴. تبدیل هدیه دریافتی به ستاره تلگرام (payments.convertStarGift)",
        rpcName: "payments.convertStarGift",
        fields: [
          { key: "m095ConvertStarGiftInput", label: "Convert Gift to Stars", placeholder: "شناسه پیام هدیه یا اسلاگ گیفت (Message ID / Slug)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsConvertStarGiftRaw",
        buildArgs: (v, s) => {
      const inputVal = String(v['m095ConvertStarGiftInput'] ?? '').trim()
const giftParam = /^\d+$/.test(inputVal) ? Number(inputVal) : inputVal
      return [{
        stargift: giftParam,
      }]
    },
      },
      {
        id: "paymentsCraftStarGiftRaw_4",
        title: "۵. ارتقا و ساخت هدیه ترکیبی / کرافتینگ (payments.craftStarGift)",
        rpcName: "payments.craftStarGift",
        fields: [
          { key: "m095CraftGiftsInput", label: "Gift Crafting Engine", placeholder: "شناسه‌های گیفت‌های مبدأ با کاما (e.g. 1024, 1025)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsCraftStarGiftRaw",
        buildArgs: (v, s) => {
      const items = String(v['m095CraftGiftsInput'] ?? '')
      return [{
        stargift: items,
      }]
    },
      },
      {
        id: "paymentsCreateOnrampSessionRaw_5",
        title: "۶. ایجاد نشست خرید رمزارز و واریز مستقیم (payments.createOnrampSession)",
        rpcName: "payments.createOnrampSession",
        fields: [
          { key: "m095OnrampProvider", label: "Crypto Onramp Session", placeholder: "ارائه‌دهنده (Provider e.g. fragment)", defaultValue: "fragment" },
          { key: "m095OnrampCryptoCurrency", placeholder: "رمزارز (Crypto e.g. TON)", defaultValue: "TON" },
          { key: "m095OnrampAddress", placeholder: "آدرس ولت دریافت (TON Address)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsCreateOnrampSessionRaw",
        buildArgs: (v, s) => [{
        provider: String(v['m095OnrampProvider'] ?? '').trim() || 'fragment',
        cryptoCurrency: String(v['m095OnrampCryptoCurrency'] ?? '').trim() || 'TON',
        address: String(v['m095OnrampAddress'] ?? '').trim(),
      }],
      },
      {
        id: "paymentsCreateStarGiftCollectionRaw_6",
        title: "۷. ساخت کلکسیون گیفت‌های ستاره‌ای (payments.createStarGiftCollection)",
        rpcName: "payments.createStarGiftCollection",
        fields: [
          { key: "m095CollecPeerId", label: "Gift Collections", placeholder: "شناسه مقصد (Peer ID e.g. me or channel)" },
          { key: "m095CollecTitle", placeholder: "عنوان کلکسیون (Collection Title)" },
          { key: "m095CollecGifts", placeholder: "شناسه‌های گیفت با کاما (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "paymentsCreateStarGiftCollectionRaw",
        buildArgs: (v, s) => {
      const items = String(v['m095CollecGifts'] ?? '')
      return [{
        peerId: String(v['m095CollecPeerId'] ?? '').trim(),
        title: String(v['m095CollecTitle'] ?? '').trim(),
        stargift: items,
      }]
    },
      },
    ],
  },
]
