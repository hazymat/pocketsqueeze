import { Platform } from 'react-native'
export const colours = { bg: '#0e1015', panel: 'rgba(255,255,255,0.06)', panelStrong: 'rgba(255,255,255,0.1)', line: 'rgba(255,255,255,0.08)', track: 'rgba(255,255,255,0.16)', fg: '#eceef3', fgQuiet: '#8e94a0', accent: '#5ccfff', accentSoft: 'rgba(92,207,255,0.12)', onAccent: '#06202c', readout: '#5ee7ff', bar: '#12151b', barLine: '#1f242c', sheet: '#171a21', mini: 'rgba(30,34,43,0.97)', red: '#ff6b6b', amber: '#ffb547', green: '#4cd987' }
export const mono = Platform.select({ ios: 'Menlo', default: 'monospace' })
