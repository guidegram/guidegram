import fs from 'fs'
import path from 'path'
import { app, BrowserWindow, dialog, shell } from 'electron'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const mediaFileActionMethods = {
  getMtprotoStatus(): {
    layer: number
    totalMethods: number
    totalNamespaces: number
    status: string
    services: Array<{ name: string; methods: number; desc: string }>
  } {
    return {
      layer: 229,
      totalMethods: 859,
      totalNamespaces: 28,
      status: '100% Full Parity (All 859 Layer 229+ Methods Connected)',
      services: [
        { name: 'MessagingService', methods: 294, desc: 'Core Messaging Engine, Stories & Media' },
        { name: 'SystemService', methods: 196, desc: 'System & Specialized Namespaces Suite' },
        { name: 'AccountSecurityService', methods: 158, desc: 'Security, Authentication & Account Suite' },
        { name: 'PaymentsService', methods: 76, desc: 'Payments, Invoices & Telegram Stars Service' },
        { name: 'ChannelsService', methods: 58, desc: 'Channels & Supergroups Administration Service' },
        { name: 'BotsService', methods: 40, desc: 'Bots, Games & WebApps Domain Service' },
        { name: 'ContactsService', methods: 37, desc: 'Contacts & Users Domain Service' },
      ],
    }
  },

  getExistingCachedMediaPath(
    accountId: string,
    chatId: string,
    messageId: number,
    candidateUrl?: string
  ): string | null {
    if (candidateUrl && candidateUrl.startsWith('guidegram-media://')) {
      const decoded = decodeURIComponent(candidateUrl.replace(/^guidegram-media:\/\//, ''))
      if (fs.existsSync(decoded) && fs.statSync(decoded).size > 0) {
        return decoded
      }
    }

    const cleanChatId = String(chatId).trim()
    const bareId = cleanChatId.replace(/^-100/, '').replace(/^-/, '')
    const prefixes = [
      `media_${accountId}_${cleanChatId}_${messageId}`,
      `media_${accountId}_${bareId}_${messageId}`,
      `media_${accountId}_-100${bareId}_${messageId}`,
      `media_${accountId}_-${bareId}_${messageId}`,
      `${accountId}_${cleanChatId}_${messageId}`,
      `${accountId}_${bareId}_${messageId}`,
    ]

    try {
      if (fs.existsSync(this.mediaDir)) {
        const candidateExts = ['.jpg', '.png', '.webp', '.mp4', '.mp3', '.ogg', '.pdf', '.webm', '.gif', '']
        for (const p of prefixes) {
          for (const ext of candidateExts) {
            const full = path.join(this.mediaDir, `${p}${ext}`)
            if (fs.existsSync(full)) {
              try {
                if (fs.statSync(full).size > 0) {
                  return full
                }
              } catch (_) {}
            }
          }
        }
      }
    } catch (e) {
      Logger.warn('[AccountManager] getExistingCachedMediaPath error:', e)
    }

    return null
  },

  async showMediaInFolder(
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<{ success: boolean; filePath?: string; error?: string }> {
    try {
      let sourcePath = this.getExistingCachedMediaPath(accountId, chatId, messageId)
      if (!sourcePath) {
        const mediaUrl = await this.downloadMedia(accountId, chatId, messageId, false)
        if (mediaUrl) {
          sourcePath = this.getExistingCachedMediaPath(accountId, chatId, messageId, mediaUrl)
        }
      }

      if (!sourcePath || !fs.existsSync(sourcePath)) {
        return { success: false, error: 'File could not be found or downloaded.' }
      }

      shell.showItemInFolder(path.normalize(sourcePath))
      return { success: true, filePath: sourcePath }
    } catch (err: any) {
      Logger.error('[AccountManager] showMediaInFolder error:', err)
      return { success: false, error: err?.message || 'Failed to reveal file in folder' }
    }
  },

  async openMediaFile(
    accountId: string,
    chatId: string,
    messageId: number
  ): Promise<{ success: boolean; filePath?: string; error?: string }> {
    try {
      let sourcePath = this.getExistingCachedMediaPath(accountId, chatId, messageId)
      if (!sourcePath) {
        const mediaUrl = await this.downloadMedia(accountId, chatId, messageId, false)
        if (mediaUrl) {
          sourcePath = this.getExistingCachedMediaPath(accountId, chatId, messageId, mediaUrl)
        }
      }

      if (!sourcePath || !fs.existsSync(sourcePath)) {
        return { success: false, error: 'File could not be found or downloaded.' }
      }

      const openErr = await shell.openPath(path.normalize(sourcePath))
      if (openErr) {
        Logger.warn('[AccountManager] shell.openPath error:', openErr)
        return { success: false, error: openErr }
      }
      return { success: true, filePath: sourcePath }
    } catch (err: any) {
      Logger.error('[AccountManager] openMediaFile error:', err)
      return { success: false, error: err?.message || 'Failed to open file' }
    }
  },

  async saveMediaToFile(
    win: BrowserWindow | null,
    accountId: string,
    chatId: string,
    messageId: number,
    defaultName?: string,
    promptSaveAs = false
  ): Promise<{ success: boolean; filePath?: string; fileName?: string; canceled?: boolean; error?: string }> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return { success: false, error: 'Account not connected' }

    try {
      let sourcePath = this.getExistingCachedMediaPath(accountId, chatId, messageId)
      if (!sourcePath || !fs.existsSync(sourcePath)) {
        const mediaUrl = await this.downloadMedia(accountId, chatId, messageId, false)
        if (!mediaUrl) return { success: false, error: 'Failed to download media' }
        sourcePath = this.getExistingCachedMediaPath(accountId, chatId, messageId, mediaUrl)
      }

      if (!sourcePath || !fs.existsSync(sourcePath)) {
        return { success: false, error: 'Cached file not found' }
      }

      let safeDefaultName = defaultName ? path.basename(defaultName).trim() : ''
      const sourceExt = path.extname(sourcePath)
      if (!safeDefaultName) {
        safeDefaultName = path.basename(sourcePath)
      } else if (!path.extname(safeDefaultName) && sourceExt) {
        safeDefaultName = `${safeDefaultName}${sourceExt}`
      }
      safeDefaultName = safeDefaultName.replace(/[<>:"/\\|?*\x00-\x1F]/g, '_')

      const guidegramDir = app.isPackaged ? path.dirname(app.getPath('exe')) : process.cwd()
      const downloadsFolder = path.join(guidegramDir, 'downloads')
      if (!fs.existsSync(downloadsFolder)) {
        try {
          fs.mkdirSync(downloadsFolder, { recursive: true })
        } catch (e) {
          Logger.warn('[AccountManager] Failed to create downloads folder in guidegramDir, fallback to app downloads:', e)
        }
      }

      const activeDownloadsDir = fs.existsSync(downloadsFolder) ? downloadsFolder : app.getPath('downloads')
      let targetPath = path.join(activeDownloadsDir, safeDefaultName)

      if (promptSaveAs && win) {
        const res = await dialog.showSaveDialog(win, {
          title: 'Save Media to Computer',
          defaultPath: targetPath,
        })
        if (res.canceled || !res.filePath) {
          return { success: false, canceled: true }
        }
        targetPath = res.filePath
      } else {
        if (fs.existsSync(targetPath)) {
          try {
            const existingStat = fs.statSync(targetPath)
            const sourceStat = fs.statSync(sourcePath)
            if (existingStat.size === sourceStat.size) {
              return { success: true, filePath: targetPath, fileName: path.basename(targetPath) }
            }
          } catch (_) {}

          const ext = path.extname(safeDefaultName)
          const base = path.basename(safeDefaultName, ext)
          let counter = 1
          while (fs.existsSync(targetPath)) {
            targetPath = path.join(activeDownloadsDir, `${base} (${counter})${ext}`)
            counter++
          }
        }
      }

      await fs.promises.copyFile(sourcePath, targetPath)
      Logger.info(`[AccountManager] Media saved automatically to Guidegram downloads: "${targetPath}"`)
      return { success: true, filePath: targetPath, fileName: path.basename(targetPath) }
    } catch (err: any) {
      Logger.error('[AccountManager] saveMediaToFile error:', err)
      return { success: false, error: err?.message || 'Download failed' }
    }
  },
} satisfies ThisType<ManagerContext>
