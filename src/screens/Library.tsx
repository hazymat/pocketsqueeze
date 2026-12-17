// Albums grid, an album's page, Artists list and Search, in native stacks with large titles and native search bars
import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { Stack, useLocalSearchParams, useRouter, useSegments } from 'expo-router'
import { colours } from '../theme'
import { Album, Artist, formatTime, Track } from '../lyrion'
import { useStore } from '../store'
import { Busy, Cover, Empty, Icon, Press } from '../components/ui'

const page_size = 60
export const headStyles = StyleSheet.create({
  head: { paddingHorizontal: 18, paddingTop: 4 }, h1: { color: colours.fg, fontSize: 32, fontWeight: '700', letterSpacing: -0.5 },
  tools: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 4, alignItems: 'center' },
  pill: { height: 32, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: colours.line, backgroundColor: colours.panel, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillOn: { borderColor: colours.accent, backgroundColor: colours.accentSoft }, pillText: { color: colours.fg, fontSize: 13.5, fontWeight: '500' },
  count: { marginLeft: 'auto', fontSize: 12.5, color: colours.fgQuiet },
  playerChip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 10, maxWidth: 160 }, playerChipText: { color: colours.fg, fontSize: 14, fontWeight: '600' },
})

// Two columns on a phone, more on an iPad
function useColumns() { const { width } = useWindowDimensions(); return { columns: Math.max(2, Math.floor((width - 22) / 190)), width } }

export function AlbumGrid({ albums, onOpen, onEnd, header, empty }: { albums: Album[]; onOpen: (album: Album) => void; onEnd?: () => void; header?: any; empty?: string }) {
  const { columns, width } = useColumns()
  const card_size = (width - 36 - 14 * (columns - 1)) / columns
  return <FlatList key={columns} data={albums} contentInsetAdjustmentBehavior="automatic" numColumns={columns} keyExtractor={album => String(album.id)} ListHeaderComponent={header} onEndReached={onEnd} onEndReachedThreshold={1.5} keyboardDismissMode="on-drag"
    columnWrapperStyle={{ gap: 14, paddingHorizontal: 18 }} contentContainerStyle={{ gap: 18, paddingBottom: 20 }} ListEmptyComponent={empty ? <Empty text={empty} /> : <Busy />}
    renderItem={({ item }) => <Press onPress={() => onOpen(item)} style={{ width: card_size }}><Cover track={item} size={card_size} radius={6} /><Text style={styles.cardTitle} numberOfLines={1}>{item.album}</Text><Text style={styles.cardSub} numberOfLines={1}>{item.artist}</Text></Press>} />
}

// Lyrion lists tracks without an album under a pretend album called "No Album"
const isNoAlbum = (album: Album) => album.album === 'No Album' && !album.artwork_track_id

// Which tab we're in, so pushed pages stay in that tab's own stack
function useTab() { const segments = useSegments() as string[]; const tab = segments[1]; return (['albums', 'artists', 'search', 'more'].includes(tab) ? tab : 'albums') as 'albums' | 'artists' | 'search' | 'more' }
export function useOpen() {
  const router = useRouter(), tab = useTab()
  return {
    album: (album: Album) => router.push({ pathname: `/${tab}/album/[id]` as any, params: { id: String(album.id), album: album.album, artist: album.artist || '', art: album.artwork_track_id || '', year: album.year ? String(album.year) : '' } }),
    artist: (artist: Artist) => router.push({ pathname: (tab === 'search' ? '/search/artist/[id]' : '/artists/[id]') as any, params: { id: String(artist.id), artist: artist.artist } }),
  }
}

// Player chip for the header: opens the Play on sheet
export function PlayerButton() {
  const { player, offline } = useStore()
  const router = useRouter()
  return <Press label="Play on" onPress={() => router.push('/players')} style={headStyles.playerChip}><Icon name="hardware-chip-outline" size={15} color={offline ? colours.amber : colours.accent} /><Text style={headStyles.playerChipText} numberOfLines={1}>{player?.name || 'Players'}</Text></Press>
}
const listHeader = (title: string, search?: { label: string; onChange: (text: string) => void }) => <Stack.Screen options={{ title, headerLeft: () => <PlayerButton /> }}>{search ? <Stack.SearchBar placeholder={search.label} onChangeText={event => search.onChange(event.nativeEvent.text)} onCancelButtonPress={() => search.onChange('')} hideWhenScrolling={false} /> : null}</Stack.Screen>

