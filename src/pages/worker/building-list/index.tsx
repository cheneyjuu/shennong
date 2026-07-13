// 关联业务：网格员、志愿者和业主代表查看本人获授权的责任楼栋，并据此进入楼栋事务处理。
import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { listMyBuildings, type MyBuilding } from '@/lib/owner'
import { WorkerTabBar } from '@/components/worker/WorkerTabBar'
import MiniIcon from '@/components/common/MiniIcon'
import { clampPct, getWorkerRoleView } from '@/lib/worker-role'
import { CardListSkeleton } from '@/components/common/CardListSkeleton'

function rateOf(building: MyBuilding): number {
  return clampPct((building.reminderCompletionRate ?? 0) * 100)
}

export default function BuildingList() {
  const user = useStore((s) => s.user)
  const role = getWorkerRoleView(user)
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

  const households = items.reduce((sum, b) => sum + b.unitCount, 0)

  return (
    <View className="min-h-screen motion-screen-enter" style={{ backgroundColor: '#F4F5F7', paddingBottom: '180rpx' }}>
      <View className="bg-white" style={{ padding: '34rpx 40rpx 28rpx' }}>
        <View className="flex items-center justify-between">
          <View>
            <Text style={{ display: 'block', fontSize: '44rpx', fontWeight: 700, color: '#0B0B0F' }}>
              责任田
            </Text>
            <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '25rpx', color: '#717182' }}>
              我负责 {items.length} 栋 · 覆盖 {households} 户
            </Text>
          </View>
          <View
            className="flex items-center justify-center"
            style={{ width: '76rpx', height: '76rpx', borderRadius: '999rpx', backgroundColor: '#F3F3F5' }}
          >
            <MiniIcon name="building" size={34} color={role.color} stroke={3} />
          </View>
        </View>
      </View>

      <ScrollView scrollY>
        <View style={{ padding: '24rpx 32rpx 210rpx' }}>
          {loading ? (
            <CardListSkeleton count={4} cardHeight="208rpx" />
          ) : items.length === 0 ? (
            <View className="bg-white" style={{ padding: '64rpx 32rpx', borderRadius: '28rpx', textAlign: 'center' }}>
              <Text style={{ color: '#9A9AA5' }}>等待居委会/业委会主任为您分配责任田</Text>
            </View>
          ) : (
            <View className="flex flex-col" style={{ gap: '20rpx' }}>
              {items.map((building) => {
                const rate = rateOf(building)
                const alert = rate < 50
                return (
                  <View
                    key={building.buildingId}
                    onClick={() => Taro.navigateTo({ url: `/pages/worker/building-detail/index?id=${building.buildingId}` })}
                    className="motion-card bg-white"
                    style={{ padding: '28rpx', borderRadius: '28rpx', border: '1rpx solid rgba(0,0,0,0.05)' }}
                  >
                    <View className="flex items-center" style={{ gap: '22rpx' }}>
                      <View
                        className="flex items-center justify-center"
                        style={{ width: '92rpx', height: '92rpx', borderRadius: '24rpx', backgroundColor: role.soft }}
                      >
                        <MiniIcon name="building" size={44} color={role.color} stroke={3} />
                      </View>
                      <View className="flex-1">
                        <View className="flex items-center" style={{ gap: '14rpx' }}>
                          <Text style={{ fontSize: '32rpx', fontWeight: 700, color: '#0B0B0F' }}>
                            楼栋 #{building.buildingId}
                          </Text>
                          {alert && (
                            <View style={{ padding: '4rpx 12rpx', borderRadius: '8rpx', backgroundColor: '#FCE8EC' }}>
                              <Text style={{ color: '#D4183D', fontSize: '21rpx', fontWeight: 600 }}>待处理</Text>
                            </View>
                          )}
                        </View>
                        <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '24rpx', color: '#717182' }}>
                          {building.unitCount} 户
                        </Text>
                      </View>
                      <MiniIcon name="chevron-right" size={28} color="#C6C6CE" stroke={3} />
                    </View>
                    <View className="flex items-center justify-between" style={{ marginTop: '24rpx', marginBottom: '12rpx' }}>
                      <Text style={{ fontSize: '23rpx', color: '#717182' }}>本月催票完成率</Text>
                      <Text style={{ fontSize: '25rpx', fontWeight: 700, color: alert ? '#D4183D' : role.color }}>
                        {rate}%
                      </Text>
                    </View>
                    <View style={{ height: '12rpx', borderRadius: '999rpx', backgroundColor: '#EDEDF0', overflow: 'hidden' }}>
                      <View
                        className="motion-progress-fill"
                        style={{
                          width: `${rate}%`,
                          height: '12rpx',
                          borderRadius: '999rpx',
                          backgroundColor: alert ? '#E8893D' : role.color
                        }}
                      />
                    </View>
                  </View>
                )
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <WorkerTabBar active="buildings" role={role} />
    </View>
  )
}
