// 关联业务：基层工作者核对工作身份、责任范围和账号安全状态，并在真实的角色边界内切换身份或退出会话。
import { View, Text, Button, ScrollView } from '@tarojs/components'
import Taro from '@tarojs/taro'
import useStore from '@/lib/store'
import { WorkerTabBar } from '@/components/worker/WorkerTabBar'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import { getWorkerRoleView } from '@/lib/worker-role'

interface Row {
  icon: MiniIconName
  label: string
  sub?: string
  danger?: boolean
  onClick?: () => void
}

function RowGroup({ rows, color }: { rows: Row[]; color: string }) {
  return (
    <View className="bg-white" style={{ borderRadius: '28rpx', border: '1rpx solid rgba(0,0,0,0.05)', overflow: 'hidden' }}>
      {rows.map((row, i) => (
        <View
          key={row.label}
          className="motion-press flex items-center"
          onClick={row.onClick}
          style={{ padding: '28rpx 32rpx', borderTop: i > 0 ? '1rpx solid #F1F1F4' : 'none', gap: '22rpx' }}
        >
          <View
            className="flex items-center justify-center"
            style={{ width: '68rpx', height: '68rpx', borderRadius: '22rpx', backgroundColor: '#F4F5F7' }}
          >
            <MiniIcon name={row.icon} size={34} color={row.danger ? '#D4183D' : color} stroke={3} />
          </View>
          <Text className="flex-1" style={{ fontSize: '29rpx', fontWeight: 500, color: row.danger ? '#D4183D' : '#0B0B0F' }}>
            {row.label}
          </Text>
          {row.sub && <Text style={{ fontSize: '24rpx', color: '#9A9AA5' }}>{row.sub}</Text>}
          <MiniIcon name="chevron-right" size={26} color="#C6C6CE" stroke={3} />
        </View>
      ))}
    </View>
  )
}

export default function WorkerProfile() {
  const user = useStore((s) => s.user)
  const clearSessionState = useStore((s) => s.clearSessionState)
  const role = getWorkerRoleView(user)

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

  const accountRows: Row[] = [
    { icon: 'building', label: '我的责任田统计', sub: '本月工作量' },
    { icon: 'file', label: '工作记录', sub: '工单 / 巡查 / 催票流水' },
    ...(user?.role_key === 'OWNER_REPRESENTATIVE'
      ? [{ icon: 'vote' as const, label: '业委会换届协助', sub: '本届任期内 · 进行中' }]
      : [])
  ]
  const settingRows: Row[] = [
    { icon: 'shield', label: '账号安全', sub: user && user.auth_level >= 2 ? '已实名 L2' : '未实名' },
    { icon: 'lock', label: '隐私设置' },
    { icon: 'bell', label: '消息通知' },
    { icon: 'info', label: '关于盘古·楼栋管家', sub: 'v2.4.0' }
  ]

  return (
    <View className="min-h-screen motion-screen-enter" style={{ backgroundColor: '#F4F5F7', paddingBottom: '180rpx' }}>
      <View style={{ background: `linear-gradient(135deg, ${role.color}, ${role.colorDark})` }}>
        <View style={{ padding: '36rpx 40rpx 48rpx' }}>
          <View className="flex items-center" style={{ gap: '28rpx' }}>
            <View
              className="flex items-center justify-center"
              style={{ width: '116rpx', height: '116rpx', borderRadius: '999rpx', backgroundColor: 'rgba(255,255,255,0.22)' }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: '48rpx', fontWeight: 700 }}>{role.initial}</Text>
            </View>
            <View className="flex-1">
              <View className="flex items-center" style={{ gap: '14rpx' }}>
                <Text style={{ color: '#FFFFFF', fontSize: '38rpx', fontWeight: 700 }}>
                  {role.label}
                </Text>
                <View style={{ padding: '4rpx 14rpx', borderRadius: '999rpx', backgroundColor: 'rgba(255,255,255,0.22)' }}>
                  <Text style={{ color: '#FFFFFF', fontSize: '22rpx', fontWeight: 600 }}>{role.badge}</Text>
                </View>
              </View>
              <Text style={{ display: 'block', marginTop: '8rpx', color: 'rgba(255,255,255,0.85)', fontSize: '25rpx' }}>
                {role.org}
              </Text>
              <Text style={{ display: 'block', marginTop: '4rpx', color: 'rgba(255,255,255,0.70)', fontSize: '22rpx' }}>
                {role.side} · 账号 #{user?.account_id ?? '-'}
              </Text>
            </View>
          </View>
          <View
            className="flex"
            style={{ marginTop: '40rpx', borderRadius: '28rpx', backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}
          >
            {[
              { value: 6, label: '责任田楼栋' },
              { value: 312, label: '覆盖业主' },
              { value: 86, label: '本月动作' }
            ].map((item, i) => (
              <View
                key={item.label}
                className="flex-1"
                style={{ padding: '24rpx 0', textAlign: 'center', borderLeft: i > 0 ? '1rpx solid rgba(255,255,255,0.18)' : 'none' }}
              >
                <Text style={{ display: 'block', color: '#FFFFFF', fontSize: '40rpx', fontWeight: 700 }}>
                  {item.value}
                </Text>
                <Text style={{ display: 'block', color: 'rgba(255,255,255,0.82)', fontSize: '22rpx', marginTop: '4rpx' }}>
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <ScrollView scrollY>
        <View
          style={{
            marginTop: '-24rpx',
            padding: '28rpx 32rpx 210rpx',
            borderTopLeftRadius: '48rpx',
            borderTopRightRadius: '48rpx',
            backgroundColor: '#F4F5F7'
          }}
        >
          <RowGroup rows={accountRows} color={role.color} />
          <View style={{ height: '24rpx' }} />
          <RowGroup rows={settingRows} color={role.color} />

          <View
            className="motion-card bg-white flex items-center"
            onClick={() => Taro.navigateTo({ url: '/pages/auth/identity-switch/index' })}
            style={{ marginTop: '24rpx', padding: '28rpx 32rpx', borderRadius: '28rpx', border: '1rpx solid rgba(0,0,0,0.05)', gap: '22rpx' }}
          >
            <View className="flex items-center justify-center" style={{ width: '68rpx', height: '68rpx', borderRadius: '22rpx', backgroundColor: role.soft }}>
              <MiniIcon name="refresh" size={34} color={role.color} stroke={3} />
            </View>
            <Text className="flex-1" style={{ fontSize: '29rpx', fontWeight: 600, color: '#0B0B0F' }}>切换身份</Text>
            <Text style={{ fontSize: '24rpx', color: '#9A9AA5' }}>工作 / 业主</Text>
            <MiniIcon name="chevron-right" size={26} color="#C6C6CE" stroke={3} />
          </View>

          <Button
            onClick={logout}
            style={{
              marginTop: '24rpx',
              height: '96rpx',
              lineHeight: '96rpx',
              borderRadius: '28rpx',
              backgroundColor: '#FFFFFF',
              color: '#D4183D',
              fontSize: '29rpx',
              fontWeight: 600,
              border: '1rpx solid rgba(0,0,0,0.05)'
            }}
          >
            退出登录
          </Button>
        </View>
      </ScrollView>

      <WorkerTabBar active="profile" role={role} />
    </View>
  )
}
