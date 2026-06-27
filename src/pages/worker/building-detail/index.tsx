import { View, Text } from '@tarojs/components'
import Taro, { useRouter, useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { listOwnersByBuilding, type OwnerProfile } from '@/lib/owner'
import { SectionCard } from '@/components/common/SectionCard'
import { StatusChip } from '@/components/common/StatusChip'

export default function BuildingDetail() {
  const router = useRouter()
  const buildingId = Number(router.params.id)
  const [owners, setOwners] = useState<OwnerProfile[]>([])
  const [loading, setLoading] = useState(true)

  useDidShow(async () => {
    setLoading(true)
    try {
      setOwners(await listOwnersByBuilding(buildingId))
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  return (
    <View className="min-h-screen bg-neutral-50">
      <View className="bg-white px-4 py-4">
        <Text className="block text-lg font-semibold">楼栋 #{buildingId}</Text>
        <Text className="block mt-1 text-xs text-neutral-700">共 {owners.length} 户业主</Text>
      </View>

      <SectionCard title="业主名册" bodyClassName="p-2">
        {loading ? (
          <Text className="block py-6 text-center text-neutral-500">加载中…</Text>
        ) : (
          <View className="flex flex-col gap-1">
            {owners.map((o) => (
              <View key={o.uid} className="p-3 rounded-card bg-white">
                <View className="flex items-center justify-between">
                  <Text className="text-sm font-medium">{o.nickName} · {o.roomId} 室</Text>
                  <StatusChip tone={o.authLevel >= 2 ? 'success' : 'warning'}>
                    L{o.authLevel}
                  </StatusChip>
                </View>
                <View className="mt-1 flex justify-between text-xs text-neutral-700">
                  <Text>{o.phoneMasked}</Text>
                  <Text>{o.buildAreaSqm} ㎡</Text>
                </View>
                {o.votedCurrent !== undefined && (
                  <Text
                    className="block mt-1 text-xs"
                    style={{ color: o.votedCurrent ? '#1F7A45' : '#E8893D' }}
                  >
                    当前议题：{o.votedCurrent ? '✓ 已投' : '○ 未投'}
                  </Text>
                )}
              </View>
            ))}
          </View>
        )}
      </SectionCard>
    </View>
  )
}
