// PocketSqueeze: Lyrion remote for iPhone and iPad. Tabs with a small back stack each, mini player above the bar, Play on sheet
import { StatusBar } from 'expo-status-bar'
import { useState } from 'react'
import { View } from 'react-native'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { colours } from './src/theme'
import { Album, Artist } from './src/lyrion'
import { StoreProvider, useStore } from './src/store'
import { MiniPlayer, PillBar, PlayersSheet, Tab, TabBar } from './src/components/chrome'
import { NowPlaying } from './src/screens/NowPlaying'
import { AlbumPage, Albums, ArtistPage, Artists, Search } from './src/screens/Library'
import { Connect, More } from './src/screens/Settings'

type Page = { kind: 'album'; album: Album } | { kind: 'artist'; artist: Artist }
const back_labels: Record<Tab, string> = { now: 'Now playing', albums: 'Albums', artists: 'Artists', search: 'Search', more: 'Settings' }

function Main() {
  const { server_url, loaded } = useStore()
  const insets = useSafeAreaInsets()
  const [tab, setTab] = useState<Tab>('now')
  const [stacks, setStacks] = useState<Record<Tab, Page[]>>({ now: [], albums: [], artists: [], search: [], more: [] })
  const [players_open, setPlayersOpen] = useState(false)
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colours.bg }} />
  if (!server_url) return <View style={{ flex: 1, backgroundColor: colours.bg, paddingTop: insets.top }}><Connect /></View>

  const stack = stacks[tab], page = stack[stack.length - 1]
  const push = (next_page: Page) => setStacks(Object.assign({}, stacks, { [tab]: stack.concat([next_page]) }))
  const pop = () => setStacks(Object.assign({}, stacks, { [tab]: stack.slice(0, -1) }))
  // Tapping the current tab again goes back to its top
  const pickTab = (picked: Tab) => picked === tab ? setStacks(Object.assign({}, stacks, { [tab]: [] })) : setTab(picked)
  const openAlbum = (album: Album) => push({ kind: 'album', album })
  const openArtist = (artist: Artist) => push({ kind: 'artist', artist })
  const openPlayers = () => setPlayersOpen(true)
  const previous = stack[stack.length - 2]
  const back_label = previous ? (previous.kind === 'artist' ? previous.artist.artist : previous.album.album) : back_labels[tab]

  let screen
  if (page?.kind === 'album') screen = <AlbumPage key={page.album.id} album={page.album} backLabel={back_label} onBack={pop} />
  else if (page?.kind === 'artist') screen = <ArtistPage artist={page.artist} onBack={pop} onOpen={openAlbum} />
  else if (tab === 'now') screen = <NowPlaying onPlayers={openPlayers} onOpenAlbum={openAlbum} />
  else if (tab === 'albums') screen = <Albums onPlayers={openPlayers} onOpen={openAlbum} />
  else if (tab === 'artists') screen = <Artists onPlayers={openPlayers} onOpen={openArtist} />
  else if (tab === 'search') screen = <Search onPlayers={openPlayers} onOpenAlbum={openAlbum} onOpenArtist={openArtist} />
  else screen = <More onPlayers={openPlayers} />

  return <View style={{ flex: 1, backgroundColor: colours.bg, paddingTop: insets.top }}>
    <View style={{ flex: 1 }}>{screen}</View>
    {(tab !== 'now' || page) && <MiniPlayer onOpen={() => { setStacks(Object.assign({}, stacks, { now: [] })); setTab('now') }} />}
    <TabBar current={tab} onPick={pickTab} />
    <PillBar />
    <PlayersSheet open={players_open} onClose={() => setPlayersOpen(false)} />
  </View>
}

export default function App() {
  return <SafeAreaProvider><StoreProvider><StatusBar style="light" /><Main /></StoreProvider></SafeAreaProvider>
}
