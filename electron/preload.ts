import { contextBridge, ipcRenderer } from 'electron'
import { windowApi } from './preload/windowApi'
import { systemApi } from './preload/systemApi'
import { authApi } from './preload/authApi'
import { proxyWarpApi } from './preload/proxyWarpApi'
import { dialogApi } from './preload/dialogApi'
import { contactsApi } from './preload/contactsApi'
import { messagingApiPart1 } from './preload/messagingApiPart1'
import { messagingApiPart2 } from './preload/messagingApiPart2'
import { channelsApi } from './preload/channelsApi'
import { mediaApi } from './preload/mediaApi'
import { securityApi } from './preload/securityApi'
import { storageApi } from './preload/storageApi'
import { botsApi } from './preload/botsApi'
import { paymentsApiPart1 } from './preload/paymentsApiPart1'
import { paymentsApiPart2 } from './preload/paymentsApiPart2'
import { rawRpcApiPart1 } from './preload/rawRpcApiPart1'
import { rawRpcApiPart2 } from './preload/rawRpcApiPart2'
import { rawRpcApiPart3 } from './preload/rawRpcApiPart3'
import { rawRpcApiPart4 } from './preload/rawRpcApiPart4'
import { rawRpcApiPart5 } from './preload/rawRpcApiPart5'
import { rawRpcApiPart6 } from './preload/rawRpcApiPart6'
import { rawRpcApiPart7 } from './preload/rawRpcApiPart7'
import { rawRpcApiPart8 } from './preload/rawRpcApiPart8'
import { rawRpcApiPart9 } from './preload/rawRpcApiPart9'
import { mcpApi } from './preload/mcpApi'

ipcRenderer.setMaxListeners(50)

const guidegramAPI = {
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

contextBridge.exposeInMainWorld('guidegram', guidegramAPI)
