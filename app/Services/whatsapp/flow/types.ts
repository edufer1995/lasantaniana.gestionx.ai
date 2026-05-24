export interface FlowRequest {
  version: string
  action: 'ping' | 'INIT' | 'data_exchange'
  screen: string
  data: Record<string, any>
  flow_token: string
}

export interface FlowResponse {
  screen?: string
  data?: Record<string, any>
  error?: string
}

export interface DecryptedPayload {
  decryptedBody: FlowRequest
  aesKey: any
  iv: any
}
