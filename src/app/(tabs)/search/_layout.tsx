import { Stack } from 'expo-router'
import { colours } from '../../../theme'
// Plain native navigation bar: iOS draws its own material and scroll-edge effect
export default function TabStack() {
  return <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTintColor: colours.accent, headerLargeTitleStyle: { color: colours.fg }, headerTitleStyle: { color: colours.fg }, contentStyle: { backgroundColor: colours.bg }, headerBackButtonDisplayMode: 'minimal' }} />
}
