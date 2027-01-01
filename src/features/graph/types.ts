export type GraphNode = {
  id: string
  label: string
  community: number
  community_name: string
  source_file: string
  source_location: string
  kind: string
  overrides?: string[]
}

export type GraphLink = {
  source: string
  target: string
  relation: string
  confidence: string
  source_file?: string
  source_location?: string
}
export type GraphData = {
  repo: string
  sha: string
  nodes: GraphNode[]
  links: GraphLink[]
  impactVersion?: number
}
