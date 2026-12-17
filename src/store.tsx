// App state: server, chosen player, its live status, and the bottom pill (message + Undo)
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react'
import { AppState } from 'react-native'
import { Lyrion, Player, Status } from './lyrion'

export type Pill = { text: string; undo?: () => void; key: number }
type Store = {
  server_url: string; lyrion?: Lyrion; players: Player[]; player_id: string; player?: Player; status?: Status; status_at: number; offline: string
  connect: (server_url: string) => Promise<void>; forgetServer: () => void; choosePlayer: (player_id: string) => void
  send: (command: (string | number)[], player_id?: string) => Promise<void>; refresh: () => void
  pill?: Pill; showPill: (text: string, undo?: () => void) => void; hidePill: () => void
  setFastPolling: (fast: boolean) => void; loaded: boolean
}
const StoreContext = createContext<Store>(null as any)
export const useStore = () => useContext(StoreContext)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false)
  const [server_url, setServerUrl] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [player_id, setPlayerId] = useState('')
  const [status, setStatus] = useState<Status>()
  const [status_at, setStatusAt] = useState(0)
  const [offline, setOffline] = useState('')
  const [pill, setPill] = useState<Pill>()
  const fast_polling = useRef(true)
  const lyrion = useMemo(() => server_url ? new Lyrion(server_url) : undefined, [server_url])

  useEffect(() => { AsyncStorage.multiGet(['server_url', 'player_id']).then(saved => { setServerUrl(saved[0][1] || ''); setPlayerId(saved[1][1] || ''); setLoaded(true) }) }, [])

  const loadPlayers = useCallback(async (client: Lyrion) => {
    const server = await client.serverStatus()
    const found = (server.players_loop || []).filter(each_player => each_player.connected !== 0)
    setPlayers(found)
    // Keep the saved player if it's still there, otherwise the one playing, otherwise the first
    setPlayerId(current => found.some(each_player => each_player.playerid === current) ? current : (found.find(each_player => each_player.isplaying) || found[0])?.playerid || '')
    return found
  }, [])

  const refresh = useCallback(async () => {
    if (!lyrion) return
    try {
      if (!players.length) await loadPlayers(lyrion)
      if (player_id) { const fresh = await lyrion.status(player_id); setStatus(fresh); setStatusAt(Date.now()) }
      setOffline('')
    } catch (error: any) { setOffline(error?.message || 'Can’t reach the server') }
  }, [lyrion, player_id, players.length, loadPlayers])

  // Poll: every second while Now playing is on screen, every 4 s otherwise, paused in the background; players list every 15 s
  useEffect(() => {
    if (!lyrion) return
    let stopped = false, tick = 0
    const loop = async () => {
      if (stopped) return
      if (AppState.currentState === 'active') { if (tick++ % 15 === 14) loadPlayers(lyrion).catch(() => {}); await refresh() }
      setTimeout(loop, fast_polling.current ? 1000 : 4000)
    }
    loop()
    return () => { stopped = true }
  }, [lyrion, refresh, loadPlayers])

  const connect = useCallback(async (address: string) => {
    const client = new Lyrion(address)
    const found = await loadPlayers(client)
    if (!found.length) throw new Error('Connected, but no players are switched on. Turn one on and try again.')
    await AsyncStorage.setItem('server_url', address)
    setServerUrl(address)
  }, [loadPlayers])

  const forgetServer = useCallback(() => { AsyncStorage.removeItem('server_url'); setServerUrl(''); setPlayers([]); setStatus(undefined) }, [])
  const choosePlayer = useCallback((chosen_id: string) => { setPlayerId(chosen_id); setStatus(undefined); AsyncStorage.setItem('player_id', chosen_id) }, [])
  const send = useCallback(async (command: (string | number)[], target_id?: string) => {
    if (!lyrion) return
    await lyrion.command(target_id || player_id, command)
    refresh()
  }, [lyrion, player_id, refresh])
  const showPill = useCallback((text: string, undo?: () => void) => setPill({ text, undo, key: Date.now() }), [])
  const hidePill = useCallback(() => setPill(undefined), [])
  const setFastPolling = useCallback((fast: boolean) => { fast_polling.current = fast }, [])
  const player = players.find(each_player => each_player.playerid === player_id)

  return <StoreContext.Provider value={{ server_url, lyrion, players, player_id, player, status, status_at, offline, connect, forgetServer, choosePlayer, send, refresh, pill, showPill, hidePill, setFastPolling, loaded }}>{children}</StoreContext.Provider>
}

// Playing position that moves smoothly between polls
export function usePosition() {
  const { status, status_at } = useStore()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { if (status?.mode !== 'play') return; const timer = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(timer) }, [status?.mode])
  const base = status?.time || 0, duration = status?.duration || 0
  const position = status?.mode === 'play' ? base + Math.max(0, now - status_at) / 1000 : base
  return { position: duration ? Math.min(position, duration) : position, duration }
}
