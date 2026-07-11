import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import type { WorkerRoleView } from '@/lib/worker-role'

type WorkerTabKey = 'workbench' | 'buildings' | 'tasks' | 'profile'

interface Props {
  active: WorkerTabKey
  role: WorkerRoleView
}

const TABS: { key: WorkerTabKey; label: string; icon: MiniIconName; url: string }[] = [
  { key: 'workbench', label: '工作台', icon: 'dashboard', url: '/pages/worker/workbench/index' },
  { key: 'buildings', label: '责任田', icon: 'building', url: '/pages/worker/building-list/index' },
  { key: 'tasks', label: '任务', icon: 'task', url: '' },
  { key: 'profile', label: '我的', icon: 'user', url: '/pages/worker/profile/index' }
]

export function WorkerTabBar({ active, role }: Props) {
  return (
    <View
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        padding: '12rpx 16rpx 44rpx',
        backgroundColor: 'rgba(255,255,255,0.97)',
        borderTop: '1rpx solid #ECEEF2',
        zIndex: 99
      }}
    >
      <View className="flex">
        {TABS.map((tab) => {
          const on = tab.key === active
          return (
            <View
              key={tab.key}
              className="flex-1 flex flex-col items-center"
              style={{ gap: '6rpx', padding: '6rpx 0' }}
              onClick={() => {
                if (tab.key === 'tasks') {
                  Taro.showToast({ title: '任务列表待接入', icon: 'none' })
                  return
                }
                if (!on) Taro.redirectTo({ url: tab.url })
              }}
            >
              <View
                className="flex items-center justify-center"
                style={{
                  width: '56rpx',
                  height: '56rpx',
                  borderRadius: '18rpx',
                  backgroundColor: on ? role.soft : 'transparent'
                }}
              >
                <MiniIcon name={tab.icon} size={40} color={on ? role.color : '#9A9AA5'} stroke={3} />
              </View>
              <Text
                style={{
                  fontSize: '22rpx',
                  fontWeight: on ? 600 : 400,
                  color: on ? role.color : '#8A93A2'
                }}
              >
                {tab.label}
              </Text>
            </View>
          )
        })}
      </View>
    </View>
  )
}