export function Albums(_props: { base: string }) {
  const { lyrion, offline } = useStore()
  const open = useOpen()
  const [sort, setSort] = useState<'album' | 'random'>('album')
  const [search, setSearch] = useState('')
  const { scope, setScope } = useScope()
  const [albums, setAlbums] = useState<Album[]>([])
  const [total, setTotal] = useState<number>()
  const loading = useRef(false), request_number = useRef(0)
  const load = useCallback(async (reset: boolean) => {
    if (!lyrion || (loading.current && !reset)) return
    const this_request = ++request_number.current; loading.current = true
    try {
      const start = reset ? 0 : albums.length
      if (!reset && total != null && start >= total) return
      const reply = await lyrion.albums(start, page_size, sort, search.trim() ? ['search:' + search.trim()] : [])
      if (this_request !== request_number.current) return
      const real_albums = (reply.albums_loop || []).filter(album => !isNoAlbum(album)), hidden = (reply.albums_loop || []).length - real_albums.length
      setTotal(Math.max(0, (reply.count || 0) - hidden)); setAlbums(reset ? real_albums : albums.concat(real_albums))
    } catch {} finally { if (this_request === request_number.current) loading.current = false }
  }, [lyrion, sort, search, albums, total])
  const searching_everything = !!search.trim() && scope === 'everything'
  useEffect(() => { if (searching_everything) return; const timer = setTimeout(() => load(true), search ? 300 : 0); return () => clearTimeout(timer) }, [lyrion, sort, search, searching_everything])
  return <>
    {listHeader('Albums', { label: 'Search', onChange: setSearch })}
    {searching_everything ? <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 20 }}><ScopeRow scope={scope} setScope={setScope} label="Albums" /><SearchResults term={search} /></ScrollView> : <AlbumGrid albums={albums} onOpen={open.album} onEnd={() => load(false)} empty={total === 0 ? (search ? 'No albums match.' : 'No albums yet.') : offline ? offline : undefined} header={search.trim() ? <ScopeRow scope={scope} setScope={setScope} label="Albums" /> : <View style={headStyles.tools}>
      <Press onPress={() => setSort('album')} style={[headStyles.pill, sort === 'album' && headStyles.pillOn]}><Text style={headStyles.pillText}>Title</Text></Press>
      <Press onPress={() => sort === 'random' ? load(true) : setSort('random')} style={[headStyles.pill, sort === 'random' && headStyles.pillOn]}><Icon name="shuffle" size={15} color={sort === 'random' ? colours.accent : colours.fg} /><Text style={headStyles.pillText}>Random</Text></Press>
      {total != null && <Text style={headStyles.count}>{total.toLocaleString()} albums</Text>}
    </View>} />}
  </>
}

export function AlbumScreen() {
  const params = useLocalSearchParams<{ id: string; album: string; artist: string; art: string; year: string }>()
  const album: Album = { id: Number(params.id), album: params.album || '', artist: params.artist || undefined, artwork_track_id: params.art || undefined, year: params.year ? Number(params.year) : undefined }
  const { lyrion, player_id, send, showPill, status, refresh } = useStore()
  const [tracks, setTracks] = useState<Track[]>()
  const { width } = useWindowDimensions()
  useEffect(() => { lyrion?.albumTracks(album.id).then(reply => setTracks(reply.titles_loop || [])).catch(() => setTracks([])) }, [lyrion, album.id])
  const playFrom = async (index: number) => { await lyrion?.command(player_id, ['playlistcontrol', 'cmd:load', 'album_id:' + album.id]); if (index) await send(['playlist', 'index', index]); else refresh() }
  // Adding to Up next can be undone: remove the added tracks again
  const addAlbum = async (position: 'insert' | 'add') => {
    const before = status?.playlist_tracks || 0, current_index = Number(status?.playlist_cur_index || 0)
    await lyrion?.command(player_id, ['playlistcontrol', 'cmd:' + position, 'album_id:' + album.id])
    refresh()
    const added = tracks?.length || 0, first = position === 'insert' && before ? current_index + 1 : before
    showPill(position === 'insert' ? 'Playing next' : 'Added to Up next', added ? async () => { for (let removed = 0; removed < added; removed++) await lyrion?.command(player_id, ['playlist', 'delete', first]); refresh() } : undefined)
  }
  const total_seconds = (tracks || []).reduce((total, each_track) => total + (each_track.duration || 0), 0)
  const cover_size = Math.min(width - 120, 300)
  return <>
    <Stack.Screen options={{ title: album.album, headerLargeTitleEnabled: false, headerRight: () => <PlayerButton /> }} />
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingBottom: 20 }}>
      <Cover track={album} size={cover_size} radius={10} style={{ alignSelf: 'center', marginTop: 8 }} />
      <Text style={styles.albumTitle}>{album.album}</Text>
      <Text style={styles.albumArtist}>{[album.artist, album.year || null].filter(Boolean).join(' · ')}</Text>
      {tracks && <Text style={styles.albumMeta}>{tracks.length} tracks · {formatTime(total_seconds)}</Text>}
      <View style={styles.actions}>
        <Press onPress={() => playFrom(0)} style={styles.playPill}><Icon name="play" size={18} color={colours.onAccent} /><Text style={{ color: colours.onAccent, fontWeight: '700', fontSize: 15 }}>Play</Text></Press>
        <Press onPress={() => addAlbum('insert')} style={headStyles.pill}><Icon name="return-down-forward" size={16} /><Text style={headStyles.pillText}>Play next</Text></Press>
        <Press onPress={() => addAlbum('add')} style={headStyles.pill}><Icon name="add" size={18} /><Text style={headStyles.pillText}>Add</Text></Press>
      </View>
      {!tracks ? <Busy /> : tracks.map((each_track, index) => <Press key={String(each_track.id ?? index)} onPress={() => playFrom(index)} style={styles.trackRow}>
        <Text style={styles.trackNumber}>{each_track.tracknum || index + 1}</Text>
        <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.trackTitle} numberOfLines={1}>{each_track.title}</Text>{!!each_track.artist && each_track.artist !== album.artist && <Text style={styles.cardSub} numberOfLines={1}>{each_track.artist}</Text>}</View>
        <Text style={styles.trackNumber}>{formatTime(each_track.duration)}</Text>
      </Press>)}
    </ScrollView>
  </>
}

