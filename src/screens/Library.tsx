// Albums grid, an album's page, Artists list and Search
import { useCallback, useEffect, useRef, useState } from 'react'
import { FlatList, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native'
import { colours } from '../theme'
import { Album, Artist, formatTime, Track } from '../lyrion'
import { useStore } from '../store'
import { Busy, Cover, Empty, Icon, Press, TopRow } from '../components/ui'

const page_size = 60
export const headStyles = StyleSheet.create({
  head: { paddingHorizontal: 18, paddingTop: 4 }, h1: { color: colours.fg, fontSize: 32, fontWeight: '700', letterSpacing: -0.5 },
  search: { marginHorizontal: 18, marginTop: 10, height: 40, borderRadius: 11, backgroundColor: colours.panelStrong, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12 },
  searchInput: { flex: 1, color: colours.fg, fontSize: 15.5, height: 40 },
  tools: { flexDirection: 'row', gap: 8, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 4, alignItems: 'center' },
  pill: { height: 32, paddingHorizontal: 12, borderRadius: 9, borderWidth: 1, borderColor: colours.line, backgroundColor: colours.panel, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pillOn: { borderColor: colours.accent, backgroundColor: colours.accentSoft }, pillText: { color: colours.fg, fontSize: 13.5, fontWeight: '500' },
  count: { marginLeft: 'auto', fontSize: 12.5, color: colours.fgQuiet },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 12, paddingVertical: 8, alignSelf: 'flex-start' }, backText: { color: colours.accent, fontSize: 16 },
})

export function SearchBox({ value, onChange, label }: { value: string; onChange: (text: string) => void; label: string }) {
  return <View style={headStyles.search}><Icon name="search" size={17} color={colours.fgQuiet} /><TextInput value={value} onChangeText={onChange} placeholder={label} placeholderTextColor={colours.fgQuiet} style={headStyles.searchInput} autoCorrect={false} returnKeyType="search" clearButtonMode="while-editing" />{!!value && <Press onPress={() => onChange('')}><Icon name="close-circle" size={18} color={colours.fgQuiet} /></Press>}</View>
}
export const BackButton = ({ label, onPress }: { label: string; onPress: () => void }) => <Press onPress={onPress} style={headStyles.back}><Icon name="chevron-back" size={22} color={colours.accent} /><Text style={headStyles.backText}>{label}</Text></Press>

// Two columns on a phone, more on an iPad
function useColumns() { const { width } = useWindowDimensions(); return { columns: Math.max(2, Math.floor((width - 22) / 190)), width } }

export function AlbumGrid({ albums, onOpen, onEnd, header, empty }: { albums: Album[]; onOpen: (album: Album) => void; onEnd?: () => void; header?: any; empty?: string }) {
  const { columns, width } = useColumns()
  const card_size = (width - 36 - 14 * (columns - 1)) / columns
  return <FlatList key={columns} data={albums} numColumns={columns} keyExtractor={album => String(album.id)} ListHeaderComponent={header} onEndReached={onEnd} onEndReachedThreshold={1.5} keyboardDismissMode="on-drag"
    columnWrapperStyle={{ gap: 14, paddingHorizontal: 18 }} contentContainerStyle={{ gap: 18, paddingBottom: 20 }} ListEmptyComponent={empty ? <Empty text={empty} /> : <Busy />}
    renderItem={({ item }) => <Press onPress={() => onOpen(item)} style={{ width: card_size }}><Cover track={item} size={card_size} radius={6} /><Text style={styles.cardTitle} numberOfLines={1}>{item.album}</Text><Text style={styles.cardSub} numberOfLines={1}>{item.artist}</Text></Press>} />
}

export function Albums({ onPlayers, onOpen }: { onPlayers: () => void; onOpen: (album: Album) => void }) {
  const { lyrion, offline } = useStore()
  const [sort, setSort] = useState<'album' | 'random'>('album')
  const [search, setSearch] = useState('')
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
      setTotal(reply.count || 0); setAlbums(reset ? reply.albums_loop || [] : albums.concat(reply.albums_loop || []))
    } catch {} finally { if (this_request === request_number.current) loading.current = false }
  }, [lyrion, sort, search, albums, total])
  useEffect(() => { const timer = setTimeout(() => load(true), search ? 300 : 0); return () => clearTimeout(timer) }, [lyrion, sort, search])
  return <View style={{ flex: 1 }}>
    <TopRow onPlayers={onPlayers} />
    <AlbumGrid albums={albums} onOpen={onOpen} onEnd={() => load(false)} empty={total === 0 ? (search ? 'No albums match.' : 'No albums yet.') : offline ? offline : undefined} header={<View style={{ paddingBottom: 10 }}>
      <View style={headStyles.head}><Text style={headStyles.h1}>Albums</Text></View>
      <SearchBox value={search} onChange={setSearch} label="Search albums" />
      <View style={headStyles.tools}>
        <Press onPress={() => setSort('album')} style={[headStyles.pill, sort === 'album' && headStyles.pillOn]}><Text style={headStyles.pillText}>Title</Text></Press>
        <Press onPress={() => sort === 'random' ? load(true) : setSort('random')} style={[headStyles.pill, sort === 'random' && headStyles.pillOn]}><Icon name="shuffle" size={15} color={sort === 'random' ? colours.accent : colours.fg} /><Text style={headStyles.pillText}>Random</Text></Press>
        {total != null && <Text style={headStyles.count}>{total.toLocaleString()} albums</Text>}
      </View>
    </View>} />
  </View>
}

