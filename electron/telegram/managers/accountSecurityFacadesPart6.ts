import { ManagerContext } from './managerContext'

export const accountSecurityFacadesPart6Methods = {
  async searchContacts(accountId: string, query: string, limit = 50): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    return this.contactsService.search(holder as any, query, limit)
  },

  async setBlocked(accountId: string, id: any, myStoriesFrom = false): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    const peerIds = Array.isArray(id) ? id.map(String) : [String(id)]
    return this.contactsService.setBlocked(holder as any, accountId, peerIds, 50, myStoriesFrom)
  },

  async toggleTopPeers(accountId: string, enabled: boolean): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    return this.contactsService.toggleTopPeers(holder as any, enabled)
  },
} satisfies ThisType<ManagerContext>
