import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const instantViewDiscussionManagerPart2Methods = {
  async setDiscussionGroup(
    accountId: string,
    broadcastId: string,
    groupId: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const channelPeer = await this.resolveInputPeer(accountId, broadcastId)
      const inputChannel = {
        _: 'inputChannel',
        channelId: (channelPeer as any).channelId,
        accessHash: (channelPeer as any).accessHash,
      }

      let broadcastGroup: any = { _: 'inputChannelEmpty' }
      if (groupId && groupId !== '0' && groupId !== '') {
        const groupPeer = await this.resolveInputPeer(accountId, groupId)
        broadcastGroup = {
          _: 'inputChannel',
          channelId: (groupPeer as any).channelId,
          accessHash: (groupPeer as any).accessHash,
        }
      }

      const res: any = await holder.client.call({
        _: 'channels.setDiscussionGroup',
        channel: inputChannel,
        broadcastGroup,
      } as any)

      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] setDiscussionGroup error for ${broadcastId}:`, err?.message || err)
      throw err
    }
  },
} satisfies ThisType<ManagerContext>
