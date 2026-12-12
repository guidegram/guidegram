import type { AccountManager } from '../../telegram/accountManager'
import type { AccountInfo } from '../../telegram/types'
import type { McpAccountSummary } from '../types'

let currentActiveAccountId: string | null = null

export function getActiveAccountId(accountManager: AccountManager): string | null {
  const accounts: AccountInfo[] = accountManager.getAccounts()
  if (accounts.length === 0) return null

  // Preserve explicitly selected active account as long as it still exists in configured accounts
  // (do not silently switch away on transient reconnects)
  if (currentActiveAccountId && accounts.some((a: AccountInfo) => a.id === currentActiveAccountId)) {
    return currentActiveAccountId
  }

  // Fallback to first connected account, or simply first account
  const connected = accounts.find((a: AccountInfo) => a.status === 'connected')
  currentActiveAccountId = connected ? connected.id : accounts[0].id
  return currentActiveAccountId
}

export function resolveAccountId(accountManager: AccountManager, accountIdOrIdentifier?: string): string {
  const accounts: AccountInfo[] = accountManager.getAccounts()
  if (accounts.length === 0) {
    throw new Error('No Telegram accounts configured or logged in. Please connect an account first in Guidegram.')
  }

  if (accountIdOrIdentifier !== undefined && accountIdOrIdentifier !== null) {
    const raw = String(accountIdOrIdentifier).trim()
    if (raw) {
      const cleanUsername = raw.replace(/^@/, '').toLowerCase()
      const matched = accounts.find(
        (a: AccountInfo) =>
          a.id === raw ||
          a.phone === raw ||
          a.phone?.replace(/^\+/, '') === raw.replace(/^\+/, '') ||
          a.username?.toLowerCase() === cleanUsername
      )
      if (matched) return matched.id

      // Fallback: unique name match
      const lower = raw.toLowerCase()
      const nameMatches = accounts.filter((a: AccountInfo) => {
        const fullName = `${a.firstName || ''} ${a.lastName || ''}`.trim().toLowerCase()
        return fullName === lower || (a.firstName || '').toLowerCase() === lower
      })
      if (nameMatches.length === 1) return nameMatches[0].id

      throw new Error(
        `Account not found for identifier '${accountIdOrIdentifier}'. Available accounts: ${accounts
          .map((a: AccountInfo) => `${a.firstName || 'User'} (ID: ${a.id}, Phone: ${a.phone})`)
          .join('; ')}`
      )
    }
  }

  const active = getActiveAccountId(accountManager)
  if (!active) {
    throw new Error('No active or connected Telegram account available.')
  }
  return active
}

export function setActiveAccountId(accountId: string): void {
  currentActiveAccountId = accountId
}

function computeAccountUnreadStats(
  accountManager: AccountManager,
  acc: AccountInfo
): { unreadTotal: number; unreadChatsCount: number } {
  let cachedUnreadTotal = 0
  let unreadChatsCount = 0
  try {
    const cachedDialogs = accountManager.getCachedDialogs(acc.id) || []
    for (const d of cachedDialogs) {
      const count = d?.unreadCount || 0
      if (count > 0) {
        unreadChatsCount++
        if (!d.isMuted) {
          cachedUnreadTotal += count
        }
      }
    }
  } catch {
    // Ignore cache read errors
  }

  const unreadTotal = (acc.unreadTotal && acc.unreadTotal > 0) ? acc.unreadTotal : cachedUnreadTotal
  return { unreadTotal, unreadChatsCount }
}

export async function listAccountsHandler(
  accountManager: AccountManager
): Promise<{ accounts: McpAccountSummary[]; activeAccountId: string | null }> {
  const accounts: AccountInfo[] = accountManager.getAccounts()
  const activeId = getActiveAccountId(accountManager)

  const mapped: McpAccountSummary[] = accounts.map((acc: AccountInfo) => {
    const { unreadTotal, unreadChatsCount } = computeAccountUnreadStats(accountManager, acc)
    return {
      id: acc.id,
      phone: acc.phone,
      firstName: acc.firstName,
      lastName: acc.lastName,
      username: acc.username,
      status: acc.status,
      unreadTotal,
      unreadChatsCount,
      isPremium: acc.isPremium,
      isBot: acc.isBot,
      isActive: acc.id === activeId,
    }
  })

  return {
    accounts: mapped,
    activeAccountId: activeId,
  }
}

export async function switchActiveAccountHandler(
  accountManager: AccountManager,
  args: { accountId: string }
): Promise<{ success: boolean; activeAccountId: string; account?: McpAccountSummary; error?: string }> {
  if (!args || args.accountId === undefined || args.accountId === null) {
    return {
      success: false,
      activeAccountId: currentActiveAccountId || '',
      error: 'accountId argument is required.',
    }
  }

  const accounts: AccountInfo[] = accountManager.getAccounts()
  const rawId = String(args.accountId).trim()
  const cleanUsername = rawId.replace(/^@/, '').toLowerCase()

  const target = accounts.find(
    (a: AccountInfo) =>
      a.id === rawId ||
      a.phone === rawId ||
      a.phone?.replace(/^\+/, '') === rawId.replace(/^\+/, '') ||
      a.username?.toLowerCase() === cleanUsername
  )

  if (!target) {
    return {
      success: false,
      activeAccountId: currentActiveAccountId || '',
      error: `Account not found with identifier '${rawId}'. Available accounts: ${accounts.map((a: AccountInfo) => `${a.firstName || 'User'} (ID: ${a.id}, Phone: ${a.phone})`).join(', ')}`,
    }
  }

  currentActiveAccountId = target.id
  return {
    success: true,
    activeAccountId: target.id,
    account: {
      id: target.id,
      phone: target.phone,
      firstName: target.firstName,
      lastName: target.lastName,
      username: target.username,
      status: target.status,
      unreadTotal: target.unreadTotal || 0,
      isPremium: target.isPremium,
      isBot: target.isBot,
      isActive: true,
    },
  }
}

export const accountToolsDefinitions = [
  {
    name: 'telegram_list_accounts',
    description: 'Lists all Telegram accounts currently configured and logged into Guidegram, including their connection status, unread count, and which account is currently active.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'telegram_switch_active_account',
    description: 'Switches the currently active Telegram account for subsequent MCP tool operations. You can specify the accountId, phone number, or username.',
    inputSchema: {
      type: 'object',
      properties: {
        accountId: {
          type: 'string',
          description: 'The target account ID, phone number, or @username to activate.',
        },
      },
      required: ['accountId'],
    },
  },
]
