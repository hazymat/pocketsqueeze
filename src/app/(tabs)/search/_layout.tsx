import { Stack } from 'expo-router'
import { colours } from '../../../theme'
export default function TabStack() {
  return <Stack screenOptions={{ headerLargeTitleEnabled: true, headerTransparent: true, headerBlurEffect: 'systemChromeMaterialDark', headerLargeTitleShadowVisible: false, headerTintColor: colours.accent, headerTitleStyle: { color: colours.fg }, headerLargeTitleStyle: { color: colours.fg }, contentStyle: { backgroundColor: colours.bg }, headerBackButtonDisplayMode: 'minimal' }} />
}
