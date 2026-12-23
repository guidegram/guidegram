import { MicrophaseSuiteSpec } from '../types'
import { bool } from '../specHelpers'

export const MESSAGES_SPECS_PART_8: MicrophaseSuiteSpec[] = [
  {
    id: "m056",
    phase: "Phase 056 • Layer 232",
    title: "میکروفاز ۰۵۶: علامت‌گذاری خوانده‌شدن تاریخچه، منشن‌ها، محتوا و واکنش‌ها (Messages Suite Part 24)",
    subtitle: "ثبت خوانده‌شدن استیکرهای ویژه، تاریخچه پیام‌ها، منشن‌ها، محتوای رسانه، آرای نظرسنجی، اموجی‌های واکنش و تاریخچه ذخیره‌شده مونوفروم: readFeaturedStickers, readHistory, readMentions, readMessageContents, readPollVotes, readReactions, readSavedHistory",
    accent: "rose",
    operations: [
      {
        id: "readFeaturedStickersRaw_0",
        title: "۱. خواندن استیکرهای ویژه (readFeaturedStickers)",
        rpcName: "messages.readFeaturedStickers",
        fields: [
          { key: "m056StickerSetIds", placeholder: "شناسه استیکرست‌ها (جداشده با کاما)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readFeaturedStickersRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m056StickerSetIds'] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      return [ids]
    },
      },
      {
        id: "readHistoryRaw_1",
        title: "۲. خواندن تاریخچه گفتگو (readHistory)",
        rpcName: "messages.readHistory",
        fields: [
          { key: "m056ReadHistoryPeer", placeholder: "شناسه گفتگو / کاربر" },
          { key: "m056ReadHistoryMaxId", type: "number", placeholder: "Max ID (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readHistoryRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m056ReadHistoryPeer'] ?? '').trim(),
        maxId: String(v['m056ReadHistoryMaxId'] ?? '').trim() ? Number(String(v['m056ReadHistoryMaxId'] ?? '').trim()) : 0,
      }],
      },
      {
        id: "readMentionsRaw_2",
        title: "۳. خواندن منشن‌های گفتگو (readMentions)",
        rpcName: "messages.readMentions",
        fields: [
          { key: "m056ReadMentionsPeer", placeholder: "شناسه گفتگو" },
          { key: "m056ReadMentionsTopMsgId", type: "number", placeholder: "تاپیک فروم (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readMentionsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m056ReadMentionsPeer'] ?? '').trim(),
        topMsgId: String(v['m056ReadMentionsTopMsgId'] ?? '').trim() ? Number(String(v['m056ReadMentionsTopMsgId'] ?? '').trim()) : undefined,
      }],
      },
      {
        id: "readMessageContentsRaw_3",
        title: "۴. خواندن محتوای پیام‌ها/ویس (readMessageContents)",
        rpcName: "messages.readMessageContents",
        fields: [
          { key: "m056ReadContentsMsgIds", placeholder: "شناسه پیام‌ها (Msg IDs با کاما)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readMessageContentsRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m056ReadContentsMsgIds'] ?? '').split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
      return [ids]
    },
      },
      {
        id: "readPollVotesRaw_4",
        title: "۵. خواندن آرای نظرسنجی (readPollVotes)",
        rpcName: "messages.readPollVotes",
        fields: [
          { key: "m056ReadPollVotesPeer", placeholder: "شناسه گفتگو" },
          { key: "m056ReadPollVotesTopMsgId", type: "number", placeholder: "تاپیک فروم (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readPollVotesRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m056ReadPollVotesPeer'] ?? '').trim(),
        topMsgId: String(v['m056ReadPollVotesTopMsgId'] ?? '').trim() ? Number(String(v['m056ReadPollVotesTopMsgId'] ?? '').trim()) : undefined,
      }],
      },
      {
        id: "readReactionsRaw_5",
        title: "۶. خواندن واکنش‌ها و اموجی‌ها (readReactions)",
        rpcName: "messages.readReactions",
        fields: [
          { key: "m056ReadReactionsPeer", placeholder: "شناسه گفتگو" },
          { key: "m056ReadReactionsTopMsgId", type: "number", placeholder: "تاپیک فروم (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readReactionsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m056ReadReactionsPeer'] ?? '').trim(),
        topMsgId: String(v['m056ReadReactionsTopMsgId'] ?? '').trim() ? Number(String(v['m056ReadReactionsTopMsgId'] ?? '').trim()) : undefined,
      }],
      },
      {
        id: "readSavedHistoryRaw_6",
        title: "۷. خواندن تاریخچه تاپیک ذخیره‌شده مونوفروم (readSavedHistory)",
        rpcName: "messages.readSavedHistory",
        fields: [
          { key: "m056ReadSavedParentPeer", placeholder: "گروه مونوفروم (Parent Peer)" },
          { key: "m056ReadSavedTopicPeer", placeholder: "تاپیک گفتگو (Topic Peer)" },
          { key: "m056ReadSavedMaxId", type: "number", placeholder: "Max ID (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "readSavedHistoryRaw",
        buildArgs: (v, s) => [{
        parentPeerId: String(v['m056ReadSavedParentPeer'] ?? '').trim(),
        peerId: String(v['m056ReadSavedTopicPeer'] ?? '').trim(),
        maxId: String(v['m056ReadSavedMaxId'] ?? '').trim() ? Number(String(v['m056ReadSavedMaxId'] ?? '').trim()) : 0,
      }],
      },
    ],
  },
  {
    id: "m057",
    phase: "Phase 057 • Layer 232",
    title: "میکروفاز ۰۵۷: مرتب‌سازی گفتگوها، تاپیک‌ها، پاسخ‌های سریع و استیکرها (Messages Suite Part 25)",
    subtitle: "تصدیق دریافت پیام‌ها/صف qts و مرتب‌سازی گفتگوهای پین‌شده، تاپیک‌های فروم، پیام‌های ذخیره‌شده، میانبرهای بیزینس و بسته‌های استیکر: receivedMessages, receivedQueue, reorderPinnedDialogs, reorderPinnedForumTopics, reorderPinnedSavedDialogs, reorderQuickReplies, reorderStickerSets",
    accent: "emerald",
    operations: [
      {
        id: "receivedMessagesRaw_0",
        title: "۱. اعلام دریافت پیام‌ها (receivedMessages)",
        rpcName: "messages.receivedMessages",
        fields: [
          { key: "m057ReceivedMaxId", type: "number", placeholder: "Max Message ID" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "receivedMessagesRaw",
        buildArgs: (v, s) => [String(v['m057ReceivedMaxId'] ?? '').trim() ? Number(String(v['m057ReceivedMaxId'] ?? '').trim()) : 0],
      },
      {
        id: "receivedQueueRaw_1",
        title: "۲. اعلام صف دریافت ترتیبی (receivedQueue)",
        rpcName: "messages.receivedQueue",
        fields: [
          { key: "m057ReceivedMaxQts", type: "number", placeholder: "Max QTS Value" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "receivedQueueRaw",
        buildArgs: (v, s) => [String(v['m057ReceivedMaxQts'] ?? '').trim() ? Number(String(v['m057ReceivedMaxQts'] ?? '').trim()) : 0],
      },
      {
        id: "reorderPinnedDialogsRaw_2",
        title: "۳. ترتیب چت‌های پین‌شده (reorderPinnedDialogs)",
        rpcName: "messages.reorderPinnedDialogs",
        fields: [
          { key: "m057ReorderPinnedForce", type: "checkbox", defaultValue: false },
          { key: "m057ReorderPinnedFolderId", type: "number", placeholder: "Folder ID", defaultValue: "0" },
          { key: "m057ReorderPinnedPeers", placeholder: "شناسه چت‌ها به ترتیب (با کاما)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reorderPinnedDialogsRaw",
        buildArgs: (v, s) => {
      const peers = String(v['m057ReorderPinnedPeers'] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      return [{
        force: bool(v, 'm057ReorderPinnedForce'),
        folderId: Number(String(v['m057ReorderPinnedFolderId'] ?? '') || 0),
        order: peers,
      }]
    },
      },
      {
        id: "reorderPinnedForumTopicsRaw_3",
        title: "۴. ترتیب تاپیک‌های پین‌شده فروم (reorderPinnedForumTopics)",
        rpcName: "messages.reorderPinnedForumTopics",
        fields: [
          { key: "m057ReorderTopicsForce", type: "checkbox", defaultValue: false },
          { key: "m057ReorderTopicsPeer", placeholder: "شناسه فروم / سوپرگروه" },
          { key: "m057ReorderTopicsOrder", placeholder: "Topic IDs به ترتیب (با کاما)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reorderPinnedForumTopicsRaw",
        buildArgs: (v, s) => {
      const topicIds = String(v['m057ReorderTopicsOrder'] ?? '').split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
      return [{
        peerId: String(v['m057ReorderTopicsPeer'] ?? '').trim(),
        force: bool(v, 'm057ReorderTopicsForce'),
        order: topicIds,
      }]
    },
      },
      {
        id: "reorderPinnedSavedDialogsRaw_4",
        title: "۵. ترتیب تاپیک‌های پیام ذخیره‌شده (reorderPinnedSavedDialogs)",
        rpcName: "messages.reorderPinnedSavedDialogs",
        fields: [
          { key: "m057ReorderSavedForce", type: "checkbox", defaultValue: false },
          { key: "m057ReorderSavedPeers", placeholder: "شناسه تاپیک‌ها به ترتیب (با کاما)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reorderPinnedSavedDialogsRaw",
        buildArgs: (v, s) => {
      const peers = String(v['m057ReorderSavedPeers'] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      return [{
        force: bool(v, 'm057ReorderSavedForce'),
        order: peers,
      }]
    },
      },
      {
        id: "reorderQuickRepliesRaw_5",
        title: "۶. ترتیب پاسخ‌های سریع بیزینس (reorderQuickReplies)",
        rpcName: "messages.reorderQuickReplies",
        fields: [
          { key: "m057ReorderQuickOrder", placeholder: "Shortcut IDs به ترتیب (با کاما)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reorderQuickRepliesRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m057ReorderQuickOrder'] ?? '').split(',').map((s) => Number(s.trim())).filter((n) => !isNaN(n))
      return [ids]
    },
      },
      {
        id: "reorderStickerSetsRaw_6",
        title: "۷. ترتیب بسته‌های استیکر و اموجی (reorderStickerSets)",
        rpcName: "messages.reorderStickerSets",
        fields: [
          { key: "m057ReorderStickersMasks", type: "checkbox", defaultValue: false },
          { key: "m057ReorderStickersEmojis", type: "checkbox", defaultValue: false },
          { key: "m057ReorderStickerOrder", placeholder: "شناسه بسته‌ها (StickerSet IDs به ترتیب، جداشده با کاما)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "reorderStickerSetsRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m057ReorderStickerOrder'] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      return [{
        masks: bool(v, 'm057ReorderStickersMasks'),
        emojis: bool(v, 'm057ReorderStickersEmojis'),
        order: ids,
      }]
    },
      },
    ],
  },
]
