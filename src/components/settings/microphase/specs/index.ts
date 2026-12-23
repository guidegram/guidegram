import { MicrophaseSuiteSpec } from '../types'
import { MESSAGES_SPECS_PART_1 } from './messagesSpecsPart1'
import { MESSAGES_SPECS_PART_2 } from './messagesSpecsPart2'
import { MESSAGES_SPECS_PART_3 } from './messagesSpecsPart3'
import { MESSAGES_SPECS_PART_4 } from './messagesSpecsPart4'
import { MESSAGES_SPECS_PART_5 } from './messagesSpecsPart5'
import { MESSAGES_SPECS_PART_6 } from './messagesSpecsPart6'
import { MESSAGES_SPECS_PART_7 } from './messagesSpecsPart7'
import { MESSAGES_SPECS_PART_8 } from './messagesSpecsPart8'
import { MESSAGES_SPECS_PART_9 } from './messagesSpecsPart9'
import { MESSAGES_SPECS_PART_10 } from './messagesSpecsPart10'
import { MESSAGES_SPECS_PART_11 } from './messagesSpecsPart11'
import { MESSAGES_SPECS_PART_12 } from './messagesSpecsPart12'
import { MESSAGES_SPECS_PART_13 } from './messagesSpecsPart13'
import { MESSAGES_SPECS_PART_14 } from './messagesSpecsPart14'
import { MESSAGES_SPECS_PART_15 } from './messagesSpecsPart15'
import { MESSAGES_SPECS_PART_16 } from './messagesSpecsPart16'
import { UPDATES_HELP_SPECS_PART_1 } from './updatesHelpSpecsPart1'
import { UPDATES_HELP_SPECS_PART_2 } from './updatesHelpSpecsPart2'
import { UPDATES_HELP_SPECS_PART_3 } from './updatesHelpSpecsPart3'
import { CHANNELS_SPECS_PART_1 } from './channelsSpecsPart1'
import { CHANNELS_SPECS_PART_2 } from './channelsSpecsPart2'
import { CHANNELS_SPECS_PART_3 } from './channelsSpecsPart3'
import { CHANNELS_SPECS_PART_4 } from './channelsSpecsPart4'
import { CHANNELS_SPECS_PART_5 } from './channelsSpecsPart5'
import { BOTS_SPECS_PART_1 } from './botsSpecsPart1'
import { BOTS_SPECS_PART_2 } from './botsSpecsPart2'
import { BOTS_SPECS_PART_3 } from './botsSpecsPart3'
import { PAYMENTS_STARS_SPECS_PART_1 } from './paymentsStarsSpecsPart1'
import { PAYMENTS_STARS_SPECS_PART_2 } from './paymentsStarsSpecsPart2'

export { CHAT_CORE_SPECS } from './chatCoreSpecs'

export const MESSAGES_SUITES_SPECS: MicrophaseSuiteSpec[] = [
  ...MESSAGES_SPECS_PART_1,
  ...MESSAGES_SPECS_PART_2,
  ...MESSAGES_SPECS_PART_3,
  ...MESSAGES_SPECS_PART_4,
  ...MESSAGES_SPECS_PART_5,
  ...MESSAGES_SPECS_PART_6,
  ...MESSAGES_SPECS_PART_7,
  ...MESSAGES_SPECS_PART_8,
  ...MESSAGES_SPECS_PART_9,
  ...MESSAGES_SPECS_PART_10,
  ...MESSAGES_SPECS_PART_11,
  ...MESSAGES_SPECS_PART_12,
  ...MESSAGES_SPECS_PART_13,
  ...MESSAGES_SPECS_PART_14,
  ...MESSAGES_SPECS_PART_15,
  ...MESSAGES_SPECS_PART_16,
]

export const UPDATES_HELP_SUITES_SPECS: MicrophaseSuiteSpec[] = [
  ...UPDATES_HELP_SPECS_PART_1,
  ...UPDATES_HELP_SPECS_PART_2,
  ...UPDATES_HELP_SPECS_PART_3,
]

export const CHANNELS_SUITES_SPECS: MicrophaseSuiteSpec[] = [
  ...CHANNELS_SPECS_PART_1,
  ...CHANNELS_SPECS_PART_2,
  ...CHANNELS_SPECS_PART_3,
  ...CHANNELS_SPECS_PART_4,
  ...CHANNELS_SPECS_PART_5,
]

export const BOTS_PAYMENTS_SUITES_SPECS: MicrophaseSuiteSpec[] = [
  ...BOTS_SPECS_PART_1,
  ...BOTS_SPECS_PART_2,
  ...BOTS_SPECS_PART_3,
  ...PAYMENTS_STARS_SPECS_PART_1,
  ...PAYMENTS_STARS_SPECS_PART_2,
]
