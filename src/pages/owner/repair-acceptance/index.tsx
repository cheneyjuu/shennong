// 关联业务：受影响业主本人按维修方案锁定的房屋范围、最低人数及通过规则提交楼栋维修验收结论。
import { Button, Picker, ScrollView, Text, Textarea, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useMemo, useState } from 'react'
import MiniIcon from '@/components/common/MiniIcon'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import { listMyProperties, ownerPropertyTitle, type OwnerProperty } from '@/lib/owner-properties'
import {
  getMyRepairProjectAcceptanceTask,
  submitMyRepairProjectAcceptance,
  type RepairProjectAcceptanceConclusion,
  type RepairProjectAcceptanceTask
} from '@/lib/repair'
import useStore from '@/lib/store'

function ruleText(task: RepairProjectAcceptanceTask): string {
  if (task.policy.affectedOwnerPassRule === 'ALL') return '有效参与的受影响业主须全部通过'
  return `有效参与业主的同意比例须达到 ${(Number(task.policy.affectedOwnerApprovalRatio) * 100).toFixed(0)}%`
}

export default function OwnerRepairAcceptance() {
  const router = useRouter()
  const projectId = Number(router.params.projectId)
  const user = useStore((state) => state.user)
  const [task, setTask] = useState<RepairProjectAcceptanceTask | null>(null)
  const [properties, setProperties] = useState<OwnerProperty[]>([])
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null)
  const [opinion, setOpinion] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const roomOptions = useMemo(() => {
    if (!task) return []
    return task.affectedRoomIds.map((roomId) => {
      const property = properties.find((item) => item.roomId === roomId)
      return { roomId, label: property ? ownerPropertyTitle(property) : `房屋 ${roomId}` }
    })
  }, [properties, task])

  const selectedRoomIndex = Math.max(0, roomOptions.findIndex((item) => item.roomId === selectedRoomId))
  const verifiedName = user?.auth_level && user.auth_level >= 2 ? user.display_name?.trim() : ''

  async function reload() {
    if (!Number.isSafeInteger(projectId) || projectId <= 0) {
      Taro.showToast({ title: '验收任务参数无效', icon: 'none' })
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [nextTask, nextProperties] = await Promise.all([
        getMyRepairProjectAcceptanceTask(projectId),
        listMyProperties()
      ])
      setTask(nextTask)
      setProperties(nextProperties)
      setOpinion(nextTask.currentSubmission?.opinion ?? '')
      const currentRoomId = nextTask.currentSubmission?.roomId
      setSelectedRoomId(currentRoomId && nextTask.affectedRoomIds.includes(currentRoomId)
        ? currentRoomId
        : nextTask.affectedRoomIds[0] ?? null)
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '验收任务加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    reload()
  })

  async function submit(conclusion: RepairProjectAcceptanceConclusion) {
    if (!task || !selectedRoomId || !verifiedName) return
    if (conclusion === 'RECTIFICATION_REQUIRED' && !opinion.trim()) {
      Taro.showToast({ title: '要求整改时必须填写具体问题', icon: 'none' })
      return
    }
    const confirmation = await Taro.showModal({
      title: conclusion === 'PASSED' ? '确认验收通过' : '确认要求整改',
      content: conclusion === 'PASSED'
        ? '提交后将以本人实名身份记录验收结论。'
        : '整改事项将进入本轮验收记录，项目不能按通过结论定案。',
      confirmText: '确认提交'
    })
    if (!confirmation.confirm) return
    setSubmitting(true)
    try {
      await submitMyRepairProjectAcceptance(task.projectId, {
        roomId: selectedRoomId,
        participantName: verifiedName,
        conclusion,
        opinion: opinion.trim() || undefined
      })
      Taro.showToast({ title: conclusion === 'PASSED' ? '验收意见已提交' : '整改要求已提交', icon: 'success' })
      await reload()
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '验收提交失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading || !task) {
    return (
      <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
        <OwnerNavHeader title="维修验收" />
        <View className="flex-1 flex items-center justify-center">
          <Text style={{ color: '#8A93A2' }}>{loading ? '加载中…' : '任务不存在或已结束'}</Text>
        </View>
      </View>
    )
  }

  const progress = Math.min(100, Math.round(
    task.summary.participatingAffectedOwnerCount / task.policy.minimumAffectedOwnerParticipants * 100
  ))

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="楼栋维修验收" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(56rpx + env(safe-area-inset-bottom))' }}>
          <View className="bg-white" style={{ padding: '30rpx', borderRadius: '24rpx' }}>
            <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
              <Text className="flex-1" style={{ fontSize: '34rpx', fontWeight: 700, color: '#1A2230', lineHeight: 1.45 }}>{task.projectName}</Text>
              <Text style={{ fontSize: '23rpx', fontWeight: 600, color: '#1B4F9C', whiteSpace: 'nowrap' }}>第 {task.round.roundNo} 轮</Text>
            </View>
            <View style={{ marginTop: '24rpx', padding: '20rpx', borderRadius: '16rpx', backgroundColor: '#F7F9FC' }}>
              <Text style={{ display: 'block', fontSize: '25rpx', fontWeight: 600, color: '#303947' }}>方案锁定的验收条件</Text>
              <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '23rpx', color: '#5A6677', lineHeight: 1.7 }}>
                受影响业主共 {task.policy.affectedOwnerCount} 名，最低有效参与 {task.policy.minimumAffectedOwnerParticipants} 名；{ruleText(task)}。
              </Text>
            </View>
          </View>

          <View className="bg-white" style={{ padding: '28rpx', borderRadius: '24rpx', marginTop: '22rpx' }}>
            <Text style={{ display: 'block', fontSize: '29rpx', fontWeight: 600, color: '#1A2230' }}>本轮进度</Text>
            <View style={{ height: '14rpx', borderRadius: '7rpx', backgroundColor: '#E9EDF3', overflow: 'hidden', marginTop: '20rpx' }}>
              <View style={{ width: `${progress}%`, height: '100%', backgroundColor: progress >= 100 ? '#2E9E5B' : '#1B4F9C' }} />
            </View>
            <View className="flex justify-between" style={{ marginTop: '14rpx' }}>
              <Text style={{ fontSize: '23rpx', color: '#5A6677' }}>已参与 {task.summary.participatingAffectedOwnerCount} / 最低 {task.policy.minimumAffectedOwnerParticipants}</Text>
              <Text style={{ fontSize: '23rpx', color: task.summary.buildingLeaderPassed ? '#2E9E5B' : '#D97706' }}>
                {task.summary.buildingLeaderPassed ? '楼组长已验收通过' : '楼组长尚未验收通过'}
              </Text>
            </View>
            <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '22rpx', color: '#8A93A2' }}>
              业主通过 {task.summary.passedAffectedOwnerCount} 名 · 要求整改 {task.summary.rectificationCount} 名
            </Text>
          </View>

          {task.currentSubmission && (
            <View style={{ padding: '24rpx 28rpx', borderRadius: '20rpx', marginTop: '22rpx', backgroundColor: task.currentSubmission.conclusion === 'PASSED' ? '#EAF7EF' : '#FFF1F0' }}>
              <View className="flex items-center" style={{ gap: '12rpx' }}>
                <MiniIcon name={task.currentSubmission.conclusion === 'PASSED' ? 'check' : 'alert'} size={28} color={task.currentSubmission.conclusion === 'PASSED' ? '#2E9E5B' : '#D14343'} />
                <Text style={{ fontSize: '26rpx', fontWeight: 600, color: task.currentSubmission.conclusion === 'PASSED' ? '#237A46' : '#B93838' }}>
                  本人已提交：{task.currentSubmission.conclusion === 'PASSED' ? '验收通过' : '要求整改'}
                </Text>
              </View>
              {task.currentSubmission.opinion && <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '23rpx', color: '#5A6677', lineHeight: 1.6 }}>{task.currentSubmission.opinion}</Text>}
            </View>
          )}

          <View className="bg-white" style={{ padding: '28rpx', borderRadius: '24rpx', marginTop: '22rpx' }}>
            <Text style={{ display: 'block', fontSize: '29rpx', fontWeight: 600, color: '#1A2230' }}>我的验收意见</Text>
            {roomOptions.length > 1 ? (
              <Picker
                mode="selector"
                range={roomOptions.map((item) => item.label)}
                value={selectedRoomIndex}
                onChange={(event) => setSelectedRoomId(roomOptions[Number(event.detail.value)]?.roomId ?? null)}
              >
                <View className="flex items-center justify-between" style={{ marginTop: '18rpx', padding: '20rpx', borderRadius: '14rpx', backgroundColor: '#F7F9FC' }}>
                  <Text style={{ fontSize: '25rpx', color: '#303947' }}>{roomOptions[selectedRoomIndex]?.label}</Text>
                  <MiniIcon name="chevron-down" size={28} color="#8A93A2" />
                </View>
              </Picker>
            ) : (
              <Text style={{ display: 'block', marginTop: '18rpx', fontSize: '24rpx', color: '#5A6677' }}>验收房屋：{roomOptions[0]?.label ?? '未识别'}</Text>
            )}
            <Textarea
              value={opinion}
              placeholder="填写现场使用效果或具体整改事项"
              maxlength={1000}
              onInput={(event) => setOpinion(event.detail.value)}
              style={{ width: '100%', minHeight: '180rpx', marginTop: '18rpx', padding: '20rpx', boxSizing: 'border-box', backgroundColor: '#F7F8FA', borderRadius: '14rpx', fontSize: '25rpx' }}
            />

            {!verifiedName ? (
              <View style={{ marginTop: '20rpx', padding: '22rpx', borderRadius: '16rpx', backgroundColor: '#FFF7E8' }}>
                <Text style={{ display: 'block', fontSize: '23rpx', color: '#9A5B00', lineHeight: 1.6 }}>验收意见以业主本人实名身份留痕，请先完成 L2 实名认证。</Text>
                <Button size="mini" onClick={() => Taro.navigateTo({ url: '/pages/auth/auth-l2/index' })} style={{ margin: '16rpx 0 0', color: '#1B4F9C', borderColor: '#B9CAE4' }}>去实名认证</Button>
              </View>
            ) : (
              <Text style={{ display: 'block', marginTop: '16rpx', fontSize: '22rpx', color: '#8A93A2' }}>验收人：{verifiedName}（本人实名）</Text>
            )}

            <View className="flex" style={{ gap: '16rpx', marginTop: '24rpx' }}>
              <Button
                disabled={submitting || !verifiedName || !selectedRoomId}
                loading={submitting}
                onClick={() => submit('RECTIFICATION_REQUIRED')}
                style={{ flex: 1, margin: 0, color: '#D14343', borderColor: '#E9B7B7', borderRadius: '14rpx' }}
              >要求整改</Button>
              <Button
                disabled={submitting || !verifiedName || !selectedRoomId}
                loading={submitting}
                onClick={() => submit('PASSED')}
                style={{ flex: 1, margin: 0, backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '14rpx' }}
              >验收通过</Button>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  )
}
