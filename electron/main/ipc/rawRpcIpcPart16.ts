import { app } from 'electron'
import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'

export function registerRawRpcIpcPart16(): void {
  registerUniqueIpcHandle('telegram:photos:upload-contact-profile-photo-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.photosUploadContactProfilePhotoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] photosUploadContactProfilePhotoRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload:get-file-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadGetFileRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadGetFileRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload:save-big-file-part-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadSaveBigFilePartRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadSaveBigFilePartRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload:get-web-file-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadGetWebFileRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadGetWebFileRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload:get-cdn-file-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadGetCdnFileRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadGetCdnFileRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload:reupload-cdn-file-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadReuploadCdnFileRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadReuploadCdnFileRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload:get-cdn-file-hashes-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadGetCdnFileHashesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadGetCdnFileHashesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload:get-file-hashes-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadGetFileHashesRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadGetFileHashesRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:upload:save-file-part-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.uploadSaveFilePartRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] uploadSaveFilePartRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:accept-terms-of-service-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpAcceptTermsOfServiceRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpAcceptTermsOfServiceRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:dismiss-suggestion-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpDismissSuggestionRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpDismissSuggestionRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:edit-user-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpEditUserInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpEditUserInfoRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-app-config-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetAppConfigRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetAppConfigRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-app-update-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetAppUpdateRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetAppUpdateRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-cdn-config-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetCdnConfigRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetCdnConfigRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-config-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetConfigRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetConfigRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-countries-list-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetCountriesListRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetCountriesListRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-deep-link-info-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetDeepLinkInfoRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetDeepLinkInfoRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-invite-text-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetInviteTextRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetInviteTextRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-nearest-dc-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetNearestDcRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetNearestDcRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-passport-config-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetPassportConfigRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetPassportConfigRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-peer-colors-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetPeerColorsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetPeerColorsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-peer-profile-colors-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetPeerProfileColorsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetPeerProfileColorsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-premium-promo-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetPremiumPromoRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetPremiumPromoRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-promo-data-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetPromoDataRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetPromoDataRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-recent-me-urls-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetRecentMeUrlsRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetRecentMeUrlsRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-support-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetSupportRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetSupportRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-support-name-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetSupportNameRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetSupportNameRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-terms-of-service-update-raw', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.helpGetTermsOfServiceUpdateRaw(accountId)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetTermsOfServiceUpdateRaw error:', err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:help:get-timezones-list-raw', async (_event, { accountId, ...params }) => {
    try {
      return await mainContext.accountManager.helpGetTimezonesListRaw(accountId, params as any)
    } catch (err: any) {
      Logger.warn('[IPC] helpGetTimezonesListRaw error:', err)
      return null
    }
  })
}
