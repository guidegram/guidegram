import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const storiesArchiveBoostsManagerPart2Methods = {
  async applyChannelBoost(
    accountId: string,
    channelId: string,
    slots?: number[]
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const inputPeer = await this.resolveInputPeer(accountId, channelId)
      const res: any = await holder.client.call({
        _: 'premium.applyBoost',
        flags: slots && slots.length > 0 ? 1 : 0,
        slots: slots && slots.length > 0 ? slots.map(Number) : undefined,
        peer: inputPeer,
      } as any)
      return res
    } catch (err: any) {
      Logger.warn(`[AccountManager] applyChannelBoost error:`, err?.message || err)
      return null
    }
  },

  async getMyBoosts(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []
    try {
      const res: any = await holder.client.call({
        _: 'premium.getMyBoosts',
      } as any)
      return res?.my_boosts || []
    } catch (err: any) {
      Logger.warn(`[AccountManager] getMyBoosts error:`, err?.message || err)
      return []
    }
  },
} satisfies ThisType<ManagerContext>
