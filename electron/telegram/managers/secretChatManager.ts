import { Logger } from '../logger'
import { SecretChatCrypto } from '../secretChatCrypto'
import { toLong } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'

export const secretChatMethods = {
  async getDhConfig(accountId: string, version = 0, randomLength = 256): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      return await holder.client.call({
        _: 'messages.getDhConfig',
        version,
        randomLength,
      } as any)
    } catch (err) {
      Logger.warn('[AccountManager] getDhConfig error:', err)
      return null
    }
  },

  async requestEncryption(accountId: string, userId: string, gAHex?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const targetUser: any = await this.resolveInputPeer(accountId, userId)
      const inputUser =
        targetUser._ === 'inputPeerUser'
          ? { _: 'inputUser', userId: targetUser.userId, accessHash: targetUser.accessHash }
          : { _: 'inputUserSelf' }

      const randomId = Math.floor(Math.random() * 2147483647)
      let gA: Buffer
      if (gAHex) {
        gA = Buffer.from(gAHex, 'hex')
      } else {
        const prime = SecretChatCrypto.getStandardGroup14Prime()
        const keyPair = SecretChatCrypto.generateDhKeyPair(prime, 3)
        gA = keyPair.publicKey
      }

      return await holder.client.call({
        _: 'messages.requestEncryption',
        userId: inputUser,
        randomId,
        gA,
      } as any)
    } catch (err: any) {
      Logger.warn('[AccountManager] requestEncryption error:', err?.message || err)
      throw err
    }
  },

  async acceptEncryption(
    accountId: string,
    chatId: number,
    accessHash: string,
    gBHex?: string,
    keyFingerprint?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      let gB: Buffer
      let finalFingerprint: string
      if (gBHex && keyFingerprint) {
        gB = Buffer.from(gBHex, 'hex')
        finalFingerprint = keyFingerprint
      } else {
        const prime = SecretChatCrypto.getStandardGroup14Prime()
        const keyPair = SecretChatCrypto.generateDhKeyPair(prime, 3)
        gB = gBHex ? Buffer.from(gBHex, 'hex') : keyPair.publicKey
        const authDetails = SecretChatCrypto.deriveAuthKeyDetails(keyPair.privateKey)
        finalFingerprint = keyFingerprint || authDetails.fingerprint.toString()
      }
      return await holder.client.call({
        _: 'messages.acceptEncryption',
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(chatId),
          accessHash: toLong(accessHash),
        },
        gB,
        keyFingerprint: toLong(finalFingerprint),
      } as any)
    } catch (err: any) {
      Logger.warn('[AccountManager] acceptEncryption error:', err?.message || err)
      throw err
    }
  },

  async discardEncryption(accountId: string, chatId: number, deleteHistory = true): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'messages.discardEncryption',
        chatId: Number(chatId),
        deleteHistory: Boolean(deleteHistory),
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] discardEncryption error:', err)
      return false
    }
  },

  async setEncryptedTyping(
    accountId: string,
    chatId: number,
    accessHash: string,
    typing = true
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'messages.setEncryptedTyping',
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(chatId),
          accessHash: toLong(accessHash),
        },
        typing: Boolean(typing),
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] setEncryptedTyping error:', err)
      return false
    }
  },

  async readEncryptedHistory(
    accountId: string,
    chatId: number,
    accessHash: string,
    maxDate = Math.floor(Date.now() / 1000)
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'messages.readEncryptedHistory',
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(chatId),
          accessHash: toLong(accessHash),
        },
        maxDate,
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] readEncryptedHistory error:', err)
      return false
    }
  },

  async sendEncrypted(
    accountId: string,
    chatId: number,
    accessHash: string,
    dataHex: string,
    silent = false
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const data = Buffer.from(dataHex, 'hex')
      const randomId = toLong(Math.floor(Math.random() * 10000000000))
      return await holder.client.call({
        _: 'messages.sendEncrypted',
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(chatId),
          accessHash: toLong(accessHash),
        },
        randomId,
        data,
        silent: Boolean(silent),
      } as any)
    } catch (err: any) {
      Logger.warn('[AccountManager] sendEncrypted error:', err?.message || err)
      throw err
    }
  },

  async sendEncryptedService(
    accountId: string,
    chatId: number,
    accessHash: string,
    dataHex: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const data = Buffer.from(dataHex, 'hex')
      const randomId = toLong(Math.floor(Math.random() * 10000000000))
      return await holder.client.call({
        _: 'messages.sendEncryptedService',
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(chatId),
          accessHash: toLong(accessHash),
        },
        randomId,
        data,
      } as any)
    } catch (err: any) {
      Logger.warn('[AccountManager] sendEncryptedService error:', err?.message || err)
      throw err
    }
  },

  async sendEncryptedFile(
    accountId: string,
    chatId: number,
    accessHash: string,
    dataHex: string,
    fileInput: {
      id: string | number
      accessHash: string | number
      size?: number
      dcId?: number
      keyFingerprint?: number
      _?: string
    },
    silent = false
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const data = Buffer.from(dataHex, 'hex')
      const randomId = toLong(Math.floor(Math.random() * 10000000000))
      const encryptedFile = fileInput?._ ? fileInput : {
        _: 'inputEncryptedFile',
        id: toLong(fileInput.id),
        accessHash: toLong(fileInput.accessHash),
      }
      return await holder.client.call({
        _: 'messages.sendEncryptedFile',
        peer: {
          _: 'inputEncryptedChat',
          chatId: Number(chatId),
          accessHash: toLong(accessHash),
        },
        randomId,
        data,
        file: encryptedFile,
        silent: Boolean(silent),
      } as any)
    } catch (err: any) {
      Logger.warn('[AccountManager] sendEncryptedFile error:', err?.message || err)
      throw err
    }
  },
} satisfies ThisType<ManagerContext>
