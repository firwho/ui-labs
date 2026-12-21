export type PageKey = 'home' | 'myBuilds' | 'build' | 'creator' | 'games' | 'weakauras' | 'uipacks' | 'profiles' | 'auras' | 'details' | 'downloads' | 'news' | 'account' | 'settings'

export interface GameModule {
  id: string
  name: string
  installed: boolean
  latestVersion: string
  status: 'Installed' | 'Update available' | 'Not installed'
}

export interface GameItem {
  id: string
  title: string
  subtitle: string
  status: 'Installed' | 'Not Installed' | 'Coming Soon'
  version: string
  latestVersion: string
  description: string
  artGradient: string
  modules: GameModule[]
  featureTags: string[]
  icon: string
  art: string
}

export interface NewsItem {
  id: string
  title: string
  date: string
  description: string
  category: string
}

export interface DownloadItem {
  id: string
  title: string
  file: string
  progress: number
  speed: string
  eta: string
  status: 'Downloading' | 'Queued' | 'Completed'
  icon?: string
}

export interface SettingsItem {
  label: string
  description: string
  value: string
  disabled?: boolean
}
