// Native iOS tab bar; the mini player sits in the tab bar's accessory slot (iOS 26+)
import { NativeTabs } from 'expo-router/native-tabs'
import { colours } from '../../theme'
import { MiniPlayer } from '../../components/chrome'

export default function TabsLayout() {
  return <NativeTabs tintColor={colours.accent} minimizeBehavior="onScrollDown">
    <NativeTabs.BottomAccessory><MiniPlayer /></NativeTabs.BottomAccessory>
    <NativeTabs.Trigger name="albums"><NativeTabs.Trigger.Icon sf={{ default: 'square.stack', selected: 'square.stack.fill' }} /><NativeTabs.Trigger.Label>Albums</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="artists"><NativeTabs.Trigger.Icon sf={{ default: 'music.microphone', selected: 'music.microphone' }} /><NativeTabs.Trigger.Label>Artists</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="settings"><NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} /><NativeTabs.Trigger.Label>Settings</NativeTabs.Trigger.Label></NativeTabs.Trigger>
    <NativeTabs.Trigger name="search" role="search"><NativeTabs.Trigger.Label>Search</NativeTabs.Trigger.Label></NativeTabs.Trigger>
  </NativeTabs>
}
