import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_7: MicrophaseSuiteSpec[] = [
  {
    id: "m054",
    phase: "Phase 054 • Layer 232",
    title: "میکروفاز ۰۵۴: وب‌پیج و پیش‌نمایش، درخواست‌های عضویت، ایمپورت تاریخچه و نصب استیکر (Messages Suite Part 22)",
    subtitle: "پوشش کامل متدهای MTProto Layer 232: getWebPage, getWebPagePreview, hideAllChatJoinRequests, hideChatJoinRequest, importChatInvite, initHistoryImport, installStickerSet",
    accent: "emerald",
    sharedFields: [
      { key: "m054HidePeerSettingsPeer", placeholder: "شناسه گفتگو / کاربر" },
    ],
    operations: [
      {
        id: "getWebPageRaw_0",
        title: "۱. دریافت اطلاعات Instant View صفحه وب (getWebPage)",
        rpcName: "messages.getWebPage",
        fields: [
          { key: "m054WebPageUrl", placeholder: "آدرس صفحه (مثال: https://telegram.org/blog)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getWebPageRaw",
        buildArgs: (v, s) => [String(v['m054WebPageUrl'] ?? '').trim(), 0],
      },
      {
        id: "getWebPagePreviewRaw_1",
        title: "۲. استخراج پیش‌نمایش وب از متن (getWebPagePreview)",
        rpcName: "messages.getWebPagePreview",
        fields: [
          { key: "m054PreviewMessage", placeholder: "متن حاوی لینک", defaultValue: "https://telegram.org" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getWebPagePreviewRaw",
        buildArgs: (v, s) => [String(v['m054PreviewMessage'] ?? '').trim()],
      },
      {
        id: "hideAllChatJoinRequestsRaw_2",
        title: "۳. بررسی دسته‌جمعی درخواست‌های عضویت (hideAllChatJoinRequests)",
        rpcName: "messages.hideAllChatJoinRequests",
        fields: [
          { key: "m054HideAllApproved", type: "checkbox", label: "تأیید درخواست‌ها", defaultValue: true },
          { key: "m054HideAllPeer", placeholder: "شناسه گفتگو / کانال" },
          { key: "m054HideAllLink", placeholder: "لینک دعوت خاص (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "hideAllChatJoinRequestsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m054HideAllPeer'] ?? '').trim(),
        link: String(v['m054HideAllLink'] ?? '').trim() || undefined,
        approved: bool(v, 'm054HideAllApproved'),
      }],
      },
      {
        id: "hideChatJoinRequestRaw_3",
        title: "۴. بررسی درخواست عضویت کاربر خاص (hideChatJoinRequest)",
        rpcName: "messages.hideChatJoinRequest",
        fields: [
          { key: "m054HideApproved", type: "checkbox", label: "تأیید عضویت", defaultValue: true },
          { key: "m054HidePeer", placeholder: "شناسه گفتگو" },
          { key: "m054HideUser", placeholder: "شناسه کاربر متقاضی" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "hideChatJoinRequestRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m054HidePeer'] ?? '').trim(),
        userIdId: String(v['m054HideUser'] ?? '').trim(),
        approved: bool(v, 'm054HideApproved'),
      }],
      },
      {
        id: "importChatInvite_4",
        title: "۵. عضویت در گفتگو از طریق هش لینک دعوت (importChatInvite)",
        rpcName: "messages.importChatInvite",
        fields: [
          { key: "m054InviteHash", placeholder: "هش دعوت (مثال: aBcDeFgHiJkLmNoP)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "importChatInvite",
        buildArgs: (v, s) => [String(v['m054InviteHash'] ?? '').trim()],
      },
      {
        id: "initHistoryImport_5",
        title: "۶. آغاز نشست ایمپورت تاریخچه پیام‌ها (initHistoryImport)",
        rpcName: "messages.initHistoryImport",
        fields: [
          { key: "m054ImportPeer", placeholder: "شناسه مقصد گفتگو" },
          { key: "m054ImportMediaCount", type: "number", placeholder: "تعداد رسانه", defaultValue: "0" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "initHistoryImport",
        buildArgs: (v, s) => {
      const dummyFile = { _: 'inputFile', id: '1', parts: 1, name: 'chat.txt', md5_checksum: '' }
      return [{
        peerId: String(v['m054ImportPeer'] ?? '').trim(),
        file: dummyFile,
        mediaCount: String(v['m054ImportMediaCount'] ?? ''),
      }]
    },
      },
      {
        id: "installStickerSetRaw_6",
        title: "۷. نصب پکیج استیکر در اکانت (installStickerSet)",
        rpcName: "messages.installStickerSet",
        fields: [
          { key: "m054InstallArchived", type: "checkbox", label: "آرشیو کردن", defaultValue: false },
          { key: "m054InstallSetName", placeholder: "نام کوتاه پکیج (مثال: Animals)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "installStickerSetRaw",
        buildArgs: (v, s) => [String(v['m054InstallSetName'] ?? '').trim(), bool(v, 'm054InstallArchived')],
      },
      {
        id: "hidePeerSettingsBar_7",
        title: "۸. پنهان‌سازی نوار تنظیمات گفتگو (hidePeerSettingsBar)",
        rpcName: "messages.hidePeerSettingsBar",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "hidePeerSettingsBar",
        buildArgs: (v, s) => [String(s['m054HidePeerSettingsPeer'] ?? '').trim()],
      },
    ],
  },
  {
    id: "m055",
    phase: "Phase 055 • Layer 232",
    title: "میکروفاز ۰۵۵: عملیات پیام‌ها، گفتگوها و چت امن (Messages Suite Part 23)",
    subtitle: "مدیریت وضعیت خوانده‌نشده گفتگوها، ارتقای گروه به سوپرگروه، تمدید وب‌اپ، رتبه‌بندی رونویسی صوت، خواندن رشته گفتگوها و ثبت خوانده‌شدن چت امن: markDialogUnread, migrateChat, prolongWebView, rateTranscribedAudio, readDiscussion, readEncryptedHistory, installStickerSet",
    accent: "cyan",
    operations: [
      {
        id: "markDialogUnreadRaw_0",
        title: "۱. تغییر وضعیت خوانده‌نشده گفتگو (markDialogUnread)",
        rpcName: "messages.markDialogUnread",
        fields: [
          { key: "m055MarkUnreadFlag", type: "checkbox", label: "خوانده‌نشده", defaultValue: true },
          { key: "m055MarkUnreadPeer", placeholder: "شناسه گفتگو / کاربر" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "markDialogUnreadRaw",
        buildArgs: (v, s) => [{
        peer: String(v['m055MarkUnreadPeer'] ?? '').trim(),
        unread: bool(v, 'm055MarkUnreadFlag'),
      }],
      },
      {
        id: "migrateChatRaw_1",
        title: "۲. ارتقای گروه به سوپرگروه (migrateChat)",
        rpcName: "messages.migrateChat",
        fields: [
          { key: "m055MigrateChatId", placeholder: "شناسه گروه عادی (chatId)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "migrateChatRaw",
        buildArgs: (v, s) => [Number(String(v['m055MigrateChatId'] ?? '').trim())],
      },
      {
        id: "prolongWebViewRaw_2",
        title: "۳. تمدید نشست وب‌اپ تلگرام (prolongWebView)",
        rpcName: "messages.prolongWebView",
        fields: [
          { key: "m055ProlongPeer", placeholder: "شناسه گفتگو" },
          { key: "m055ProlongBot", placeholder: "شناسه ربات" },
          { key: "m055ProlongQueryId", placeholder: "Query ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "prolongWebViewRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m055ProlongPeer'] ?? '').trim(),
        botId: String(v['m055ProlongBot'] ?? '').trim(),
        queryId: String(v['m055ProlongQueryId'] ?? '').trim() || '0',
      }],
      },
      {
        id: "rateTranscribedAudioRaw_3",
        title: "۴. امتیازدهی رونویسی صوت (rateTranscribedAudio)",
        rpcName: "messages.rateTranscribedAudio",
        fields: [
          { key: "m055RateGood", defaultValue: true },
          { key: "m055RatePeer", placeholder: "گفتگو" },
          { key: "m055RateMsgId", type: "number", placeholder: "Msg ID" },
          { key: "m055RateTranscriptionId", placeholder: "Transcription ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "rateTranscribedAudioRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m055RatePeer'] ?? '').trim(),
        msgId: Number(String(v['m055RateMsgId'] ?? '').trim()),
        transcriptionId: String(v['m055RateTranscriptionId'] ?? '').trim(),
        good: bool(v, 'm055RateGood'),
      }],
      },
      {
        id: "readDiscussionRaw_4",
        title: "۵. خواندن رشته نظرات پست (readDiscussion)",
        rpcName: "messages.readDiscussion",
        fields: [
          { key: "m055ReadDiscussionPeer", placeholder: "شناسه کانال/گروه" },
          { key: "m055ReadDiscussionMsgId", type: "number", placeholder: "پیام شروع (Msg ID)" },
          { key: "m055ReadDiscussionMaxId", type: "number", placeholder: "حداکثر شناسه خوانده‌شده" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readDiscussionRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m055ReadDiscussionPeer'] ?? '').trim(),
        msgId: Number(String(v['m055ReadDiscussionMsgId'] ?? '').trim()),
        readMaxId: Number(String(v['m055ReadDiscussionMaxId'] ?? '').trim() || String(v['m055ReadDiscussionMsgId'] ?? '').trim()),
      }],
      },
      {
        id: "readEncryptedHistoryRaw_5",
        title: "۶. خواندن تاریخچه چت امن (readEncryptedHistory)",
        rpcName: "messages.readEncryptedHistory",
        fields: [
          { key: "m055ReadEncryptedChatId", type: "number", placeholder: "Secret Chat ID" },
          { key: "m055ReadEncryptedDate", type: "number", placeholder: "تاریخ حداکثر (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readEncryptedHistoryRaw",
        buildArgs: (v, s) => [{
        peer: Number(String(v['m055ReadEncryptedChatId'] ?? '').trim()),
        maxDate: String(v['m055ReadEncryptedDate'] ?? '').trim() ? Number(String(v['m055ReadEncryptedDate'] ?? '').trim()) : Math.floor(Date.now() / 1000),
      }],
      },
    ],
  },
]
