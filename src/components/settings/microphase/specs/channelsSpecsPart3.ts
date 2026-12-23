import { MicrophaseSuiteSpec } from '../types'

export const CHANNELS_SPECS_PART_3: MicrophaseSuiteSpec[] = [
  {
    id: "m082",
    phase: "Phase 082 • Layer 232",
    title: "میکروفاز ۰۸۲: کانال‌های غیرفعال، نویسنده پیام، اعضا و ارسال به عنوان هویت (Channels Part 4)",
    subtitle: "مدیریت کانال‌های غیرفعال و ترک‌شده، شناسایی نویسنده پیام، استعلام اعضا و نقش‌ها، و دریافت هویت‌های مجاز ارسال:",
    accent: "cyan",
    sharedFields: [
      { key: "m082ChannelId", label: "شناسه کانال هدف:", placeholder: "شناسه یا یوزرنیم کانال (مثلاً 123456789 یا @mychannel)..." },
    ],
    operations: [
      {
        id: "channelsGetInactiveChannelsRaw_0",
        title: "۱. کانال‌های غیرفعال (getInactiveChannels)",
        rpcName: "channels.getInactiveChannels",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsGetInactiveChannelsRaw",
        buildArgs: (v, s) => [],
      },
      {
        id: "channelsGetLeftChannelsRaw_1",
        title: "۲. کانال‌های ترک‌شده (getLeftChannels)",
        rpcName: "channels.getLeftChannels",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsGetLeftChannelsRaw",
        buildArgs: (v, s) => [{ offset: 0 }],
      },
      {
        id: "channelsGetMessageAuthorRaw_2",
        title: "۳. نویسنده پیام (getMessageAuthor)",
        rpcName: "channels.getMessageAuthor",
        fields: [
          { key: "m082MsgId", type: "number", placeholder: "شماره پیام (Message ID)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsGetMessageAuthorRaw",
        buildArgs: (v, s) => {
      const msgIdNum = parseInt(String(v['m082MsgId'] ?? '').trim(), 10)
      return [{
        channelId: String(s['m082ChannelId'] ?? '').trim(),
        id: msgIdNum,
      }]
    },
      },
      {
        id: "channelsGetParticipantRaw_3",
        title: "۴. استعلام نقش عضو (getParticipant)",
        rpcName: "channels.getParticipant",
        fields: [
          { key: "m082ParticipantId", placeholder: "شناسه یا یوزرنیم کاربر..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsGetParticipantRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m082ChannelId'] ?? '').trim(),
        participantId: String(v['m082ParticipantId'] ?? '').trim(),
      }],
      },
      {
        id: "channelsGetParticipantsRaw_4",
        title: "۵. فهرست اعضای کانال (getParticipants)",
        rpcName: "channels.getParticipants",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsGetParticipantsRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m082ChannelId'] ?? '').trim(),
        filterName: 'recent',
        limit: 30,
      }],
      },
      {
        id: "channelsGetSendAsRaw_5",
        title: "۶. هویت‌های مجاز ارسال (getSendAs)",
        rpcName: "channels.getSendAs",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsGetSendAsRaw",
        buildArgs: (v, s) => [{
        peerId: String(s['m082ChannelId'] ?? '').trim(),
      }],
      },
    ],
  },
  {
    id: "m083",
    phase: "Phase 083 • Layer 232",
    title: "میکروفاز ۰۸۳: عضویت، خروج، دعوت، خواندن تاریخچه و گزارش آنتی‌اسپم (Channels Part 5)",
    subtitle: "عملیات عضویت/ترک کانال و گروه، دعوت اعضا، خواندن تاریخچه و محتوا، چیدمان یوزرنیم‌ها و گزارش خطای فیلتر آنتی‌اسپم:",
    accent: "cyan",
    sharedFields: [
      { key: "m083ChannelId", label: "شناسه کانال هدف:", placeholder: "شناسه یا یوزرنیم کانال (مثلاً 123456789 یا @mychannel)..." },
    ],
    operations: [
      {
        id: "channelsJoinChannelRaw_0",
        title: "۱. عضویت / خروج از کانال",
        rpcName: "channels.joinChannel",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsJoinChannelRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m083ChannelId'] ?? '').trim(),
      }],
      },
      {
        id: "channelsLeaveChannelRaw_1",
        title: "channelsLeaveChannelRaw",
        rpcName: "d.trim",
        fields: [],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsLeaveChannelRaw",
        buildArgs: (v, s) => [{
        channelId: String(s['m083ChannelId'] ?? '').trim(),
      }],
      },
      {
        id: "channelsInviteToChannelRaw_2",
        title: "۲. دعوت به کانال (inviteToChannel)",
        rpcName: "channels.inviteToChannel",
        fields: [
          { key: "m083UserIds", placeholder: "شناسه‌ها با کاما (مثلاً user1, @user2)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsInviteToChannelRaw",
        buildArgs: (v, s) => {
      const userIds = String(v['m083UserIds'] ?? '').split(',').map((s) => s.trim()).filter(Boolean)
      return [{
        channelId: String(s['m083ChannelId'] ?? '').trim(),
        userIds,
      }]
    },
      },
      {
        id: "channelsReadHistoryRaw_3",
        title: "۳. خواندن تاریخچه (readHistory)",
        rpcName: "channels.readHistory",
        fields: [
          { key: "m083MaxId", type: "number", placeholder: "شناسه آخرین پیام خوانده‌شده (maxId)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsReadHistoryRaw",
        buildArgs: (v, s) => {
      const maxId = parseInt(String(v['m083MaxId'] ?? '').trim(), 10)
      return [{
        channelId: String(s['m083ChannelId'] ?? '').trim(),
        maxId,
      }]
    },
      },
      {
        id: "channelsReadMessageContentsRaw_4",
        title: "۴. خواندن محتوای پیام (readMessageContents)",
        rpcName: "channels.readMessageContents",
        fields: [
          { key: "m083MsgIds", placeholder: "شناسه‌های پیام با کاما (مثلاً 101, 102)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsReadMessageContentsRaw",
        buildArgs: (v, s) => {
      const ids = String(v['m083MsgIds'] ?? '').split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => !isNaN(n))
      return [{
        channelId: String(s['m083ChannelId'] ?? '').trim(),
        id: ids,
      }]
    },
      },
      {
        id: "channelsReorderUsernamesRaw_5",
        title: "۵. چیدمان یوزرنیم‌ها (reorderUsernames)",
        rpcName: "channels.reorderUsernames",
        fields: [
          { key: "m083UsernamesOrder", placeholder: "یوزرنیم‌ها با کاما (مثلاً name1, name2)..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsReorderUsernamesRaw",
        buildArgs: (v, s) => {
      const order = String(v['m083UsernamesOrder'] ?? '').split(',').map((s) => s.trim().replace(/^@/, '')).filter(Boolean)
      return [{
        channelId: String(s['m083ChannelId'] ?? '').trim(),
        order,
      }]
    },
      },
      {
        id: "channelsReportAntiSpamFalsePositiveRaw_6",
        title: "۶. گزارش خطای آنتی‌اسپم (AntiSpam False Positive)",
        rpcName: "channels.reportAntiSpamFalsePositive",
        fields: [
          { key: "m083AntiSpamMsgId", type: "number", placeholder: "شناسه پیامی که اشتباه اسپم شد..." },
        ],
        buttonLabel: "اجرا",
        variant: "primary",
        ipcMethod: "channelsReportAntiSpamFalsePositiveRaw",
        buildArgs: (v, s) => {
      const msgId = parseInt(String(v['m083AntiSpamMsgId'] ?? '').trim(), 10)
      return [{
        channelId: String(s['m083ChannelId'] ?? '').trim(),
        msgId,
      }]
    },
      },
    ],
  },
]
