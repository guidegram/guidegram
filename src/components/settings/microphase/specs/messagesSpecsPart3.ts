import { MicrophaseSuiteSpec } from '../types'

export const MESSAGES_SPECS_PART_3: MicrophaseSuiteSpec[] = [
  {
    id: "m046",
    phase: "Phase 046 • Layer 232",
    title: "انجمن‌ها، پروفایل کامل چت، تاریخچه و بازی‌ها (Layer 232)",
    subtitle: "مدیریت تاپیک‌های انجمن، استعلام پروفایل کامل چت، رکوردهای برتر بازی و تاریخچه پیام‌ها",
    accent: "emerald",
    operations: [
      {
        id: "getFeaturedStickers_0",
        title: "۱. استیکرهای ویژه رسمی (getFeaturedStickers)",
        rpcName: "messages.getFeaturedStickers",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getFeaturedStickers",
        buildArgs: (v, s) => [0],
      },
      {
        id: "getForumTopicsRaw_1",
        title: "۲. تاپیک‌های انجمن (getForumTopics)",
        rpcName: "messages.getForumTopics",
        fields: [
          { key: "m046ForumTopicsPeer", placeholder: "شناسه سوپرگروه (Peer ID)" },
          { key: "m046ForumTopicsQ", placeholder: "جستجوی موضوعی (اختیاری)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getForumTopicsRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m046ForumTopicsPeer'] ?? '').trim(),
        q: String(v['m046ForumTopicsQ'] ?? '').trim() || undefined,
        limit: 50,
      }],
      },
      {
        id: "getForumTopicsByID_2",
        title: "۳. تاپیک با شناسه اختصاصی (getForumTopicsByID)",
        rpcName: "messages.getForumTopicsByID",
        fields: [
          { key: "m046ForumTopicsByIdPeer", placeholder: "شناسه سوپرگروه" },
          { key: "m046ForumTopicsByIdTopic", placeholder: "شناسه تاپیک" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getForumTopicsByID",
        buildArgs: (v, s) => {
      const topicIdNum = parseInt(String(v['m046ForumTopicsByIdTopic'] ?? '').trim(), 10)
      return [String(v['m046ForumTopicsByIdPeer'] ?? '').trim(), isNaN(topicIdNum) ? [] : [topicIdNum]]
    },
      },
      {
        id: "getFullChat_3",
        title: "۴. اطلاعات کامل چت (getFullChat)",
        rpcName: "messages.getFullChat",
        fields: [
          { key: "m046FullChatId", placeholder: "شناسه عددی چت (Chat ID)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getFullChat",
        buildArgs: (v, s) => {
      const chatIdNum = parseInt(String(v['m046FullChatId'] ?? '').trim(), 10)
      return [chatIdNum]
    },
      },
      {
        id: "getFutureChatCreatorAfterLeave_4",
        title: "۵. مالک بعدی پس از خروج (getFutureChatCreatorAfterLeave)",
        rpcName: "messages.getFutureChatCreatorAfterLeave",
        fields: [
          { key: "m046FutureCreatorPeer", placeholder: "شناسه گروه یا کانال" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getFutureChatCreatorAfterLeave",
        buildArgs: (v, s) => [String(v['m046FutureCreatorPeer'] ?? '').trim()],
      },
      {
        id: "getGameHighScoresRaw_5",
        title: "۶. رکوردهای برتر بازی (getGameHighScores)",
        rpcName: "messages.getGameHighScores",
        fields: [
          { key: "m046GameScoresPeer", placeholder: "شناسه گفتگو" },
          { key: "m046GameScoresMsgId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getGameHighScoresRaw",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m046GameScoresMsgId'] ?? '').trim(), 10)
      return [String(v['m046GameScoresPeer'] ?? '').trim(), msgIdNum]
    },
      },
      {
        id: "getHistoryRaw_6",
        title: "۷. تاریخچه پیام‌های گفتگو (getHistory)",
        rpcName: "messages.getHistory",
        fields: [
          { key: "m046HistoryPeer", placeholder: "شناسه گفتگو (Peer ID)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getHistoryRaw",
        buildArgs: (v, s) => [{
        peerId: String(v['m046HistoryPeer'] ?? '').trim(),
        limit: 20,
      }],
      },
    ],
  },
  {
    id: "m047",
    phase: "Phase 047 • Layer 232",
    title: "ربات‌های اینلاین، استیکرهای ماسک و وضعیت پیام‌ها (Layer 232)",
    subtitle: "مدیریت نتایج اینلاین، استیکرهای ماسک، لیست ری‌اکشن‌ها، خوانندگان پیام و بازی‌های اینلاین",
    accent: "emerald",
    operations: [
      {
        id: "getInlineBotResultsRaw_0",
        title: "۱. نتایج اینلاین ربات (getInlineBotResults)",
        rpcName: "messages.getInlineBotResults",
        fields: [
          { key: "m047InlineBotId", placeholder: "یوزرنیم یا شناسه ربات (@gif)" },
          { key: "m047InlineBotQuery", placeholder: "عبارت جستجو" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getInlineBotResultsRaw",
        buildArgs: (v, s) => [{
        botId: String(v['m047InlineBotId'] ?? '').trim(),
        query: String(v['m047InlineBotQuery'] ?? '').trim(),
        offset: '',
      }],
      },
      {
        id: "getInlineGameHighScores_1",
        title: "۲. رکوردهای برتر بازی اینلاین (getInlineGameHighScores)",
        rpcName: "messages.getInlineGameHighScores",
        fields: [
          { key: "m047InlineGameMsgId", placeholder: "شناسه پیام اینلاین" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getInlineGameHighScores",
        buildArgs: (v, s) => [{ _: 'inputBotInlineMessageID', id: String(v['m047InlineGameMsgId'] ?? '').trim() }],
      },
      {
        id: "getMaskStickers_2",
        title: "۳. استیکرهای ماسک (getMaskStickers)",
        rpcName: "messages.getMaskStickers",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getMaskStickers",
        buildArgs: (v, s) => [0],
      },
      {
        id: "getMessageEditData_3",
        title: "۴. متادیتای ویرایش پیام (getMessageEditData)",
        rpcName: "messages.getMessageEditData",
        fields: [
          { key: "m047EditDataPeer", placeholder: "شناسه گفتگو" },
          { key: "m047EditDataMsgId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getMessageEditData",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m047EditDataMsgId'] ?? '').trim(), 10)
      return [String(v['m047EditDataPeer'] ?? '').trim(), msgIdNum]
    },
      },
      {
        id: "getMessageReactionsListRaw_4",
        title: "۵. لیست ری‌اکشن‌های پیام (getMessageReactionsList)",
        rpcName: "messages.getMessageReactionsList",
        fields: [
          { key: "m047ReactionsPeer", placeholder: "شناسه گفتگو" },
          { key: "m047ReactionsMsgId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getMessageReactionsListRaw",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m047ReactionsMsgId'] ?? '').trim(), 10)
      return [{
        peerId: String(v['m047ReactionsPeer'] ?? '').trim(),
        id: msgIdNum,
        limit: 50,
      }]
    },
      },
      {
        id: "getMessageReadParticipants_5",
        title: "۶. خوانندگان پیام در گروه (getMessageReadParticipants)",
        rpcName: "messages.getMessageReadParticipants",
        fields: [
          { key: "m047ReadParticipantsPeer", placeholder: "شناسه گروه" },
          { key: "m047ReadParticipantsMsgId", placeholder: "شناسه پیام" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getMessageReadParticipants",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m047ReadParticipantsMsgId'] ?? '').trim(), 10)
      return [String(v['m047ReadParticipantsPeer'] ?? '').trim(), msgIdNum]
    },
      },
      {
        id: "getMessagesRaw_6",
        title: "۷. استعلام پیام‌ها با شناسه اختصاصی (getMessages)",
        rpcName: "messages.getMessages",
        fields: [
          { key: "m047MessagesMsgId", placeholder: "شناسه‌های پیام (جداشده با کاما: مثلاً 100, 101, 102)" },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "getMessagesRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m047MessagesMsgId'] ?? '').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
      return [ids]
    },
      },
    ],
  },
]