export function AlbumPage({ album, backLabel, onBack }: { album: Album; backLabel: string; onBack: () => void }) {
  const { lyrion, player_id, send, showPill, status, refresh } = useStore()
  const [tracks, setTracks] = useState<Track[]>()
  const { width } = useWindowDimensions()
  useEffect(() => { lyrion?.albumTracks(album.id).then(reply => setTracks(reply.titles_loop || [])).catch(() => setTracks([])) }, [lyrion, album.id])
  const playFrom = async (index: number) => { await lyrion?.command(player_id, ['playlistcontrol', 'cmd:load', 'album_id:' + album.id]); if (index) await send(['playlist', 'index', index]); else refresh() }
  // Adding to Up next can be undone: remove the added tracks from the end (or after the current one)
  const addAlbum = async (position: 'insert' | 'add') => {
    const before = status?.playlist_tracks || 0, current_index = Number(status?.playlist_cur_index || 0)
    await lyrion?.command(player_id, ['playlistcontrol', 'cmd:' + position, 'album_id:' + album.id])
    refresh()
    const added = tracks?.length || 0, first = position === 'insert' && before ? current_index + 1 : before
    showPill(position === 'insert' ? 'Playing next' : 'Added to Up next', added ? async () => { for (let removed = 0; removed < added; removed++) await lyrion?.command(player_id, ['playlist', 'delete', first]); refresh() } : undefined)
  }
  const total_seconds = (tracks || []).reduce((total, each_track) => total + (each_track.duration || 0), 0)
  const cover_size = Math.min(width - 120, 300)
  return <View style={{ flex: 1 }}>
    <BackButton label={backLabel} onPress={onBack} />
    <ScrollView contentContainerStyle={{ paddingBottom: 20 }}>
      <Cover track={album} size={cover_size} radius={10} style={{ alignSelf: 'center' }} />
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
  </View>
}

export function Artists({ onPlayers, onOpen }: { onPlayers: () => void; onOpen: (artist: Artist) => void }) {
  const { lyrion, offline } = useStore()
  const [search, setSearch] = useState('')
  const [artists, setArtists] = useState<Artist[]>()
  useEffect(() => { const timer = setTimeout(() => lyrion?.artists(0, 5000, search.trim() ? ['search:' + search.trim()] : []).then(reply => setArtists(reply.artists_loop || [])).catch(() => setArtists([])), search ? 300 : 0); return () => clearTimeout(timer) }, [lyrion, search])
  return <View style={{ flex: 1 }}>
    <TopRow onPlayers={onPlayers} />
    <FlatList data={artists || []} keyExtractor={artist => String(artist.id)} keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 20 }}
      ListHeaderComponent={<View style={{ paddingBottom: 8 }}><View style={headStyles.head}><Text style={headStyles.h1}>Artists</Text></View><SearchBox value={search} onChange={setSearch} label="Search artists" /></View>}
      ListEmptyComponent={artists ? <Empty text={offline || (search ? 'No artists match.' : 'No artists yet.')} /> : <Busy />}
      renderItem={({ item }) => <Press onPress={() => onOpen(item)} style={styles.artistRow}><View style={styles.artistIcon}><Icon name="person" size={18} color={colours.fgQuiet} /></View><Text style={styles.trackTitle} numberOfLines={1}>{item.artist}</Text></Press>} />
  </View>
}

