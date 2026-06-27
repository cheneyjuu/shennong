import { View, Text } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { listMyBuildings, type MyBuilding } from '@/lib/owner'
import { listReminderTasks, type ReminderTask } from '@/lib/reminder'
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

/** 工作端首页（工作台）——KPI + 议题进度 + 最近催票任务。 */
export default function Workbench() {
  const user = useStore((s) => s.user)
  const [buildings, setBuildings] = useState<MyBuilding[]>([])
  const [tasks, setTasks] = useState<ReminderTask[]>([])
  const [loading, setLoading] = useState(true)

  useDidShow(async () => {
    setLoading(true)
    try {
      const [bs, ts] = await Promise.all([listMyBuildings(), listReminderTasks()])
      setBuildings(bs)
      setTasks(ts)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  const totalUnits = buildings.reduce((sum, b) => sum + b.unitCount, 0)
  const totalPending = tasks.reduce((sum, t) => sum + t.pendingCount, 0)

  return (
    <View className="min-h-screen bg-neutral-50">
      {/* 顶部角色色横幅 */}
      <View
        className="px-4 pt-4 pb-6 text-white"
        style={{ backgroundColor: user?.role_key ? `var(--gov-primary)` : '#1B4F9C' }}
      >
        <View className="flex items-center gap-2">
          <Text className="text-lg font-semibold">工作台</Text>
          {user?.role_key && (
            <StatusChip tone={ROLE_TONE[user.role_key] ?? 'primary'}>
              {ROLE_LABEL[user.role_key] ?? user.role_key}
            </StatusChip>
          )}
        </View>
        <Text className="block mt-2 text-xs opacity-90">
          您管理 {buildings.length} 栋楼 · 覆盖约 {totalUnits} 户业主
        </Text>
      </View>

      {/* KPI 卡片组 */}
      <View className="mx-4 mt-3 grid grid-cols-2 gap-3">
        <View className="p-3 rounded-card bg-white">
          <Text className="block text-xs text-neutral-700">待催票户数</Text>
          <Text className="block mt-1 text-xl font-semibold text-warning">{totalPending}</Text>
        </View>
        <View className="p-3 rounded-card bg-white">
          <Text className="block text-xs text-neutral-700">进行中议题</Text>
          <Text className="block mt-1 text-xl font-semibold text-primary">{tasks.length}</Text>
        </View>
      </View>

      {/* 进行中议题列表 */}
      <SectionCard title="正在进行的议题" desc="点击查看责任田内未投业主">
        {loading ? (
          <Text className="block py-6 text-center text-neutral-500">加载中…</Text>
        ) : tasks.length === 0 ? (
          <Text className="block py-6 text-center text-neutral-500">当前小区暂无投票中议题</Text>
        ) : (
          <View className="flex flex-col gap-3">
            {tasks.map((t) => {
              const progress = ((t.totalCount - t.pendingCount) / t.totalCount) * 100
              return (
                <View
                  key={t.subjectId}
                  className="p-3 rounded-card border border-neutral-200"
                  onClick={() => Taro.navigateTo({ url: `/pages/worker/reminder-list/index?id=${t.subjectId}` })}
                >
                  <Text className="block text-sm font-semibold text-neutral-900">{t.subjectTitle}</Text>
                  <Text className="block mt-1 text-xs text-neutral-700">
                    已投 {t.totalCount - t.pendingCount} / {t.totalCount} 户（{progress.toFixed(0)}%）
                  </Text>
                  <View
                    className="mt-2 h-1 rounded-full"
                    style={{ backgroundColor: '#E5E9EF' }}
                  >
                    <View
                      className="h-1 rounded-full"
                      style={{ width: `${progress}%`, backgroundColor: '#2E9E5B' }}
                    />
                  </View>
                </View>
              )
            })}
          </View>
        )}
      </SectionCard>

      {/* 入口：责任田 */}
      <SectionCard title="我的责任田" desc={`共 ${buildings.length} 栋楼`}>
        <View
          className="py-3 text-center text-primary text-sm"
          onClick={() => Taro.navigateTo({ url: '/pages/worker/building-list/index' })}
        >
          <Text>查看全部楼栋 →</Text>
        </View>
      </SectionCard>

      <View className="h-8" />
    </View>
  )
}
