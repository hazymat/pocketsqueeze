// Now playing: cover, quality line, VU meters, seek, transport, volume. The list button (or the cover) flips to Up next / Album
import { useEffect, useState } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import { colours, mono } from '../theme'
import { formatTime, qualityText, Track } from '../lyrion'
import { useStore, usePosition } from '../store'
import { Cover, Empty, Icon, Press, RoundButton, Slider } from '../components/ui'
import { PillBar } from '../components/chrome'
import { VuMeters } from '../components/VuMeters'

const currentTrack = (status: any): Track | undefined => status?.playlist_loop?.find((each_track: Track) => String(each_track['playlist index']) === String(status.playlist_cur_index)) || status?.playlist_loop?.[0]

// Shown as a native card over the app (swipe down to close). Nothing here scrolls except the lists
export function NowPlaying() {
  const { status, setFastPolling, player, offline } = useStore()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [view, setView] = useState<'cover' | 'queue'>('cover')
  useEffect(() => { setFastPolling(true); return () => setFastPolling(false) }, [setFastPolling])
  const track = currentTrack(status)
  const openAlbum = (album: { id: number; album: string; artist?: string; artwork_track_id?: string }) => { router.back(); router.push({ pathname: '/albums/album/[id]' as any, params: { id: String(album.id), album: album.album, artist: album.artist || '', art: album.artwork_track_id || '' } }) }
  return <View style={{ flex: 1, paddingBottom: insets.bottom }}>
    <LinearGradient colors={['#3a2530', '#1a1820', colours.bg]} locations={[0, 0.45, 1]} style={StyleSheet.absoluteFill} />
    <View style={styles.top}>
      <Press label="Play on" onPress={() => router.push('/players')} style={styles.chip}>
        <Icon name="hardware-chip-outline" size={16} color={offline ? colours.amber : colours.accent} />
        <Text style={styles.chipText} numberOfLines={1}>{(player?.name || 'Choose a player').toUpperCase()}</Text>
        <Icon name="chevron-down" size={13} color={colours.fgQuiet} />
      </Press>
      <RoundButton icon="list" label="Show Up next" active={view === 'queue'} onPress={() => setView(view === 'queue' ? 'cover' : 'queue')} />
    </View>
    {view === 'cover' ? <CoverView track={track} onCover={() => setView('queue')} /> : <QueueView track={track} onOpenAlbum={openAlbum} />}
    <PillBar />
  </View>
}

function CoverView({ track, onCover }: { track?: Track; onCover: () => void }) {
  const { status, player, send, lyrion, player_id } = useStore()
  const { position, duration } = usePosition()
  const [cover_area, setCoverArea] = useState({ width: 0, height: 0 })
  const [seeking, setSeeking] = useState<number>()
  const [set_volume, setSetVolume] = useState<number>()
  if (!track) return <Empty text={player?.power === 0 ? 'This player is off. Tap its name to switch it on or pick another.' : 'Nothing playing. Pick an album to start.'} />
  // The cover takes whatever height is left once everything else is laid out
  const cover_size = Math.max(0, Math.min(cover_area.width, cover_area.height, 420))
  const quality = qualityText(track), playing = status?.mode === 'play'
  return <View style={{ flex: 1, paddingHorizontal: 24 }}>
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} onLayout={event => setCoverArea({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height - 8 })}>
      {/* Tapping the cover flips to Up next, as the list button does */}
      {cover_size > 0 && <Press label="Up next" onPress={onCover}><Cover track={track} size={cover_size} radius={10} /></Press>}
    </View>
    <Text style={styles.title} numberOfLines={1}>{track.title}</Text>
    <Text style={styles.artist} numberOfLines={1}>{[track.artist, track.album].filter(Boolean).join(' · ')}</Text>
    {!!quality && <Text style={styles.readout} numberOfLines={1}>{[quality, player?.name?.toUpperCase()].filter(Boolean).join(' → ')}</Text>}
    <View style={{ marginTop: 10 }}><VuMeters playing={playing} /></View>
    <View style={{ marginTop: 6 }}><Slider value={seeking ?? position} max={duration || 1} onChange={setSeeking} onDone={async picked => { setSeeking(picked); await send(['time', Math.round(picked)]); setSeeking(undefined) }} /></View>
    <View style={styles.times}><Text style={styles.time}>{formatTime(seeking ?? position)}</Text><Text style={styles.time}>{duration ? '-' + formatTime(duration - (seeking ?? position)) : ''}</Text></View>
    <View style={styles.transport}>
      <Press label="Previous" onPress={() => send(['playlist', 'index', '-1'])}><Icon name="play-back" size={34} /></Press>
      <Press label={playing ? 'Pause' : 'Play'} onPress={() => send(['pause'])} style={styles.play}><Icon name={playing ? 'pause' : 'play'} size={30} color={colours.onAccent} /></Press>
      <Press label="Next" onPress={() => send(['playlist', 'index', '+1'])}><Icon name="play-forward" size={34} /></Press>
    </View>
    <View style={styles.volume}><Icon name="volume-low" size={18} color={colours.fgQuiet} /><View style={{ flex: 1 }}><Slider height={4} value={set_volume ?? Math.abs(status?.['mixer volume'] ?? 0)} max={100} onChange={picked => setSetVolume(Math.round(picked))} onDone={async picked => { setSetVolume(Math.round(picked)); await lyrion?.command(player_id, ['mixer', 'volume', Math.round(picked)]); setTimeout(() => setSetVolume(undefined), 1500) }} /></View><Icon name="volume-high" size={18} color={colours.fgQuiet} /></View>
  </View>
}

