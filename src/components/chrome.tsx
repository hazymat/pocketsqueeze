// Bottom bar, mini player, the Undo pill and the Play on sheet
import { useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { colours } from '../theme'
import { useStore, usePosition } from '../store'
import { Cover, Icon, IconName, Press, Slider } from './ui'

export type Tab = 'now' | 'albums' | 'artists' | 'search' | 'more'
const tabs: { id: Tab; icon: IconName; label: string }[] = [{ id: 'now', icon: 'reorder-three-outline', label: 'Now playing' }, { id: 'albums', icon: 'disc-outline', label: 'Albums' }, { id: 'artists', icon: 'person-outline', label: 'Artists' }, { id: 'search', icon: 'search-outline', label: 'Search' }, { id: 'more', icon: 'ellipsis-horizontal', label: 'More' }]

export function TabBar({ current, onPick }: { current: Tab; onPick: (tab: Tab) => void }) {
  const insets = useSafeAreaInsets()
  return <View style={[styles.tabs, { paddingBottom: Math.max(insets.bottom, 8) }]}>
    {tabs.map(each_tab => { const on = each_tab.id === current
      return <Pressable key={each_tab.id} onPress={() => onPick(each_tab.id)} style={[styles.tab, on && styles.tabOn]}><Icon name={each_tab.icon} size={23} color={on ? colours.accent : colours.fgQuiet} /><Text style={[styles.tabText, on && { color: colours.accent }]}>{each_tab.label}</Text></Pressable> })}
  </View>
}

export function MiniPlayer({ onOpen }: { onOpen: () => void }) {
  const { status, player, send } = useStore()
  const { position, duration } = usePosition()
  const track = status?.playlist_loop?.find(each_track => String(each_track['playlist index']) === String(status?.playlist_cur_index)) || status?.playlist_loop?.[0]
  if (!track) return null
  return <Pressable onPress={onOpen} style={styles.mini}>
    <Cover track={track} size={44} />
    <View style={{ flex: 1, minWidth: 0 }}><Text style={styles.miniTitle} numberOfLines={1}>{track.title}</Text><Text style={styles.miniSub} numberOfLines={1}>{[track.artist, player?.name].filter(Boolean).join(' · ')}</Text></View>
    <Press onPress={() => send(['pause'])} style={styles.miniPlay}><Icon name={status?.mode === 'play' ? 'pause' : 'play'} size={20} color={colours.onAccent} /></Press>
    <Press onPress={() => send(['playlist', 'index', '+1'])} style={{ padding: 6 }}><Icon name="play-skip-forward" size={20} /></Press>
    <View style={[styles.miniProgress, { width: `${duration ? (position / duration) * 100 : 0}%` }]} />
  </Pressable>
}

// Bottom pill: what happened + Undo + a doughnut that empties (6 s with Undo, 1.6 s without)
export function PillBar() {
  const { pill, hidePill } = useStore()
  const [left, setLeft] = useState(1)
  useEffect(() => {
    if (!pill) return
    const lasts_ms = pill.undo ? 6000 : 1600, started = Date.now()
    const timer = setInterval(() => { const remaining = 1 - (Date.now() - started) / lasts_ms; setLeft(Math.max(0, remaining)); if (remaining <= 0) hidePill() }, 50)
    return () => clearInterval(timer)
  }, [pill, hidePill])
  if (!pill) return null
  const ring = 2 * Math.PI * 8
  return <View pointerEvents="box-none" style={styles.pillWrap}><View style={styles.pill}>
    <Text style={{ color: colours.fg, fontSize: 14 }}>{pill.text}</Text>
    {pill.undo && <Press onPress={() => { pill.undo!(); hidePill() }}><Text style={{ color: colours.accent, fontWeight: '700', fontSize: 14 }}>Undo</Text></Press>}
    <Svg width={20} height={20}><Circle cx={10} cy={10} r={8} stroke={colours.track} strokeWidth={3} fill="none" /><Circle cx={10} cy={10} r={8} stroke={colours.accent} strokeWidth={3} fill="none" strokeDasharray={`${ring * left} ${ring}`} transform="rotate(-90 10 10)" /></Svg>
  </View></View>
}

export function PlayersSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { players, player_id, choosePlayer, status, send, lyrion } = useStore()
  // Volume being dragged; the server's value takes over again shortly after release
  const [set_volume, setSetVolume] = useState<number>()
  const volume = set_volume ?? Math.abs(status?.['mixer volume'] ?? 0)
  return <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
    <Pressable style={styles.dim} onPress={onClose} />
    <View style={styles.sheet}>
      <View style={styles.grab} />
      <Text style={styles.sheetTitle}>Play on</Text>
      <ScrollView style={{ maxHeight: 520 }}>
        {players.map(each_player => { const on = each_player.playerid === player_id, off = !each_player.power
          return <View key={each_player.playerid}>
            <Press onPress={() => { choosePlayer(each_player.playerid); onClose() }} style={[styles.playerRow, on && styles.playerOn]}>
              <View style={[styles.playerIcon, on && { backgroundColor: colours.accentSoft }]}><Icon name="hardware-chip-outline" size={20} color={on ? colours.accent : off ? colours.fgQuiet : colours.fg} /></View>
              <View style={{ flex: 1 }}><Text style={[styles.playerName, off && { color: colours.fgQuiet }]}>{each_player.name}</Text><Text style={styles.playerSub}>{off ? 'Off' : each_player.isplaying ? 'Playing' : 'Not playing'}</Text></View>
              {/* Power dot: tap to switch the player on or off */}
              <Press onPress={() => send(['power', off ? 1 : 0], each_player.playerid)} style={styles.power}><Icon name="power" size={18} color={off ? colours.fgQuiet : colours.accent} /></Press>
            </Press>
            {on && <View style={styles.volumeRow}><Icon name="volume-low" size={16} color={colours.fgQuiet} /><View style={{ flex: 1 }}><Slider value={volume} max={100} height={4} onChange={picked => setSetVolume(Math.round(picked))} onDone={async picked => { setSetVolume(Math.round(picked)); await lyrion?.command(player_id, ['mixer', 'volume', Math.round(picked)]); setTimeout(() => setSetVolume(undefined), 1500) }} /></View><Icon name="volume-high" size={16} color={colours.fgQuiet} /></View>}
          </View> })}
      </ScrollView>
    </View>
  </Modal>
}

