// Talks to a Lyrion Music Server over its JSON-RPC endpoint (/jsonrpc.js, slim.request)
export type Player = { playerid: string; name: string; isplaying: number; power: number; connected: number; model?: string; modelname?: string }
export type Track = { id?: number; title: string; artist?: string; album?: string; album_id?: number; duration?: number; coverid?: string; artwork_track_id?: string; artwork_url?: string; type?: string; samplerate?: string; samplesize?: string; bitrate?: string; tracknum?: string; 'playlist index'?: number }
export type Status = { mode: 'play' | 'pause' | 'stop'; time?: number; duration?: number; 'mixer volume'?: number; power?: number; playlist_cur_index?: string; playlist_tracks?: number; playlist_loop?: Track[]; player_name?: string; 'playlist repeat'?: number; 'playlist shuffle'?: number }
export type Album = { id: number; album: string; artist?: string; artwork_track_id?: string; year?: number }
export type Artist = { id: number; artist: string }
export type Playlist = { id: number; playlist: string }
export type FolderItem = { id: number; filename: string; type: 'folder' | 'track' | 'playlist' | 'unknown'; coverid?: string; duration?: number }
// One row of a Lyrion menu (Favourites, Radio, Apps): may hold more rows, be playable, or both
export type MenuItem = { id: string; name: string; type?: string; isaudio?: number; hasitems?: number; image?: string; icon?: string }
export type Service = { cmd: string; name: string; icon?: string }

// Accepts "192.168.1.20", "192.168.1.20:9000" or a full URL; Lyrion's default port is 9000
export function normaliseServer(typed_address: string) {
  let address = typed_address.trim().replace(/\/+$/, '')
  if (!address) return ''
  if (!/^https?:\/\//i.test(address)) address = 'http://' + address
  if (!/:\d+$/.test(address.replace(/^https?:\/\//i, ''))) address += ':9000'
  return address
}

export class Lyrion {
  constructor(public server_url: string) {}
  async request<T = any>(player_id: string, command: (string | number)[], timeout_ms = 8000): Promise<T> {
    const abort_timer = new AbortController()
    const timer = setTimeout(() => abort_timer.abort(), timeout_ms)
    try {
      const response = await fetch(this.server_url + '/jsonrpc.js', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 1, method: 'slim.request', params: [player_id, command] }), signal: abort_timer.signal })
      if (!response.ok) throw new Error(`The server answered ${response.status}`)
      const reply = await response.json()
      return (reply.result ?? {}) as T
    } catch (error: any) {
      if (error?.name === 'AbortError') throw new Error('The server took too long to answer')
      throw error
    } finally { clearTimeout(timer) }
  }
  serverStatus() { return this.request<{ version?: string; players_loop?: Player[] }>('', ['serverstatus', 0, 100]) }
  status(player_id: string) { return this.request<Status>(player_id, ['status', '-', 200, 'tags:aldcJKoTIrte']) }
  albums(start: number, count: number, sort: 'album' | 'random' | 'new' = 'album', extra: string[] = []) { return this.request<{ count: number; albums_loop?: Album[] }>('', ['albums', start, count, 'tags:ljay', 'sort:' + sort].concat(extra)) }
  artists(start: number, count: number, extra: string[] = []) { return this.request<{ count: number; artists_loop?: Artist[] }>('', ['artists', start, count].concat(extra)) }
  albumTracks(album_id: number) { return this.request<{ titles_loop?: Track[] }>('', ['titles', 0, 300, 'album_id:' + album_id, 'sort:tracknum', 'tags:tdaJclo']) }
  searchTracks(term: string) { return this.request<{ titles_loop?: Track[] }>('', ['titles', 0, 30, 'search:' + term, 'tags:adlJce']) }
  playlists() { return this.request<{ playlists_loop?: Playlist[] }>('', ['playlists', 0, 500]) }
  playlistTracks(playlist_id: number) { return this.request<{ playlisttracks_loop?: Track[] }>('', ['playlists', 'tracks', 0, 500, 'playlist_id:' + playlist_id, 'tags:adlJc']) }
  folder(folder_id?: string) { return this.request<{ folder_loop?: FolderItem[] }>('', ['musicfolder', 0, 1000, 'tags:dJcu'].concat(folder_id ? ['folder_id:' + folder_id] : [])) }
  // Radio and Apps list services; each service (and Favourites) is browsed with its own command
  services(kind: 'radios' | 'apps') { return this.request<Record<string, Service[]>>('', [kind, 0, 200]).then(reply => reply[kind === 'radios' ? 'radioss_loop' : 'appss_loop'] || []) }
  menu(player_id: string, cmd: string, item_id?: string) { return this.request<{ loop_loop?: MenuItem[]; title?: string }>(player_id, [cmd, 'items', 0, 300, 'want_url:1'].concat(item_id ? ['item_id:' + item_id] : [])) }
  command(player_id: string, command: (string | number)[]) { return this.request(player_id, command) }
  // Cover art: library tracks by artwork id, otherwise whatever the server or stream gave
  coverUrl(track?: { coverid?: string; artwork_track_id?: string; artwork_url?: string; image?: string; icon?: string }, size = 300) {
    if (!track) return undefined
    const picture = track.image || track.icon
    if (picture) return /^https?:/.test(picture) ? picture : this.server_url + (picture.startsWith('/') ? '' : '/') + picture
    const art_id = track.artwork_track_id || track.coverid
    if (art_id && !String(art_id).startsWith('-')) return `${this.server_url}/music/${art_id}/cover_${size}x${size}_o`
    if (track.artwork_url) return /^https?:/.test(track.artwork_url) ? track.artwork_url : this.server_url + (track.artwork_url.startsWith('/') ? '' : '/') + track.artwork_url
    return undefined
  }
}

export function formatTime(total_seconds?: number) {
  if (total_seconds == null || !isFinite(total_seconds)) return '0:00'
  const seconds = Math.max(0, Math.floor(total_seconds)), hours = Math.floor(seconds / 3600), minutes = Math.floor((seconds % 3600) / 60), rest = String(seconds % 60).padStart(2, '0')
  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`
}

// "FLAC 16/44.1" style quality line
export function qualityText(track?: Track) {
  if (!track) return ''
  const format_name = (track.type || '').toUpperCase().replace('FLC', 'FLAC'), rate_khz = track.samplerate ? +track.samplerate / 1000 : 0
  if (track.samplesize && rate_khz) return `${format_name} ${track.samplesize}/${rate_khz}`
  if (track.bitrate) return `${format_name} ${track.bitrate}`.trim()
  return format_name
}
