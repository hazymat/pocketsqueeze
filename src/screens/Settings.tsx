// First-run connect screen and More (settings as expandable panels, as on every page of the app)
import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import { ReactNode, useEffect, useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { colours } from '../theme'
import { normaliseServer } from '../lyrion'
import { useStore } from '../store'
import { Icon, Press, TopRow } from '../components/ui'
import { headStyles } from './Library'

export function ServerForm({ onDone }: { onDone?: () => void }) {
  const { connect, server_url } = useStore()
  const [address, setAddress] = useState(server_url.replace(/^http:\/\//, ''))
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const tryConnect = async () => {
    const server = normaliseServer(address)
    if (!server) return setProblem('Type your Lyrion server’s address first.')
    setBusy(true); setProblem('')
    try { await connect(server); onDone?.() } catch (error: any) {
      setProblem(/took too long|Network request failed|Failed to fetch/i.test(error?.message || '') ? `Couldn’t reach ${server}. Check the address, that the server is running, and that this phone is on the same network.` : error?.message || 'Couldn’t connect.')
    } finally { setBusy(false) }
  }
  return <View>
    <Text style={styles.label}>Lyrion server</Text>
    <TextInput value={address} onChangeText={setAddress} onSubmitEditing={tryConnect} placeholder="Server address" placeholderTextColor={colours.fgQuiet} autoCapitalize="none" autoCorrect={false} keyboardType="url" returnKeyType="go" style={styles.input} />
    <Text style={styles.hint}>Like 192.168.1.20:9000</Text>
    {!!problem && <Text style={styles.problem}>{problem}</Text>}
    <Press onPress={tryConnect} disabled={busy} style={styles.connect}>{busy ? <ActivityIndicator color={colours.onAccent} /> : <Text style={styles.connectText}>Connect</Text>}</Press>
  </View>
}

export function Connect() {
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, justifyContent: 'center', padding: 28 }}>
    <Icon name="disc" size={56} color={colours.accent} />
    <Text style={styles.welcome}>PocketSqueeze</Text>
    <Text style={styles.sub}>Play your Lyrion music anywhere in the house.</Text>
    <View style={{ height: 28 }} />
    <ServerForm />
  </KeyboardAvoidingView>
}

// A settings panel: closed by default, one-line status beside its title, remembered open/closed on this device
function Panel({ id, title, status, children }: { id: string; title: string; status: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  useEffect(() => { AsyncStorage.getItem('panel_' + id).then(saved => setOpen(saved === '1')) }, [id])
  const toggle = () => { setOpen(!open); AsyncStorage.setItem('panel_' + id, open ? '0' : '1') }
  return <View style={styles.panel}>
    <Press onPress={toggle} style={styles.panelHead}><View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}><Icon name="chevron-forward" size={14} color={colours.fgQuiet} /></View><Text style={styles.panelTitle}>{title}</Text><Text style={styles.panelStatus} numberOfLines={1}>{status}</Text></Press>
    {open && <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>{children}</View>}
  </View>
}

export function More({ onPlayers }: { onPlayers: () => void }) {
  const { server_url, offline, forgetServer, players } = useStore()
  const version = Constants.expoConfig?.version || ''
  return <View style={{ flex: 1 }}>
    <TopRow onPlayers={onPlayers} />
    <ScrollView contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
      <View style={[headStyles.head, { paddingBottom: 12 }]}><Text style={headStyles.h1}>Settings</Text></View>
      <Panel id="server" title="Server" status={offline ? 'Can’t reach it' : `${server_url.replace(/^https?:\/\//, '')} · ${players.length} players`}>
        {!!offline && <Text style={styles.problem}>{offline}</Text>}
        <ServerForm />
        <Press onPress={forgetServer} style={{ marginTop: 14 }}><Text style={{ color: colours.fgQuiet, fontSize: 14 }}>Disconnect from this server</Text></Press>
      </Panel>
      <Panel id="about" title="About" status={'Version ' + version}>
        <Text style={styles.about}>PocketSqueeze {version}</Text>
      </Panel>
    </ScrollView>
  </View>
}

const styles = StyleSheet.create({
  welcome: { color: colours.fg, fontSize: 30, fontWeight: '700', marginTop: 14 }, sub: { color: colours.fgQuiet, fontSize: 16, marginTop: 6 },
  label: { color: colours.fg, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  input: { height: 46, borderRadius: 11, backgroundColor: colours.panelStrong, borderWidth: 1, borderColor: colours.line, color: colours.fg, fontSize: 16, paddingHorizontal: 14 },
  hint: { color: colours.fgQuiet, fontSize: 13, marginTop: 6 },
  problem: { color: colours.red, fontSize: 14, marginTop: 10 },
  connect: { height: 46, borderRadius: 23, backgroundColor: colours.accent, alignItems: 'center', justifyContent: 'center', marginTop: 18 }, connectText: { color: colours.onAccent, fontSize: 16, fontWeight: '700' },
  panel: { marginHorizontal: 16, marginBottom: 10, borderRadius: 16, backgroundColor: colours.panel, borderWidth: 1, borderColor: colours.line },
  panelHead: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 16 }, panelTitle: { color: colours.fg, fontSize: 16, fontWeight: '600' }, panelStatus: { color: colours.fgQuiet, fontSize: 14, flex: 1 },
  about: { color: colours.fgQuiet, fontSize: 14 },
})
