// More: everything that isn't in the bottom bar. Favourites, Radio and Apps all browse Lyrion's own menus with one screen
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Stack, useLocalSearchParams, useRouter } from 'expo-router'
import { colours } from '../theme'
import { Album, FolderItem, formatTime, MenuItem, Playlist, Service, Track } from '../lyrion'
import { useStore } from '../store'
import { Busy, Cover, Empty, Icon, IconName, Press } from '../components/ui'
import { AlbumGrid, PlayerButton, useOpen } from './Library'
import { Area, areas, useBar, useHoldToDrag } from '../components/bar'

// More lists every area that isn't on the bar. Hold one and drag it onto the bar to swap it in
export function More() {
  const router = useRouter()
  const { bar_items, setBarItems } = useBar()
  const { showPill } = useStore()
  const [hint_seen, setHintSeen] = useState(true)
  useEffect(() => { AsyncStorage.getItem('hint_bar_drag').then(seen => setHintSeen(seen === '1')) }, [])
  const hideHint = () => { setHintSeen(true); AsyncStorage.setItem('hint_bar_drag', '1') }
  return <>
    <Stack.Screen options={{ title: 'More', headerLeft: () => <PlayerButton /> }} />
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ paddingVertical: 8 }}>
      {!hint_seen && <View style={styles.hint}><Icon name="hand-left-outline" size={18} color={colours.accent} /><Text style={styles.hintText}>Hold an item and drag it onto the bar below to put it there.</Text><Press label="Hide this tip" onPress={hideHint}><Icon name="close" size={18} color={colours.fgQuiet} /></Press></View>}
      {areas.filter(area => !bar_items.includes(area.id)).map(area => <DraggableRow key={area.id} area={area} onTap={() => router.push({ pathname: area.href as any, params: area.params })} onDrop={result => { if (!result) return; hideHint(); showPill(area.label + ' is on the bar', () => setBarItems(result.before)) }} />)}
    </ScrollView>
  </>
}

function DraggableRow({ area, onTap, onDrop }: { area: Area; onTap: () => void; onDrop: (result?: { before: string[]; after: string[]; id: string }) => void }) {
  const { drag } = useBar()
  const handlers = useHoldToDrag(area.id, onTap, undefined, onDrop)
  return <View accessibilityRole="button" accessibilityLabel={area.label} onStartShouldSetResponder={handlers.onStartShouldSetResponder} onResponderGrant={handlers.onResponderGrant} onResponderMove={handlers.onResponderMove} onResponderRelease={handlers.onResponderRelease} onResponderTerminate={handlers.onResponderTerminate} onResponderTerminationRequest={handlers.onResponderTerminationRequest} style={[styles.row, drag?.id === area.id && { opacity: 0.35 }]}>
    <View style={styles.rowIcon}><Icon name={area.icon} size={20} color={colours.accent} /></View>
    <Text style={[styles.rowTitle, { flex: 1 }]} numberOfLines={1}>{area.label}</Text>
    <Icon name="chevron-forward" size={18} color={colours.fgQuiet} />
  </View>
}

function Row({ icon, title, subtitle, picture, onPress, onPlay, right }: { icon?: IconName; title: string; subtitle?: string; picture?: any; onPress?: () => any; onPlay?: () => any; right?: string }) {
  return <Press onPress={onPress || onPlay} style={styles.row}>
    {picture ? <Cover track={picture} size={44} /> : <View style={styles.rowIcon}><Icon name={icon || 'musical-notes-outline'} size={20} color={colours.accent} /></View>}
    <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.rowTitle} numberOfLines={1}>{title}</Text>{!!subtitle && <Text style={styles.rowSub} numberOfLines={1}>{subtitle}</Text>}</View>
    {!!right && <Text style={styles.rowSub}>{right}</Text>}
    {onPlay && onPress ? <Press label={'Play ' + title} onPress={onPlay} style={styles.rowPlay}><Icon name="play" size={16} color={colours.onAccent} /></Press> : onPress ? <Icon name="chevron-forward" size={18} color={colours.fgQuiet} /> : null}
  </Press>
}

