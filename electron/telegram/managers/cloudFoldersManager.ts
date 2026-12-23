import { CloudFolderItem } from '../types'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const cloudFoldersMethods = {
  async getCloudFolders(accountId: string): Promise<CloudFolderItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({ _: 'messages.getDialogFilters' })
      const filters = Array.isArray(res) ? res : (res?.filters || [])
      return filters
        .filter((f: any) => f && (f._ === 'dialogFilter' || f._ === 'dialogFilterChatlist'))
        .map((f: any) => {
          let folderTitle = ''
          if (typeof f.title === 'string') {
            folderTitle = f.title
          } else if (f.title && typeof f.title === 'object') {
            folderTitle = f.title.text || ''
          }

          const extractPeers = (list?: any[]) => {
            if (!list || !Array.isArray(list)) return []
            return list
              .map((p: any) => {
                if (typeof p === 'string' || typeof p === 'number') return String(p)
                const id = p?.userId ?? p?.user_id ?? p?.channelId ?? p?.channel_id ?? p?.chatId ?? p?.chat_id ?? ''
                return id ? id.toString() : ''
              })
              .filter(Boolean)
          }

          const includePeerIds = extractPeers(f.includePeers || f.include_peers)
          const excludePeerIds = extractPeers(f.excludePeers || f.exclude_peers)
          const pinnedPeerIds = extractPeers(f.pinnedPeers || f.pinned_peers)

          return {
            id: f.id,
            title: folderTitle || 'Folder',
            emoticon: f.emoticon,
            includePeerIds,
            excludePeerIds,
            pinnedPeerIds,
            contacts: Boolean(f.contacts),
            nonContacts: Boolean(f.nonContacts ?? f.non_contacts),
            groups: Boolean(f.groups),
            broadcasts: f.broadcasts === true,
            bots: Boolean(f.bots),
            excludeMuted: Boolean(f.excludeMuted ?? f.exclude_muted),
            excludeRead: Boolean(f.excludeRead ?? f.exclude_read),
            excludeArchived: Boolean(f.excludeArchived ?? f.exclude_archived),
            color: f.color,
          }
        })
    } catch (_) {
      return []
    }
  },

  async updateDialogFilter(
    accountId: string,
    id: number,
    filterData?: {
      title?: string
      emoticon?: string
      includePeerIds?: string[]
      excludePeerIds?: string[]
      pinnedPeerIds?: string[]
      contacts?: boolean
      nonContacts?: boolean
      groups?: boolean
      broadcasts?: boolean
      bots?: boolean
      excludeMuted?: boolean
      excludeRead?: boolean
      excludeArchived?: boolean
    } | null
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      if (!filterData) {
        await holder.client.call({
          _: 'messages.updateDialogFilter',
          id: Number(id),
          filter: null as any,
        } as any)
        return true
      }

      const resolvePeers = async (peerIds?: string[]) => {
        if (!peerIds || !Array.isArray(peerIds)) return []
        const inputPeers: any[] = []
        for (const pid of peerIds) {
          try {
            const p = await this.resolveInputPeer(accountId, pid)
            if (p) inputPeers.push(p)
          } catch (_) {}
        }
        return inputPeers
      }

      const rawInclude = filterData.includePeerIds || (filterData as any).includePeers
      const rawExclude = filterData.excludePeerIds || (filterData as any).excludePeers
      const rawPinned = filterData.pinnedPeerIds || (filterData as any).pinnedPeers

      const [includePeers, excludePeers, pinnedPeers] = await Promise.all([
        resolvePeers(rawInclude),
        resolvePeers(rawExclude),
        resolvePeers(rawPinned),
      ])

      const tlFilter: any = {
        _: 'dialogFilter',
        id: Number(id),
        title: {
          _: 'textWithEntities',
          text: filterData.title || 'Folder',
          entities: [],
        },
        emoticon: filterData.emoticon || '',
        contacts: Boolean(filterData.contacts),
        nonContacts: Boolean(filterData.nonContacts),
        groups: Boolean(filterData.groups),
        broadcasts: Boolean(filterData.broadcasts),
        bots: Boolean(filterData.bots),
        excludeMuted: Boolean(filterData.excludeMuted),
        excludeRead: Boolean(filterData.excludeRead),
        excludeArchived: Boolean(filterData.excludeArchived),
        pinnedPeers,
        includePeers,
        excludePeers,
      }

      await holder.client.call({
        _: 'messages.updateDialogFilter',
        id: Number(id),
        filter: tlFilter,
      } as any)
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] updateDialogFilter error for filter ${id}:`, err?.message || err)
      return false
    }
  },

  async updateDialogFiltersOrder(
    accountId: string,
    order: number[]
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      await holder.client.call({
        _: 'messages.updateDialogFiltersOrder',
        order: (order || []).map((o) => Number(o)),
      } as any)
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] updateDialogFiltersOrder error:`, err?.message || err)
      return false
    }
  },

  async getSuggestedDialogFilters(accountId: string): Promise<any[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'messages.getSuggestedDialogFilters',
      } as any)
      return res?.filters || []
    } catch (err: any) {
      Logger.warn(`[AccountManager] getSuggestedDialogFilters error:`, err?.message || err)
      return []
    }
  },

  async toggleFolderPin(
    accountId: string,
    folderId: number,
    chatId: string,
    pinned: boolean
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    try {
      const folders = await this.getCloudFolders(accountId)
      const folder = folders.find((f) => f.id === Number(folderId))
      if (!folder) return false

      const cleanChatId = chatId.replace(/^-100/, '').replace(/^-/, '')
      const isMatch = (id: string) => id === chatId || id.replace(/^-100/, '').replace(/^-/, '') === cleanChatId

      let pinnedPeerIds = (folder.pinnedPeerIds || []).filter((id) => !isMatch(id))
      let includePeerIds = (folder.includePeerIds || []).filter((id) => !isMatch(id))
      let excludePeerIds = (folder.excludePeerIds || []).filter((id) => !isMatch(id))

      if (pinned) {
        pinnedPeerIds.unshift(chatId)
      } else {
        const hasBroadFlags = folder.contacts || folder.nonContacts || folder.groups || folder.broadcasts || folder.bots
        if (!hasBroadFlags) {
          includePeerIds.unshift(chatId)
        }
      }

      const updateResult = await this.updateDialogFilter(accountId, folderId, {
        title: folder.title,
        emoticon: folder.emoticon,
        contacts: folder.contacts,
        nonContacts: folder.nonContacts,
        groups: folder.groups,
        broadcasts: folder.broadcasts,
        bots: folder.bots,
        excludeMuted: folder.excludeMuted,
        excludeRead: folder.excludeRead,
        excludeArchived: folder.excludeArchived,
        pinnedPeerIds,
        includePeerIds,
        excludePeerIds,
      })

      return updateResult
    } catch (err: any) {
      Logger.warn(`[AccountManager] toggleFolderPin error for folder ${folderId}:`, err?.message || err)
      return false
    }
  },
} satisfies ThisType<ManagerContext>
