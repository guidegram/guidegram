import { ActiveStoriesResult, ActiveStoryPeer, StoryItemPayload, PeerStoriesPayload } from '../types'
import { Logger } from '../logger'
import { extractStrippedThumb } from '../helpers/mediaHelpers'
import { ManagerContext } from './managerContext'

export const storiesReadMethods = {
  async getAllStories(accountId: string): Promise<ActiveStoriesResult> {
    const empty: ActiveStoriesResult = { peers: [], totalCount: 0, hasMore: false }
    const holder = this.clients.get(accountId)
    if (!holder?.client) return empty

    try {
      const collected = new Map<string, ActiveStoryPeer>()
      let state: string | undefined
      let next = false
      let hasMore = false

      // The initial response is normally enough for the story rings, but follow
      // Telegram's pagination protocol for accounts that follow many peers.
      for (let page = 0; page < 5; page++) {
        const request: any = { _: 'stories.getAllStories' }
        if (next && state) {
          request.next = true
          request.state = state
        }

        const res: any = await holder.client.call(request)
        state = res.state || state
        hasMore = Boolean(res.hasMore)

        const users = new Map<string, any>(
          (res.users || []).map((user: any) => [String(user.id), user])
        )
        const chats = new Map<string, any>(
          (res.chats || []).map((chat: any) => [String(chat.id), chat])
        )

        for (const peerStories of res.peerStories || []) {
          const rawPeer = peerStories?.peer
          if (!rawPeer) continue

          let peerId = ''
          let entityId = ''
          let isSelf = false

          if (rawPeer._ === 'peerUser') {
            entityId = String(rawPeer.userId)
            peerId = entityId
          } else if (rawPeer._ === 'peerChat') {
            entityId = String(rawPeer.chatId)
            peerId = `-${entityId}`
          } else if (rawPeer._ === 'peerChannel') {
            entityId = String(rawPeer.channelId)
            peerId = `-100${entityId}`
          } else if (rawPeer._ === 'peerSelf') {
            entityId = String(holder.info.id)
            peerId = entityId
            isSelf = true
          } else {
            continue
          }

          // Telegram normally returns our own stories as peerSelf, but some
          // layers/accounts return peerUser with our own ID instead.
          if (rawPeer._ === 'peerUser' && entityId === String(holder.info.id)) {
            isSelf = true
          }

          const stories = (peerStories.stories || []).filter(
            (story: any) => story?._ === 'storyItem'
          )
          if (stories.length === 0) continue

          const entity = users.get(entityId) || chats.get(entityId)
          const fullName = entity
            ? [entity.firstName, entity.lastName].filter(Boolean).join(' ')
            : ''
          const selfName = [holder.info.firstName, holder.info.lastName]
            .filter(Boolean)
            .join(' ')
          const title =
            (isSelf ? selfName || entity?.title : fullName || entity?.title) ||
            entity?.username ||
            (isSelf ? 'My Story' : `Story ${peerId}`)

          const storyIds = stories.map((story: any) => Number(story.id) || 0)
          const maxStoryId = Math.max(...storyIds)
          const maxReadId =
            peerStories.maxReadId !== undefined
              ? Number(peerStories.maxReadId)
              : undefined
          const hasUnread = isSelf
            ? false
            : maxReadId === undefined || storyIds.some((id: number) => id > maxReadId)

          collected.set(peerId, {
            peerId,
            title,
            username: entity?.username || (isSelf ? holder.info.username : undefined),
            maxStoryId,
            maxReadId,
            storyCount: stories.length,
            hasUnread,
            isSelf,
          })
        }

        if (!hasMore || !state) break
        next = true
      }

      // Keep the server's ordering within each bucket: own stories first,
      // then peers with unseen stories, then fully-read peers.
      const peers = [...collected.values()]
      const bucket = (peer: ActiveStoryPeer) => (peer.isSelf ? 0 : peer.hasUnread ? 1 : 2)
      peers.sort((a, b) => bucket(a) - bucket(b))

      return {
        peers,
        totalCount: peers.length,
        hasMore,
      }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getAllStories error for ${accountId}:`, err?.message || err)
      return empty
    }
  },

  mapRawStoryItem(s: any): StoryItemPayload {
    const media = s?.media
    const mediaIsPhoto = media?._ === 'messageMediaPhoto' && Boolean(media.photo)
    const mediaIsVideo =
      media?._ === 'messageMediaDocument' &&
      Boolean(media.document) &&
      ((Array.isArray(media.document.attributes) &&
        media.document.attributes.some(
          (a: any) =>
            a?._ === 'documentAttributeVideo' ||
            a?._ === 'documentAttributeAnimated'
        )) ||
        /^video\//i.test(media.document.mimeType || ''))

    const privacy: StoryItemPayload['privacy'] = s?.closeFriends
      ? 'close_friends'
      : s?.contacts
        ? 'contacts'
        : s?.selectedContacts
          ? 'selected_contacts'
          : s?.public
            ? 'everyone'
            : undefined

    const thumb = extractStrippedThumb(media?.photo || media?.document)

    return {
      id: Number(s?.id),
      date: Number(s?.date) || 0,
      expireDate: Number(s?.expireDate) || 0,
      caption: s?.caption || s?.message || undefined,
      isVideo: mediaIsVideo,
      mediaType: mediaIsPhoto ? 'photo' : mediaIsVideo ? 'video' : 'unsupported',
      hasPhoto: mediaIsPhoto,
      hasVideo: mediaIsVideo,
      thumbnailUrl: thumb,
      isPinned: Boolean(s?.pinned),
      isPublic: Boolean(s?.public),
      isOut: Boolean(s?.out),
      privacy,
      forbidForwards: Boolean(s?.noforwards),
      viewsCount: s?.views?.viewsCount,
      forwardsCount: s?.views?.forwardsCount,
      reactionsCount: s?.views?.reactionsCount,
      hasViewers: Boolean(s?.views?.hasViewers),
    } satisfies StoryItemPayload
  },

  async getPeerStories(accountId: string, peerId: string): Promise<PeerStoriesPayload | null> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return null

    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'stories.getPeerStories',
        peer: inputPeer,
      })

      const rawStories = (res.stories?.stories || []).filter((s: any) => s?._ === 'storyItem')
      const stories = rawStories.map((s: any) => this.mapRawStoryItem(s))

      return {
        peerId,
        maxReadId: res.stories?.maxReadId,
        stories,
      }
    } catch (err: any) {
      Logger.warn(`[AccountManager] getPeerStories error for ${peerId}:`, err?.message || err)
      return null
    }
  },

  async readStories(accountId: string, peerId: string, maxId: number): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false

    try {
      const inputPeer = await this.resolveInputPeer(accountId, peerId)
      await holder.client.call({
        _: 'stories.readStories',
        peer: inputPeer,
        maxId,
      })
      return true
    } catch (err: any) {
      Logger.warn(`[AccountManager] readStories error for ${peerId}:`, err?.message || err)
      return false
    }
  },

  async canSendStory(accountId: string, peerId?: string): Promise<boolean> {
    const holder = this.clients.get(accountId)
    if (!holder?.client) return false
    try {
      const targetPeer =
        !peerId || peerId === 'self' || peerId === accountId
          ? { _: 'inputPeerSelf' }
          : await this.resolveInputPeer(accountId, peerId)
      const res: any = await holder.client.call({
        _: 'stories.canSendStory',
        peer: targetPeer,
      } as any)
      return Boolean(res)
    } catch (err: any) {
      Logger.warn(`[AccountManager] canSendStory error:`, err?.message || err)
      return false
    }
  },
} satisfies ThisType<ManagerContext>
