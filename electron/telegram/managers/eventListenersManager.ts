import { TelegramClient } from '@mtcute/node'
import { ManagerContext } from './managerContext'
import { attachConnectionStateHandler } from './eventConnectionHandlers'
import { attachNewMessageHandler } from './eventNewMessageHandler'
import { attachMessageLifecycleHandlers } from './eventMessageLifecycleHandlers'
import { handleNotifyAndReadRawUpdate } from './eventRawUpdateHandlersPart1'
import { handleUserRawUpdate } from './eventRawUserHandlers'
import { handleMessageMetaRawUpdate } from './eventRawMessageMetaHandlers'

export const eventListenersMethods = {
  setupEventListeners(accountId: string, client: TelegramClient): void {
    attachConnectionStateHandler(this, accountId, client)
    attachNewMessageHandler(this, accountId, client)
    attachMessageLifecycleHandlers(this, accountId, client)

    client.onRawUpdate.add((rawUpdateInfo: any) => {
      try {
        const update = rawUpdateInfo?.update || rawUpdateInfo
        if (!update || !update._) return
        if (handleNotifyAndReadRawUpdate(this, accountId, update)) return
        if (handleUserRawUpdate(this, accountId, update)) return
        handleMessageMetaRawUpdate(this, accountId, update)
      } catch (_) {}
    })
  },
} satisfies ThisType<ManagerContext>
