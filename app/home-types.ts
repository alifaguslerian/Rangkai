export type Project = {
  name: string
  fullName: string
  language: string
  views: number
  clones: number
  color: string
  private: boolean
}

export type Day = { date: string, values: number[], missingGroups?: number[] }

export type HomeGraph = {
  nodes: { x: number, y: number, r: number, color: string, label?: string, project?: string }[]
  edges: [number, number][]
}

export type HomeData = {
  graph?: HomeGraph
  missingGraphs?: string[]
  name: string
  login: string
  bio: string
  projects: Project[]
  days: Day[]
  last: string | null
  ratio: number | null
  extreme?: 'low' | 'high'
  active: number
  warning: string | null
  retry: boolean
}
