import { Long } from '@mtcute/core'
import { extractRichMessagePayload } from '../helpers/richBlockHelpers'
import { ManagerContext } from './managerContext'

export const rawServiceFacadesPart7Methods = {
  async toggleNoForwardsRaw(accountId: string, params: { peerId: string; enabled: boolean; requestMsgId?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.toggleNoForwards(holder as any, accountId, params.peerId, params.enabled, params.requestMsgId)
  },

  async togglePaidReactionPrivacyRaw(accountId: string, params: { peerId: string; msgId: number; private?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.togglePaidReactionPrivacy(holder as any, accountId, params.peerId, params.msgId, params.private)
  },

  async togglePeerTranslationsRaw(accountId: string, params: { disabled?: boolean; peerId: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.togglePeerTranslations(holder as any, accountId, params.disabled, params.peerId)
  },

  async toggleSavedDialogPinRaw(accountId: string, params: { pinned?: boolean; peerId?: string; peer?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.toggleSavedDialogPin(holder as any, accountId, params.pinned, params.peerId, params.peer)
  },

  async toggleStickerSetsRaw(accountId: string, params: { uninstall?: boolean; archive?: boolean; unarchive?: boolean; stickersets?: any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.toggleStickerSets(holder as any, params.uninstall, params.archive, params.unarchive, params.stickersets)
  },

  async toggleSuggestedPostApprovalRaw(accountId: string, params: { reject?: boolean; peerId: string; msgId: number; scheduleDate?: number; rejectComment?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.toggleSuggestedPostApproval(holder as any, accountId, params.reject, params.peerId, params.msgId, params.scheduleDate, params.rejectComment)
  },

  async toggleTodoCompletedRaw(accountId: string, params: { peerId: string; msgId: number; completed?: number[] | number; incompleted?: number[] | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.toggleTodoCompleted(holder as any, accountId, params.peerId, params.msgId, params.completed, params.incompleted)
  },

  async transcribeAudioRaw(accountId: string, params: { peerId: string; msgId: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.transcribeAudio(holder as any, accountId, params.peerId, params.msgId)
  },

  async translateRichMessageRaw(accountId: string, params: { peerId?: string; id?: number[] | number; text?: any; toLang?: string; tone?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    const res = await this.messagingService.translateRichMessage(holder as any, accountId, params.peerId, params.id, params.text, params.toLang, params.tone)
    const first = Array.isArray(res?.result) ? res.result[0] : (res?.blocks ? res : undefined)
    if (first && Array.isArray(first.blocks)) {
      const parsed = extractRichMessagePayload({ richMessage: first })
      if (parsed) return parsed
    }
    return res
  },

  async translateTextRaw(accountId: string, params: { peerId?: string; id?: number[] | number; text?: any; toLang?: string; tone?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.translateText(holder as any, accountId, params.peerId, params.id, params.text, params.toLang, params.tone)
  },

  async uninstallStickerSetRaw(accountId: string, params: { stickerset: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.uninstallStickerSet(holder as any, params.stickerset)
  },

  async unpinAllMessagesRaw(accountId: string, params: { peerId: string; topMsgId?: number; savedPeerIdId?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.unpinAllMessages(holder as any, accountId, params.peerId, params.topMsgId, params.savedPeerIdId)
  },

  async updateDialogFilterRaw(accountId: string, params: { id: number; filter?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.updateDialogFilter(holder as any, params.id, params.filter)
  },

  async updateDialogFiltersOrderRaw(accountId: string, params: { order: number[] | number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.updateDialogFiltersOrder(holder as any, params.order)
  },

  async updatePinnedForumTopicRaw(accountId: string, params: { peerId: string; topicId: number; pinned?: boolean }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.updatePinnedForumTopic(holder as any, accountId, params.peerId, params.topicId, params.pinned)
  },

  async updatePinnedMessageRaw(accountId: string, params: { silent?: boolean; unpin?: boolean; pmOneside?: boolean; peerId: string; id: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.updatePinnedMessage(holder as any, accountId, params.silent, params.unpin, params.pmOneside, params.peerId, params.id)
  },

  async updateSavedReactionTagRaw(accountId: string, params: { reaction?: any; title?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.updateSavedReactionTag(holder as any, params.reaction, params.title)
  },

  async uploadEncryptedFileRaw(accountId: string, params: { peer?: any; file?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.uploadEncryptedFile(holder as any, params.peer, params.file)
  },

  async uploadImportedMediaRaw(accountId: string, params: { peerId: string; importId: bigint | number | Long | string; fileName?: string; media?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.uploadImportedMedia(holder as any, accountId, params.peerId, params.importId, params.fileName, params.media)
  },

  async uploadMediaRaw(accountId: string, params: { businessConnectionId?: string; peerId?: string; media?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.uploadMedia(holder as any, accountId, params.businessConnectionId, params.peerId, params.media)
  },

  async viewSponsoredMessageRaw(accountId: string, params: { randomId?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.messagingService.viewSponsoredMessage(holder as any, params.randomId)
  },

  async updatesGetStateRaw(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.updates_getState(holder as any)
  },

  async updatesGetDifferenceRaw(accountId: string, params: { pts?: number; ptsLimit?: number; ptsTotalLimit?: number; date?: number; qts?: number; qtsLimit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.updates_getDifference(holder as any, params?.pts, params?.ptsLimit, params?.ptsTotalLimit, params?.date, params?.qts, params?.qtsLimit)
  },

  async updatesGetChannelDifferenceRaw(accountId: string, params: { force?: boolean; channel: any; filter?: any; pts?: number; limit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.updates_getChannelDifference(holder as any, accountId, params?.force, params?.channel, params?.filter, params?.pts, params?.limit)
  },

  async photosUpdateProfilePhotoRaw(accountId: string, params: { fallback?: boolean; botId?: string; id?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.photos_updateProfilePhoto(holder as any, accountId, params?.fallback, params?.botId, params?.id)
  },

  async photosUploadProfilePhotoRaw(accountId: string, params: { fallback?: boolean; botId?: string; file?: any; video?: any; videoStartTs?: any; videoEmojiMarkup?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.photos_uploadProfilePhoto(holder as any, accountId, params?.fallback, params?.botId, params?.file, params?.video, params?.videoStartTs, params?.videoEmojiMarkup)
  },

  async photosDeletePhotosRaw(accountId: string, params: { id?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.photos_deletePhotos(holder as any, params?.id)
  },

  async photosGetUserPhotosRaw(accountId: string, params: { userId?: string; offset?: number; maxId?: bigint | number | string; limit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.photos_getUserPhotos(holder as any, accountId, params?.userId, params?.offset, params?.maxId, params?.limit)
  },

  async photosUploadContactProfilePhotoRaw(accountId: string, params: { suggest?: boolean; save?: boolean; userId?: string; file?: any; video?: any; videoStartTs?: any; videoEmojiMarkup?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.photos_uploadContactProfilePhoto(holder as any, accountId, params?.suggest, params?.save, params?.userId, params?.file, params?.video, params?.videoStartTs, params?.videoEmojiMarkup)
  },

  async uploadGetFileRaw(accountId: string, params: { precise?: boolean; cdnSupported?: boolean; location?: any; offset?: bigint | number | string; limit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.upload_getFile(holder as any, params?.precise, params?.cdnSupported, params?.location, params?.offset, params?.limit)
  },

  async uploadSaveBigFilePartRaw(accountId: string, params: { fileId?: bigint | number | string; filePart?: number; fileTotalParts?: number; bytes?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.upload_saveBigFilePart(holder as any, params?.fileId, params?.filePart, params?.fileTotalParts, params?.bytes)
  },

  async uploadGetWebFileRaw(accountId: string, params: { location?: any; offset?: number; limit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.upload_getWebFile(holder as any, params?.location, params?.offset, params?.limit)
  },

  async uploadGetCdnFileRaw(accountId: string, params: { fileToken?: any; offset?: bigint | number | string; limit?: number }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.upload_getCdnFile(holder as any, params?.fileToken, params?.offset, params?.limit)
  },

  async uploadReuploadCdnFileRaw(accountId: string, params: { fileToken?: any; requestToken?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.upload_reuploadCdnFile(holder as any, params?.fileToken, params?.requestToken)
  },

  async uploadGetCdnFileHashesRaw(accountId: string, params: { fileToken?: any; offset?: bigint | number | string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.upload_getCdnFileHashes(holder as any, params?.fileToken, params?.offset)
  },

  async uploadGetFileHashesRaw(accountId: string, params: { location?: any; offset?: bigint | number | string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.upload_getFileHashes(holder as any, params?.location, params?.offset)
  },

  async uploadSaveFilePartRaw(accountId: string, params: { fileId?: bigint | number | string; filePart?: number; bytes?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.upload_saveFilePart(holder as any, params?.fileId, params?.filePart, params?.bytes)
  },

  async helpAcceptTermsOfServiceRaw(accountId: string, params: { id?: any }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_acceptTermsOfService(holder as any, params?.id)
  },

  async helpDismissSuggestionRaw(accountId: string, params: { peerId?: string; suggestion?: string }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_dismissSuggestion(holder as any, accountId, params?.peerId, params?.suggestion)
  },

  async helpEditUserInfoRaw(accountId: string, params: { userId?: string; message?: string; entities?: any[] }): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.systemService.help_editUserInfo(holder as any, accountId, params?.userId, params?.message, params?.entities)
  },
} satisfies ThisType<ManagerContext>
