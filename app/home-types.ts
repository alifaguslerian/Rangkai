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

export type HomeData = {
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
