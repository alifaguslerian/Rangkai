import { layout } from './positions'
import type { GraphData } from './types'

self.onmessage = ({ data }: MessageEvent<GraphData>) => {
  self.postMessage(layout(data.nodes, data.links))
}
