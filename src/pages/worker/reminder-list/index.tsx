import { View, Text, Button } from '@tarojs/components'
import Taro, { useRouter, useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { listPendingOwners, markNotified, type ReminderPendingOwner, type ReminderChannel } from '@/lib/reminder'
import { SectionCard } from '@/components/common/SectionCard'
import { StatusChip } from '@/components/common/StatusChip'

const CHANNEL_LABEL: Record<ReminderChannel, string> = {
  PHONE: '电话',
  VISIT: '上门',
  WECHAT: '微信'
}

/**
 * 催票任务详情——列出某议题在我责任田内的未投业主，可标记「已通知」。
 *
 * USE_REMINDER_MOCK=true 时 markNotified 走 300ms 延迟模拟并更新前端 state；
 * USE_REMINDER_MOCK=false 时写入 pangu 后端逐户通知记录。
 */
export default function ReminderList() {
  const router = useRouter()
  const subjectId = Number(router.params.id)
  const [items, setItems] = useState<ReminderPendingOwner[]>([])
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)

  useDidShow(async () => {
    setLoading(true)
    try {
      setItems(await listPendingOwners(subjectId))
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  async function doMark(uid: number, channel: ReminderChannel) {
    setActing(true)
    try {
      await markNotified(subjectId, uid, channel)
      // 本地 state 同步——前端 mock 阶段不真重拉
      setItems((prev) =>
        prev.map((o) =>
          o.uid === uid
            ? { ...o, notified: [...(o.notified ?? []), channel], notifiedAt: new Date().toISOString() }
            : o
        )
      )
      Taro.showToast({ title: `已标记${CHANNEL_LABEL[channel]}通知`, icon: 'success' })
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '标记失败', icon: 'none' })
    } finally {
      setActing(false)
    }
  }

  return (
    <View className="min-h-screen bg-neutral-50">
      <View className="bg-white px-4 py-3 border-b border-neutral-200">
        <Text className="block text-sm text-neutral-700">议题 T-{subjectId}</Text>
        <Text className="block mt-1 text-base font-semibold">待催票业主（{items.length}）</Text>
      </View>

      <SectionCard bodyClassName="p-2">
        {loading ? (
          <Text className="block py-6 text-center text-neutral-500">加载中…</Text>
        ) : items.length === 0 ? (
          <Text className="block py-6 text-center text-neutral-500">该议题在您责任田内已全部投票</Text>
        ) : (
          <View className="flex flex-col gap-2">
            {items.map((o) => (
              <View key={o.uid} className="p-3 rounded-card bg-white border border-neutral-200">
                <View className="flex items-center justify-between mb-1">
                  <Text className="text-sm font-medium">
                    {o.nickName} · 楼栋#{o.buildingId} · {o.roomId} 室
                  </Text>
                  {o.notified && o.notified.length > 0 && (
                    <StatusChip tone="success">已通知</StatusChip>
                  )}
                </View>
                <Text className="block text-xs text-neutral-700">{o.phoneMasked}</Text>
                {o.notified && o.notified.length > 0 && (
                  <Text className="block mt-1 text-xs text-neutral-500">
                    通知渠道：{o.notified.map((c) => CHANNEL_LABEL[c]).join('、')}
                  </Text>
                )}
                <View className="mt-2 grid grid-cols-3 gap-2">
                  <Button
                    className="text-xs bg-primary-bg text-primary rounded-btn"
                    size="mini"
                    disabled={acting}
                    onClick={() => doMark(o.uid, 'PHONE')}
                  >
                    电话
                  </Button>
                  <Button
                    className="text-xs bg-primary-bg text-primary rounded-btn"
                    size="mini"
                    disabled={acting}
                    onClick={() => doMark(o.uid, 'WECHAT')}
                  >
                    微信
                  </Button>
                  <Button
                    className="text-xs bg-primary-bg text-primary rounded-btn"
                    size="mini"
                    disabled={acting}
                    onClick={() => doMark(o.uid, 'VISIT')}
                  >
                    上门
                  </Button>
                </View>
              </View>
            ))}
          </View>
        )}
      </SectionCard>

      <View className="mx-4 my-3 px-4 py-3 bg-primary-bg rounded-card">
        <Text className="block text-xs text-primary">
          ※ 当前开发配置默认走后端真实催票接口；短信发送由后端 MOCK provider 回写。
        </Text>
      </View>
    </View>
  )
}
