// Solid bottom bar (our own, not the iOS glass one) with the mini player above it
import { Tabs } from 'expo-router'
import { colours } from '../../theme'
import { BottomBar } from '../../components/chrome'

export const unstable_settings = { initialRouteName: 'albums' }

export default function TabsLayout() {
  return <Tabs tabBar={props => <BottomBar state={props.state} navigateToTab={props.navigateToTab} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colours.bg } }}>
    <Tabs.Screen name="now" />
    <Tabs.Screen name="albums" />
    <Tabs.Screen name="artists" />
    <Tabs.Screen name="search" />
    <Tabs.Screen name="more" />
  </Tabs>
}
