// Bottom bar, mini player, the Undo pill and the Play on sheet
import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { usePathname, useRouter } from 'expo-router'
import { Area, areaById, useBar, useHoldToDrag } from './bar'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle } from 'react-native-svg'
import { colours } from '../theme'
import { useStore, usePosition } from '../store'
import { Cover, Icon, Press, Slider } from './ui'

// Solid dark bar: 4 areas of your choice + More. The current area sits in a blue-edged tile; the mini player is on top except on Now playing.
// Hold a tile and drag it along to reorder; hold a More item and drop it on a tile to swap it in
export function BottomBar({ state, navigateToTab }: { state: any; navigateToTab: (route_key: string) => void }) {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const pathname = usePathname()
  const { bar_items, drag, slot_rects } = useBar()
  const [tapped, setTapped] = useState<string>()
  const current_tab = state.routes[state.index]?.name
  // Which tile is lit: the area tapped last if we're still in it, otherwise whatever the address says
  const prefix = (area: Area) => area.href.replace(/\/\[.*$/, '') + (area.params?.cmd ? '/' + area.params.cmd : '')
  const inArea = (area: Area) => pathname === prefix(area) || pathname.startsWith(prefix(area) + '/') || (area.id === 'playlists' && pathname.startsWith('/more/playlist'))
  const lit = bar_items.find(id => id === tapped && inArea(areaById(id)!)) || bar_items.find(id => inArea(areaById(id)!)) || (current_tab === 'more' || pathname.startsWith('/more') ? 'more' : current_tab)
  const open = (id: string) => {
    setTapped(id)
    const area = areaById(id)
    if (!area) { const more = state.routes.find((route: any) => route.name === 'more'); if (current_tab === 'more') router.navigate('/more' as any); else if (more) navigateToTab(more.key); return }
    const tab_route = state.routes.find((route: any) => route.name === id)
    // Tapping the area you're in goes back to its first page
    if (tab_route && id !== current_tab) navigateToTab(tab_route.key)
    else router.navigate({ pathname: area.href as any, params: area.params })
  }
  return <View>
    {current_tab !== 'now' && <MiniPlayer onOpen={() => open('now')} />}
    <View style={[styles.tabs, { paddingBottom: Math.max(insets.bottom - 6, 8) }]}>
      {bar_items.map((id, slot) => <BarTile key={id + slot} id={id} slot={slot} on={lit === id} onTap={() => open(id)} over={drag?.over === slot} lifted={drag?.from_slot === slot} onMeasure={rect => { slot_rects.current[slot] = rect }} />)}
      <Pressable accessibilityRole="button" accessibilityLabel="More" onPress={() => open('more')} style={[styles.tab, lit === 'more' && styles.tabOn]}><Icon name="ellipsis-horizontal" size={23} color={lit === 'more' ? colours.accent : colours.fgQuiet} /><Text style={[styles.tabText, lit === 'more' && { color: colours.accent }]}>More</Text></Pressable>
    </View>
  </View>
}

function BarTile({ id, slot, on, over, lifted, onTap, onMeasure }: { id: string; slot: number; on: boolean; over: boolean; lifted: boolean; onTap: () => void; onMeasure: (rect: { x: number; y: number; width: number; height: number }) => void }) {
  const area = areaById(id)!
  const { showPill } = useStore()
  const { setBarItems } = useBar()
  const tile = useRef<any>(null)
  const handlers = useHoldToDrag(id, onTap, slot, result => { if (result) showPill('Moved ' + area.label, () => setBarItems(result.before)) })
  return <View ref={tile} accessibilityRole="button" accessibilityLabel={area.label} onLayout={() => setTimeout(() => tile.current?.measureInWindow((x: number, y: number, width: number, height: number) => onMeasure({ x, y, width, height })), 50)}
    onStartShouldSetResponder={handlers.onStartShouldSetResponder} onResponderGrant={handlers.onResponderGrant} onResponderMove={handlers.onResponderMove} onResponderRelease={handlers.onResponderRelease} onResponderTerminate={handlers.onResponderTerminate} onResponderTerminationRequest={handlers.onResponderTerminationRequest}
    style={[styles.tab, on && styles.tabOn, over && styles.tabOver, lifted && { opacity: 0.3 }]}>
    <Icon name={area.icon} size={23} color={on || over ? colours.accent : colours.fgQuiet} /><Text style={[styles.tabText, (on || over) && { color: colours.accent }]} numberOfLines={1}>{area.label}</Text>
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
    <Press label={status?.mode === 'play' ? 'Pause' : 'Play'} onPress={() => send(['pause'])} style={styles.miniPlay}><Icon name={status?.mode === 'play' ? 'pause' : 'play'} size={20} color={colours.onAccent} /></Press>
    <Press label="Next" onPress={() => send(['playlist', 'index', '+1'])} style={{ padding: 6 }}><Icon name="play-skip-forward" size={20} /></Press>
    <View style={[styles.miniProgress, { width: `${duration ? (position / duration) * 100 : 0}%` }]} />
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
  return <View pointerEvents="box-none" style={[styles.pillWrap, { bottom: insets.bottom + 140 }]}><View style={styles.pill}>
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
  tabs: { backgroundColor: colours.bar, borderTopWidth: 1, borderTopColor: colours.barLine, flexDirection: 'row', justifyContent: 'space-around', paddingTop: 7, paddingHorizontal: 6 },
  tab: { flex: 1, maxWidth: 76, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 3, borderWidth: 1.5, borderColor: 'transparent' },
  tabOn: { backgroundColor: 'rgba(92,207,255,0.1)', borderColor: colours.accent },
  tabOver: { borderStyle: 'dashed', borderColor: colours.accent, backgroundColor: 'rgba(92,207,255,0.16)' },
  tabText: { color: colours.fgQuiet, fontSize: 10, fontWeight: '500' },
  mini: { marginHorizontal: 8, marginBottom: 8, height: 60, borderRadius: 12, backgroundColor: colours.mini, borderWidth: 1, borderColor: colours.line, flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 8, paddingRight: 10, overflow: 'hidden' },
  miniPlay: { width: 40, height: 40, borderRadius: 20, backgroundColor: colours.accent, alignItems: 'center', justifyContent: 'center' },
  miniProgress: { position: 'absolute', left: 0, bottom: 0, height: 2, backgroundColor: colours.accent },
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
