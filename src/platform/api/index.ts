import { windowApi } from './windowApi'
import { systemApi } from './systemApi'
import { authApi } from './authApi'
import { proxyWarpApi } from './proxyWarpApi'
import { dialogApi } from './dialogApi'
import { contactsApi } from './contactsApi'
import { messagingApiPart1 } from './messagingApiPart1'
import { messagingApiPart2 } from './messagingApiPart2'
import { channelsApi } from './channelsApi'
import { mediaApi } from './mediaApi'
import { securityApi } from './securityApi'
import { storageApi } from './storageApi'
import { botsApi } from './botsApi'
import { paymentsApiPart1 } from './paymentsApiPart1'
import { paymentsApiPart2 } from './paymentsApiPart2'
import { rawRpcApiPart1 } from './rawRpcApiPart1'
import { rawRpcApiPart2 } from './rawRpcApiPart2'
import { rawRpcApiPart3 } from './rawRpcApiPart3'
import { rawRpcApiPart4 } from './rawRpcApiPart4'
import { rawRpcApiPart5 } from './rawRpcApiPart5'
import { rawRpcApiPart6 } from './rawRpcApiPart6'
import { rawRpcApiPart7 } from './rawRpcApiPart7'
import { rawRpcApiPart8 } from './rawRpcApiPart8'
import { rawRpcApiPart9 } from './rawRpcApiPart9'
import { mcpApi } from './mcpApi'

export const guidegramAPI = {
  ...windowApi,
  ...systemApi,
  ...authApi,
  ...proxyWarpApi,
  ...dialogApi,
  ...contactsApi,
  ...messagingApiPart1,
  ...messagingApiPart2,
  ...channelsApi,
  ...mediaApi,
  ...securityApi,
  ...storageApi,
  ...botsApi,
  ...paymentsApiPart1,
  ...paymentsApiPart2,
  ...rawRpcApiPart1,
  ...rawRpcApiPart2,
  ...rawRpcApiPart3,
  ...rawRpcApiPart4,
  ...rawRpcApiPart5,
  ...rawRpcApiPart6,
  ...rawRpcApiPart7,
  ...rawRpcApiPart8,
  ...rawRpcApiPart9,
  ...mcpApi,
}

export type GuidegramAPI = typeof guidegramAPI
