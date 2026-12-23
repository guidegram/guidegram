import { ClientHolder, extractUserStatus, formatEntityName } from '../helpers/peerHelpers'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { ChatDetails, UserStatusInfo } from '../types'
import { ManagerContext } from './managerContext'

export { fetchChannelChatDetails, fetchGroupChatDetails } from './chatChannelDetailsHelper'

export async function fetchUserChatDetails(
  ctx: ManagerContext,
  accountId: string,
  chatId: string,
  holder: ClientHolder,
  inputPeer: any
): Promise<ChatDetails> {
  const res: any = await holder.client!.call({
    _: 'users.getFullUser',
    id: { _: 'inputUser', userId: inputPeer.userId, accessHash: inputPeer.accessHash },
  })
  const u = res.users?.[0]
  let botInfo: any = undefined
  if (res.fullUser?.botInfo || u?.bot) {
    const bi = res.fullUser?.botInfo || {}
    let menuBtn: any = undefined
    const rawMb = bi.menuButton || bi.menu_button || res.fullUser?.botMenuButton
    if (rawMb) {
      if (rawMb._ === 'botMenuButton' && rawMb.text) {
        menuBtn = { type: 'web_app', text: rawMb.text, url: rawMb.url }
      } else if (rawMb._ === 'botMenuButtonCommands') {
        menuBtn = { type: 'commands', text: 'Commands' }
      } else {
        menuBtn = { type: 'default' }
      }
    } else if (u?.bot) {
      menuBtn = await ctx.getBotMenuButton(accountId, chatId).catch(() => ({ type: 'default' }))
    }

    let descPhotoUrl: string | undefined = undefined
    const rawPhoto = bi.descriptionPhoto || bi.description_photo
    if (rawPhoto) {
      const thumb = extractStrippedThumb(rawPhoto)
      if (thumb) descPhotoUrl = thumb
    }

    let descDocUrl: string | undefined = undefined
    const rawDoc = bi.descriptionDocument || bi.description_document
    if (rawDoc) {
      const thumb = extractStrippedThumb(rawDoc)
      if (thumb) descDocUrl = thumb
    }

    botInfo = {
      userId: chatId,
      description: bi.description || res.fullUser?.about,
      descriptionPhoto: descPhotoUrl ? { url: descPhotoUrl } : undefined,
      descriptionDocument: descDocUrl ? { url: descDocUrl } : undefined,
      commands: bi.commands?.map((cmd: any) => ({ command: cmd.command, description: cmd.description })) || [],
      menuButton: menuBtn,
    }
  }
  let stargiftsCount: number | undefined = undefined
  let birthday: string | undefined = undefined
  let personalChannelId: string | undefined = undefined
  let personalChannelTitle: string | undefined = undefined

  if (res.fullUser) {
    const fu = res.fullUser
    if (fu.stargiftsCount != null) stargiftsCount = Number(fu.stargiftsCount)
    if (fu.birthday) {
      const b = fu.birthday
      birthday = b.year ? `${b.day}/${b.month}/${b.year}` : `${b.day}/${b.month}`
    }
    if (fu.personalChannelId) {
      personalChannelId = `-100${fu.personalChannelId}`
      if (res.chats && Array.isArray(res.chats)) {
        const ch = res.chats.find((c: any) => c.id?.toString() === fu.personalChannelId?.toString())
        if (ch) personalChannelTitle = ch.title
      }
    }
  }

  let userStatus: UserStatusInfo | undefined = undefined
  if (u) {
    userStatus = extractUserStatus(u.status, Boolean(u.bot))
  }

  const details: ChatDetails = {
    id: chatId,
    title: formatEntityName(u),
    firstName: u?.firstName,
    lastName: u?.lastName,
    username: u?.username,
    phone: u?.phone,
    about: res.fullUser?.about,
    isUser: true,
    isGroup: false,
    isChannel: false,
    isBot: !!u?.bot,
    isBlocked: !!res.fullUser?.blocked,
    verified: !!u?.verified,
    isPremium: !!u?.premium,
    customEmojiStatusId: u?.emojiStatus?.documentId?.toString(),
    botInfo,
    stargiftsCount,
    birthday,
    personalChannelId,
    personalChannelTitle,
    userStatus,
  }

  if (u && chatId !== accountId && !u.self) {
    try {
      if (u.status) {
        ctx.activityTrackerService.recordUserStatus(accountId, chatId, u.status, {
          title: formatEntityName(u),
          avatarUrl: details.avatarUrl,
          username: u.username,
        })
      }
      ctx.activityTrackerService.inspectUserSnapshot(accountId, u, res.fullUser, {
        isMutual: Boolean(u.mutualContact),
        isContact: Boolean(u.contact),
      }, { avatarUrl: details.avatarUrl })
    } catch (_) {}
  }
  return details
}