export function ArtistPage({ artist, onBack, onOpen }: { artist: Artist; onBack: () => void; onOpen: (album: Album) => void }) {
  const { lyrion } = useStore()
  const [albums, setAlbums] = useState<Album[]>([])
  const [loaded, setLoaded] = useState(false)
  useEffect(() => { lyrion?.albums(0, 500, 'album', ['artist_id:' + artist.id]).then(reply => { setAlbums(reply.albums_loop || []); setLoaded(true) }) }, [lyrion, artist.id])
  return <View style={{ flex: 1 }}>
    <BackButton label="Artists" onPress={onBack} />
    <AlbumGrid albums={albums} onOpen={onOpen} empty={loaded ? 'No albums.' : undefined} header={<View style={[headStyles.head, { paddingBottom: 12 }]}><Text style={headStyles.h1} numberOfLines={2}>{artist.artist}</Text></View>} />
  </View>
}

export function Search({ onPlayers, onOpenAlbum, onOpenArtist }: { onPlayers: () => void; onOpenAlbum: (album: Album) => void; onOpenArtist: (artist: Artist) => void }) {
  const { lyrion, player_id, send, showPill } = useStore()
  const [term, setTerm] = useState('')
  const [results, setResults] = useState<{ artists: Artist[]; albums: Album[]; tracks: Track[] }>()
  useEffect(() => {
    if (!lyrion || term.trim().length < 2) { setResults(undefined); return }
    const timer = setTimeout(async () => {
      const search_for = 'search:' + term.trim()
      const [artists, albums, tracks] = await Promise.all([lyrion.artists(0, 8, [search_for]), lyrion.albums(0, 12, 'album', [search_for]), lyrion.searchTracks(term.trim())])
      setResults({ artists: artists.artists_loop || [], albums: albums.albums_loop || [], tracks: tracks.titles_loop || [] })
    }, 300)
    return () => clearTimeout(timer)
  }, [lyrion, term])
  const playTrack = async (track: Track) => { await lyrion?.command(player_id, ['playlistcontrol', 'cmd:insert', 'track_id:' + track.id]); await send(['playlist', 'index', '+1']); showPill('Playing ' + track.title) }
  return <View style={{ flex: 1 }}>
    <TopRow onPlayers={onPlayers} />
    <View style={headStyles.head}><Text style={headStyles.h1}>Search</Text></View>
    <SearchBox value={term} onChange={setTerm} label="Artists, albums, songs" />
    <ScrollView keyboardDismissMode="on-drag" contentContainerStyle={{ paddingBottom: 20 }}>
      {results && !results.artists.length && !results.albums.length && !results.tracks.length && <Empty text="Nothing found." />}
      {!!results?.artists.length && <Text style={styles.section}>Artists</Text>}
      {results?.artists.map(artist => <Press key={'artist' + artist.id} onPress={() => onOpenArtist(artist)} style={styles.artistRow}><View style={styles.artistIcon}><Icon name="person" size={18} color={colours.fgQuiet} /></View><Text style={styles.trackTitle} numberOfLines={1}>{artist.artist}</Text></Press>)}
      {!!results?.albums.length && <Text style={styles.section}>Albums</Text>}
      {results?.albums.map(album => <Press key={'album' + album.id} onPress={() => onOpenAlbum(album)} style={styles.artistRow}><Cover track={album} size={46} /><View style={{ flex: 1, minWidth: 0 }}><Text style={styles.trackTitle} numberOfLines={1}>{album.album}</Text><Text style={styles.cardSub} numberOfLines={1}>{album.artist}</Text></View></Press>)}
      {!!results?.tracks.length && <Text style={styles.section}>Songs</Text>}
      {results?.tracks.map(track => <Press key={'track' + track.id} onPress={() => playTrack(track)} style={styles.artistRow}><Cover track={track} size={46} /><View style={{ flex: 1, minWidth: 0 }}><Text style={styles.trackTitle} numberOfLines={1}>{track.title}</Text><Text style={styles.cardSub} numberOfLines={1}>{[track.artist, track.album].filter(Boolean).join(' · ')}</Text></View><Text style={styles.trackNumber}>{formatTime(track.duration)}</Text></Press>)}
    </ScrollView>
  </View>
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
  section: { color: colours.fgQuiet, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', paddingHorizontal: 18, paddingTop: 18, paddingBottom: 4 },
})
