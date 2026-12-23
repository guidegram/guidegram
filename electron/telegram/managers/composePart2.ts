import { chatMiscActionsMethods } from './chatMiscActionsManager'
import { chatSettingsMethods } from './chatSettingsManager'
import { cloudFoldersMethods } from './cloudFoldersManager'
import { contactsAuditMethods } from './contactsAuditManager'
import { dialogCacheMethods } from './dialogCacheHelpers'
import { dialogManagerMethods } from './dialogManager'
import { draftWebViewMethods } from './draftWebViewManager'
import { eventListenersMethods } from './eventListenersManager'
import { folderDialogsSessionsMethods } from './folderDialogsSessionsManager'
import { forumTopicMethods } from './forumTopicManager'
import { groupCallMethods } from './groupCallManager'
import { instantViewDiscussionManagerPart1Methods } from './instantViewDiscussionManagerPart1'
import { instantViewDiscussionManagerPart2Methods } from './instantViewDiscussionManagerPart2'
import { mediaFileActionMethods } from './mediaFileActionsManager'
import { mediaManagerMethods } from './mediaManager'
import { mediaPhotoMethods } from './mediaPhotoManager'
import { messageHistoricalMethods } from './messageHistoricalManager'
import { messageHistorySearchMethods } from './messageHistorySearchManager'
import { messageMediaSendMethods } from './messageMediaSendManager'
import { messagePinReadMethods } from './messagePinReadManager'
import { messageQueryMethods } from './messageQueryManager'
import { messageReactionScheduledMethods } from './messageReactionScheduledManager'
import { messageSendMethods } from './messageSendManager'
import { onrampMethods } from './onrampManager'
import { peerResolverMethods } from './peerResolverManager'

type M0 = typeof chatMiscActionsMethods
type M1 = typeof chatSettingsMethods
type M2 = typeof cloudFoldersMethods
type M3 = typeof contactsAuditMethods
type M4 = typeof dialogCacheMethods
type M5 = typeof dialogManagerMethods
type M6 = typeof draftWebViewMethods
type M7 = typeof eventListenersMethods
type M8 = typeof folderDialogsSessionsMethods
type M9 = typeof forumTopicMethods
type M10 = typeof groupCallMethods
type M11 = typeof instantViewDiscussionManagerPart1Methods
type M12 = typeof instantViewDiscussionManagerPart2Methods
type M13 = typeof mediaFileActionMethods
type M14 = typeof mediaManagerMethods
type M15 = typeof mediaPhotoMethods
type M16 = typeof messageHistoricalMethods
type M17 = typeof messageHistorySearchMethods
type M18 = typeof messageMediaSendMethods
type M19 = typeof messagePinReadMethods
type M20 = typeof messageQueryMethods
type M21 = typeof messageReactionScheduledMethods
type M22 = typeof messageSendMethods
type M23 = typeof onrampMethods
type M24 = typeof peerResolverMethods

export interface ComposePart2Methods extends M0, M1, M2, M3, M4, M5, M6, M7, M8, M9, M10, M11, M12, M13, M14, M15, M16, M17, M18, M19, M20, M21, M22, M23, M24 {}

export const composePart2Mixins = [
  chatMiscActionsMethods,
  chatSettingsMethods,
  cloudFoldersMethods,
  contactsAuditMethods,
  dialogCacheMethods,
  dialogManagerMethods,
  draftWebViewMethods,
  eventListenersMethods,
  folderDialogsSessionsMethods,
  forumTopicMethods,
  groupCallMethods,
  instantViewDiscussionManagerPart1Methods,
  instantViewDiscussionManagerPart2Methods,
  mediaFileActionMethods,
  mediaManagerMethods,
  mediaPhotoMethods,
  messageHistoricalMethods,
  messageHistorySearchMethods,
  messageMediaSendMethods,
  messagePinReadMethods,
  messageQueryMethods,
  messageReactionScheduledMethods,
  messageSendMethods,
  onrampMethods,
  peerResolverMethods,
]
