import { toLong } from '../helpers/peerHelpers'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const stickersSetsManagerPart2Methods = {
  async installStickerSet(
    accountId: string,
    setId: string,
    accessHash: string,
    archived = false
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'messages.installStickerSet',
        stickerset: {
          _: 'inputStickerSetID',
          id: toLong(setId),
          accessHash: toLong(accessHash),
        },
        archived: Boolean(archived),
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] installStickerSet error:`, err?.message || err)
      return false
    }
  },

  async uninstallStickerSet(
    accountId: string,
    setId: string,
    accessHash: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'messages.uninstallStickerSet',
        stickerset: {
          _: 'inputStickerSetID',
          id: toLong(setId),
          accessHash: toLong(accessHash),
        },
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] uninstallStickerSet error:`, err?.message || err)
      return false
    }
  },

  async checkStickerShortName(
    accountId: string,
    shortName: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'stickers.checkShortName',
        short_name: shortName.trim(),
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] checkStickerShortName error:`, err?.message || err)
      return false
    }
  },

  async suggestStickerShortName(
    accountId: string,
    title: string
  ): Promise<string> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return ''
    try {
      const res: any = await holder.client.call({
        _: 'stickers.suggestShortName',
        title: title.trim(),
      } as any)
      return res?.shortName || ''
    } catch (err: any) {
      Logger.warn(`[AccountManager] suggestStickerShortName error:`, err?.message || err)
      return ''
    }
  },
} satisfies ThisType<ManagerContext>
