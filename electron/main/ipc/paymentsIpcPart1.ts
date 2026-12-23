import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerPaymentsIpcPart1(): void {
  registerUniqueIpcHandle('telegram:get-business-profile', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getBusinessProfile(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getBusinessProfile error:`, err)
      return { links: [] }
    }
  })

  registerUniqueIpcHandle('telegram:update-business-intro', async (_event, { accountId, intro }) => {
    try {
      return await mainContext.accountManager.updateBusinessIntro(accountId, intro)
    } catch (err: any) {
      Logger.warn(`[IPC] updateBusinessIntro error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-business-work-hours', async (_event, { accountId, workHours }) => {
    try {
      return await mainContext.accountManager.updateBusinessWorkHours(accountId, workHours)
    } catch (err: any) {
      Logger.warn(`[IPC] updateBusinessWorkHours error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-business-location', async (_event, { accountId, location }) => {
    try {
      return await mainContext.accountManager.updateBusinessLocation(accountId, location)
    } catch (err: any) {
      Logger.warn(`[IPC] updateBusinessLocation error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-business-greeting-message', async (_event, { accountId, greeting }) => {
    try {
      return await mainContext.accountManager.updateBusinessGreetingMessage(accountId, greeting)
    } catch (err: any) {
      Logger.warn(`[IPC] updateBusinessGreetingMessage error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:update-business-away-message', async (_event, { accountId, away }) => {
    try {
      return await mainContext.accountManager.updateBusinessAwayMessage(accountId, away)
    } catch (err: any) {
      Logger.warn(`[IPC] updateBusinessAwayMessage error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:create-business-chat-link', async (_event, { accountId, link }) => {
    try {
      return await mainContext.accountManager.createBusinessChatLink(accountId, link)
    } catch (err: any) {
      Logger.warn(`[IPC] createBusinessChatLink error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:delete-business-chat-link', async (_event, { accountId, slug }) => {
    try {
      return await mainContext.accountManager.deleteBusinessChatLink(accountId, slug)
    } catch (err: any) {
      Logger.warn(`[IPC] deleteBusinessChatLink error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:edit-business-chat-link', async (_event, { accountId, slug, link }) => {
    try {
      return await mainContext.accountManager.editBusinessChatLink(accountId, slug, link)
    } catch (err: any) {
      Logger.warn(`[IPC] editBusinessChatLink error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:get-star-gifts', async (_event, { accountId, userId }) => {
    try {
      return await mainContext.accountManager.getSavedStarGifts(accountId, userId)
    } catch (err: any) {
      Logger.warn(`[IPC] getStarGifts error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-star-gift-catalog', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getStarGifts(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getStarGiftCatalog error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-star-gift-media', async (_event, { accountId, documentId, rawDoc }) => {
    try {
      return await mainContext.accountManager.getStarGiftMedia(accountId, documentId, rawDoc)
    } catch (err: any) {
      Logger.warn(`[IPC] getStarGiftMedia error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-star-gift-collection-traits', async (_event, { accountId, slug, title }) => {
    try {
      return await mainContext.accountManager.getStarGiftCollectionTraits(accountId, slug, title)
    } catch (err: any) {
      Logger.warn(`[IPC] getStarGiftCollectionTraits error:`, err)
      return { models: [], backdrops: [], symbols: [] }
    }
  })

  registerUniqueIpcHandle('telegram:convert-star-gift', async (_event, { accountId, stargiftMsgId }) => {
    try {
      return await mainContext.accountManager.convertStarGift(accountId, stargiftMsgId)
    } catch (err: any) {
      Logger.warn(`[IPC] convertStarGift error:`, err)
      return { success: false, error: err?.message || String(err) }
    }
  })

  registerUniqueIpcHandle('telegram:toggle-save-star-gift', async (_event, { accountId, stargiftMsgId, unsave }) => {
    try {
      return await mainContext.accountManager.toggleSaveStarGift(accountId, stargiftMsgId, unsave)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleSaveStarGift error:`, err)
      return { success: false, error: err?.message || String(err) }
    }
  })

  registerUniqueIpcHandle('telegram:get-stars-subscriptions', async (_event, { accountId, peerId, offset }) => {
    try {
      return await mainContext.accountManager.getStarsSubscriptions(accountId, peerId, offset)
    } catch (err: any) {
      Logger.warn(`[IPC] getStarsSubscriptions error:`, err)
      return { count: 0, subscriptions: [], chats: [], users: [] }
    }
  })

  registerUniqueIpcHandle('telegram:change-stars-subscription', async (_event, { accountId, peerId, subscriptionId, canceled }) => {
    try {
      return await mainContext.accountManager.changeStarsSubscription(accountId, peerId, subscriptionId, canceled)
    } catch (err: any) {
      Logger.warn(`[IPC] changeStarsSubscription error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-giveaway-info', async (_event, { accountId, peerId, msgId }) => {
    try {
      return await mainContext.accountManager.getGiveawayInfo(accountId, peerId, msgId)
    } catch (err: any) {
      Logger.warn(`[IPC] getGiveawayInfo error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:check-can-send-gift', async (_event, { accountId, giftId }) => {
    try {
      return await mainContext.accountManager.checkCanSendGift(accountId, giftId)
    } catch (err: any) {
      Logger.warn(`[IPC] checkCanSendGift error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-paid-reaction', async (_event, { accountId, chatId, messageId, count, isPrivate }) => {
    try {
      return await mainContext.accountManager.sendPaidReaction(accountId, chatId, messageId, count, isPrivate)
    } catch (err: any) {
      Logger.warn(`[IPC] sendPaidReaction error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:toggle-paid-reaction-privacy', async (_event, { accountId, chatId, messageId, isPrivate }) => {
    try {
      return await mainContext.accountManager.togglePaidReactionPrivacy(accountId, chatId, messageId, isPrivate)
    } catch (err: any) {
      Logger.warn(`[IPC] togglePaidReactionPrivacy error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-paid-media', async (_event, { accountId, chatId, starsAmount, media, caption, payload }) => {
    try {
      return await mainContext.accountManager.sendPaidMedia(accountId, chatId, starsAmount, media, caption, payload)
    } catch (err: any) {
      Logger.warn(`[IPC] sendPaidMedia error:`, err)
      return { success: false, error: err?.message || String(err) }
    }
  })

  registerUniqueIpcHandle('telegram:get-stars-status', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getStarsStatus(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getStarsStatus error:`, err)
      return { balance: 0 }
    }
  })

  registerUniqueIpcHandle('telegram:get-stars-transactions', async (_event, { accountId, offset, limit }) => {
    try {
      return await mainContext.accountManager.getStarsTransactions(accountId, offset, limit)
    } catch (err: any) {
      Logger.warn(`[IPC] getStarsTransactions error:`, err)
      return []
    }
  })

  registerUniqueIpcHandle('telegram:get-sponsored-messages', async (_event, { accountId, peerId, msgId }) => {
    try {
      return await mainContext.accountManager.getSponsoredMessages(accountId, peerId, msgId)
    } catch (err: any) {
      Logger.warn(`[IPC] getSponsoredMessages error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:view-sponsored-message', async (_event, { accountId, randomIdHex }) => {
    try {
      return await mainContext.accountManager.viewSponsoredMessage(accountId, randomIdHex)
    } catch (err: any) {
      Logger.warn(`[IPC] viewSponsoredMessage error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:click-sponsored-message', async (_event, { accountId, randomIdHex, media, fullscreen }) => {
    try {
      return await mainContext.accountManager.clickSponsoredMessage(accountId, randomIdHex, media, fullscreen)
    } catch (err: any) {
      Logger.warn(`[IPC] clickSponsoredMessage error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:report-sponsored-message', async (_event, { accountId, randomIdHex, optionHex }) => {
    try {
      return await mainContext.accountManager.reportSponsoredMessage(accountId, randomIdHex, optionHex)
    } catch (err: any) {
      Logger.warn(`[IPC] reportSponsoredMessage error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:toggle-sponsored-messages', async (_event, { accountId, enabled }) => {
    try {
      return await mainContext.accountManager.toggleSponsoredMessages(accountId, enabled)
    } catch (err: any) {
      Logger.warn(`[IPC] toggleSponsoredMessages error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:restrict-sponsored-messages', async (_event, { accountId, channelId, restricted }) => {
    try {
      return await mainContext.accountManager.restrictSponsoredMessages(accountId, channelId, restricted)
    } catch (err: any) {
      Logger.warn(`[IPC] restrictSponsoredMessages error:`, err)
      return false
    }
  })
}
