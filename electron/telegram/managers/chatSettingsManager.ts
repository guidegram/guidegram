import {
  setChatTitle as mtcuteSetChatTitle,
  setChatDescription as mtcuteSetChatDescription,
  setSlowMode as mtcuteSetSlowMode,
  toggleJoinRequests as mtcuteToggleJoinRequests,
  setChatUsername as mtcuteSetChatUsername,
  setChatDefaultPermissions as mtcuteSetChatDefaultPermissions,
} from '@mtcute/core/methods.js'
import { ChatSettingsInput, ChatSettingsUpdateResult } from '../types'
import { ManagerContext } from './managerContext'

export const chatSettingsMethods = {
  async updateChatSettings(
    accountId: string,
    chatId: string,
    input: ChatSettingsInput
  ): Promise<ChatSettingsUpdateResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)

    const details = await this.getChatDetails(accountId, chatId)
    const chatPeer = await this.resolveInputPeer(accountId, chatId)
    const errors: string[] = []
    const isChannelLike = details.isChannel || details.isSupergroup
    let effectiveUsername = (details.username || '').toLowerCase()

    if (input.title !== undefined) {
      const title = input.title.trim()
      if (!title) {
        errors.push('title: Title cannot be empty.')
      } else if (title.length > 255) {
        errors.push('title: Title is too long (max 255 characters).')
      } else if (title !== details.title) {
        try {
          await mtcuteSetChatTitle(holder.client, chatPeer, title)
        } catch (err: any) {
          errors.push(`title: ${err?.message || err}`)
        }
      }
    }

    if (input.description !== undefined) {
      if (!isChannelLike) {
        errors.push('description: Legacy groups do not support a description.')
      } else if (input.description.trim() !== (details.about || '').trim()) {
        try {
          await mtcuteSetChatDescription(holder.client, chatPeer, input.description.trim())
        } catch (err: any) {
          errors.push(`description: ${err?.message || err}`)
        }
      }
    }

    if (input.username !== undefined) {
      const rawUsername = String(input.username ?? '').trim()
      const normalized = rawUsername
        .replace(/^https?:\/\/(?:www\.)?t\.me\//i, '')
        .replace(/^@/, '')
        .trim()
        .toLowerCase()

      if (!isChannelLike) {
        errors.push('username: Public links are only available for channels and supergroups.')
      } else if (normalized && !/^[a-z][a-z0-9_]{4,31}$/.test(normalized)) {
        errors.push(
          'username: Username must be 5-32 characters, start with a letter, and contain only letters, numbers, and underscores.'
        )
      } else if (normalized !== (details.username || '').toLowerCase()) {
        try {
          await mtcuteSetChatUsername(holder.client, chatPeer, normalized || null)
          effectiveUsername = normalized
        } catch (err: any) {
          errors.push(`username: ${err?.message || err}`)
        }
      }
    }

    if (input.slowModeSeconds !== undefined) {
      const validValues = [0, 10, 30, 60, 300, 900, 3600]
      if (!isChannelLike) {
        errors.push('slowMode: Slow mode is only available in supergroups.')
      } else if (!details.isSupergroup) {
        errors.push('slowMode: Slow mode is not available in channels.')
      } else if (!validValues.includes(Number(input.slowModeSeconds))) {
        errors.push('slowMode: Invalid slow mode value.')
      } else if (Number(input.slowModeSeconds) !== Number(details.slowModeSeconds || 0)) {
        try {
          await mtcuteSetSlowMode(holder.client, chatPeer, Number(input.slowModeSeconds))
        } catch (err: any) {
          errors.push(`slowMode: ${err?.message || err}`)
        }
      }
    }

    if (input.joinRequestsEnabled !== undefined) {
      if (!isChannelLike) {
        errors.push('joinRequests: Join requests are not available in legacy groups.')
      } else if (Boolean(input.joinRequestsEnabled) && !effectiveUsername) {
        errors.push('joinRequests: Join requests require a public group. Set a public link first.')
      } else if (Boolean(input.joinRequestsEnabled) !== Boolean(details.joinRequestsEnabled)) {
        try {
          await mtcuteToggleJoinRequests(holder.client, chatPeer, Boolean(input.joinRequestsEnabled))
        } catch (err: any) {
          errors.push(`joinRequests: ${err?.message || err}`)
        }
      }
    }

    if (input.isForum !== undefined) {
      if (!details.isSupergroup || details.isChannel) {
        errors.push('forum: Forum mode is only available in supergroups.')
      } else if (!details.isCreator) {
        errors.push('forum: Only the group creator can change forum mode.')
      } else if (Boolean(input.isForum) !== Boolean(details.isForum)) {
        try {
          await this.setChatForumEnabled(accountId, chatId, Boolean(input.isForum))
        } catch (err: any) {
          errors.push(`forum: ${err?.message || err}`)
        }
      }
    }

    if (input.defaultRestrictions !== undefined) {
      if (!details.isGroup || details.isBroadcast) {
        errors.push('permissions: Default permissions are only available for groups.')
      } else if (!details.canEditPermissions) {
        errors.push('permissions: You do not have permission to change default permissions.')
      } else {
        try {
          const keys = [
            'viewMessages',
            'sendMessages',
            'sendMedia',
            'sendStickers',
            'sendGifs',
            'sendGames',
            'sendInline',
            'embedLinks',
            'sendPolls',
            'changeInfo',
            'inviteUsers',
            'pinMessages',
            'manageTopics',
            'sendPhotos',
            'sendVideos',
            'sendRoundvideos',
            'sendAudios',
            'sendVoices',
            'sendDocs',
            'sendPlain',
            'editRank',
            'sendReactions',
            'manageLinkedPeers',
          ] as const

          const current: Record<string, boolean> = {}
          const next: Record<string, boolean> = {}
          for (const key of keys) {
            current[key] = Boolean(details.defaultRestrictions?.[key])
            next[key] = current[key]
          }

          for (const key of keys) {
            const value = input.defaultRestrictions[key]
            if (value !== undefined) next[key] = Boolean(value)
          }

          if (input.defaultRestrictions.sendMedia !== undefined) {
            const restricted = Boolean(input.defaultRestrictions.sendMedia)
            next.sendMedia = restricted
            for (const key of [
              'sendPhotos',
              'sendVideos',
              'sendRoundvideos',
              'sendAudios',
              'sendVoices',
              'sendDocs',
            ] as const) {
              next[key] = restricted
            }
          }
          if (input.defaultRestrictions.sendStickers !== undefined) {
            const restricted = Boolean(input.defaultRestrictions.sendStickers)
            next.sendStickers = restricted
            next.sendGifs = restricted
          }

          const changed = keys.some((key) => next[key] !== current[key])
          const merged: Record<string, boolean> = {}
          for (const key of keys) {
            if (next[key]) merged[key] = true
          }

          if (changed) {
            await mtcuteSetChatDefaultPermissions(holder.client, chatPeer, merged as any)
          }
        } catch (err: any) {
          errors.push(`permissions: ${err?.message || err}`)
        }
      }
    }

    if (input.antiSpamEnabled !== undefined) {
      if (!details.isSupergroup) {
        errors.push('antiSpam: Aggressive anti-spam is only available in supergroups.')
      } else if (!details.canToggleAntiSpam && !details.isCreator) {
        errors.push('antiSpam: You do not have permission to toggle anti-spam.')
      } else if (Boolean(input.antiSpamEnabled) !== Boolean(details.antiSpamEnabled)) {
        try {
          await this.channelToggleAntiSpam(accountId, chatId, Boolean(input.antiSpamEnabled))
        } catch (err: any) {
          errors.push(`antiSpam: ${err?.message || err}`)
        }
      }
    }

    return {
      details: await this.getChatDetails(accountId, chatId),
      errors,
    }
  },
} satisfies ThisType<ManagerContext>
