import type { BixBridge } from '../shared/bridge'

declare global {
  interface Window {
    bix: BixBridge
  }
}
