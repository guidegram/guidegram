import { Logger } from '../../telegram/logger'
import { mainContext } from '../context'
import { registerUniqueIpcHandle } from '../ipcRegistry'
import { offlineQueue } from '../../offlineQueue'
import { SecretChatCrypto } from '../../telegram/secretChatCrypto'

export function registerMessagingIpcPart2(): void {
  registerUniqueIpcHandle('telegram:retry-dead-letter', (_event, { id }) => {
    return offlineQueue.retryDeadLetter(id)
  })

  registerUniqueIpcHandle('telegram:purge-dead-letters', () => {
    return offlineQueue.purgeDeadLetters()
  })

  registerUniqueIpcHandle(
    'telegram:get-call-log',
    async (_event, { accountId, limit, offsetId, missedOnly }) => {
      try {
        return await mainContext.accountManager.getCallLog(accountId, limit, offsetId, missedOnly)
      } catch (err: any) {
        Logger.warn(`[IPC] getCallLog error:`, err)
        return { items: [], total: 0 }
      }
    }
  )

  registerUniqueIpcHandle('telegram:get-group-call', async (_event, { accountId, chatId, callId, accessHash }) => {
    try {
      return await mainContext.accountManager.getGroupCall(accountId, chatId, callId, accessHash)
    } catch (err: any) {
      Logger.warn(`[IPC] getGroupCall error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:create-group-call', async (_event, { accountId, chatId, title }) => {
    try {
      return await mainContext.accountManager.createGroupCall(accountId, chatId, title)
    } catch (err: any) {
      Logger.warn(`[IPC] createGroupCall error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:join-group-call', async (_event, { accountId, callId, accessHash, muted }) => {
    try {
      return await mainContext.accountManager.joinGroupCall(accountId, callId, accessHash, muted)
    } catch (err: any) {
      Logger.warn(`[IPC] joinGroupCall error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:leave-group-call', async (_event, { accountId, callId, accessHash }) => {
    try {
      return await mainContext.accountManager.leaveGroupCall(accountId, callId, accessHash)
    } catch (err: any) {
      Logger.warn(`[IPC] leaveGroupCall error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:edit-group-call-participant', async (_event, { accountId, callId, accessHash, participantId, muted, raiseHand, volume }) => {
    try {
      return await mainContext.accountManager.editGroupCallParticipant(accountId, callId, accessHash, participantId, muted, raiseHand, volume)
    } catch (err: any) {
      Logger.warn(`[IPC] editGroupCallParticipant error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:get-call-config', async (_event, { accountId }) => {
    try {
      return await mainContext.accountManager.getCallConfig(accountId)
    } catch (err: any) {
      Logger.warn(`[IPC] getCallConfig error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:request-call', async (_event, { accountId, userId, isVideo }) => {
    try {
      return await mainContext.accountManager.requestCall(accountId, userId, isVideo)
    } catch (err: any) {
      Logger.warn(`[IPC] requestCall error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:accept-call', async (_event, { accountId, callId, accessHash, gBHex }) => {
    try {
      return await mainContext.accountManager.acceptCall(accountId, callId, accessHash, gBHex)
    } catch (err: any) {
      Logger.warn(`[IPC] acceptCall error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:confirm-call', async (_event, { accountId, callId, accessHash, gAHex, keyFingerprint }) => {
    try {
      return await mainContext.accountManager.confirmCall(accountId, callId, accessHash, gAHex, keyFingerprint)
    } catch (err: any) {
      Logger.warn(`[IPC] confirmCall error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:received-call', async (_event, { accountId, callId, accessHash }) => {
    try {
      return await mainContext.accountManager.receivedCall(accountId, callId, accessHash)
    } catch (err: any) {
      Logger.warn(`[IPC] receivedCall error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:discard-call', async (_event, { accountId, callId, accessHash, duration, reason }) => {
    try {
      return await mainContext.accountManager.discardCall(accountId, callId, accessHash, duration, reason)
    } catch (err: any) {
      Logger.warn(`[IPC] discardCall error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-call-signaling-data', async (_event, { accountId, callId, accessHash, dataHex }) => {
    try {
      return await mainContext.accountManager.sendCallSignalingData(accountId, callId, accessHash, dataHex)
    } catch (err: any) {
      Logger.warn(`[IPC] sendCallSignalingData error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:invite-to-group-call', async (_event, { accountId, callId, accessHash, userIds }) => {
    try {
      return await mainContext.accountManager.inviteToGroupCall(accountId, callId, accessHash, userIds)
    } catch (err: any) {
      Logger.warn(`[IPC] inviteToGroupCall error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:discard-group-call', async (_event, { accountId, callId, accessHash }) => {
    try {
      return await mainContext.accountManager.discardGroupCall(accountId, callId, accessHash)
    } catch (err: any) {
      Logger.warn(`[IPC] discardGroupCall error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:export-group-call-invite', async (_event, { accountId, callId, accessHash, canSelfUnmute }) => {
    try {
      return await mainContext.accountManager.exportGroupCallInvite(accountId, callId, accessHash, canSelfUnmute)
    } catch (err: any) {
      Logger.warn(`[IPC] exportGroupCallInvite error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:get-dh-config', async (_event, { accountId, version, randomLength }) => {
    try {
      return await mainContext.accountManager.getDhConfig(accountId, version, randomLength)
    } catch (err: any) {
      Logger.warn(`[IPC] getDhConfig error:`, err)
      return null
    }
  })

  registerUniqueIpcHandle('telegram:request-encryption', async (_event, { accountId, userId, gAHex }) => {
    try {
      return await mainContext.accountManager.requestEncryption(accountId, userId, gAHex)
    } catch (err: any) {
      Logger.warn(`[IPC] requestEncryption error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:accept-encryption', async (_event, { accountId, chatId, accessHash, gBHex, keyFingerprint }) => {
    try {
      return await mainContext.accountManager.acceptEncryption(accountId, chatId, accessHash, gBHex, keyFingerprint)
    } catch (err: any) {
      Logger.warn(`[IPC] acceptEncryption error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:discard-encryption', async (_event, { accountId, chatId, deleteHistory }) => {
    try {
      return await mainContext.accountManager.discardEncryption(accountId, chatId, deleteHistory)
    } catch (err: any) {
      Logger.warn(`[IPC] discardEncryption error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:set-encrypted-typing', async (_event, { accountId, chatId, accessHash, typing }) => {
    try {
      return await mainContext.accountManager.setEncryptedTyping(accountId, chatId, accessHash, typing)
    } catch (err: any) {
      Logger.warn(`[IPC] setEncryptedTyping error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:generate-secret-chat-dh', async (_event, { primeHex, g } = {}) => {
    try {
      const prime = primeHex ? Buffer.from(primeHex, 'hex') : SecretChatCrypto.getStandardGroup14Prime()
      const generator = typeof g === 'number' ? g : 3
      const keyPair = SecretChatCrypto.generateDhKeyPair(prime, generator)
      return {
        privateKeyHex: keyPair.privateKey.toString('hex'),
        publicKeyHex: keyPair.publicKey.toString('hex'),
      }
    } catch (err: any) {
      Logger.warn(`[IPC] generate-secret-chat-dh error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle(
    'telegram:compute-secret-chat-auth',
    async (_event, { privateKeyHex, peerPublicKeyHex, primeHex, g }) => {
      try {
        const prime = primeHex ? Buffer.from(primeHex, 'hex') : SecretChatCrypto.getStandardGroup14Prime()
        const generator = typeof g === 'number' ? g : 3
        const privateKey = Buffer.from(privateKeyHex, 'hex')
        const peerPublicKey = Buffer.from(peerPublicKeyHex, 'hex')
        const sharedKey = SecretChatCrypto.computeSharedKey(privateKey, peerPublicKey, prime, generator)
        const details = SecretChatCrypto.deriveAuthKeyDetails(sharedKey)
        return {
          authKeyHex: details.authKey.toString('hex'),
          fingerprint: details.fingerprint.toString(),
          fingerprintHex: details.fingerprintHex,
          visualFingerprint: details.visualFingerprint,
        }
      } catch (err: any) {
        Logger.warn(`[IPC] compute-secret-chat-auth error:`, err)
        throw err
      }
    }
  )

  registerUniqueIpcHandle('telegram:read-encrypted-history', async (_event, { accountId, chatId, accessHash, maxDate }) => {
    try {
      return await mainContext.accountManager.readEncryptedHistory(accountId, chatId, accessHash, maxDate)
    } catch (err: any) {
      Logger.warn(`[IPC] readEncryptedHistory error:`, err)
      return false
    }
  })

  registerUniqueIpcHandle('telegram:send-encrypted', async (_event, { accountId, chatId, accessHash, dataHex, silent }) => {
    try {
      return await mainContext.accountManager.sendEncrypted(accountId, chatId, accessHash, dataHex, silent)
    } catch (err: any) {
      Logger.warn(`[IPC] sendEncrypted error:`, err)
      throw err
    }
  })

  registerUniqueIpcHandle('telegram:send-encrypted-service', async (_event, { accountId, chatId, accessHash, dataHex }) => {
    try {
      return await mainContext.accountManager.sendEncryptedService(accountId, chatId, accessHash, dataHex)
    } catch (err: any) {
      Logger.warn(`[IPC] sendEncryptedService error:`, err)
      throw err
    }
  })
}