export function NewMusic() {
  const { lyrion } = useStore()
  const open = useOpen()
  const [albums, setAlbums] = useState<Album[]>()
  useEffect(() => { lyrion?.albums(0, 100, 'new').then(reply => setAlbums(reply.albums_loop || [])).catch(() => setAlbums([])) }, [lyrion])
  return <>
    <Stack.Screen options={{ title: 'New music', headerRight: () => <PlayerButton /> }} />
    <AlbumGrid albums={albums || []} onOpen={open.album} empty={albums ? 'No new music.' : undefined} />
  </>
}

export function Playlists() {
  const { lyrion } = useStore()
  const router = useRouter()
  const [playlists, setPlaylists] = useState<Playlist[]>()
  useEffect(() => { lyrion?.playlists().then(reply => setPlaylists(reply.playlists_loop || [])).catch(() => setPlaylists([])) }, [lyrion])
  return <>
    <Stack.Screen options={{ title: 'Playlists', headerRight: () => <PlayerButton /> }} />
    <FlatList data={playlists || []} keyExtractor={playlist => String(playlist.id)} contentInsetAdjustmentBehavior="automatic" ListEmptyComponent={playlists ? <Empty text="No playlists yet." /> : <Busy />}
      renderItem={({ item }) => <Row icon="list" title={item.playlist} onPress={() => router.push({ pathname: '/more/playlist/[id]', params: { id: String(item.id), title: item.playlist } })} />} />
  </>
}

// A list of tracks with Play at the top; tapping a track plays the whole list from there
function TrackList({ title, tracks, load }: { title: string; tracks?: Track[]; load: string }) {
  const { lyrion, player_id, send, refresh } = useStore()
  const playFrom = async (index: number) => { await lyrion?.command(player_id, ['playlistcontrol', 'cmd:load', load]); if (index) await send(['playlist', 'index', index]); else refresh() }
  return <>
    <Stack.Screen options={{ title, headerRight: () => <PlayerButton /> }} />
    <FlatList data={tracks || []} keyExtractor={(track, index) => String(track.id ?? index)} contentInsetAdjustmentBehavior="automatic" ListEmptyComponent={tracks ? <Empty text="Nothing in here." /> : <Busy />}
      ListHeaderComponent={tracks?.length ? <View style={styles.actions}><Press onPress={() => playFrom(0)} style={styles.playPill}><Icon name="play" size={18} color={colours.onAccent} /><Text style={styles.playText}>Play</Text></Press></View> : undefined}
      renderItem={({ item, index }) => <Row picture={item} title={item.title} subtitle={[item.artist, item.album].filter(Boolean).join(' · ')} right={formatTime(item.duration)} onPlay={() => playFrom(index)} />} />
  </>
}

export function PlaylistScreen() {
  const params = useLocalSearchParams<{ id: string; title: string }>()
  const { lyrion } = useStore()
  const [tracks, setTracks] = useState<Track[]>()
  useEffect(() => { lyrion?.playlistTracks(Number(params.id)).then(reply => setTracks(reply.playlisttracks_loop || [])).catch(() => setTracks([])) }, [lyrion, params.id])
  return <TrackList title={params.title || 'Playlist'} tracks={tracks} load={'playlist_id:' + params.id} />
}

export function FolderScreen() {
  const params = useLocalSearchParams<{ id: string; title: string }>()
  const { lyrion, player_id, send, refresh } = useStore()
  const router = useRouter()
  const [items, setItems] = useState<FolderItem[]>()
  const folder_id = params.id === 'top' ? undefined : params.id
  useEffect(() => { lyrion?.folder(folder_id).then(reply => setItems(reply.folder_loop || [])).catch(() => setItems([])) }, [lyrion, folder_id])
  const tracks = (items || []).filter(item => item.type === 'track')
  const playFolder = async (track_index: number) => { await lyrion?.command(player_id, ['playlistcontrol', 'cmd:load', 'folder_id:' + folder_id]); if (track_index) await send(['playlist', 'index', track_index]); else refresh() }
  return <>
    <Stack.Screen options={{ title: params.title || 'Folders', headerRight: () => <PlayerButton /> }} />
    <FlatList data={items || []} keyExtractor={item => String(item.id)} contentInsetAdjustmentBehavior="automatic" ListEmptyComponent={items ? <Empty text="This folder is empty." /> : <Busy />}
      ListHeaderComponent={folder_id && tracks.length ? <View style={styles.actions}><Press onPress={() => playFolder(0)} style={styles.playPill}><Icon name="play" size={18} color={colours.onAccent} /><Text style={styles.playText}>Play</Text></Press></View> : undefined}
      renderItem={({ item }) => item.type === 'folder'
        ? <Row icon="folder" title={item.filename} onPress={() => router.push({ pathname: '/more/folder/[id]', params: { id: String(item.id), title: item.filename } })} />
        : <Row picture={item.type === 'track' ? item : undefined} icon={item.type === 'playlist' ? 'list' : undefined} title={item.filename} right={item.duration ? formatTime(item.duration) : undefined} onPlay={item.type === 'track' ? () => playFolder(tracks.indexOf(item)) : undefined} />} />
  </>
}

