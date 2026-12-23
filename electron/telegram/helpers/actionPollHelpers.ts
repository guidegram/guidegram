import { MessageItem, PollItem, PollOptionItem } from '../types'

export { parseMessageAction } from './messageActionParser'

export function extractExtraMediaInfo(rawMedia: any): {
  mediaType?: MessageItem['mediaType']
  mediaMeta?: Record<string, any>
} {
  if (!rawMedia) return {}
  switch (rawMedia._) {
    case 'messageMediaDice':
      return {
        mediaType: 'dice',
        mediaMeta: { emoticon: rawMedia.emoticon || '🎲', value: rawMedia.value },
      }
    case 'messageMediaGeo':
    case 'messageMediaGeoLive': {
      const geo = rawMedia.geo
      if (geo && geo._ === 'geoPoint') {
        return {
          mediaType: 'geo',
          mediaMeta: { lat: geo.lat, lng: geo.long, period: rawMedia.period },
        }
      }
      return { mediaType: 'geo', mediaMeta: {} }
    }
    case 'messageMediaVenue': {
      const geo = rawMedia.geo
      return {
        mediaType: 'venue',
        mediaMeta: {
          lat: geo?.lat,
          lng: geo?.long,
          title: rawMedia.title || 'Location',
          address: rawMedia.address || '',
          provider: rawMedia.provider || '',
        },
      }
    }
    case 'messageMediaContact':
      return {
        mediaType: 'contact',
        mediaMeta: {
          firstName: rawMedia.firstName || '',
          lastName: rawMedia.lastName || '',
          phoneNumber: rawMedia.phoneNumber || '',
          userId: rawMedia.userId ? String(rawMedia.userId) : undefined,
        },
      }
    case 'messageMediaInvoice':
      return {
        mediaType: 'invoice',
        mediaMeta: {
          title: rawMedia.title || 'Invoice',
          description: rawMedia.description || '',
          currency: rawMedia.currency || 'XTR',
          totalAmount: rawMedia.totalAmount != null ? Number(rawMedia.totalAmount) : 0,
          test: Boolean(rawMedia.test),
        },
      }
    case 'messageMediaGame':
      return {
        mediaType: 'game',
        mediaMeta: {
          title: rawMedia.game?.title || 'Game',
          description: rawMedia.game?.description || '',
          shortName: rawMedia.game?.shortName || '',
        },
      }
    case 'messageMediaGiveaway':
    case 'messageMediaGiveawayResults':
      return {
        mediaType: 'giveaway',
        mediaMeta: {
          quantity: rawMedia.quantity,
          months: rawMedia.months,
          stars: rawMedia.stars != null ? Number(rawMedia.stars) : undefined,
          prizeDescription: rawMedia.prizeDescription || '',
          winnersCount: rawMedia.winnersCount,
        },
      }
    case 'messageMediaStory':
      return {
        mediaType: 'story',
        mediaMeta: {
          id: rawMedia.id,
          viaMention: Boolean(rawMedia.viaMention),
        },
      }
    default:
      return {}
  }
}

export function parsePollFromMedia(media: any, messageId: number): PollItem | undefined {
  if (!media || media._ !== 'messageMediaPoll') return undefined
  const rawPoll = media.poll
  const rawResults = media.results
  const answers: PollOptionItem[] = []

  const resultsByOption = new Map<string, { voters: number; chosen?: boolean; correct?: boolean }>()
  if (rawResults?.results && Array.isArray(rawResults.results)) {
    for (const r of rawResults.results) {
      const optKey = r.option ? Buffer.from(r.option).toString('hex') : ''
      resultsByOption.set(optKey, {
        voters: r.voters || 0,
        chosen: Boolean(r.chosen),
        correct: Boolean(r.correct),
      })
    }
  }

  if (rawPoll?.answers && Array.isArray(rawPoll.answers)) {
    for (const a of rawPoll.answers) {
      const optKey = a.option ? Buffer.from(a.option).toString('hex') : ''
      const resInfo = resultsByOption.get(optKey)
      const answerText = typeof a.text === 'string' ? a.text : a.text?.text || ''
      answers.push({
        text: answerText,
        option: optKey,
        voters: resInfo?.voters || 0,
        chosen: resInfo?.chosen || false,
        correct: resInfo?.correct || false,
      })
    }
  }

  const questionText =
    typeof rawPoll?.question === 'string'
      ? rawPoll.question
      : rawPoll?.question?.text || ''

  return {
    id: rawPoll?.id?.toString() || messageId.toString(),
    question: questionText,
    answers,
    closed: Boolean(rawPoll?.closed),
    publicVoters: Boolean(rawPoll?.publicVoters),
    multipleChoice: Boolean(rawPoll?.multipleChoice),
    quiz: Boolean(rawPoll?.quiz),
    totalVoters: rawResults?.totalVoters || 0,
    solution: rawResults?.solution || undefined,
  }
}
