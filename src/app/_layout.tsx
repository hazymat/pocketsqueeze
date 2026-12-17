// Root: native stack. Tabs underneath; Now playing as a native card you swipe down; Play on as a native sheet
import { DarkTheme, Stack, ThemeProvider } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { colours } from '../theme'
import { StoreProvider, useStore } from '../store'
import { PillBar } from '../components/chrome'

const theme = Object.assign({}, DarkTheme, { colors: Object.assign({}, DarkTheme.colors, { background: colours.bg, primary: colours.accent }) })
function Routes() {
  const { server_url, loaded } = useStore()
  if (!loaded) return <View style={{ flex: 1, backgroundColor: colours.bg }} />
  return <View style={{ flex: 1, backgroundColor: colours.bg }}>
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colours.bg } }}>
      <Stack.Protected guard={!!server_url}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="now" options={{ presentation: 'modal' }} />
        <Stack.Screen name="players" options={{ presentation: 'formSheet', sheetAllowedDetents: 'fitToContents', sheetGrabberVisible: true, sheetCornerRadius: 24, contentStyle: { backgroundColor: colours.sheet } }} />
      </Stack.Protected>
      <Stack.Protected guard={!server_url}>
        <Stack.Screen name="connect" />
      </Stack.Protected>
    </Stack>
    <PillBar />
  </View>
}

export default function RootLayout() {
  return <SafeAreaProvider><ThemeProvider value={theme}><StoreProvider><StatusBar style="light" /><Routes /></StoreProvider></ThemeProvider></SafeAreaProvider>
}