export function Services() {
  const params = useLocalSearchParams<{ kind: 'radios' | 'apps'; title: string }>()
  const { lyrion } = useStore()
  const router = useRouter()
  const [services, setServices] = useState<Service[]>()
  useEffect(() => { lyrion?.services(params.kind).then(setServices).catch(() => setServices([])) }, [lyrion, params.kind])
  return <>
    <Stack.Screen options={{ title: params.title, headerRight: () => <PlayerButton /> }} />
    <FlatList data={services || []} keyExtractor={service => service.cmd} contentInsetAdjustmentBehavior="automatic" ListEmptyComponent={services ? <Empty text="Nothing here yet." /> : <Busy />}
      renderItem={({ item }) => <Row picture={item.icon ? item : undefined} icon={params.kind === 'radios' ? 'radio' : 'apps'} title={item.name} onPress={() => router.push({ pathname: '/more/browse/[cmd]', params: { cmd: item.cmd, title: item.name } })} />} />
  </>
}

// Any Lyrion menu: rows that open further, rows that play, or both
export function MenuScreen() {
  const params = useLocalSearchParams<{ cmd: string; item_id?: string; title: string }>()
  const { lyrion, player_id, send, showPill } = useStore()
  const router = useRouter()
  const [items, setItems] = useState<MenuItem[]>()
  const [problem, setProblem] = useState('')
  useEffect(() => { lyrion?.menu(player_id, params.cmd, params.item_id).then(reply => setItems(reply.loop_loop || [])).catch(error => { setProblem(error?.message || 'Couldn’t open this.'); setItems([]) }) }, [lyrion, player_id, params.cmd, params.item_id])
  const play = async (item: MenuItem) => { await send([params.cmd, 'playlist', 'play', 'item_id:' + item.id]); showPill('Playing ' + item.name) }
  return <>
    <Stack.Screen options={{ title: params.title, headerRight: () => <PlayerButton /> }} />
    <FlatList data={items || []} keyExtractor={item => item.id} contentInsetAdjustmentBehavior="automatic" ListEmptyComponent={items ? <Empty text={problem || 'Nothing here.'} /> : <Busy />}
      renderItem={({ item }) => <Row picture={item.image || item.icon ? item : undefined} icon={item.hasitems ? 'folder-outline' : 'musical-note'} title={item.name}
        onPress={item.hasitems ? () => router.push({ pathname: '/more/browse/[cmd]', params: { cmd: params.cmd, item_id: item.id, title: item.name } }) : undefined}
        onPlay={item.isaudio ? () => play(item) : undefined} />} />
  </>
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 16 },
  rowIcon: { width: 44, height: 44, borderRadius: 10, backgroundColor: colours.panelStrong, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { color: colours.fg, fontSize: 16, fontWeight: '500' }, rowSub: { color: colours.fgQuiet, fontSize: 13, marginTop: 1 },
  rowPlay: { width: 32, height: 32, borderRadius: 16, backgroundColor: colours.accent, alignItems: 'center', justifyContent: 'center' },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 16, marginBottom: 8, padding: 12, borderRadius: 14, backgroundColor: colours.accentSoft, borderWidth: 1, borderColor: 'rgba(92,207,255,0.3)' },
  hintText: { flex: 1, color: colours.fg, fontSize: 14 },
  actions: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 10 },
  playPill: { height: 36, paddingHorizontal: 18, borderRadius: 18, backgroundColor: colours.accent, flexDirection: 'row', alignItems: 'center', gap: 6 }, playText: { color: colours.onAccent, fontWeight: '700', fontSize: 15 },
})
