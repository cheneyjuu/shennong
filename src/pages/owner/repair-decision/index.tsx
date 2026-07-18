// 关联业务：费用承担范围内业主查看锁定维修工程方案，并以本人身份提交楼栋维修在线表决。
import { Button, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useState } from 'react'
import MiniIcon from '@/components/common/MiniIcon'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import OwnerRepairProjectDisclosurePanel from '@/components/repair/OwnerRepairProjectDisclosure'
import {
  getMyRepairProjectDecisionTask,
  submitMyRepairProjectDecisionVote,
  type RepairProjectDecisionTask
} from '@/lib/repair'
import {
  getMyRepairProjectDecisionDisclosure,
  type OwnerRepairProjectDisclosure
} from '@/lib/repair-project-disclosure'

type DecisionChoice = 'AGREE' | 'DISAGREE' | 'ABSTAIN'

const CHOICES: Array<{ value: DecisionChoice; label: string; detail: string; color: string }> = [
  { value: 'AGREE', label: '同意', detail: '同意按当前锁定方案实施', color: '#237A46' },
  { value: 'DISAGREE', label: '不同意', detail: '不同意按当前锁定方案实施', color: '#B93838' },
  { value: 'ABSTAIN', label: '弃权', detail: '参与本次表决但不选择同意或不同意', color: '#8A5A12' }
]

function choiceLabel(choice?: DecisionChoice | null): string {
  return CHOICES.find((item) => item.value === choice)?.label ?? '尚未表决'
}

export default function OwnerRepairDecision() {
  const router = useRouter()
  const decisionId = Number(router.params.decisionId)
  const [task, setTask] = useState<RepairProjectDecisionTask | null>(null)
  const [disclosure, setDisclosure] = useState<OwnerRepairProjectDisclosure | null>(null)
  const [choice, setChoice] = useState<DecisionChoice | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  async function reload() {
    if (!Number.isSafeInteger(decisionId) || decisionId <= 0) {
      Taro.showToast({ title: '表决任务参数无效', icon: 'none' })
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [nextTask, nextDisclosure] = await Promise.all([
        getMyRepairProjectDecisionTask(decisionId),
        getMyRepairProjectDecisionDisclosure(decisionId)
      ])
      if (!nextDisclosure) throw new Error('锁定维修方案暂不可见')
      setTask(nextTask)
      setDisclosure(nextDisclosure)
      setChoice(nextTask.myChoice ?? null)
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '表决任务加载失败', icon: 'none' })
      setTask(null)
      setDisclosure(null)
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    reload()
  })

  async function submit() {
    if (!task || !choice) return
    const confirmation = await Taro.showModal({
      title: `确认选择“${choiceLabel(choice)}”`,
      content: '系统将以本人账号记录本次选择；征询结束前再次提交可更新选择。',
      confirmText: '确认提交'
    })
    if (!confirmation.confirm) return
    setSubmitting(true)
    try {
      const updated = await submitMyRepairProjectDecisionVote(task.decisionId, {
        roomId: task.roomId,
        choice
      })
      setTask(updated)
      setChoice(updated.myChoice ?? choice)
      Taro.showToast({ title: '表决已提交', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '表决提交失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || !task || !disclosure) {
    return (
      <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
        <OwnerNavHeader title="楼栋维修表决" />
        <View className="flex-1 flex items-center justify-center">
          <Text style={{ color: '#8A93A2' }}>{loading ? '加载中…' : '任务不存在或征询已结束'}</Text>
        </View>
      </View>
    )
  }

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="楼栋维修表决" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(56rpx + env(safe-area-inset-bottom))' }}>
          <View className="bg-white" style={{ padding: '30rpx', borderRadius: '24rpx' }}>
            <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
              <View className="flex-1" style={{ minWidth: 0 }}>
                <Text style={{ display: 'block', fontSize: '34rpx', fontWeight: 700, color: '#1A2230', lineHeight: 1.45 }}>{task.projectName}</Text>
                <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '22rpx', color: '#7A8595' }}>{task.projectNo}</Text>
              </View>
              <Text style={{ fontSize: '23rpx', fontWeight: 700, color: task.myChoice ? '#237A46' : '#8A5A12', whiteSpace: 'nowrap' }}>{choiceLabel(task.myChoice)}</Text>
            </View>
            <View style={{ marginTop: '22rpx', padding: '20rpx', borderRadius: '16rpx', backgroundColor: '#F7F9FC' }}>
              <Text style={{ display: 'block', fontSize: '23rpx', color: '#5A6677', lineHeight: 1.7 }}>征询范围：{task.scopeLabel}</Text>
              <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', color: '#5A6677', lineHeight: 1.7 }}>本人费用承担房屋：{task.roomName || `房屋 ${task.roomId}`}</Text>
              <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', color: '#5A6677' }}>计票建筑面积：{Number(task.buildArea).toLocaleString('zh-CN', { maximumFractionDigits: 2 })} ㎡</Text>
            </View>
          </View>

          <View className="bg-white" style={{ padding: '28rpx', borderRadius: '24rpx', marginTop: '22rpx' }}>
            <Text style={{ display: 'block', fontSize: '29rpx', fontWeight: 700, color: '#1A2230' }}>我的选择</Text>
            <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '22rpx', lineHeight: 1.65, color: '#7A8595' }}>请先阅读下方锁定方案。管理端默认只展示是否参与，个人选择仅本人和有审计权限的角色可见。</Text>
            <View className="flex flex-col" style={{ gap: '14rpx', marginTop: '22rpx' }}>
              {CHOICES.map((item) => {
                const selected = choice === item.value
                return (
                  <View
                    key={item.value}
                    className="motion-press flex items-center"
                    onClick={() => setChoice(item.value)}
                    style={{ gap: '16rpx', padding: '20rpx', borderRadius: '16rpx', border: selected ? `2rpx solid ${item.color}` : '1rpx solid #DDE5EF', backgroundColor: selected ? '#F7FAFD' : '#FFFFFF' }}
                  >
                    <View className="flex items-center justify-center" style={{ width: '42rpx', height: '42rpx', borderRadius: '50%', border: `2rpx solid ${selected ? item.color : '#AAB4C2'}`, backgroundColor: selected ? item.color : '#FFFFFF', flexShrink: 0 }}>
                      {selected && <MiniIcon name="check" size={24} color="#FFFFFF" />}
                    </View>
                    <View className="flex-1" style={{ minWidth: 0 }}>
                      <Text style={{ display: 'block', fontSize: '27rpx', fontWeight: 700, color: selected ? item.color : '#303947' }}>{item.label}</Text>
                      <Text style={{ display: 'block', marginTop: '5rpx', fontSize: '21rpx', color: '#7A8595', lineHeight: 1.55 }}>{item.detail}</Text>
                    </View>
                  </View>
                )
              })}
            </View>
            <Button
              disabled={submitting || !choice}
              loading={submitting}
              onClick={() => void submit()}
              style={{ margin: '24rpx 0 0', width: '100%', borderRadius: '14rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF' }}
            >{task.myChoice ? '更新表决选择' : '提交表决'}</Button>
          </View>

          <OwnerRepairProjectDisclosurePanel disclosure={disclosure} decisionId={decisionId} />
        </View>
      </ScrollView>
    </View>
  )
}
