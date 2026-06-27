import { View, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import useStore from '@/lib/store'
import { SectionCard } from '@/components/common/SectionCard'
import { StatusChip } from '@/components/common/StatusChip'

const ROLE_LABEL: Record<string, string> = {
  GRID_OPERATOR: '网格员',
  VOLUNTEER: '志愿者',
  OWNER_REPRESENTATIVE: '业主代表'
}

const ROLE_TONE: Record<string, 'primary' | 'warning' | 'success'> = {
  GRID_OPERATOR: 'primary',
  VOLUNTEER: 'warning',
  OWNER_REPRESENTATIVE: 'success'
}

export default function WorkerProfile() {
  const user = useStore((s) => s.user)
  const clearSessionState = useStore((s) => s.clearSessionState)

  function logout() {
    Taro.showModal({
      title: '退出登录',
      content: '确认要退出当前账号吗？',
      success: (res) => {
        if (res.confirm) {
          clearSessionState()
          Taro.reLaunch({ url: '/pages/auth/login/index' })
        }
      }
    })
  }

  return (
    <View className="min-h-screen bg-neutral-50">
      <View className="bg-primary text-white p-6">
        <Text className="block text-xl font-semibold">{user?.role_key ? ROLE_LABEL[user.role_key] : '工作人员'}</Text>
        {user?.role_key && (
          <View className="mt-2">
            <StatusChip tone={ROLE_TONE[user.role_key] ?? 'primary'}>
              {user.role_key}
            </StatusChip>
          </View>
        )}
      </View>

      <SectionCard title="账号信息">
        <View className="flex flex-col gap-2 text-sm">
          <View className="flex justify-between">
            <Text className="text-neutral-700">账号 ID</Text>
            <Text>{user?.account_id}</Text>
          </View>
          <View className="flex justify-between">
            <Text className="text-neutral-700">租户</Text>
            <Text>{user?.tenant_id ?? '-'}</Text>
          </View>
          <View className="flex justify-between">
            <Text className="text-neutral-700">实名认证</Text>
            <Text>{user && user.auth_level >= 2 ? '✓ 已实名' : '未实名'}</Text>
          </View>
        </View>
      </SectionCard>

      <View className="mx-4 my-6">
        <Button className="h-12 bg-white text-danger rounded-card" onClick={logout}>
          退出登录
        </Button>
      </View>
    </View>
  )
}