function QueueView({ track, onOpenAlbum }: { track?: Track; onOpenAlbum: (album: any) => void }) {
  const { status, send, showPill, lyrion, player_id } = useStore()
  const [part, setPart] = useState<'next' | 'album'>('next')
  const [album_tracks, setAlbumTracks] = useState<Track[]>()
  useEffect(() => { if (part === 'album' && track?.album_id && lyrion) lyrion.albumTracks(track.album_id).then(reply => setAlbumTracks(reply.titles_loop || [])) }, [part, track?.album_id, lyrion])
  const queue = status?.playlist_loop || [], current_index = Number(status?.playlist_cur_index || 0)
  const left_seconds = queue.filter(each_track => Number(each_track['playlist index']) >= current_index).reduce((total, each_track) => total + (each_track.duration || 0), 0)

  // Remove one row; Undo puts it back where it was (library tracks only)
  const removeRow = async (row: Track) => {
    const index = Number(row['playlist index'])
    await send(['playlist', 'delete', index])
    showPill(`Removed ${row.title}`, row.id && row.id > 0 ? async () => {
      await lyrion?.command(player_id, ['playlistcontrol', 'cmd:add', 'track_id:' + row.id])
      await send(['playlist', 'move', (status?.playlist_tracks || queue.length) - 1, index])
    } : undefined)
  }
  const clearQueue = async () => {
    const library_ids = queue.filter(each_track => (each_track.id || 0) > 0).map(each_track => each_track.id)
    await send(['playlist', 'clear'])
    showPill('Cleared Up next', library_ids.length ? () => send(['playlistcontrol', 'cmd:load', 'track_id:' + library_ids.join(',')]) : undefined)
  }

  return <View style={{ flex: 1 }}>
    <View style={styles.seg}>{(['next', 'album'] as const).map(each_part => <Press key={each_part} onPress={() => setPart(each_part)} style={[styles.segItem, part === each_part && styles.segOn]}><Text style={[styles.segText, part === each_part && { color: colours.accent }]}>{each_part === 'next' ? 'Up next' : 'Album'}</Text></Press>)}</View>
    {part === 'next' ? <>
      <View style={styles.qhead}><Text style={styles.qtitle}>Up next</Text><Text style={styles.qsub}>{queue.length} tracks · {formatTime(left_seconds)} left</Text><View style={{ flex: 1 }} />{queue.length > 0 && <RoundButton icon="trash-outline" label="Clear Up next" onPress={clearQueue} />}</View>
      <FlatList data={queue} keyExtractor={each_track => String(each_track['playlist index'])} contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 16 }} ListEmptyComponent={<Empty text="Up next is empty." />}
        renderItem={({ item }) => { const on = Number(item['playlist index']) === current_index
          return <Press onPress={() => send(['playlist', 'index', Number(item['playlist index'])])} style={[styles.row, on && { backgroundColor: colours.panelStrong }]}>
            <Cover track={item} size={46} />
            <View style={{ flex: 1, minWidth: 0 }}><Text style={[styles.rowTitle, on && { color: colours.accent }]} numberOfLines={1}>{item.title}</Text><Text style={styles.rowSub} numberOfLines={1}>{[item.artist, item.album].filter(Boolean).join(' · ')}</Text></View>
            {on && status?.mode === 'play' && <Icon name="stats-chart" size={14} color={colours.accent} />}
            <Text style={styles.rowTime}>{formatTime(item.duration)}</Text>
            <Press onPress={() => removeRow(item)} style={{ padding: 6 }}><Icon name="close" size={18} color={colours.fgQuiet} /></Press>
          </Press> }} />
    </> : <>
      {track?.album_id ? <Press onPress={() => onOpenAlbum({ id: track.album_id!, album: track.album || '', artist: track.artist, artwork_track_id: track.artwork_track_id || track.coverid })} style={styles.qhead}><Text style={styles.qtitle} numberOfLines={1}>{track.album}</Text><Icon name="chevron-forward" size={18} color={colours.fgQuiet} /></Press> : null}
      <FlatList data={track?.album_id ? album_tracks || [] : []} keyExtractor={(each_track, index) => String(each_track.id ?? index)} contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 16 }} ListEmptyComponent={<Empty text={track?.album_id ? '' : 'This isn’t from an album in your library.'} />}
        renderItem={({ item, index }) => <Press onPress={async () => { await lyrion?.command(player_id, ['playlistcontrol', 'cmd:load', 'album_id:' + track!.album_id]); await send(['playlist', 'index', index]) }} style={[styles.row, item.id === track?.id && { backgroundColor: colours.panelStrong }]}>
          <Text style={[styles.rowTime, { width: 24, textAlign: 'right' }]}>{item.tracknum || index + 1}</Text>
          <Text style={[styles.rowTitle, { flex: 1 }, item.id === track?.id && { color: colours.accent }]} numberOfLines={1}>{item.title}</Text>
          <Text style={styles.rowTime}>{formatTime(item.duration)}</Text>
        </Press>} />
    </>}
  </View>
}

