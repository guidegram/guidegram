import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_16: MicrophaseSuiteSpec[] = [
  {
    id: "m069",
    phase: "Phase 069 • Layer 232",
    title: "میکروفاز ۰۶۹: پین پیام و تاپیک، برچسب ری‌اکشن، پوشه‌ها و ترتیب گفتگوها (Messages Suite Part 37)",
    subtitle: "مدیریت سازمان‌دهی پیشرفته: پین و آن‌پین پیام‌ها و تاپیک‌های گروهی، نام‌گذاری برچسب ری‌اکشن‌های ذخیره‌شده، و ساختاردهی فیلترها و چینش پوشه‌های گفتگو:",
    accent: "emerald",
    operations: [
      {
        id: "updatePinnedMessageRaw_0",
        title: "۱. پین یا آن‌پین پیام (updatePinnedMessage)",
        rpcName: "messages.updatePinnedMessage",
        fields: [
          { key: "m069PinPeer", placeholder: "شناسه گفتگو..." },
          { key: "m069PinMsgId", placeholder: "شناسه پیام" },
          { key: "m069PinSilent", type: "checkbox", label: "بی‌صدا", defaultValue: false },
          { key: "m069PinUnpin", type: "checkbox", label: "آن‌پین کردن", defaultValue: false },
          { key: "m069PinPmOneside", type: "checkbox", label: "فقط برای من", defaultValue: false },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "updatePinnedMessageRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m069PinPeer'] ?? '').trim(),
        id: Number(String(v['m069PinMsgId'] ?? '').trim()),
        silent: bool(v, 'm069PinSilent'),
        unpin: bool(v, 'm069PinUnpin'),
        pmOneside: bool(v, 'm069PinPmOneside'),
      }],
      },
      {
        id: "updatePinnedForumTopicRaw_1",
        title: "۲. پین تاپیک در گروه (updatePinnedForumTopic)",
        rpcName: "messages.updatePinnedForumTopic",
        fields: [
          { key: "m069TopicPeer", placeholder: "شناسه سوپرگروه..." },
          { key: "m069TopicId", placeholder: "شناسه تاپیک" },
          { key: "m069TopicPinned", type: "checkbox", label: "پین", defaultValue: true },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "updatePinnedForumTopicRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m069TopicPeer'] ?? '').trim(),
        topicId: Number(String(v['m069TopicId'] ?? '').trim()),
        pinned: bool(v, 'm069TopicPinned'),
      }],
      },
      {
        id: "updateSavedReactionTagRaw_2",
        title: "۳. برچسب ری‌اکشن ذخیره‌شده (updateSavedReactionTag)",
        rpcName: "messages.updateSavedReactionTag",
        fields: [
          { key: "m069ReactionEmoticon", placeholder: "ایموجی (❤️)", defaultValue: "❤️" },
          { key: "m069ReactionTagTitle", placeholder: "عنوان تگ (مثلاً مهم، کاری)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "updateSavedReactionTagRaw",
        buildArgs: (v, s) => [{
        reaction: String(v['m069ReactionEmoticon'] ?? '').trim(),
        title: String(v['m069ReactionTagTitle'] ?? '').trim() || undefined,
      }],
      },
      {
        id: "updateDialogFiltersOrderRaw_3",
        title: "۴. ترتیب پوشه‌های چت (updateDialogFiltersOrder)",
        rpcName: "messages.updateDialogFiltersOrder",
        fields: [
          { key: "m069FolderOrderIds", placeholder: "شناسه‌ها با کاما (مثلاً 1, 2, 3)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "updateDialogFiltersOrderRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m069FolderOrderIds'] ?? '').split(',').map((s) => s.trim()).filter(Boolean).map(Number)
      return [{
        order: ids,
      }]
    },
      },
      {
        id: "updateDialogFilterRaw_4",
        title: "۵. ایجاد/به‌روزرسانی فیلتر گفتگو (updateDialogFilter)",
        rpcName: "messages.updateDialogFilter",
        fields: [
          { key: "m069FilterId", placeholder: "شناسه عددی فیلتر..." },
          { key: "m069FilterTitle", placeholder: "نام جدید پوشه/فیلتر..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "updateDialogFilterRaw",
        buildArgs: (v, s) => [{
        id: Number(String(v['m069FilterId'] ?? '').trim()),
        filter: {
          _: 'dialogFilter',
          id: Number(String(v['m069FilterId'] ?? '').trim()),
          title: { _: 'textWithEntities', text: String(v['m069FilterTitle'] ?? '').trim(), entities: [] },
          pinnedPeers: [],
          includePeers: [],
          excludePeers: [],
        },
      }],
      },
    ],
  },
  {
    id: "m070",
    phase: "Phase 070 • Layer 232",
    title: "میکروفاز ۰۷۰: آپلود مستقل مدیا و تعامل با پیام‌های اسپانسری (Messages Domain Part 38 - Final)",
    subtitle: "پایان دامنه عظیم پیام‌رسانی تلگرام: آپلود مستقل ساختار فایل و رسانه برای گفتگوها یا حساب‌های تجاری متصل، و ثبت تعامل تله‌متری پیام‌های اسپانسر:",
    accent: "cyan",
    operations: [
      {
        id: "uploadMediaRaw_0",
        title: "۱. آپلود مستقل مدیا (uploadMedia)",
        rpcName: "messages.uploadMedia",
        fields: [
          { key: "m070UploadPeer", placeholder: "شناسه گفتگو..." },
          { key: "m070BusinessConnId", placeholder: "شناسه بیزینس (اختیاری)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "uploadMediaRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m070UploadPeer'] ?? '').trim(),
        businessConnectionId: String(v['m070BusinessConnId'] ?? '').trim() || undefined,
        media: {
          _: 'inputMediaEmpty',
        },
      }],
      },
      {
        id: "viewSponsoredMessageRaw_1",
        title: "۲. ثبت بازدید اسپانسر (viewSponsoredMessage)",
        rpcName: "messages.viewSponsoredMessage",
        fields: [
          { key: "m070SponsoredRandomId", placeholder: "شناسه تصادفی هگز یا بایتس..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "viewSponsoredMessageRaw",
        buildArgs: (v, s) => [{
        randomId: String(v['m070SponsoredRandomId'] ?? '').trim() || undefined,
      }],
      },
    ],
  },
]
