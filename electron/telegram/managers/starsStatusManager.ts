import { Logger } from '../logger'
import { StarsStatusPayload, StarsTransactionItem } from '../types'
import { ManagerContext } from './managerContext'

export const starsStatusMethods = {
  async getStarsStatus(accountId: string): Promise<StarsStatusPayload> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { balance: 0 }

    try {
      const res: any = await holder.client.call({
        _: 'payments.getStarsStatus',
        peer: { _: 'inputPeerSelf' },
      })

      const balance = res.balance ? Number(res.balance.amount || res.balance) : 0
      return {
        balance,
        subscriptions: Array.isArray(res.subscriptions) ? res.subscriptions : [],
      }
    } catch (err) {
      Logger.warn('[AccountManager] getStarsStatus error:', err)
      return { balance: 0 }
    }
  },

  async getStarsTransactions(accountId: string, offset?: string, limit = 20): Promise<StarsTransactionItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const res: any = await holder.client.call({
        _: 'payments.getStarsTransactions',
        peer: { _: 'inputPeerSelf' },
        offset: offset || '',
        limit: Math.min(100, Math.max(1, limit)),
      })

      if (!res || !Array.isArray(res.history)) return []

      return res.history.map((tx: any, idx: number) => ({
        id: tx.id?.toString() || `tx_${tx.date || Date.now()}_${tx.stars ? (tx.stars.amount || tx.stars) : 0}_${idx}`,
        stars: tx.stars ? Number(tx.stars.amount || tx.stars) : 0,
        date: tx.date ? tx.date * 1000 : Date.now(),
        title: tx.title || 'Telegram Stars Transaction',
        description: tx.description,
        isRefund: Boolean(tx.refund),
        isPending: Boolean(tx.pending),
        isFailed: Boolean(tx.failed),
      }))
    } catch (err) {
      Logger.warn('[AccountManager] getStarsTransactions error:', err)
      return []
    }
  },
} satisfies ThisType<ManagerContext>
