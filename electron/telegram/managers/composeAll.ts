import { ComposePart1Methods, composePart1Mixins } from './composePart1'
import { ComposePart2Methods, composePart2Mixins } from './composePart2'
import { ComposePart3Methods, composePart3Mixins } from './composePart3'
import { ComposePart4Methods, composePart4Mixins } from './composePart4'

export interface AllAccountManagerMethods
  extends ComposePart1Methods,
    ComposePart2Methods,
    ComposePart3Methods,
    ComposePart4Methods {}

export const ALL_ACCOUNT_MANAGER_MIXINS = [
  ...composePart1Mixins,
  ...composePart2Mixins,
  ...composePart3Mixins,
  ...composePart4Mixins,
]
