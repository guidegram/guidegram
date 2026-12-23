import { Logger } from '../logger'
import { SecretChatCrypto } from '../secretChatCrypto'
import { toLong } from '../helpers/peerHelpers'
import { ManagerContext } from './managerContext'

export const voipCallMethods = {
  async getCallConfig(accountId: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const res: any = await holder.client.call({
        _: 'phone.getCallConfig',
      } as any)
      return res?.data ? JSON.parse(res.data) : res
    } catch (err) {
      Logger.warn('[AccountManager] getCallConfig error:', err)
      return null
    }
  },

  async requestCall(accountId: string, userId: string, isVideo = false): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      const targetUser: any = await this.resolveInputPeer(accountId, userId)
      const inputUser =
        targetUser._ === 'inputPeerUser'
          ? { _: 'inputUser', userId: targetUser.userId, accessHash: targetUser.accessHash }
          : { _: 'inputUserSelf' }

      const randomId = Math.floor(Math.random() * 2147483647)
      const group14Prime = SecretChatCrypto.getStandardGroup14Prime()
      const dhKeyPair = SecretChatCrypto.generateDhKeyPair(group14Prime, 3)
      const commitment = SecretChatCrypto.generatePhoneCallCommitment(dhKeyPair.publicKey)

      const res: any = await holder.client.call({
        _: 'phone.requestCall',
        video: Boolean(isVideo),
        userId: inputUser,
        randomId,
        gAHash: commitment.gAHash,
        protocol: {
          _: 'phoneCallProtocol',
          udpP2p: true,
          udpReflector: true,
          minLayer: 65,
          maxLayer: 92,
          libraryVersions: ['3.0.0'],
        },
      } as any)
      return res
    } catch (err: any) {
      Logger.warn('[AccountManager] requestCall error:', err?.message || err)
      throw err
    }
  },

  async acceptCall(accountId: string, callId: string, accessHash: string, gBHex?: string): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      let gB: Buffer
      if (gBHex) {
        gB = Buffer.from(gBHex, 'hex')
      } else {
        const group14Prime = SecretChatCrypto.getStandardGroup14Prime()
        const dhKeyPair = SecretChatCrypto.generateDhKeyPair(group14Prime, 3)
        gB = dhKeyPair.publicKey
      }
      const res: any = await holder.client.call({
        _: 'phone.acceptCall',
        peer: {
          _: 'inputPhoneCall',
          id: toLong(callId),
          accessHash: toLong(accessHash),
        },
        gB,
        protocol: {
          _: 'phoneCallProtocol',
          udpP2p: true,
          udpReflector: true,
          minLayer: 65,
          maxLayer: 92,
          libraryVersions: ['3.0.0'],
        },
      } as any)
      return res
    } catch (err: any) {
      Logger.warn('[AccountManager] acceptCall error:', err?.message || err)
      throw err
    }
  },

  async confirmCall(
    accountId: string,
    callId: string,
    accessHash: string,
    gAHex?: string,
    keyFingerprint?: string
  ): Promise<any> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) throw new Error(`Account ${accountId} is not connected.`)
    try {
      let gA: Buffer
      let finalFingerprint: string
      if (gAHex && keyFingerprint) {
        gA = Buffer.from(gAHex, 'hex')
        finalFingerprint = keyFingerprint
      } else {
        const group14Prime = SecretChatCrypto.getStandardGroup14Prime()
        const dhKeyPair = SecretChatCrypto.generateDhKeyPair(group14Prime, 3)
        gA = gAHex ? Buffer.from(gAHex, 'hex') : dhKeyPair.publicKey
        const authKeyDetails = SecretChatCrypto.deriveAuthKeyDetails(dhKeyPair.privateKey)
        finalFingerprint = keyFingerprint || authKeyDetails.fingerprint.toString()
      }
      const res: any = await holder.client.call({
        _: 'phone.confirmCall',
        peer: {
          _: 'inputPhoneCall',
          id: toLong(callId),
          accessHash: toLong(accessHash),
        },
        gA,
        keyFingerprint: toLong(finalFingerprint),
        protocol: {
          _: 'phoneCallProtocol',
          udpP2p: true,
          udpReflector: true,
          minLayer: 65,
          maxLayer: 92,
          libraryVersions: ['3.0.0'],
        },
      } as any)
      return res
    } catch (err: any) {
      Logger.warn('[AccountManager] confirmCall error:', err?.message || err)
      throw err
    }
  },

  async receivedCall(accountId: string, callId: string, accessHash: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const res: any = await holder.client.call({
        _: 'phone.receivedCall',
        peer: { _: 'inputPhoneCall', id: toLong(callId), accessHash: toLong(accessHash) },
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] receivedCall error:', err)
      return false
    }
  },

  async discardCall(
    accountId: string,
    callId: string,
    accessHash: string,
    duration = 0,
    reason = 'hangup'
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const reasonObj =
        reason === 'missed'
          ? { _: 'phoneCallDiscardReasonMissed' }
          : reason === 'busy'
            ? { _: 'phoneCallDiscardReasonBusy' }
            : reason === 'disconnect'
              ? { _: 'phoneCallDiscardReasonDisconnect' }
              : { _: 'phoneCallDiscardReasonHangup' }

      const res: any = await holder.client.call({
        _: 'phone.discardCall',
        peer: { _: 'inputPhoneCall', id: toLong(callId), accessHash: toLong(accessHash) },
        duration: Math.max(0, duration),
        reason: reasonObj,
        connectionId: toLong(0),
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] discardCall error:', err)
      return false
    }
  },

  async sendCallSignalingData(
    accountId: string,
    callId: string,
    accessHash: string,
    dataHex: string
  ): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const data = Buffer.from(dataHex, 'hex')
      const res: any = await holder.client.call({
        _: 'phone.sendSignalingData',
        peer: { _: 'inputPhoneCall', id: toLong(callId), accessHash: toLong(accessHash) },
        data,
      } as any)
      return Boolean(res)
    } catch (err) {
      Logger.warn('[AccountManager] sendCallSignalingData error:', err)
      return false
    }
  },
} satisfies ThisType<ManagerContext>