const styles = StyleSheet.create({
  top: { height: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 34, paddingLeft: 10, paddingRight: 12, borderRadius: 17, backgroundColor: colours.panelStrong, maxWidth: 240 },
  chipText: { color: colours.fg, fontWeight: '600', fontSize: 13, letterSpacing: 0.5 },
  title: { color: colours.fg, fontSize: 22, fontWeight: '700', marginTop: 8, letterSpacing: -0.2 },
  artist: { color: '#d5d9e1', fontSize: 16, marginTop: 2 },
  readout: { fontFamily: mono, fontWeight: '600', fontSize: 12.5, color: colours.readout, textShadowColor: 'rgba(94,231,255,0.45)', textShadowRadius: 8, marginTop: 9 },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 }, time: { color: colours.fgQuiet, fontSize: 12, fontVariant: ['tabular-nums'] },
  transport: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 46, marginTop: 2 },
  play: { width: 64, height: 64, borderRadius: 32, backgroundColor: colours.accent, alignItems: 'center', justifyContent: 'center', shadowColor: colours.accent, shadowOpacity: 0.5, shadowRadius: 14 },
  volume: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  seg: { flexDirection: 'row', marginHorizontal: 16, marginTop: 6, padding: 3, borderRadius: 11, backgroundColor: colours.panel, borderWidth: 1, borderColor: colours.line },
  segItem: { flex: 1, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8 }, segOn: { backgroundColor: colours.accentSoft }, segText: { color: colours.fgQuiet, fontSize: 13.5, fontWeight: '500' },
  qhead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 6 },
  qtitle: { color: colours.fg, fontSize: 21, fontWeight: '700', flexShrink: 1 }, qsub: { color: colours.fgQuiet, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: 10 },
  rowTitle: { color: colours.fg, fontSize: 15, fontWeight: '600' }, rowSub: { color: colours.fgQuiet, fontSize: 13, marginTop: 1 }, rowTime: { color: colours.fgQuiet, fontSize: 13, fontVariant: ['tabular-nums'] },
})
