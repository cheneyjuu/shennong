// 关联业务：基层工作者在工作台、责任田、维修工单和个人资料间切换，避免出现无法抵达的导航入口。
import { View, Text } from '@tarojs/components'
import Taro from '@tarojs/taro'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import type { WorkerRoleView } from '@/lib/worker-role'

type WorkerTabKey = 'workbench' | 'buildings' | 'repairs' | 'profile'

interface Props {
  active: WorkerTabKey
  role: WorkerRoleView
}

const TABS: { key: WorkerTabKey; label: string; icon: MiniIconName; url: string }[] = [
  { key: 'workbench', label: '工作台', icon: 'dashboard', url: '/pages/worker/workbench/index' },
  { key: 'buildings', label: '责任田', icon: 'building', url: '/pages/worker/building-list/index' },
  { key: 'repairs', label: '工单', icon: 'task', url: '/pages/worker/repair-list/index' },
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
        padding: '12rpx 16rpx calc(14rpx + env(safe-area-inset-bottom))',
        backgroundColor: 'rgba(255,255,255,0.97)',
        borderTop: '1rpx solid #ECEEF2',
        boxShadow: '0 -10rpx 30rpx rgba(19, 35, 58, 0.05)',
        zIndex: 99
      }}
    >
      <View className="flex">
        {TABS.map((tab) => {
          const on = tab.key === active
          return (
            <View
              key={tab.key}
              className={`motion-tab-item flex-1 flex flex-col items-center${on ? ' is-active' : ''}`}
              style={{ gap: '6rpx', padding: '6rpx 0' }}
              onClick={() => {
                if (!on) Taro.redirectTo({ url: tab.url })
              }}
            >
              <View
                className="flex items-center justify-center"
                style={{
                  width: '64rpx',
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
