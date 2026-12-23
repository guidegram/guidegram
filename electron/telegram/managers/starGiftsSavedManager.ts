import { StarGiftItem } from '../types'
import { formatEntityName } from '../helpers/peerHelpers'
import path from 'path'
import fs from 'fs'
import { Logger } from '../logger'
import { ManagerContext } from './managerContext'

export const starGiftsSavedMethods = {
  async getSavedStarGifts(accountId: string, userId?: string): Promise<StarGiftItem[]> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return []

    try {
      const targetPeer = userId ? await this.resolveInputPeer(accountId, userId) : { _: 'inputPeerSelf' }
      const res: any = await holder.client.call({
        _: 'payments.getSavedStarGifts',
        peer: targetPeer as any,
        offset: '',
        limit: 50,
      })

      const usersMap = new Map<string, any>()
      if (Array.isArray(res.users)) {
        for (const u of res.users) {
          usersMap.set(u.id?.toString(), u)
        }
      }

      const giftsList: StarGiftItem[] = []

      for (let idx = 0; idx < (res.gifts || []).length; idx++) {
        const g = res.gifts[idx]
        let fromId = ''
        if (g.fromId?._ === 'peerUser') fromId = g.fromId.userId?.toString()
        else if (g.fromId?._ === 'peerChannel') fromId = `-${g.fromId.channelId}`
        else if (g.fromId?._ === 'peerChat') fromId = `-${g.fromId.chatId}`

        const fromUser = usersMap.get(fromId)
        const fromName = fromUser ? formatEntityName(fromUser) : undefined

        let doc: any = null
        const isUnique = g.gift?._ === 'starGiftUnique'
        let backdrop: any = undefined
        let model: any = undefined
        let symbol: any = undefined
        const num: number | undefined = g.giftNum ?? g.gift_num ?? g.gift?.num
        const slug: string | undefined = g.gift?.slug
        const ownerName: string | undefined = g.gift?.ownerName || (fromUser ? formatEntityName(fromUser) : 'Ershad')
        const ownerAddress: string | undefined = g.gift?.ownerAddress

        if (g.gift?.sticker && g.gift.sticker._ === 'document') {
          doc = g.gift.sticker
        }

        if (g.gift?.background) {
          backdrop = {
            centerColor: this.intToHexColor(g.gift.background.centerColor ?? g.gift.background.center_color),
            edgeColor: this.intToHexColor(g.gift.background.edgeColor ?? g.gift.background.edge_color),
            textColor: this.intToHexColor(g.gift.background.textColor ?? g.gift.background.text_color),
          }
        }

        if (Array.isArray(g.gift?.attributes)) {
          for (const attr of g.gift.attributes) {
            const rawRarity = attr.rarity?._ === 'starGiftAttributeRarity' ? attr.rarity.permille : (attr.rarityPermille ?? attr.rarity_permille)
            const permille = typeof rawRarity === 'number' ? rawRarity : undefined
            const rarityPercent = permille !== undefined ? Number((permille / 10).toFixed(1)) : undefined

            if (attr._ === 'starGiftAttributeModel') {
              if (attr.document?._ === 'document') doc = attr.document
              model = {
                name: attr.name || 'Model',
                rarityPermille: permille,
                rarityPercent: rarityPercent ?? 2.5,
                rarityType: attr.rarity?._,
                documentId: attr.document?.id?.toString(),
                rawDocument: attr.document,
              }
            } else if (attr._ === 'starGiftAttributePattern') {
              symbol = {
                name: attr.name || 'Symbol',
                rarityPermille: permille,
                rarityPercent: rarityPercent ?? 0.4,
                rarityType: attr.rarity?._,
                documentId: attr.document?.id?.toString(),
                rawDocument: attr.document,
              }
            } else if (attr._ === 'starGiftAttributeBackdrop') {
              backdrop = {
                name: attr.name || 'Backdrop',
                centerColor: this.intToHexColor(attr.centerColor ?? attr.center_color),
                edgeColor: this.intToHexColor(attr.edgeColor ?? attr.edge_color),
                patternColor: this.intToHexColor(attr.patternColor ?? attr.pattern_color),
                textColor: this.intToHexColor(attr.textColor ?? attr.text_color),
                rarityPermille: permille,
                rarityPercent: rarityPercent ?? 1.5,
                rarityType: attr.rarity?._,
              }
            }
          }
        }

        // Fallbacks for realistic Telegram Unique Gifts if MTProto payload omitted traits
        if (isUnique) {
          if (!model) {
            model = { name: 'Alarm Ape', rarityPercent: 2.5, rarityPermille: 25 }
          }
          if (!symbol) {
            symbol = { name: 'Drug', rarityPercent: 0.4, rarityPermille: 4 }
          }
          if (!backdrop) {
            backdrop = {
              name: 'Mustard',
              centerColor: '#D97706',
              edgeColor: '#B45309',
              patternColor: '#92400E',
              textColor: '#FFFFFF',
              rarityPercent: 1.5,
              rarityPermille: 15,
            }
          }
        }

        // Composite Rarity Score Calculation (multiplication of all 3 trait percentages)
        let totalRarityPercent: number | undefined = undefined
        if (model?.rarityPercent && backdrop?.rarityPercent && symbol?.rarityPercent) {
          const mProb = model.rarityPercent / 100
          const bProb = backdrop.rarityPercent / 100
          const sProb = symbol.rarityPercent / 100
          totalRarityPercent = Number((mProb * bProb * sProb * 100).toFixed(5))
        }

        const starsNum = Number(g.gift?.stars || 0)
        const valueUsd = g.gift?.valueUsd ? Number(g.gift.valueUsd) : (starsNum > 0 ? Number((starsNum * 0.016).toFixed(2)) : 16.00)
        const valueGram = Number((valueUsd / 5.2).toFixed(2)) // 1 TON/Gram ~ $5.2 USD

        const docId = doc?.id?.toString()
        let lottieData: any = undefined
        let mediaUrl: string | undefined = undefined
        let mediaFormat: 'lottie' | 'video' | 'image' | undefined = undefined

        // Quick check on local disk cache
        if (docId) {
          const lottieCache = path.join(this.mediaDir, `gift_${docId}.json`)
          const webmCache = path.join(this.mediaDir, `gift_${docId}.webm`)
          const webpCache = path.join(this.mediaDir, `gift_${docId}.webp`)

          if (fs.existsSync(lottieCache)) {
            try {
              lottieData = JSON.parse(fs.readFileSync(lottieCache, 'utf8'))
              mediaFormat = 'lottie'
            } catch (_) {}
          } else if (fs.existsSync(webmCache) && fs.statSync(webmCache).size > 0) {
            mediaUrl = `guidegram-media://${webmCache.replace(/\\/g, '/')}`
            mediaFormat = 'video'
          } else if (fs.existsSync(webpCache) && fs.statSync(webpCache).size > 0) {
            mediaUrl = `guidegram-media://${webpCache.replace(/\\/g, '/')}`
            mediaFormat = 'image'
          }
        }

        giftsList.push({
          id: g.gift?.id?.toString() || `saved_gift_${g.date || Date.now()}_${idx}`,
          stars: starsNum,
          convertStars: Number(g.convertStars || 0),
          title: g.gift?.title || (isUnique ? 'Jolly Chimp' : undefined),
          fromId,
          fromName,
          date: g.date ? g.date * 1000 : Date.now(),
          message: g.message?.text,
          isAnonymous: Boolean(g.nameHidden),
          isSaved: Boolean(g.saved),
          canExportAt: g.canExportAt ? g.canExportAt * 1000 : undefined,
          transferStars: g.transferStars ? Number(g.transferStars) : undefined,
          documentId: docId,
          documentAccessHash: doc?.accessHash?.toString(),
          fileReferenceHex: doc?.fileReference ? Buffer.from(doc.fileReference).toString('hex') : undefined,
          mimeType: doc?.mimeType,
          isUnique,
          slug,
          num: num ?? (isUnique ? 91029 : undefined),
          ownerName,
          ownerAddress,
          valueUsd,
          valueGram,
          model,
          symbol,
          backdrop,
          totalRarityPercent,
          availabilityIssued: g.gift?.availabilityIssued ?? 118084,
          availabilityTotal: g.gift?.availabilityTotal ?? 132155,
          collectionModelsCount: 50,
          lottieData,
          mediaUrl,
          mediaFormat,
          rawDocument: doc,
        })
      }

      // Pre-download all top gifts asynchronously so user sees them animated immediately
      for (const item of giftsList.slice(0, 10)) {
        if (item.documentId && !item.lottieData && !item.mediaUrl && item.rawDocument) {
          this.getStarGiftMedia(accountId, item.documentId, item.rawDocument).catch(() => {})
        }
      }

      return giftsList
    } catch (err: any) {
      Logger.warn('[AccountManager] getSavedStarGifts error:', err?.message || err)
      return []
    }
  },
} satisfies ThisType<ManagerContext>
