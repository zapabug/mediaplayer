export interface ModuleConfig {
  [key: string]: unknown
}

export interface VenueConfig {
  name: string
  tvNpub: string
}

export interface AppConfig {
  venue: VenueConfig
  modules: Array<{
    id: string
    enabled: boolean
    config: ModuleConfig
  }>
}

export interface MediaItem {
  id: string
  imageUrl: string
  caption?: string
  author?: string
  pubkey?: string
  timestamp?: number
  source: 'nostr' | 'rss'
}
