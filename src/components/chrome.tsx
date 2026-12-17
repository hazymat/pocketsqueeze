// Mini player, the Undo pill and the Play on sheet
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { colours } from '../theme'
import { useStore } from '../store'
import { Cover, Icon, Press, Slider } from './ui'

// Lives in the native tab bar's accessory slot; tap opens Now playing
export function MiniPlayer() {
  const { status, player, send } = useStore()
  const router = useRouter()
  const track = status?.playlist_loop?.find(each_track => String(each_track['playlist index']) === String(status?.playlist_cur_index)) || status?.playlist_loop?.[0]
  if (!track) return <Pressable onPress={() => router.push('/now')} style={styles.mini}><Text style={styles.miniSub}>Nothing playing</Text></Pressable>
  return <Pressable onPress={() => router.push('/now')} style={styles.mini}>
    <Cover track={track} size={36} radius={8} />
    <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.miniTitle} numberOfLines={1}>{track.title}</Text><Text style={styles.miniSub} numberOfLines={1}>{[track.artist, player?.name].filter(Boolean).join(' · ')}</Text></View>
    <Press label={status?.mode === 'play' ? 'Pause' : 'Play'} onPress={() => send(['pause'])} style={{ padding: 6 }}><Icon name={status?.mode === 'play' ? 'pause' : 'play'} size={22} /></Press>
    <Press label="Next" onPress={() => send(['playlist', 'index', '+1'])} style={{ padding: 6 }}><Icon name="play-forward" size={22} /></Press>
  </Pressable>
}

// Bottom pill: what happened + Undo + a doughnut that empties (6 s with Undo, 1.6 s without)
export function PillBar() {
  const { pill, hidePill } = useStore()
  const insets = useSafeAreaInsets()
  const [left, setLeft] = useState(1)
  useEffect(() => {
    if (!pill) return
    const lasts_ms = pill.undo ? 6000 : 1600, started = Date.now()
    const timer = setInterval(() => { const remaining = 1 - (Date.now() - started) / lasts_ms; setLeft(Math.max(0, remaining)); if (remaining <= 0) hidePill() }, 50)
    return () => clearInterval(timer)
  }, [pill, hidePill])
  if (!pill) return null
  const ring = 2 * Math.PI * 8
  return <View pointerEvents="box-none" style={[styles.pillWrap, { bottom: insets.bottom + 120 }]}><View style={styles.pill}>
    <Text style={{ color: colours.fg, fontSize: 14 }}>{pill.text}</Text>
    {pill.undo && <Press onPress={() => { pill.undo!(); hidePill() }}><Text style={{ color: colours.accent, fontWeight: '700', fontSize: 14 }}>Undo</Text></Press>}
    <Svg width={20} height={20}><Circle cx={10} cy={10} r={8} stroke={colours.track} strokeWidth={3} fill="none" /><Circle cx={10} cy={10} r={8} stroke={colours.accent} strokeWidth={3} fill="none" strokeDasharray={`${ring * left} ${ring}`} transform="rotate(-90 10 10)" /></Svg>
  </View></View>
}

// Play on: shown as a native iOS sheet (route /players); picking a player closes it
export function PlayersSheet() {
  const { players, player_id, choosePlayer, status, send, lyrion } = useStore()
  const router = useRouter()
  // Volume being dragged; the server's value takes over again shortly after release
  const [set_volume, setSetVolume] = useState<number>()
  const volume = set_volume ?? Math.abs(status?.['mixer volume'] ?? 0)
  return <View style={styles.sheet}>
    <Text style={styles.sheetTitle}>Play on</Text>
    {players.map(each_player => { const on = each_player.playerid === player_id, off = !each_player.power
      return <View key={each_player.playerid}>
        <Press onPress={() => { choosePlayer(each_player.playerid); router.back() }} style={[styles.playerRow, on && styles.playerOn]}>
          <View style={[styles.playerIcon, on && { backgroundColor: colours.accentSoft }]}><Icon name="hardware-chip-outline" size={20} color={on ? colours.accent : off ? colours.fgQuiet : colours.fg} /></View>
          <View style={{ flex: 1 }}><Text style={[styles.playerName, off && { color: colours.fgQuiet }]}>{each_player.name}</Text><Text style={styles.playerSub}>{off ? 'Off' : each_player.isplaying ? 'Playing' : 'Not playing'}</Text></View>
          {/* Power button: switch the player on or off */}
          <Press label={off ? 'Switch on' : 'Switch off'} onPress={() => send(['power', off ? 1 : 0], each_player.playerid)} style={styles.power}><Icon name="power" size={18} color={off ? colours.fgQuiet : colours.accent} /></Press>
        </Press>
        {on && <View style={styles.volumeRow}><Icon name="volume-low" size={16} color={colours.fgQuiet} /><View style={{ flex: 1 }}><Slider value={volume} max={100} height={4} onChange={picked => setSetVolume(Math.round(picked))} onDone={async picked => { setSetVolume(Math.round(picked)); await lyrion?.command(player_id, ['mixer', 'volume', Math.round(picked)]); setTimeout(() => setSetVolume(undefined), 1500) }} /></View><Icon name="volume-high" size={16} color={colours.fgQuiet} /></View>}
      </View> })}
  </View>
}

const styles = StyleSheet.create({
  mini: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 8, paddingRight: 8 },
  miniTitle: { color: colours.fg, fontWeight: '600', fontSize: 14.5 }, miniSub: { color: colours.fgQuiet, fontSize: 12.5, marginTop: 1 },
  pillWrap: { position: 'absolute', left: 0, right: 0, bottom: 150, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#232833', borderWidth: 1, borderColor: colours.line, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12 },
  sheet: { paddingTop: 24, paddingHorizontal: 14, paddingBottom: 30 },
  sheetTitle: { color: colours.fg, fontSize: 20, fontWeight: '700', marginBottom: 10, marginLeft: 4 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: 'transparent' },
  playerOn: { borderColor: colours.accent, backgroundColor: 'rgba(92,207,255,0.07)' },
  playerIcon: { width: 38, height: 38, borderRadius: 9, backgroundColor: colours.panelStrong, alignItems: 'center', justifyContent: 'center' },
  playerName: { color: colours.fg, fontSize: 16, fontWeight: '600' }, playerSub: { color: colours.fgQuiet, fontSize: 13, marginTop: 1 },
  power: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colours.panel },
  volumeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 6 },
})
