// Pair of beige VU meters. Needles rest when nothing plays; while playing they swing on an estimated programme level (real levels come with the built-in player)
import { useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg'

const scale_marks = [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3]
const pivot = { x: 100, y: 112 }, radius = 78
// VU scale isn't linear: map dB to a sweep angle (-48..+48 degrees) the way real meters are printed
const angleFor = (decibels: number) => { const linear = Math.pow(10, decibels / 20), full = Math.pow(10, 3 / 20), lowest = Math.pow(10, -20 / 20); return -48 + 96 * Math.max(0, Math.min(1, (linear - lowest) / (full - lowest))) }
const pointAt = (angle: number, distance: number) => { const radians = (angle - 90) * Math.PI / 180; return { x: pivot.x + Math.cos(radians) * distance, y: pivot.y + Math.sin(radians) * distance } }

function Meter({ decibels, label }: { decibels: number; label: string }) {
  const needle_tip = pointAt(angleFor(decibels), radius + 2)
  const arcPath = (from: number, to: number, distance: number) => { const start = pointAt(angleFor(from), distance), end = pointAt(angleFor(to), distance); return `M${start.x} ${start.y} A${distance} ${distance} 0 0 1 ${end.x} ${end.y}` }
  // Sized by its wrapper so two always share the row equally (an Svg with flex alone takes the full width on iOS)
  return <View style={{ flex: 1, aspectRatio: 200 / 120 }}><Svg viewBox="0 0 200 120" width="100%" height="100%">
    <Defs>
      <LinearGradient id="face" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#f3e2b8" /><Stop offset="1" stopColor="#d9c08a" /></LinearGradient>
      <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#fff" stopOpacity="0.22" /><Stop offset="0.5" stopColor="#fff" stopOpacity="0" /></LinearGradient>
    </Defs>
    <Rect x="0" y="0" width="200" height="120" rx="8" fill="#2a2620" />
    <Rect x="6" y="6" width="188" height="108" rx="5" fill="url(#face)" />
    <Path d={arcPath(-20, 0, radius)} stroke="#2b2217" strokeWidth="1.4" fill="none" />
    <Path d={arcPath(0, 3, radius)} stroke="#c8352b" strokeWidth="4" fill="none" />
    {scale_marks.map(mark => { const inner = pointAt(angleFor(mark), radius - 7), outer = pointAt(angleFor(mark), radius), number_at = pointAt(angleFor(mark), radius + 10)
      return <G key={mark}><Line x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} stroke={mark > 0 ? '#c8352b' : '#2b2217'} strokeWidth="1.3" />
        {[-20, -10, -7, -5, -3, 0, 3].includes(mark) && <SvgText x={number_at.x} y={number_at.y + 3} fontSize="9" fontWeight="600" fill={mark > 0 ? '#c8352b' : '#2b2217'} textAnchor="middle">{Math.abs(mark)}</SvgText>}</G> })}
    <SvgText x="22" y="24" fontSize="13" fontWeight="800" fill="#2b2217">VU</SvgText>
    <SvgText x="100" y="98" fontSize="9" fontWeight="700" fill="#2b2217" textAnchor="middle">{label}</SvgText>
    <Line x1={pivot.x} y1={pivot.y} x2={needle_tip.x} y2={needle_tip.y} stroke="#1a1410" strokeWidth="1.6" strokeLinecap="round" />
    <Circle cx={pivot.x} cy={pivot.y} r="7" fill="#2a2620" />
    <Rect x="6" y="6" width="188" height="108" rx="5" fill="url(#glass)" />
  </Svg></View>
}

export function VuMeters({ playing }: { playing: boolean }) {
  const [levels, setLevels] = useState({ left: -20, right: -20 })
  const target = useRef({ left: -20, right: -20, phase: 0 })
  useEffect(() => {
    let frame = 0, last = Date.now()
    const step = () => {
      const now = Date.now(), elapsed = (now - last) / 1000; last = now
      const state = target.current; state.phase += elapsed
      const programme = playing ? -6 + Math.sin(state.phase * 2.1) * 3 + Math.sin(state.phase * 5.3) * 2 + (Math.random() - 0.5) * 3 : -21
      // Needle ballistics: ~300 ms rise like a real VU
      const ease = Math.min(1, elapsed / 0.3)
      state.left += (programme - state.left) * ease; state.right += (programme + (playing ? Math.sin(state.phase * 3.7) * 1.5 : 0) - state.right) * ease
      setLevels({ left: state.left, right: state.right })
      if (playing || state.left > -20.5) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [playing])
  return <View style={{ flexDirection: 'row', gap: 8, padding: 6, borderRadius: 10, backgroundColor: '#1b1916' }}><Meter decibels={levels.left} label="L" /><Meter decibels={levels.right} label="R" /></View>
}
