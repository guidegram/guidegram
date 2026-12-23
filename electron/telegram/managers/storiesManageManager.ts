import { SendStoryOptions, SendStoryResult } from '../types'
import fs from 'fs'
import path from 'path'
import { InputMedia, Long } from '@mtcute/core'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const storiesManageMethods = {
  async sendStory(
    accountId: string,
    filePath: string,
    options?: SendStoryOptions
  ): Promise<SendStoryResult> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error('Account is not connected.')

    let fileStat: fs.Stats
    try {
      fileStat = await fs.promises.stat(filePath)
    } catch (_) {
      throw new Error('STORY_FILE_NOT_FOUND')
    }
    if (!fileStat.isFile() || fileStat.size <= 0) {
      throw new Error('STORY_FILE_NOT_FOUND')
    }

    const caption = options?.caption?.trim() || ''
    if (caption.length > 2048) throw new Error('STORY_CAPTION_TOO_LONG')

    const extension = path.extname(filePath).toLowerCase()
    const videoExtensions = new Set(['.mp4', '.mov', '.m4v', '.webm', '.mkv', '.avi'])
    const isVideo = options?.isVideo ?? videoExtensions.has(extension)

    let media: any
    if (isVideo) {
      const duration = Math.round(Number(options?.duration) || 0)
      const width = Math.round(Number(options?.width) || 0)
      const height = Math.round(Number(options?.height) || 0)
      if (duration <= 0 || width <= 0 || height <= 0) {
        throw new Error('STORY_VIDEO_METADATA_MISSING')
      }

      media = InputMedia.video(`file:${filePath}`, {
        duration,
        width,
        height,
        supportsStreaming: true,
      })
    } else {
      media = InputMedia.photo(`file:${filePath}`)
    }

    const privacyRules =
      options?.privacy === 'contacts'
        ? [{ _: 'inputPrivacyValueAllowContacts' }]
        : options?.privacy === 'close_friends'
          ? [{ _: 'inputPrivacyValueAllowCloseFriends' }]
          : options?.privacy === 'nobody'
            ? [{ _: 'inputPrivacyValueDisallowAll' }]
            : options?.privacy === 'selected_contacts' && options?.allowedUserIds?.length
              ? [{
                  _: 'inputPrivacyValueAllowUsers',
                  users: options.allowedUserIds.map((uid) => ({
                    _: 'inputUser',
                    userId: Number(uid),
                    accessHash: Long.ZERO,
                  })),
                }]
              : [{ _: 'inputPrivacyValueAllowAll' }]

    const period = Math.round(Number(options?.period) || 86400)

    try {
      const story: any = await holder.client.sendStory({
        media,
        caption: caption || undefined,
        privacyRules: privacyRules as any,
        pinned: Boolean(options?.pinned),
        forbidForwards: Boolean(options?.forbidForwards),
        period,
      })

      const raw = story?.raw || {}
      const date = Number(raw.date) || Math.floor(Date.now() / 1000)
      return {
        id: Number(raw.id) || 0,
        date,
        expireDate: Number(raw.expireDate) || date + period,
        isVideo: Boolean(isVideo),
      }
    } catch (err: any) {
      const message = String(err?.message || err || '')
      const upper = message.toUpperCase()

      Logger.warn(`[AccountManager] sendStory error:`, message)

      if (upper.includes('PREMIUM_ACCOUNT_REQUIRED')) {
        throw new Error('STORY_PREMIUM_REQUIRED')
      }
      const floodMatch = upper.match(/FLOOD_WAIT_(\d+)/)
      if (floodMatch) {
        throw new Error(`STORY_FLOOD_WAIT_${floodMatch[1]}`)
      }
      if (upper.includes('STORY_VIDEO_TOO_LONG') || upper.includes('VIDEO_TOO_LONG')) {
        throw new Error('STORY_VIDEO_TOO_LONG')
      }
      if (upper.includes('STORY_PERIOD_INVALID') || upper.includes('PERIOD_INVALID')) {
        throw new Error('STORY_PERIOD_INVALID')
      }
      if (upper.includes('FILE_TOO_LARGE') || upper.includes('FILE_PART_TOO_BIG')) {
        throw new Error('STORY_FILE_TOO_LARGE')
      }
      if (
        upper.includes('PHOTO_EXT_INVALID') ||
        upper.includes('VIDEO_FILE_INVALID') ||
        upper.includes('MEDIA_FILE_INVALID') ||
        upper.includes('MEDIA_EMPTY') ||
        upper.includes('FILE_PART_')
      ) {
        throw new Error('STORY_MEDIA_INVALID')
      }

      throw err
    }
  },

  async deleteStory(
    accountId: string,
    storyId: number,
    peerId?: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const targetPeer =
        !peerId || peerId === accountId || peerId === String(holder.info.id)
          ? { _: 'inputPeerSelf' }
          : await this.resolveInputPeer(accountId, peerId)

      await holder.client.call({
        _: 'stories.deleteStories',
        peer: targetPeer,
        id: [Number(storyId)],
      } as any)

      // Remove cached copies so a deleted story cannot reappear from disk.
      try {
        if (fs.existsSync(this.mediaDir)) {
          const files = await fs.promises.readdir(this.mediaDir)
          const suffix = `_${Number(storyId)}.`
          for (const file of files) {
            if (file.startsWith(`story_${accountId}_`) && file.includes(suffix)) {
              try {
                await fs.promises.unlink(path.join(this.mediaDir, file))
              } catch (_) {}
            }
          }
        }
      } catch (_) {
        // media cache may not exist
      }

      return true
    } catch (err: any) {
      Logger.warn(
        `[AccountManager] deleteStory error for ${peerId || 'self'}/${storyId}:`,
        err?.message || err
      )
      return false
    }
  },

  async setStoriesPrivacy(
    accountId: string,
    privacy: 'everyone' | 'contacts' | 'close_friends' | 'selected_contacts' | 'nobody',
    allowedUserIds?: string[]
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      let rules: any[] = [{ _: 'inputPrivacyValueAllowAll' }]
      if (privacy === 'contacts') {
        rules = [{ _: 'inputPrivacyValueAllowContacts' }]
      } else if (privacy === 'close_friends') {
        rules = [{ _: 'inputPrivacyValueAllowCloseFriends' }]
      } else if (privacy === 'nobody') {
        rules = [{ _: 'inputPrivacyValueDisallowAll' }]
      } else if (privacy === 'selected_contacts' && allowedUserIds && allowedUserIds.length > 0) {
        const users = allowedUserIds.map((uid) => ({
          _: 'inputUser',
          userId: Number(uid),
          accessHash: Long.ZERO,
        }))
        rules = [{ _: 'inputPrivacyValueAllowUsers', users }]
      }

      await holder.client.call({
        _: 'account.setPrivacy',
        key: { _: 'inputPrivacyKeyStories' },
        rules,
      } as any)
      return true
    } catch (err: any) {
      Logger.warn('[AccountManager] setStoriesPrivacy error:', err?.message || err)
      return false
    }
  },

  async exportStoryLink(
    accountId: string,
    peerId: string,
    storyId: number
  ): Promise<string | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null
    try {
      const targetPeer =
        !peerId || peerId === 'self' || peerId === accountId
          ? { _: 'inputPeerSelf' }
          : await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'stories.exportStoryLink',
        peer: targetPeer,
        id: Number(storyId),
      } as any)
      return res?.link || null
    } catch (err: any) {
      Logger.warn(`[AccountManager] exportStoryLink error:`, err?.message || err)
      return null
    }
  },
} satisfies ThisType<ManagerContext>
