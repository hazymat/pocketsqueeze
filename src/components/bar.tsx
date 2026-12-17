// The bottom bar's areas, which ones it shows (4 + More, remembered), and dragging an area onto the bar or along it
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { colours } from '../theme'
import { Icon, IconName } from './ui'

export type Area = { id: string; label: string; icon: IconName; href: string; params?: Record<string, string> }
export const areas: Area[] = [
  { id: 'now', label: 'Now playing', icon: 'reorder-three-outline', href: '/now' },
  { id: 'albums', label: 'Albums', icon: 'disc-outline', href: '/albums' },
  { id: 'artists', label: 'Artists', icon: 'person-outline', href: '/artists' },
  { id: 'search', label: 'Search', icon: 'search-outline', href: '/search' },
  { id: 'new', label: 'New music', icon: 'sparkles-outline', href: '/more/new' },
  { id: 'playlists', label: 'Playlists', icon: 'list-outline', href: '/more/playlists' },
  { id: 'folders', label: 'Folders', icon: 'folder-outline', href: '/more/folder/[id]', params: { id: 'top', title: 'Folders' } },
  { id: 'favourites', label: 'Favourites', icon: 'star-outline', href: '/more/browse/[cmd]', params: { cmd: 'favorites', title: 'Favourites' } },
  { id: 'radio', label: 'Radio', icon: 'radio-outline', href: '/more/services', params: { kind: 'radios', title: 'Radio' } },
  { id: 'apps', label: 'Apps', icon: 'apps-outline', href: '/more/services', params: { kind: 'apps', title: 'Apps' } },
  { id: 'settings', label: 'Settings', icon: 'settings-outline', href: '/more/settings' },
]
export const areaById = (id: string) => areas.find(area => area.id === id)
const default_bar = ['now', 'albums', 'artists', 'search']

type Rect = { x: number; y: number; width: number; height: number }
type Drag = { id: string; from_slot?: number; x: number; y: number; over?: number }
type Bar = {
  bar_items: string[]; setBarItems: (items: string[]) => void
  drag?: Drag; startDrag: (id: string, x: number, y: number, from_slot?: number) => void; moveDrag: (x: number, y: number) => void; endDrag: () => { before: string[]; after: string[]; id: string } | undefined
  slot_rects: React.MutableRefObject<Rect[]>
}
const BarContext = createContext<Bar>(null as any)
export const useBar = () => useContext(BarContext)

export function BarProvider({ children }: { children: ReactNode }) {
  const [bar_items, setItems] = useState(default_bar)
  const [drag, setDrag] = useState<Drag>()
  const drag_ref = useRef<Drag>(undefined)
  const slot_rects = useRef<Rect[]>([])
  useEffect(() => { AsyncStorage.getItem('bar_items').then(saved => { try { const parsed = JSON.parse(saved || ''); if (Array.isArray(parsed) && parsed.length === 4 && parsed.every(areaById)) setItems(parsed) } catch {} }) }, [])
  const setBarItems = (items: string[]) => { setItems(items); AsyncStorage.setItem('bar_items', JSON.stringify(items)) }
  const slotAt = (x: number, y: number) => { const index = slot_rects.current.findIndex(rect => rect && x >= rect.x && x <= rect.x + rect.width && y >= rect.y - 30 && y <= rect.y + rect.height + 30); return index >= 0 && index < 4 ? index : undefined }
  const update = (next?: Drag) => { drag_ref.current = next; setDrag(next) }
  const startDrag = (id: string, x: number, y: number, from_slot?: number) => update({ id, from_slot, x, y, over: slotAt(x, y) })
  const moveDrag = (x: number, y: number) => { if (drag_ref.current) update(Object.assign({}, drag_ref.current, { x, y, over: slotAt(x, y) })) }
  // Dropping on a slot: from the bar it moves there (others shift along); from More it takes that slot (and swaps if it was already on the bar)
  const endDrag = () => {
    const ended = drag_ref.current; update(undefined)
    if (!ended || ended.over == null) return undefined
    const before = bar_items.slice(), after = bar_items.slice()
    const already_at = after.indexOf(ended.id)
    if (already_at >= 0) { after.splice(already_at, 1); after.splice(ended.over, 0, ended.id) }
    else after[ended.over] = ended.id
    if (after.join() === before.join()) return undefined
    setBarItems(after)
    return { before, after, id: ended.id }
  }
  return <BarContext.Provider value={{ bar_items, setBarItems, drag, startDrag, moveDrag, endDrag, slot_rects }}>{children}</BarContext.Provider>
}

// The lifted tile that follows the finger
export function DragGhost() {
  const { drag } = useBar()
  const [wobble, setWobble] = useState(0)
  useEffect(() => { if (!drag) return; const started = Date.now(); const timer = setInterval(() => setWobble(Math.sin((Date.now() - started) / 90) * Math.exp(-(Date.now() - started) / 500)), 16); return () => clearInterval(timer) }, [!!drag])
  if (!drag) return null
  const area = areaById(drag.id)
  if (!area) return null
  return <View pointerEvents="none" style={{ position: 'absolute', left: drag.x - 38, top: drag.y - 40, width: 76, height: 54, borderRadius: 12, backgroundColor: '#1d2733', borderWidth: 1.5, borderColor: colours.accent, alignItems: 'center', justifyContent: 'center', gap: 3, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, transform: [{ rotate: `${0.8 + wobble * 3}deg` }, { scale: 1.08 }] }}>
    <Icon name={area.icon} size={23} color={colours.accent} /><Text style={{ color: colours.accent, fontSize: 10, fontWeight: '600' }} numberOfLines={1}>{area.label}</Text>
  </View>
}

// Hold (about 0.4 s) to pick up, then drag; a quick tap still taps; scrolling before the hold still scrolls
export function useHoldToDrag(id: string, onTap: () => void, from_slot?: number, onDrop?: (result?: { before: string[]; after: string[]; id: string }) => void) {
  const { startDrag, moveDrag, endDrag } = useBar()
  const state = useRef({ timer: undefined as any, dragging: false, start_x: 0, start_y: 0, moved: false })
  const clear = () => { clearTimeout(state.current.timer); state.current.timer = undefined }
  return {
    onStartShouldSetResponder: () => true,
    onResponderGrant: (event: any) => {
      const { pageX, pageY } = event.nativeEvent
      Object.assign(state.current, { dragging: false, start_x: pageX, start_y: pageY, moved: false })
      state.current.timer = setTimeout(() => { state.current.dragging = true; startDrag(id, state.current.start_x, state.current.start_y, from_slot) }, 400)
    },
    onResponderMove: (event: any) => {
      const { pageX, pageY } = event.nativeEvent
      if (state.current.dragging) return moveDrag(pageX, pageY)
      if (Math.abs(pageX - state.current.start_x) > 8 || Math.abs(pageY - state.current.start_y) > 8) { state.current.moved = true; clear() }
    },
    onResponderRelease: () => { clear(); if (state.current.dragging) { state.current.dragging = false; onDrop?.(endDrag()) } else if (!state.current.moved) onTap() },
    onResponderTerminate: () => { clear(); if (state.current.dragging) { state.current.dragging = false; endDrag() } },
    // Let a list scroll unless something is being dragged
    onResponderTerminationRequest: () => !state.current.dragging,
  }
}