export function Artists(_props: { base: string }) {
  const { lyrion, offline } = useStore()
  const open = useOpen()
  const [search, setSearch] = useState('')
  const { scope, setScope } = useScope()
  const [artists, setArtists] = useState<Artist[]>()
  useEffect(() => { const timer = setTimeout(() => lyrion?.artists(0, 5000, search.trim() ? ['search:' + search.trim()] : []).then(reply => setArtists(reply.artists_loop || [])).catch(() => setArtists([])), search ? 300 : 0); return () => clearTimeout(timer) }, [lyrion, search])
  return <>
    {listHeader('Artists', { label: 'Search', onChange: setSearch })}
    {!!search.trim() && scope === 'everything' ? <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 20 }}><ScopeRow scope={scope} setScope={setScope} label="Artists" /><SearchResults term={search} /></ScrollView> : <FlatList data={artists || []} ListHeaderComponent={search.trim() ? <ScopeRow scope={scope} setScope={setScope} label="Artists" /> : undefined} keyExtractor={artist => String(artist.id)} contentInsetAdjustmentBehavior="automatic" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 20 }}
      ListEmptyComponent={artists ? <Empty text={offline || (search ? 'No artists match.' : 'No artists yet.')} /> : <Busy />}
      renderItem={({ item }) => <Press onPress={() => open.artist(item)} style={styles.artistRow}><View style={styles.artistIcon}><Icon name="person" size={18} color={colours.fgQuiet} /></View><Text style={styles.trackTitle} numberOfLines={1}>{item.artist}</Text></Press>} />}
  </>
}

export function ArtistScreen() {
  const params = useLocalSearchParams<{ id: string; artist: string }>()
  const { lyrion } = useStore()
  const open = useOpen()
  const [albums, setAlbums] = useState<Album[]>([])
  const [loaded, setLoaded] = useState(false)
  useEffect(() => { lyrion?.albums(0, 500, 'album', ['artist_id:' + params.id]).then(reply => { setAlbums((reply.albums_loop || []).filter(album => !isNoAlbum(album))); setLoaded(true) }) }, [lyrion, params.id])
  return <>
    <Stack.Screen options={{ title: params.artist || '', headerRight: () => <PlayerButton /> }} />
    <AlbumGrid albums={albums} onOpen={open.album} empty={loaded ? 'No albums.' : undefined} />
  </>
}

