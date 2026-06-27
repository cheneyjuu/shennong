import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { listMyBuildings, type MyBuilding } from '@/lib/owner'
import { SectionCard } from '@/components/common/SectionCard'

export default function BuildingList() {
  const [items, setItems] = useState<MyBuilding[]>([])
  const [loading, setLoading] = useState(true)

  useDidShow(async () => {
    setLoading(true)
    try {
      setItems(await listMyBuildings())
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  return (
    <View className="min-h-screen bg-neutral-50">
      <SectionCard title={`我负责的楼栋（${items.length}）`}>
        {loading ? (
          <Text className="block py-6 text-center text-neutral-500">加载中…</Text>
        ) : items.length === 0 ? (
          <Text className="block py-6 text-center text-neutral-500">
            等待居委会/业委会主任为您分配责任田
          </Text>
        ) : (
          <View className="flex flex-col gap-3">
            {items.map((b) => (
              <View
                key={b.buildingId}
                className="p-3 rounded-card border border-neutral-200 bg-white"
                onClick={() => Taro.navigateTo({ url: `/pages/worker/building-detail/index?id=${b.buildingId}` })}
              >
                <View className="flex items-center justify-between">
                  <Text className="text-base font-semibold">楼栋 #{b.buildingId}</Text>
                  <Text className="text-xs text-neutral-500">{b.unitCount} 户</Text>
                </View>
                {b.reminderCompletionRate !== undefined && (
                  <Text className="block mt-1 text-xs text-neutral-700">
                    本月催票完成率 {(b.reminderCompletionRate * 100).toFixed(0)}%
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
