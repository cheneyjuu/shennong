// 关联业务：业主可在设置中安全退出当前会话，退出后回到可浏览的首页并按需重新授权。
import { View, Text, Button, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import useStore from '@/lib/store'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'

interface Row {
  icon: MiniIconName
  label: string
  sub?: string
  danger?: boolean
}

const ACCOUNT_ROWS: Row[] = [
  { icon: 'phone', label: '修改手机号', sub: '138****6666' },
  { icon: 'lock', label: '隐私设置' },
  { icon: 'shield', label: '注销账号', danger: true }
]

const GENERAL_ROWS: Row[] = [
  { icon: 'info', label: '消息通知' },
  { icon: 'info', label: '隐私政策' },
  { icon: 'info', label: '关于' }
]

function RowGroup({ rows }: { rows: Row[] }) {
  return (
    <View
      className="bg-white"
      style={{
        padding: '4rpx 32rpx',
        borderRadius: '24rpx',
        boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
      }}
    >
      {rows.map((row, i) => (
        <View
          key={row.label}
          className="flex items-center"
          onClick={() => Taro.showToast({ title: `${row.label} 敬请期待`, icon: 'none' })}
          style={{
            gap: '24rpx',
            padding: '28rpx 0',
            borderTop: i > 0 ? '1rpx solid #ECEEF2' : 'none'
          }}
        >
          <MiniIcon name={row.icon} size={38} color={row.danger ? '#D14343' : '#5A6677'} />
          <Text
            className="flex-1"
            style={{
              fontSize: '30rpx',
              color: row.danger ? '#D14343' : '#1A2230'
            }}
          >
            {row.label}
          </Text>
          {row.sub && <Text style={{ fontSize: '26rpx', color: '#8A93A2' }}>{row.sub}</Text>}
          <Text style={{ fontSize: '34rpx', color: '#8A93A2' }}>›</Text>
        </View>
      ))}
    </View>
  )
}

export default function SettingsPage() {
  const clearSessionState = useStore((s) => s.clearSessionState)

  function logout() {
    Taro.showModal({
      title: '退出登录',
      content: '确认要退出当前账号吗？',
      success: (res) => {
        if (res.confirm) {
          clearSessionState()
          Taro.reLaunch({ url: '/pages/owner/home/index' })
        }
      }
    })
  }

  return (
    <View
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: '#F4F6FA'
      }}
    >
      <OwnerNavHeader title="设置" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '32rpx 32rpx calc(48rpx + env(safe-area-inset-bottom))' }}>
          <Text
            style={{
              display: 'block',
              fontSize: '24rpx',
              color: '#8A93A2',
              margin: '0 8rpx 16rpx'
            }}
          >
            账号安全
          </Text>
          <RowGroup rows={ACCOUNT_ROWS} />

          <Text
            style={{
              display: 'block',
              fontSize: '24rpx',
              color: '#8A93A2',
              margin: '40rpx 8rpx 16rpx'
            }}
          >
            通用
          </Text>
          <RowGroup rows={GENERAL_ROWS} />

          <Button
            onClick={logout}
            style={{
              marginTop: '48rpx',
              height: '96rpx',
              borderRadius: '16rpx',
              backgroundColor: '#FFFFFF',
              color: '#D14343',
              fontSize: '32rpx',
              fontWeight: 600,
              lineHeight: '96rpx',
              boxShadow: 'none'
            }}
          >
            退出登录
          </Button>
        </View>
      </ScrollView>
    </View>
  )
}