// Search everything: artists, albums and songs, grouped
export function SearchResults({ term }: { term: string }) {
  const { lyrion, player_id, send, showPill } = useStore()
  const open = useOpen()
  const [results, setResults] = useState<{ artists: Artist[]; albums: Album[]; tracks: Track[] }>()
  useEffect(() => {
    if (!lyrion || term.trim().length < 2) { setResults(undefined); return }
    const timer = setTimeout(async () => {
      const search_for = 'search:' + term.trim()
      const [artists, albums, tracks] = await Promise.all([lyrion.artists(0, 8, [search_for]), lyrion.albums(0, 12, 'album', [search_for]), lyrion.searchTracks(term.trim())])
      setResults({ artists: artists.artists_loop || [], albums: (albums.albums_loop || []).filter(album => !isNoAlbum(album)), tracks: tracks.titles_loop || [] })
    }, 300)
    return () => clearTimeout(timer)
  }, [lyrion, term])
  const playTrack = async (track: Track) => { await lyrion?.command(player_id, ['playlistcontrol', 'cmd:insert', 'track_id:' + track.id]); await send(['playlist', 'index', '+1']); showPill('Playing ' + track.title) }
  if (!results) return term.trim().length >= 2 ? <Busy /> : null
  return <View>
    {!results.artists.length && !results.albums.length && !results.tracks.length && <Empty text="Nothing found." />}
    {!!results.artists.length && <Text style={styles.section}>Artists</Text>}
    {results.artists.map(artist => <Press key={'artist' + artist.id} onPress={() => open.artist(artist)} style={styles.artistRow}><View style={styles.artistIcon}><Icon name="person" size={18} color={colours.fgQuiet} /></View><Text style={styles.trackTitle} numberOfLines={1}>{artist.artist}</Text></Press>)}
    {!!results.albums.length && <Text style={styles.section}>Albums</Text>}
    {results.albums.map(album => <Press key={'album' + album.id} onPress={() => open.album(album)} style={styles.artistRow}><Cover track={album} size={46} /><View style={{ flex: 1, minWidth: 0 }}><Text style={styles.trackTitle} numberOfLines={1}>{album.album}</Text><Text style={styles.cardSub} numberOfLines={1}>{album.artist}</Text></View></Press>)}
    {!!results.tracks.length && <Text style={styles.section}>Songs</Text>}
    {results.tracks.map(track => <Press key={'track' + track.id} onPress={() => playTrack(track)} style={styles.artistRow}><Cover track={track} size={46} /><View style={{ flex: 1, minWidth: 0 }}><Text style={styles.trackTitle} numberOfLines={1}>{track.title}</Text><Text style={styles.cardSub} numberOfLines={1}>{[track.artist, track.album].filter(Boolean).join(' · ')}</Text></View><Text style={styles.trackNumber}>{formatTime(track.duration)}</Text></Press>)}
  </View>
}

// While searching a page: search just this page, or everything. The choice is remembered
let remembered_scope: 'view' | 'everything' = 'view'
export function useScope() {
  const [scope, setScopeState] = useState(remembered_scope)
  return { scope, setScope: (picked: 'view' | 'everything') => { remembered_scope = picked; setScopeState(picked) } }
}
export function ScopeRow({ scope, setScope, label }: { scope: 'view' | 'everything'; setScope: (picked: 'view' | 'everything') => void; label: string }) {
  return <View style={styles.seg}>{(['view', 'everything'] as const).map(each_scope => <Press key={each_scope} onPress={() => setScope(each_scope)} style={[styles.segItem, scope === each_scope && styles.segOn]}><Text style={[styles.segText, scope === each_scope && { color: colours.accent }]}>{each_scope === 'view' ? label : 'Everything'}</Text></Press>)}</View>
}

export function Search(_props: { base: string }) {
  const [term, setTerm] = useState('')
  return <>
    {listHeader('Search', { label: 'Artists, albums, songs', onChange: setTerm })}
    <ScrollView contentInsetAdjustmentBehavior="automatic" keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 20 }}><SearchResults term={term} /></ScrollView>
  </>
}

const styles = StyleSheet.create({
  cardTitle: { color: colours.fg, fontSize: 14, fontWeight: '600', marginTop: 8 }, cardSub: { color: colours.fgQuiet, fontSize: 12.5, marginTop: 1 },
  albumTitle: { color: colours.fg, fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 14, paddingHorizontal: 20 },
  albumArtist: { color: '#d5d9e1', fontSize: 16, textAlign: 'center', marginTop: 3 }, albumMeta: { color: colours.fgQuiet, fontSize: 13, textAlign: 'center', marginTop: 4 },
  actions: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 14, marginBottom: 10 },
  playPill: { height: 36, paddingHorizontal: 18, borderRadius: 18, backgroundColor: colours.accent, flexDirection: 'row', alignItems: 'center', gap: 6 },
  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 18, borderBottomWidth: 1, borderBottomColor: colours.line },
  trackNumber: { color: colours.fgQuiet, fontSize: 13, fontVariant: ['tabular-nums'], minWidth: 22, textAlign: 'right' }, trackTitle: { color: colours.fg, fontSize: 15.5, fontWeight: '500' },
  artistRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 18 },
  artistIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colours.panelStrong, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', marginHorizontal: 16, marginTop: 8, marginBottom: 6, padding: 3, borderRadius: 11, backgroundColor: colours.panel, borderWidth: 1, borderColor: colours.line },
  segItem: { flex: 1, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8 }, segOn: { backgroundColor: colours.accentSoft }, segText: { color: colours.fgQuiet, fontSize: 13.5, fontWeight: '500' },
  section: { color: colours.fgQuiet, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 4 },
})
