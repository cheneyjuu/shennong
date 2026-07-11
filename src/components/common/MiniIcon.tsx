import { Text } from '@tarojs/components'

export type MiniIconName =
  | 'alert'
  | 'bell'
  | 'building'
  | 'camera'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'check'
  | 'clock'
  | 'close'
  | 'dashboard'
  | 'download'
  | 'file'
  | 'face'
  | 'help'
  | 'home'
  | 'id-card'
  | 'info'
  | 'link'
  | 'lock'
  | 'megaphone'
  | 'minus-circle'
  | 'phone'
  | 'plus'
  | 'refresh'
  | 'search'
  | 'settings'
  | 'shield'
  | 'task'
  | 'thumb-down'
  | 'thumb-up'
  | 'trend'
  | 'user'
  | 'vote'
  | 'wallet'
  | 'wrench'

interface Props {
  name: MiniIconName
  size?: number
  color?: string
  stroke?: number
  fill?: string
}

const GLYPH_CODE: Record<MiniIconName, number> = {
  alert: 57747,
  bell: 57433,
  building: 58000,
  camera: 57444,
  'chevron-down': 57453,
  'chevron-left': 57454,
  'chevron-right': 57455,
  check: 57452,
  clock: 57479,
  close: 57778,
  dashboard: 57793,
  download: 57522,
  file: 57548,
  face: 58225,
  help: 57474,
  home: 57589,
  'id-card': 58903,
  info: 57593,
  link: 57603,
  lock: 57611,
  megaphone: 57909,
  'minus-circle': 57470,
  phone: 57651,
  plus: 57661,
  refresh: 57669,
  search: 57681,
  settings: 57684,
  shield: 57855,
  task: 58563,
  'thumb-down': 57737,
  'thumb-up': 57738,
  trend: 57745,
  user: 57759,
  vote: 58285,
  wallet: 57860,
  wrench: 57777
}

export default function MiniIcon({ name, size = 32, color = '#1B4F9C' }: Props) {
  return (
    <Text
      className="lucide-font-icon"
      style={{
        color,
        display: 'inline-block',
        fontFamily: 'LucideSubset',
        fontSize: `${size}rpx`,
        fontStyle: 'normal',
        fontWeight: 'normal',
        height: `${size}rpx`,
        lineHeight: `${size}rpx`,
        textAlign: 'center',
        width: `${size}rpx`,
        flexShrink: 0
      }}
    >
      {String.fromCodePoint(GLYPH_CODE[name])}
    </Text>
  )
}
