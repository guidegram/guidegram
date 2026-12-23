import { Logger } from '../logger'
import { isPeerMatch } from '../helpers/peerHelpers'
import { ChatAdminRightsPayload, ChatDetails, ChatRestrictionsPayload } from '../types'
import { ManagerContext } from './managerContext'
import { fetchChannelChatDetails, fetchGroupChatDetails, fetchUserChatDetails } from './chatDetailsHelpers'

export const chatAdminMethods = {
  async getChatDetails(accountId: string, chatId: string): Promise<ChatDetails> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const inputPeer = await this.resolveInputPeer(accountId, chatId)

    let details: ChatDetails = {
      id: chatId,
      title: 'Chat',
      isChannel: false,
      isGroup: false,
      isUser: false,
      isBot: false,
    }

    try {
      if (inputPeer._ === 'inputPeerUser') {
        details = await fetchUserChatDetails(this, accountId, chatId, holder, inputPeer)
      } else if (inputPeer._ === 'inputPeerChannel') {
        details = await fetchChannelChatDetails(this, accountId, chatId, holder, inputPeer)
      } else if (inputPeer._ === 'inputPeerChat') {
        details = await fetchGroupChatDetails(this, chatId, holder, inputPeer)
      }

      try {
        const pinnedRes = await this.getPinnedMessages(accountId, chatId, 50)
        if (pinnedRes?.messages && pinnedRes.messages.length > 0) {
          details.pinnedMessages = pinnedRes.messages.map((pm: any) => ({
            id: pm.id,
            text: pm.text,
            date: pm.timestamp,
            senderName: pm.senderName,
          }))
          details.pinnedMessage = details.pinnedMessages[0]
        } else {
          details.pinnedMessages = []
          details.pinnedMessage = undefined
        }
      } catch (pinErr: any) {
        Logger.warn(`[AccountManager] Failed to fetch pinned messages in getChatDetails for ${chatId}:`, pinErr?.message || pinErr)
        details.pinnedMessages = []
        details.pinnedMessage = undefined
      }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getChatDetails warning for ${chatId}:`, err?.message || err)
    }

    if ((!details.title || details.title === 'Chat') && this.activityTrackerService) {
      const snap = this.activityTrackerService.getUserSnapshot(accountId, chatId)
      if (snap) {
        details.title = snap.name || details.title
        details.username = snap.username || details.username
        details.phone = snap.phone || details.phone
        details.about = snap.bio || details.about
        details.avatarUrl = snap.avatarUrl || details.avatarUrl
        details.personalChannelId = snap.personalChannelId || details.personalChannelId
        details.personalChannelTitle = snap.personalChannelTitle || details.personalChannelTitle
        details.isUser = true
      }
    }

    return details
  },

  mapChatAdminRights(raw: any): ChatAdminRightsPayload | undefined {
    if (!raw) return undefined
    return {
      changeInfo: !!raw.changeInfo,
      postMessages: !!raw.postMessages,
      editMessages: !!raw.editMessages,
      deleteMessages: !!raw.deleteMessages,
      banUsers: !!raw.banUsers,
      inviteUsers: !!raw.inviteUsers,
      pinMessages: !!raw.pinMessages,
      addAdmins: !!raw.addAdmins,
      anonymous: !!raw.anonymous,
      manageCall: !!raw.manageCall,
      other: !!raw.other,
      manageTopics: !!raw.manageTopics,
      postStories: !!raw.postStories,
      editStories: !!raw.editStories,
      deleteStories: !!raw.deleteStories,
      manageDirectMessages: !!raw.manageDirectMessages,
      manageRanks: !!raw.manageRanks,
      manageLinkedPeers: !!raw.manageLinkedPeers,
      manageWelcomeMessages: !!raw.manageWelcomeMessages,
    }
  },

  mapChatRestrictions(raw: any): ChatRestrictionsPayload | undefined {
    if (!raw) return undefined
    const untilDate = Number(raw.untilDate || 0)
    return {
      viewMessages: !!raw.viewMessages,
      sendMessages: !!raw.sendMessages,
      sendMedia: !!raw.sendMedia,
      sendStickers: !!raw.sendStickers,
      sendGifs: !!raw.sendGifs,
      sendGames: !!raw.sendGames,
      sendInline: !!raw.sendInline,
      embedLinks: !!raw.embedLinks,
      sendPolls: !!raw.sendPolls,
      changeInfo: !!raw.changeInfo,
      inviteUsers: !!raw.inviteUsers,
      pinMessages: !!raw.pinMessages,
      manageTopics: !!raw.manageTopics,
      sendPhotos: !!raw.sendPhotos,
      sendVideos: !!raw.sendVideos,
      sendRoundvideos: !!raw.sendRoundvideos,
      sendAudios: !!raw.sendAudios,
      sendVoices: !!raw.sendVoices,
      sendDocs: !!raw.sendDocs,
      sendPlain: !!raw.sendPlain,
      editRank: !!raw.editRank,
      sendReactions: !!raw.sendReactions,
      manageLinkedPeers: !!raw.manageLinkedPeers,
      untilDate: untilDate > 0 ? untilDate : undefined,
    }
  },

  async toggleChatNotifications(accountId: string, chatId: string, mute: boolean): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'account.updateNotifySettings',
        peer: { _: 'inputNotifyPeer', peer: inputPeer },
        settings: {
          _: 'inputPeerNotifySettings',
          muteUntil: mute ? 2147483647 : 0,
          silent: mute ? true : false,
        },
      })
      this.setPeerNotify(accountId, chatId, mute, true)

      try {
        const cached = this.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          const next = cached.map((d) => (d.id === chatId || isPeerMatch(d.id, chatId)) ? { ...d, isMuted: mute } : d)
          this.store.saveDialogsCache(accountId, next)
        }
      } catch (_) {}

      this.onEventCallback?.('telegram:dialog-mute-updated', { accountId, chatId, isMuted: mute })
      return true
    } catch (err) {
      Logger.error('[AccountManager] toggleChatNotifications error:', err)
      return false
    }
  },

  async toggleDialogPin(accountId: string, chatId: string, pinned: boolean): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'messages.toggleDialogPin',
        pinned,
        peer: { _: 'inputDialogPeer', peer: inputPeer },
      })
      const cleanPeerId = chatId.replace(/^-100/, '').replace(/^-/, '')
      try {
        const cached = this.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          const next = cached.map((d) => (d.id === chatId || d.id.replace(/^-100/, '').replace(/^-/, '') === cleanPeerId) ? { ...d, isPinned: pinned } : d)
          this.store.saveDialogsCache(accountId, next)
        }
      } catch (_) {}
      return true
    } catch (err) {
      Logger.error('[AccountManager] toggleDialogPin error:', err)
      return false
    }
  },

  async markDialogUnread(accountId: string, chatId: string, unread: boolean): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      await holder.client.call({
        _: 'messages.markDialogUnread',
        unread,
        peer: { _: 'inputDialogPeer', peer: inputPeer },
      })
      const cleanPeerId = chatId.replace(/^-100/, '').replace(/^-/, '')
      try {
        const cached = this.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          const next = cached.map((d) => (d.id === chatId || d.id.replace(/^-100/, '').replace(/^-/, '') === cleanPeerId) ? { ...d, unreadCount: unread ? Math.max(1, d.unreadCount || 1) : 0 } : d)
          this.store.saveDialogsCache(accountId, next)
        }
      } catch (_) {}
      return true
    } catch (err) {
      Logger.error('[AccountManager] markDialogUnread error:', err)
      return false
    }
  },

  async deleteChatHistory(accountId: string, chatId: string, revoke = true): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      if (inputPeer._ === 'inputPeerChannel') {
        await holder.client.call({
          _: 'channels.deleteHistory',
          channel: { _: 'inputChannel', channelId: inputPeer.channelId, accessHash: inputPeer.accessHash },
          maxId: 2147483647,
          forEveryone: revoke,
        })
      } else {
        await holder.client.call({
          _: 'messages.deleteHistory',
          peer: inputPeer,
          maxId: 2147483647,
          revoke,
        })
      }
      return true
    } catch (err) {
      Logger.error('[AccountManager] deleteChatHistory error:', err)
      return false
    }
  },

  async leaveChat(accountId: string, chatId: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const inputPeer = await this.resolveInputPeer(accountId, chatId)
      try {
        if (inputPeer._ === 'inputPeerChannel') {
          await holder.client.call({
            _: 'channels.leaveChannel',
            channel: { _: 'inputChannel', channelId: inputPeer.channelId, accessHash: inputPeer.accessHash },
          })
        } else if (inputPeer._ === 'inputPeerChat') {
          await holder.client.call({
            _: 'messages.deleteChatUser',
            chatId: inputPeer.chatId,
            userId: { _: 'inputUserSelf' },
          })
        } else {
          await this.deleteChatHistory(accountId, chatId, true)
        }
      } catch (leaveErr: any) {
        const msg = String(leaveErr?.message || leaveErr?.text || leaveErr || '')
        const isAlreadyLeft =
          msg.includes('USER_NOT_PARTICIPANT') ||
          msg.includes('CHANNEL_PRIVATE') ||
          msg.includes('CHAT_ID_INVALID') ||
          msg.includes('PEER_ID_INVALID')
        if (!isAlreadyLeft) throw leaveErr
      }
      const cleanPeerId = chatId.replace(/^-100/, '').replace(/^-/, '')
      try {
        const cached = this.store.loadDialogsCache(accountId)
        if (cached && cached.length > 0) {
          const next = cached.filter((d) => d.id !== chatId && d.id.replace(/^-100/, '').replace(/^-/, '') !== cleanPeerId)
          this.store.saveDialogsCache(accountId, next)
        }
      } catch (_) {}
      try {
        this.store.removeAuditChat(accountId, chatId)
      } catch (_) {}
      return true
    } catch (err) {
      Logger.error('[AccountManager] leaveChat error:', err)
      return false
    }
  },
} satisfies ThisType<ManagerContext>