const styles = StyleSheet.create({
  tabs: { backgroundColor: colours.bar, borderTopWidth: 1, borderTopColor: colours.barLine, flexDirection: 'row', justifyContent: 'space-around', paddingTop: 7, paddingHorizontal: 8 },
  tab: { width: 70, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 3, borderWidth: 1.5, borderColor: 'transparent' },
  tabOn: { backgroundColor: 'rgba(92,207,255,0.1)', borderColor: colours.accent },
  tabText: { color: colours.fgQuiet, fontSize: 10, fontWeight: '500' },
  mini: { marginHorizontal: 8, marginBottom: 8, height: 60, borderRadius: 12, backgroundColor: colours.mini, borderWidth: 1, borderColor: colours.line, flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 8, paddingRight: 10, overflow: 'hidden' },
  miniTitle: { color: colours.fg, fontWeight: '600', fontSize: 14.5 }, miniSub: { color: colours.fgQuiet, fontSize: 12.5, marginTop: 1 },
  miniPlay: { width: 40, height: 40, borderRadius: 20, backgroundColor: colours.accent, alignItems: 'center', justifyContent: 'center' },
  miniProgress: { position: 'absolute', left: 0, bottom: 0, height: 2, backgroundColor: colours.accent },
  pillWrap: { position: 'absolute', left: 0, right: 0, bottom: 150, alignItems: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10, paddingHorizontal: 16, borderRadius: 22, backgroundColor: '#232833', borderWidth: 1, borderColor: colours.line, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12 },
  dim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: colours.sheet, borderTopLeftRadius: 22, borderTopRightRadius: 22, borderTopWidth: 1, borderColor: '#262b35', paddingTop: 8, paddingHorizontal: 14, paddingBottom: 40 },
  grab: { width: 38, height: 5, borderRadius: 3, backgroundColor: '#3a404c', alignSelf: 'center', marginBottom: 12 },
  sheetTitle: { color: colours.fg, fontSize: 20, fontWeight: '700', marginBottom: 10, marginLeft: 4 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 12, borderWidth: 1.5, borderColor: 'transparent' },
  playerOn: { borderColor: colours.accent, backgroundColor: 'rgba(92,207,255,0.07)' },
  playerIcon: { width: 38, height: 38, borderRadius: 9, backgroundColor: colours.panelStrong, alignItems: 'center', justifyContent: 'center' },
  playerName: { color: colours.fg, fontSize: 16, fontWeight: '600' }, playerSub: { color: colours.fgQuiet, fontSize: 13, marginTop: 1 },
  power: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colours.panel },
  volumeRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 6 },
})
