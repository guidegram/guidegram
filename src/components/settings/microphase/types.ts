export type MicrophaseAccent =
  | 'primary'
  | 'cyan'
  | 'emerald'
  | 'amber'
  | 'purple'
  | 'rose'
  | 'sky'
  | 'indigo'

export interface MicrophaseFieldOption {
  value: string
  label: string
}

export interface MicrophaseFieldSpec {
  key: string
  label?: string
  placeholder?: string
  type?: 'text' | 'number' | 'textarea' | 'checkbox' | 'select'
  defaultValue?: string | boolean
  options?: MicrophaseFieldOption[]
  colSpan?: 1 | 2 | 3
  mono?: boolean
}

export type MicrophaseValues = Record<string, string | boolean>

export interface MicrophaseRpcOpSpec {
  id: string
  title: string
  rpcName: string
  fields: MicrophaseFieldSpec[]
  buttonLabel: string
  loadingLabel?: string
  variant?: 'primary' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'purple' | 'secondary'
  ipcMethod: string
  requiredKeys?: string[]
  clearOnSuccess?: string[]
  buildArgs: (opValues: MicrophaseValues, sharedValues: MicrophaseValues) => unknown[]
  formatSuccess?: (
    res: unknown,
    opValues: MicrophaseValues,
    sharedValues: MicrophaseValues
  ) => string
  errorLabel?: string
}

export interface MicrophaseSuiteSpec {
  id: string
  phase: string
  title: string
  subtitle?: string
  accent?: MicrophaseAccent
  dir?: 'rtl' | 'ltr'
  emptyHint?: string
  sharedFields?: MicrophaseFieldSpec[]
  operations: MicrophaseRpcOpSpec[]
}
