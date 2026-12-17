// Root: native stack. Tabs underneath; Play on as a native sheet
import { DarkTheme, Stack, ThemeProvider } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { colours } from '../theme'
import { StoreProvider, useStore } from '../store'
import { PillBar } from '../components/chrome'
import { BarProvider, DragGhost } from '../components/bar'

const theme = Object.assign({}, DarkTheme, { colors: Object.assign({}, DarkTheme.colors, { background: colours.bg, primary: colours.accent }) })
function Routes() {
  const { server_url, loaded } = useStore()
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colours.bg }} />
  return <View style={{ flex: 1, backgroundColor: colours.bg }}>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colours.bg } }}>
      <Stack.Protected guard={!!server_url}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="players" options={{ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true, sheetCornerRadius: 24, contentStyle: { backgroundColor: colours.sheet } }} />
      </Stack.Protected>
      <Stack.Protected guard={!server_url}>
        <Stack.Screen name="connect" />
      </Stack.Protected>
    </Stack>
    <PillBar />
    <DragGhost />
  </View>
}

export default function RootLayout() {
  return <SafeAreaProvider><ThemeProvider value={theme}><StoreProvider><BarProvider><StatusBar style="light" /><Routes /></BarProvider></StoreProvider></ThemeProvider></SafeAreaProvider>
}
