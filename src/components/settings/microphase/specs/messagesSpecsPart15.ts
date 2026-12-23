import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_15: MicrophaseSuiteSpec[] = [
  {
    id: "m067",
    phase: "Phase 067 • Layer 232",
    title: "میکروفاز ۰۶۷: پین گفتگو و پیام‌های ذخیره، تگ پوشه‌ها، منع فوروارد، حریم ری‌اکشن، ترجمه زنده و بسته‌های استیکر (Messages Suite Part 35)",
    subtitle: "کنترل ساختاری و حریم خصوصی گفتگوها: پین و آن‌پین چت‌های اصلی و Saved Messages، نمایش تگ‌های پوشه، قفل امنیتی منع ذخیره و فوروارد، ناشناس‌سازی ری‌اکشن ستاره‌ای، خاموش/روشن کردن نوار ترجمه زنده و بایگانی بسته‌های استیکر:",
    accent: "emerald",
    operations: [
      {
        id: "toggleDialogPinRaw_0",
        title: "۱. پین / آن‌پین گفتگو (toggleDialogPin)",
        rpcName: "messages.toggleDialogPin",
        fields: [
          { key: "m067PinPeer", placeholder: "شناسه گفتگو..." },
          { key: "m067PinState", type: "checkbox", label: "پین", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "toggleDialogPinRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m067PinPeer'] ?? '').trim(),
        pinned: bool(v, 'm067PinState'),
      }],
      },
      {
        id: "toggleSavedDialogPinRaw_1",
        title: "۲. پین پیام‌های ذخیره‌شده (toggleSavedDialogPin)",
        rpcName: "messages.toggleSavedDialogPin",
        fields: [
          { key: "m067SavedPinPeer", placeholder: "شناسه گفتگو در Saved..." },
          { key: "m067SavedPinState", type: "checkbox", label: "پین", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "toggleSavedDialogPinRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m067SavedPinPeer'] ?? '').trim(),
        pinned: bool(v, 'm067SavedPinState'),
      }],
      },
      {
        id: "toggleDialogFilterTagsRaw_2",
        title: "۳. برچسب تب‌های پوشه (toggleDialogFilterTags)",
        rpcName: "messages.toggleDialogFilterTags",
        fields: [
          { key: "m067FilterTagsEnabled", type: "checkbox", label: "نمایش تگ‌های رنگی پوشه", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "toggleDialogFilterTagsRaw",
        buildArgs: (v, s) => [{
        enabled: bool(v, 'm067FilterTagsEnabled'),
      }],
      },
      {
        id: "toggleNoForwardsRaw_3",
        title: "۴. منع ذخیره و فوروارد محتوا (toggleNoForwards)",
        rpcName: "messages.toggleNoForwards",
        fields: [
          { key: "m067NoFwdPeer", placeholder: "شناسه گروه یا کانال..." },
          { key: "m067NoFwdEnabled", type: "checkbox", label: "قفل محتوا", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "toggleNoForwardsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m067NoFwdPeer'] ?? '').trim(),
        enabled: bool(v, 'm067NoFwdEnabled'),
      }],
      },
      {
        id: "togglePeerTranslationsRaw_4",
        title: "۵. نوار ترجمه زنده در چت (togglePeerTranslations)",
        rpcName: "messages.togglePeerTranslations",
        fields: [
          { key: "m067TransPeer", placeholder: "شناسه گفتگو..." },
          { key: "m067TransDisabled", type: "checkbox", label: "غیرفعال", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "togglePeerTranslationsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m067TransPeer'] ?? '').trim(),
        disabled: bool(v, 'm067TransDisabled'),
      }],
      },
      {
        id: "togglePaidReactionPrivacyRaw_5",
        title: "۶. حریم ری‌اکشن پولی (togglePaidReactionPrivacy)",
        rpcName: "messages.togglePaidReactionPrivacy",
        fields: [
          { key: "m067PaidReactPeer", placeholder: "شناسه چت..." },
          { key: "m067PaidReactMsgId", placeholder: "شناسه پیام" },
          { key: "m067PaidReactAnonymous", type: "checkbox", label: "ناشناس", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "togglePaidReactionPrivacyRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m067PaidReactPeer'] ?? '').trim(),
        msgId: Number(String(v['m067PaidReactMsgId'] ?? '').trim()),
        private: bool(v, 'm067PaidReactAnonymous') ? 'anonymous' : 'default',
      }],
      },
      {
        id: "toggleStickerSetsRaw_6",
        title: "۷. مدیریت بسته‌های استیکر (toggleStickerSets)",
        rpcName: "messages.toggleStickerSets",
        fields: [
          { key: "m067StickerShortName", label: "بایگانی / فعال‌سازی / حذف", placeholder: "نام کوتاه بسته استیکر (shortName)..." },
          { key: "m067StickerAction", type: "select", defaultValue: "archive", options: [{"value":"archive","label":"بایگانی کردن (Archive)"},{"value":"unarchive","label":"خروج از بایگانی (Unarchive)"},{"value":"uninstall","label":"حذف نصب (Uninstall)"}] },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "toggleStickerSetsRaw",
        buildArgs: (v, s) => [{
        stickersets: [String(v['m067StickerShortName'] ?? '').trim()],
        archive: String(v['m067StickerAction'] ?? '') === 'archive',
        unarchive: String(v['m067StickerAction'] ?? '') === 'unarchive',
        uninstall: String(v['m067StickerAction'] ?? '') === 'uninstall',
      }],
      },
    ],
  },
  {
    id: "m068",
    phase: "Phase 068 • Layer 232",
    title: "میکروفاز ۰۶۸: پست‌های پیشنهادی، چک‌لیست کارها (Todo)، وویس به متن، ترجمه غنی، حذف استیکر و آن‌پین همگانی (Messages Suite Part 36)",
    subtitle: "مدیریت هوشمند محتوا و رسانه: تایید/رد پست‌های پیشنهادی در کانال، تغییر وضعیت آیتم‌های چک‌لیست (Todo)، رونویسی هوش مصنوعی صوت به متن، موتور ترجمه زنده متون با تنظیم لحن، حذف نصب سریع بسته‌های استیکر و آن‌پین دسته‌جمعی پیام‌ها:",
    accent: "emerald",
    operations: [
      {
        id: "transcribeAudioRaw_0",
        title: "۱. تبدیل وویس و صوت به متن (transcribeAudio)",
        rpcName: "messages.transcribeAudio",
        fields: [
          { key: "m068AudioPeer", placeholder: "شناسه گفتگو..." },
          { key: "m068AudioMsgId", placeholder: "شناسه پیام وویس" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "transcribeAudioRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m068AudioPeer'] ?? '').trim(),
        msgId: Number(String(v['m068AudioMsgId'] ?? '').trim()),
      }],
      },
      {
        id: "translateTextRaw_1",
        title: "۲. ترجمه متن و پیام (translateText)",
        rpcName: "messages.translateText",
        fields: [
          { key: "m068TransText", placeholder: "متن دلخواه برای ترجمه..." },
          { key: "m068TransToLang", placeholder: "زبان (fa)", defaultValue: "fa" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "translateTextRaw",
        buildArgs: (v, s) => [{
        text: String(v['m068TransText'] ?? '').trim(),
        toLang: String(v['m068TransToLang'] ?? '').trim() || 'fa',
        tone: String(v['m068TransTone'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "toggleSuggestedPostApprovalRaw_2",
        title: "۳. مدیریت پست‌های پیشنهادی (toggleSuggestedPostApproval)",
        rpcName: "messages.toggleSuggestedPostApproval",
        fields: [
          { key: "m068SuggPeer", placeholder: "شناسه کانال..." },
          { key: "m068SuggMsgId", placeholder: "شناسه پیام" },
          { key: "m068SuggReject", type: "checkbox", label: "رد پست", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "toggleSuggestedPostApprovalRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m068SuggPeer'] ?? '').trim(),
        msgId: Number(String(v['m068SuggMsgId'] ?? '').trim()),
        reject: bool(v, 'm068SuggReject'),
        rejectComment: String(v['m068SuggComment'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "toggleTodoCompletedRaw_3",
        title: "۴. وضعیت چک‌لیست کارها (toggleTodoCompleted)",
        rpcName: "messages.toggleTodoCompleted",
        fields: [
          { key: "m068TodoPeer", placeholder: "شناسه گفتگو..." },
          { key: "m068TodoMsgId", placeholder: "شناسه پیام" },
          { key: "m068TodoCompletedIds", placeholder: "شناسه آیتم‌ها (1,2)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "toggleTodoCompletedRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m068TodoCompletedIds'] ?? '').split(',').map((s) => s.trim()).filter(Boolean).map(Number)
      return [{
        peerId: String(v['m068TodoPeer'] ?? '').trim(),
        msgId: Number(String(v['m068TodoMsgId'] ?? '').trim()),
        completed: ids,
      }]
    },
      },
      {
        id: "uninstallStickerSetRaw_4",
        title: "۵. حذف نصب بسته استیکر (uninstallStickerSet)",
        rpcName: "messages.uninstallStickerSet",
        fields: [
          { key: "m068UninstallStickerName", placeholder: "نام کوتاه پکیج استیکر (shortName)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "uninstallStickerSetRaw",
        buildArgs: (v, s) => [{
        stickerset: String(v['m068UninstallStickerName'] ?? '').trim(),
      }],
      },
      {
        id: "unpinAllMessagesRaw_5",
        title: "۶. آن‌پین کردن کلیه پیام‌ها (unpinAllMessages)",
        rpcName: "messages.unpinAllMessages",
        fields: [
          { key: "m068UnpinPeer", placeholder: "شناسه گفتگو..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "unpinAllMessagesRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m068UnpinPeer'] ?? '').trim(),
      }],
      },
    ],
  },
]
