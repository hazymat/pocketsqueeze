// Small shared pieces: press feedback, cover art, sliders, top row
import { Ionicons } from '@expo/vector-icons'
import { ReactNode, useRef, useState } from 'react'
import { ActivityIndicator, Image, PanResponder, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native'
import { colours } from '../theme'
import { useStore } from '../store'

export type IconName = keyof typeof Ionicons.glyphMap
export const Icon = ({ name, size = 22, color = colours.fg }: { name: IconName; size?: number; color?: string }) => <Ionicons name={name} size={size} color={color} />

// Every press shows: presses in, then stays busy (no repeat presses) until the action finishes
export function Press({ onPress, style, children, disabled, label }: { onPress?: () => any; style?: StyleProp<ViewStyle>; children: ReactNode; disabled?: boolean; label?: string }) {
  const [busy, setBusy] = useState(false)
  const run = async () => { if (busy || !onPress) return; const result = onPress(); if (result?.then) { setBusy(true); try { await result } catch {} finally { setBusy(false) } } }
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled || busy} onPress={run} style={({ pressed }) => [style, (pressed || busy) && { opacity: 0.6, transform: [{ scale: 0.96 }] }]}>{children}</Pressable>
}

export function Cover({ track, size, radius = 6, style }: { track?: any; size: number; radius?: number; style?: StyleProp<any> }) {
  const { lyrion } = useStore()
  const [failed, setFailed] = useState(false)
  const uri = lyrion?.coverUrl(track, size > 150 ? 600 : 150)
  if (!uri || failed) return <View style={[{ width: size, height: size, borderRadius: radius, backgroundColor: colours.panelStrong, alignItems: 'center', justifyContent: 'center' }, style]}><Icon name="musical-notes" size={size * 0.35} color={colours.fgQuiet} /></View>
  return <Image source={{ uri }} onError={() => setFailed(true)} style={[{ width: size, height: size, borderRadius: radius, backgroundColor: colours.panel }, style]} />
}

// Drag-or-tap bar for seeking and volume; reports live while dragging and once on release
export function Slider({ value, max, onChange, onDone, height = 5 }: { value: number; max: number; onChange?: (value: number) => void; onDone: (value: number) => void; height?: number }) {
  const [width, setWidth] = useState(1)
  const [dragging, setDraggingState] = useState<number>()
  const dragging_ref = useRef<number | undefined>(undefined)
  const setDragging = (picked?: number) => { dragging_ref.current = picked; setDraggingState(picked) }
  const latest = useRef({ width, max, onChange, onDone, origin_x: 0 }); Object.assign(latest.current, { width, max, onChange, onDone })
  const valueAt = (x: number) => Math.max(0, Math.min(1, x / latest.current.width)) * latest.current.max
  const responder = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: event => { latest.current.origin_x = event.nativeEvent.pageX - event.nativeEvent.locationX; const picked = valueAt(event.nativeEvent.locationX); setDragging(picked); latest.current.onChange?.(picked) },
    onPanResponderMove: (_event, gesture) => { const picked = valueAt(gesture.moveX - latest.current.origin_x); setDragging(picked); latest.current.onChange?.(picked) },
    onPanResponderRelease: (_event, gesture) => { const picked = gesture.moveX ? valueAt(gesture.moveX - latest.current.origin_x) : dragging_ref.current ?? 0; setDragging(undefined); latest.current.onDone(picked) },
    onPanResponderTerminate: () => setDragging(undefined),
  })).current
  const shown = max ? Math.max(0, Math.min(1, (dragging ?? value) / max)) : 0
  return <View onStartShouldSetResponder={responder.panHandlers.onStartShouldSetResponder} onMoveShouldSetResponder={responder.panHandlers.onMoveShouldSetResponder} onResponderGrant={responder.panHandlers.onResponderGrant} onResponderMove={responder.panHandlers.onResponderMove} onResponderRelease={responder.panHandlers.onResponderRelease} onResponderTerminate={responder.panHandlers.onResponderTerminate} onResponderTerminationRequest={responder.panHandlers.onResponderTerminationRequest} onLayout={event => setWidth(event.nativeEvent.layout.width)} style={{ height: 28, justifyContent: 'center' }}>
    <View style={{ height, borderRadius: height, backgroundColor: colours.track }}><View style={{ width: `${shown * 100}%`, height, borderRadius: height, backgroundColor: colours.accent }} /></View>
    <View style={{ position: 'absolute', left: shown * width - 8, width: 16, height: 16, borderRadius: 8, backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 3, transform: [{ scale: dragging != null ? 1.25 : 1 }] }} />
  </View>
}

// Top row: the player chip (opens Play on) and optional buttons on the right
export function TopRow({ onPlayers, right }: { onPlayers: () => void; right?: ReactNode }) {
  const { player, offline } = useStore()
  return <View style={styles.top}>
    <Press onPress={onPlayers} style={styles.chip}>
      <Icon name="hardware-chip-outline" size={16} color={offline ? colours.amber : colours.accent} />
      <Text style={styles.chipText} numberOfLines={1}>{(player?.name || 'Choose a player').toUpperCase()}</Text>
      <Icon name="caret-down" size={11} color={colours.fgQuiet} />
    </Press>
    <View style={{ flexDirection: 'row', gap: 8 }}>{right}</View>
  </View>
}
export const RoundButton = ({ icon, onPress, active, label }: { icon: IconName; onPress: () => any; active?: boolean; label: string }) => <Press label={label} onPress={onPress} style={[styles.round, active && { backgroundColor: colours.accentSoft }]}><Icon name={icon} size={19} color={active ? colours.accent : colours.fg} /></Press>

export const Busy = () => <View style={{ padding: 40 }}><ActivityIndicator color={colours.accent} /></View>
export const Empty = ({ text }: { text: string }) => <Text style={{ color: colours.fgQuiet, textAlign: 'center', padding: 40, fontSize: 15 }}>{text}</Text>

const styles = StyleSheet.create({
  top: { height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, height: 34, paddingLeft: 10, paddingRight: 12, borderRadius: 10, backgroundColor: colours.panelStrong, borderWidth: 1, borderColor: colours.line, maxWidth: 240 },
  chipText: { color: colours.fg, fontWeight: '600', fontSize: 13, letterSpacing: 0.5 },
  round: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colours.panel },
})
