import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import { listMyBuildings, type MyBuilding } from '@/lib/owner'
import { listReminderTasks, type ReminderTask } from '@/lib/reminder'
import { isRepairClosed, pageRepairWorkOrders } from '@/lib/repair'
import { WorkerTabBar } from '@/components/worker/WorkerTabBar'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'
import { clampPct, getWorkerRoleView } from '@/lib/worker-role'

function pct(task: ReminderTask): number {
  if (task.totalCount <= 0) return 0
  return clampPct(((task.totalCount - task.pendingCount) / task.totalCount) * 100)
}

function todayLabel() {
  const d = new Date()
  const weekday = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()]
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 ${weekday}`
}

export default function Workbench() {
  const user = useStore((s) => s.user)
  const role = getWorkerRoleView(user)
  const [buildings, setBuildings] = useState<MyBuilding[]>([])
  const [tasks, setTasks] = useState<ReminderTask[]>([])
  const [repairPending, setRepairPending] = useState(0)
  const [loading, setLoading] = useState(true)

  useDidShow(async () => {
    setLoading(true)
    const canReadRepair = user?.permissions.includes('repair:workorder:read') ?? false
    const canReadReminder = user?.permissions.includes('voting:subject:audit') ?? false
    let repairError: unknown = null
    const repairPromise = canReadRepair
      ? pageRepairWorkOrders({ page: 1, size: 50 }).catch((e) => {
          repairError = e
          return null
        })
      : Promise.resolve(null)
    const reminderPromise = canReadReminder
      ? listReminderTasks().catch(() => [])
      : Promise.resolve([])
    const buildingsPromise = listMyBuildings().catch(() => [])

    const [bs, ts, repairPage] = await Promise.all([
      buildingsPromise,
      reminderPromise,
      repairPromise
    ])
    setBuildings(bs)
    setTasks(ts)
    if (repairPage) {
      setRepairPending(
        repairPage.items.filter((item) => !isRepairClosed(item.status) && item.status !== 'EVALUATED').length
      )
    } else {
      setRepairPending(0)
    }
    if (repairError) {
      Taro.showToast({ title: repairError instanceof Error ? repairError.message : '工单加载失败', icon: 'none' })
    }
    setLoading(false)
  })

  const households = buildings.reduce((sum, b) => sum + b.unitCount, 0)
  const pendingVotes = tasks.reduce((sum, t) => sum + t.pendingCount, 0)
  const avgRate = buildings.length
    ? clampPct(buildings.reduce((sum, b) => sum + (b.reminderCompletionRate ?? 0), 0) / buildings.length * 100)
    : 0

  return (
    <View className="min-h-screen" style={{ backgroundColor: '#F4F5F7', paddingBottom: '180rpx' }}>
      <View style={{ background: `linear-gradient(135deg, ${role.color}, ${role.colorDark})` }}>
        <View className="flex items-center justify-between" style={{ padding: '34rpx 40rpx 38rpx' }}>
          <View className="flex items-center" style={{ gap: '20rpx' }}>
            <View
              className="flex items-center justify-center"
              style={{
                width: '80rpx',
                height: '80rpx',
                borderRadius: '999rpx',
                backgroundColor: 'rgba(255,255,255,0.2)'
              }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: '32rpx', fontWeight: 700 }}>
                {role.initial}
              </Text>
            </View>
            <View>
              <View className="flex items-center" style={{ gap: '14rpx' }}>
                <Text style={{ color: '#FFFFFF', fontSize: '32rpx', fontWeight: 700 }}>
                  工作台
                </Text>
                <View
                  style={{
                    padding: '4rpx 14rpx',
                    borderRadius: '999rpx',
                    backgroundColor: 'rgba(255,255,255,0.22)'
                  }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: '22rpx', fontWeight: 600 }}>
                    {role.label}
                  </Text>
                </View>
              </View>
              <Text style={{ color: 'rgba(255,255,255,0.84)', fontSize: '23rpx', marginTop: '6rpx', display: 'block' }}>
                {role.org}
              </Text>
            </View>
          </View>
          <View
            className="relative flex items-center justify-center"
            style={{
              width: '76rpx',
              height: '76rpx',
              borderRadius: '999rpx',
              backgroundColor: 'rgba(255,255,255,0.18)'
            }}
          >
            <MiniIcon name="bell" size={34} color="#FFFFFF" />
            <View
              className="absolute"
              style={{
                top: '16rpx',
                right: '18rpx',
                width: '14rpx',
                height: '14rpx',
                borderRadius: '999rpx',
                backgroundColor: '#FF4D4F',
                border: `3rpx solid ${role.colorDark}`
              }}
            />
          </View>
        </View>
      </View>

      <ScrollView scrollY style={{ height: 'calc(100vh - 0rpx)' }}>
        <View
          style={{
            marginTop: '-24rpx',
            padding: '28rpx 32rpx 210rpx',
            borderTopLeftRadius: '48rpx',
            borderTopRightRadius: '48rpx',
            backgroundColor: '#F4F5F7'
          }}
        >
          <View className="flex items-center justify-between" style={{ marginBottom: '20rpx' }}>
            <Text style={{ fontSize: '30rpx', fontWeight: 700, color: '#0B0B0F' }}>今日待办</Text>
            <Text style={{ fontSize: '24rpx', color: '#9A9AA5' }}>{todayLabel()}</Text>
          </View>

          <View className="flex" style={{ gap: '20rpx' }}>
            {([
              { icon: 'task', value: pendingVotes, label: '催票任务', tint: '#E8893D', bg: '#FCEFE3' },
              { icon: 'wrench', value: repairPending, label: '未处理工单', tint: role.color, bg: role.soft, onClick: () => Taro.navigateTo({ url: '/pages/worker/repair-list/index' }) },
              { icon: 'building', value: buildings.length, label: '待巡查楼栋', tint: '#2E9E5B', bg: '#E8F5EE' }
            ] as { icon: MiniIconName; value: number; label: string; tint: string; bg: string; onClick?: () => void }[]).map((item) => (
              <View
                key={item.label}
                onClick={item.onClick}
                className="flex-1 bg-white"
                style={{ padding: '24rpx', borderRadius: '28rpx', border: '1rpx solid rgba(0,0,0,0.05)' }}
              >
                <View
                  className="flex items-center justify-center"
                  style={{ width: '68rpx', height: '68rpx', borderRadius: '22rpx', backgroundColor: item.bg }}
                >
                  <MiniIcon name={item.icon} size={36} color={item.tint} stroke={3} />
                </View>
                <Text style={{ display: 'block', fontSize: '44rpx', fontWeight: 700, color: '#0B0B0F', marginTop: '16rpx' }}>
                  {item.value}
                </Text>
                <Text style={{ display: 'block', fontSize: '23rpx', color: '#717182', marginTop: '4rpx' }}>
                  {item.label}
                </Text>
              </View>
            ))}
          </View>

          <View
            onClick={() => Taro.redirectTo({ url: '/pages/worker/building-list/index' })}
            style={{
              marginTop: '28rpx',
              padding: '32rpx',
              borderRadius: '28rpx',
              background: `linear-gradient(120deg, ${role.color}, ${role.colorDark})`
            }}
          >
            <View className="flex items-center justify-between">
              <Text style={{ color: 'rgba(255,255,255,0.9)', fontSize: '26rpx', fontWeight: 600 }}>
                我的责任田概览
              </Text>
              <MiniIcon name="chevron-right" size={32} color="#FFFFFF" stroke={3} />
            </View>
            <View className="flex items-end" style={{ gap: '44rpx', marginTop: '24rpx' }}>
              <View>
                <Text style={{ color: '#FFFFFF', fontSize: '48rpx', fontWeight: 700 }}>{buildings.length}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: '24rpx' }}> 栋</Text>
              </View>
              <View>
                <Text style={{ color: '#FFFFFF', fontSize: '48rpx', fontWeight: 700 }}>{households}</Text>
                <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: '24rpx' }}> 户</Text>
              </View>
              <View className="flex-1" style={{ textAlign: 'right' }}>
                <Text style={{ color: 'rgba(255,255,255,0.82)', fontSize: '22rpx', display: 'block' }}>
                  本月催票完成
                </Text>
                <Text style={{ color: '#FFFFFF', fontSize: '36rpx', fontWeight: 700 }}>
                  {avgRate}%
                </Text>
              </View>
            </View>
          </View>

          <View className="flex items-center justify-between" style={{ marginTop: '40rpx', marginBottom: '20rpx' }}>
            <Text style={{ fontSize: '30rpx', fontWeight: 700, color: '#0B0B0F' }}>正在进行的议题</Text>
            <Text style={{ fontSize: '24rpx', color: '#9A9AA5' }}>责任田内 {tasks.length} 项</Text>
          </View>

          {loading ? (
            <Text style={{ display: 'block', textAlign: 'center', color: '#9A9AA5', padding: '40rpx 0' }}>
              加载中…
            </Text>
          ) : tasks.length === 0 ? (
            <View className="bg-white" style={{ padding: '48rpx 0', borderRadius: '28rpx', textAlign: 'center' }}>
              <Text style={{ color: '#9A9AA5' }}>当前小区暂无投票中议题</Text>
            </View>
          ) : (
            <ScrollView scrollX style={{ whiteSpace: 'nowrap' }} enableFlex>
              <View className="flex" style={{ gap: '24rpx', paddingBottom: '4rpx' }}>
                {tasks.map((task) => {
                  const progress = pct(task)
                  return (
                    <View
                      key={task.subjectId}
                      onClick={() => Taro.navigateTo({ url: `/pages/worker/reminder-list/index?id=${task.subjectId}` })}
                      className="bg-white"
                      style={{
                        width: '460rpx',
                        flexShrink: 0,
                        padding: '28rpx',
                        borderRadius: '28rpx',
                        border: '1rpx solid rgba(0,0,0,0.05)'
                      }}
                    >
                      <View className="flex items-center" style={{ gap: '8rpx' }}>
                        <MiniIcon name="vote" size={22} color={role.color} stroke={2} />
                        <Text style={{ fontSize: '22rpx', color: role.color, fontWeight: 600 }}>表决中</Text>
                      </View>
                      <Text
                        style={{
                          display: 'block',
                          fontSize: '28rpx',
                          fontWeight: 600,
                          color: '#0B0B0F',
                          lineHeight: 1.4,
                          marginTop: '16rpx',
                          height: '78rpx',
                          whiteSpace: 'normal',
                          overflow: 'hidden'
                        }}
                      >
                        {task.subjectTitle}
                      </Text>
                      <View className="flex items-center justify-between" style={{ marginTop: '20rpx', marginBottom: '12rpx' }}>
                        <Text style={{ fontSize: '23rpx', color: '#717182' }}>责任田已投</Text>
                        <Text style={{ fontSize: '25rpx', color: '#0B0B0F', fontWeight: 700 }}>
                          {task.totalCount - task.pendingCount}/{task.totalCount} 户
                        </Text>
                      </View>
                      <View style={{ height: '12rpx', borderRadius: '999rpx', backgroundColor: '#EDEDF0', overflow: 'hidden' }}>
                        <View style={{ width: `${progress}%`, height: '12rpx', borderRadius: '999rpx', backgroundColor: role.color }} />
                      </View>
                    </View>
                  )
                })}
              </View>
            </ScrollView>
          )}

          <View className="flex items-center justify-between" style={{ marginTop: '40rpx', marginBottom: '20rpx' }}>
            <Text style={{ fontSize: '30rpx', fontWeight: 700, color: '#0B0B0F' }}>最近上报</Text>
            <Text style={{ fontSize: '24rpx', color: '#9A9AA5' }}>我的流水</Text>
          </View>
          <View className="bg-white" style={{ padding: '28rpx', borderRadius: '28rpx', border: '1rpx solid rgba(0,0,0,0.05)' }}>
            {[
              { color: role.color, title: `提交巡查上报 · ${buildings[0]?.buildingId ?? 12} 栋`, time: '今天 10:24', sub: '公共设施 · 楼道感应灯损坏 ×2' },
              { color: '#7A4FC2', title: '工单转「待验收」', time: '今天 09:10', sub: '厨房水管漏水维修完工，已上传照片' },
              { color: '#2E9E5B', title: `标记 ${Math.min(3, pendingVotes)} 户「已通知」`, time: '昨天 16:48', sub: '上门征求意见与电话提醒' }
            ].map((item, i, arr) => (
              <View key={item.title} className="flex" style={{ gap: '20rpx' }}>
                <View className="flex flex-col items-center">
                  <View
                    className="flex items-center justify-center"
                    style={{ width: '60rpx', height: '60rpx', borderRadius: '999rpx', backgroundColor: `${item.color}1A` }}
                  >
                    <View style={{ width: '18rpx', height: '18rpx', borderRadius: '999rpx', backgroundColor: item.color }} />
                  </View>
                  {i < arr.length - 1 && <View style={{ flex: 1, width: '2rpx', margin: '8rpx 0', backgroundColor: '#ECECEF' }} />}
                </View>
                <View className="flex-1" style={{ paddingBottom: i < arr.length - 1 ? '28rpx' : 0 }}>
                  <View className="flex items-center justify-between" style={{ gap: '16rpx' }}>
                    <Text style={{ fontSize: '27rpx', fontWeight: 600, color: '#0B0B0F' }}>{item.title}</Text>
                    <Text style={{ fontSize: '22rpx', color: '#B6B6BE' }}>{item.time}</Text>
                  </View>
                  <Text style={{ display: 'block', fontSize: '24rpx', color: '#717182', lineHeight: 1.5, marginTop: '8rpx' }}>
                    {item.sub}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      <WorkerTabBar active="workbench" role={role} />
    </View>
  )
}
