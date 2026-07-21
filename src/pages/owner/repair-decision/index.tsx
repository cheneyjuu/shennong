// 关联业务：相关业主查看冻结维修方案，以本人专有部分在线表决或申请纸质协助。
import { Button, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useMemo, useState } from 'react'
import MiniIcon from '@/components/common/MiniIcon'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import { NonResponseTallySummary } from '@/components/common/NonResponseTallySummary'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import { downloadAndOpenOwnerDocument, downloadOwnerFileToLocal } from '@/lib/owner-document-preview'
import useStore from '@/lib/store'
import { hasRequiredOwnerVotingAuth, ownerVotingAuthPath } from '@/lib/owner-voting-auth'
import {
  acknowledgeMyRepairProjectVoting,
  getMyRepairProjectVoting,
  requestMyRepairPaperAssistance,
  submitMyRepairProjectVoting,
  withdrawMyRepairPaperAssistance,
  type RepairProjectVotingDisclosure
} from '@/lib/repair'

type DecisionChoice = 'SUPPORT' | 'AGAINST' | 'ABSTAIN'

const CHOICES: Array<{ value: DecisionChoice; label: string; detail: string; color: string }> = [
  { value: 'SUPPORT', label: '同意', detail: '同意按本次公示的维修方案实施', color: '#237A46' },
  { value: 'AGAINST', label: '不同意', detail: '不同意按本次公示的维修方案实施', color: '#B93838' },
  { value: 'ABSTAIN', label: '弃权', detail: '参与本次表决，但不选择同意或不同意', color: '#8A5A12' }
]

const MODE_LABEL: Record<RepairProjectVotingDisclosure['collectionMode'], string> = {
  PAPER: '纸质书面表决',
  ONLINE_WITH_PAPER_ASSISTANCE: '线上实名表决（可申请纸质协助）',
  PAPER_AND_ONLINE: '纸质与线上并行'
}

function propertyLabel(property: RepairProjectVotingDisclosure['properties'][number]): string {
  return [property.buildingName, property.unitName, property.roomName].filter(Boolean).join(' · ')
}

export default function OwnerRepairDecision() {
  const router = useRouter()
  const projectId = Number(router.params.projectId)
  const authLevel = useStore((state) => state.user?.auth_level ?? 1)
  const [disclosure, setDisclosure] = useState<RepairProjectVotingDisclosure | null>(null)
  const [selectedOpid, setSelectedOpid] = useState<number | null>(null)
  const [choice, setChoice] = useState<DecisionChoice | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [paperBusy, setPaperBusy] = useState(false)

  const selectedProperty = useMemo(
    () => disclosure?.properties.find((item) => item.opid === selectedOpid) ?? disclosure?.properties[0] ?? null,
    [disclosure, selectedOpid]
  )
  const propertyProgress = disclosure?.progress.properties.find((item) => item.opid === selectedProperty?.opid)
  const receipt = propertyProgress?.receipt
  const participated = propertyProgress?.participated === true
  const canVoteOnline = disclosure?.status === 'VOTING'
    && disclosure.collectionMode !== 'PAPER'
    && !participated
    && !propertyProgress?.paperAssistance
  const canRequestPaper = disclosure?.status === 'VOTING'
    && disclosure.collectionMode === 'ONLINE_WITH_PAPER_ASSISTANCE'
    && !participated
    && !propertyProgress?.paperAssistance
  const canWithdrawPaper = disclosure?.status === 'VOTING'
    && propertyProgress?.paperAssistance?.status === 'REQUESTED'
    && propertyProgress.paperDeliveryStatus === 'NOT_REGISTERED'
    && propertyProgress.paperBallotStatus === 'NOT_RECEIVED'

  async function reload() {
    if (!Number.isSafeInteger(projectId) || projectId <= 0) {
      Taro.showToast({ title: '表决任务参数无效', icon: 'none' })
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const next = await getMyRepairProjectVoting(projectId)
      setDisclosure(next)
      setSelectedOpid((current) => next.properties.some((item) => item.opid === current)
        ? current
        : next.properties[0]?.opid ?? null)
    } catch (error) {
      setDisclosure(null)
      Taro.showToast({ title: error instanceof Error ? error.message : '表决任务加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    void reload()
  })

  async function submit() {
    if (!disclosure || !selectedProperty || !choice || participated || !canVoteOnline) return
    if (!hasRequiredOwnerVotingAuth(authLevel, 'COMMON_DECISION')) {
      Taro.navigateTo({
        url: ownerVotingAuthPath(
          'COMMON_DECISION',
          `/pages/owner/repair-decision/index?projectId=${projectId}`
        )
      })
      return
    }
    const confirmation = await Taro.showModal({
      title: `确认选择“${CHOICES.find((item) => item.value === choice)?.label}”`,
      content: `本次将以${propertyLabel(selectedProperty)}的表决权提交。提交后不能修改，请确认已经阅读完整方案。`,
      confirmText: '确认提交'
    })
    if (!confirmation.confirm) return
    setSubmitting(true)
    try {
      await acknowledgeMyRepairProjectVoting(projectId, {
        opid: selectedProperty.opid,
        packageHash: disclosure.packageHash,
        confirmed: true
      })
      await submitMyRepairProjectVoting(
        projectId,
        `repair-${projectId}-${selectedProperty.opid}-${Date.now()}`,
        {
          opid: selectedProperty.opid,
          packageHash: disclosure.packageHash,
          confirmed: true,
          decisions: [{ subjectId: disclosure.subject.subjectId, choice }]
        }
      )
      await reload()
      Taro.showToast({ title: '表决已提交', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '表决提交失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  async function requestPaper() {
    if (!disclosure || !selectedProperty || !canRequestPaper) return
    const confirmation = await Taro.showModal({
      title: '申请纸质表决票',
      content: `将为${propertyLabel(selectedProperty)}改为纸质办理。物业送达纸质表决票后，本房屋不能再在线提交。`,
      confirmText: '确认申请'
    })
    if (!confirmation.confirm) return
    setPaperBusy(true)
    try {
      await requestMyRepairPaperAssistance(projectId, {
        opid: selectedProperty.opid,
        packageHash: disclosure.packageHash
      })
      await reload()
      Taro.showToast({ title: '纸质表决票申请已提交', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '申请失败', icon: 'none' })
    } finally {
      setPaperBusy(false)
    }
  }

  async function withdrawPaper() {
    if (!disclosure || !selectedProperty || !propertyProgress?.paperAssistance || !canWithdrawPaper) return
    const confirmation = await Taro.showModal({
      title: '撤回纸质办理申请',
      content: `撤回后，${propertyLabel(selectedProperty)}可在投票期内恢复在线提交。`,
      confirmText: '确认撤回'
    })
    if (!confirmation.confirm) return
    setPaperBusy(true)
    try {
      await withdrawMyRepairPaperAssistance(projectId, propertyProgress.paperAssistance.requestId, {
        opid: selectedProperty.opid,
        packageHash: disclosure.packageHash
      })
      await reload()
      Taro.showToast({ title: '纸质办理申请已撤回', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '撤回失败', icon: 'none' })
    } finally {
      setPaperBusy(false)
    }
  }

  async function openAttachment(attachment: RepairProjectVotingDisclosure['attachments'][number]) {
    try {
      const requestPath = `/me/repair-projects/${projectId}/voting/attachments/${attachment.attachmentId}/content`
      if (attachment.contentType.startsWith('image/')) {
        const localPath = await downloadOwnerFileToLocal({
          requestPath,
          fileName: attachment.originalFileName,
          contentType: attachment.contentType
        })
        await Taro.previewImage({ urls: [localPath], current: localPath })
        return
      }
      Taro.showLoading({ title: '正在打开' })
      await downloadAndOpenOwnerDocument({
        requestPath,
        fileName: attachment.originalFileName,
        contentType: attachment.contentType
      })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '材料暂时无法打开', icon: 'none' })
    } finally {
      Taro.hideLoading()
    }
  }

  if (loading || !disclosure || !selectedProperty) {
    return (
      <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
        <OwnerNavHeader title="维修方案表决" />
        <View className="flex-1 flex items-center justify-center">
          <Text style={{ color: '#8A93A2' }}>{loading ? '加载中…' : '任务不存在或您不在本次表决范围内'}</Text>
        </View>
      </View>
    )
  }

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="维修方案表决" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(56rpx + env(safe-area-inset-bottom))' }}>
          <View className="bg-white" style={{ padding: '30rpx', borderRadius: '18rpx' }}>
            <Text style={{ display: 'block', fontSize: '34rpx', fontWeight: 700, color: '#1A2230', lineHeight: 1.45 }}>{disclosure.projectName}</Text>
            <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '22rpx', color: '#7A8595' }}>{disclosure.projectNo}</Text>
            <View style={{ marginTop: '22rpx', padding: '20rpx', borderRadius: '12rpx', backgroundColor: '#F7F9FC' }}>
              <Text style={{ display: 'block', fontSize: '23rpx', color: '#5A6677' }}>{MODE_LABEL[disclosure.collectionMode]}</Text>
              <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', color: '#5A6677' }}>表决时间：{new Date(disclosure.voteStartAt).toLocaleString()} 至 {new Date(disclosure.voteEndAt).toLocaleString()}</Text>
              <Text style={{ display: 'block', marginTop: '8rpx', fontSize: '23rpx', color: '#5A6677' }}>方案预算：¥{Number(disclosure.plan.budgetTotal).toLocaleString('zh-CN', { minimumFractionDigits: 2 })}</Text>
            </View>
          </View>

          {disclosure.properties.length > 1 && (
            <View className="bg-white" style={{ padding: '26rpx', borderRadius: '18rpx', marginTop: '20rpx' }}>
              <Text style={{ display: 'block', fontSize: '27rpx', fontWeight: 700, color: '#1A2230' }}>选择本人表决房屋</Text>
              <View className="flex flex-wrap" style={{ gap: '12rpx', marginTop: '18rpx' }}>
                {disclosure.properties.map((item) => <View key={item.opid} onClick={() => { setSelectedOpid(item.opid); setChoice(null) }} style={{ padding: '14rpx 18rpx', borderRadius: '10rpx', border: item.opid === selectedProperty.opid ? '2rpx solid #1B4F9C' : '1rpx solid #DDE5EF', color: item.opid === selectedProperty.opid ? '#1B4F9C' : '#5A6677' }}><Text>{propertyLabel(item)}</Text></View>)}
              </View>
            </View>
          )}

          <View className="bg-white" style={{ padding: '28rpx', borderRadius: '18rpx', marginTop: '20rpx' }}>
            <Text style={{ display: 'block', fontSize: '29rpx', fontWeight: 700, color: '#1A2230' }}>维修方案</Text>
            <View style={{ marginTop: '18rpx' }}><MiniappRichText html={disclosure.plan.description || disclosure.subject.content} /></View>
            {disclosure.workPoints.length > 0 && <View style={{ marginTop: '20rpx', borderTop: '1rpx solid #E7ECF2' }}>{disclosure.workPoints.map((item) => <View key={item.workPointId} style={{ padding: '18rpx 0', borderBottom: '1rpx solid #E7ECF2' }}><Text style={{ display: 'block', fontSize: '25rpx', fontWeight: 600, color: '#303947' }}>{item.businessName}</Text>{item.proposedMeasure && <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '22rpx', color: '#6E7988', lineHeight: 1.6 }}>{item.proposedMeasure}</Text>}</View>)}</View>}
            {disclosure.attachments.map((item) => <View key={item.attachmentId} className="motion-press flex items-center" onClick={() => void openAttachment(item)} style={{ marginTop: '14rpx', padding: '17rpx 0', gap: '12rpx', borderTop: '1rpx solid #E7ECF2' }}><MiniIcon name="file" size={25} color="#1B4F9C" /><Text className="flex-1" style={{ fontSize: '23rpx', color: '#31547F' }}>{item.originalFileName}</Text><MiniIcon name="chevron-right" size={22} color="#8792A2" /></View>)}
          </View>

          {disclosure.status === 'SETTLED' && disclosure.result && (
            <View className="bg-white" style={{ padding: '28rpx', borderRadius: '18rpx', marginTop: '20rpx' }}>
              <Text style={{ display: 'block', fontSize: '29rpx', fontWeight: 700, color: '#1A2230' }}>表决结果</Text>
              <Text style={{ display: 'block', marginTop: '16rpx', fontSize: '28rpx', fontWeight: 700, color: disclosure.result.passed ? '#237A46' : '#B93838' }}>
                {disclosure.result.passed ? '本次维修方案表决通过' : disclosure.result.quorumSatisfied ? '本次维修方案表决未通过' : '参与人数或面积未达到规定比例'}
              </Text>
              <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '23rpx', color: '#5A6677', lineHeight: 1.7 }}>
                参与 {disclosure.result.participatingOwnerCount} / {disclosure.result.totalOwnerCount} 人，{disclosure.result.participatingArea} / {disclosure.result.totalArea} ㎡
              </Text>
              {disclosure.result.supportOwnerCount != null && <Text style={{ display: 'block', marginTop: '6rpx', fontSize: '23rpx', color: '#5A6677', lineHeight: 1.7 }}>同意 {disclosure.result.supportOwnerCount} 人 / {disclosure.result.supportArea} ㎡，不同意 {disclosure.result.againstOwnerCount} 人 / {disclosure.result.againstArea} ㎡，弃权 {disclosure.result.abstainOwnerCount} 人 / {disclosure.result.abstainArea} ㎡</Text>}
              <NonResponseTallySummary summary={disclosure.result.nonResponse} />
            </View>
          )}

          <View className="bg-white" style={{ padding: '28rpx', borderRadius: '18rpx', marginTop: '20rpx' }}>
            <Text style={{ display: 'block', fontSize: '29rpx', fontWeight: 700, color: '#1A2230' }}>{propertyLabel(selectedProperty)}的表决</Text>
            {participated ? (
              <View style={{ marginTop: '20rpx', padding: '22rpx', borderRadius: '12rpx', backgroundColor: '#EDF8F2' }}>
                <View className="flex items-center" style={{ gap: '10rpx' }}><MiniIcon name="check" size={26} color="#237A46" /><Text style={{ fontSize: '27rpx', fontWeight: 700, color: '#237A46' }}>{propertyProgress?.participationChannel === 'PAPER' ? '纸质表决票已完成核对' : '已完成在线表决'}</Text></View>
                {receipt && <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '22rpx', color: '#557263' }}>回执编号：{receipt.submissionId} · {new Date(receipt.submittedAt).toLocaleString()}</Text>}
              </View>
            ) : propertyProgress?.paperAssistance ? (
              <View style={{ marginTop: '20rpx', padding: '22rpx', borderRadius: '12rpx', backgroundColor: '#FFF6E8' }}>
                <Text style={{ fontSize: '25rpx', color: '#8A5A12', lineHeight: 1.7 }}>{propertyProgress.paperBallotStatus === 'IN_ENTRY' ? '纸质表决票已回收，正在进行录入核对。' : propertyProgress.paperBallotStatus === 'RECEIVED' ? '纸质表决票已回收，等待录入核对。' : propertyProgress.paperDeliveryStatus === 'CONFIRMED' ? '纸质表决票已送达，请按票面说明填写并交回。' : propertyProgress.paperDeliveryStatus === 'PENDING_REVIEW' ? '物业已登记送达，正在核对送达凭证。' : '已申请纸质表决票，请等待物业联系送达。'}</Text>
                {canWithdrawPaper && <Button disabled={paperBusy} loading={paperBusy} onClick={() => void withdrawPaper()} style={{ margin: '16rpx 0 0', width: '100%', borderRadius: '12rpx', backgroundColor: '#FFFFFF', color: '#8A5A12', border: '1rpx solid #D8B77D' }}>撤回申请，改为在线办理</Button>}
              </View>
            ) : disclosure.collectionMode === 'PAPER' ? (
              <View style={{ marginTop: '20rpx', padding: '22rpx', borderRadius: '12rpx', backgroundColor: '#F7F9FC' }}><Text style={{ fontSize: '25rpx', color: '#5A6677', lineHeight: 1.7 }}>{propertyProgress?.paperBallotStatus === 'IN_ENTRY' ? '纸质表决票已回收，正在进行录入核对。' : propertyProgress?.paperBallotStatus === 'RECEIVED' ? '纸质表决票已回收，等待录入核对。' : propertyProgress?.paperDeliveryStatus === 'CONFIRMED' ? '纸质表决票已送达，请按票面说明填写并交回。' : propertyProgress?.paperDeliveryStatus === 'PENDING_REVIEW' ? '物业已登记送达，正在核对送达凭证。' : '本次采用纸质书面表决，请按物业送达的正式表决票办理。'}</Text></View>
            ) : disclosure.status !== 'VOTING' ? (
              <View style={{ marginTop: '20rpx', padding: '22rpx', borderRadius: '12rpx', backgroundColor: '#F7F9FC' }}><Text style={{ fontSize: '25rpx', color: '#5A6677' }}>表决尚未开始或已经结束。</Text></View>
            ) : (
              <>
                <View className="flex flex-col" style={{ gap: '14rpx', marginTop: '22rpx' }}>
                  {CHOICES.map((item) => {
                    const selected = choice === item.value
                    return <View key={item.value} className="motion-press flex items-center" onClick={() => setChoice(item.value)} style={{ gap: '16rpx', padding: '20rpx', borderRadius: '12rpx', border: selected ? `2rpx solid ${item.color}` : '1rpx solid #DDE5EF', backgroundColor: selected ? '#F7FAFD' : '#FFFFFF' }}><View className="flex items-center justify-center" style={{ width: '42rpx', height: '42rpx', borderRadius: '50%', border: `2rpx solid ${selected ? item.color : '#AAB4C2'}`, backgroundColor: selected ? item.color : '#FFFFFF', flexShrink: 0 }}>{selected && <MiniIcon name="check" size={24} color="#FFFFFF" />}</View><View className="flex-1"><Text style={{ display: 'block', fontSize: '27rpx', fontWeight: 700, color: selected ? item.color : '#303947' }}>{item.label}</Text><Text style={{ display: 'block', marginTop: '5rpx', fontSize: '21rpx', color: '#7A8595' }}>{item.detail}</Text></View></View>
                  })}
                </View>
                <Button disabled={submitting || !choice || !canVoteOnline} loading={submitting} onClick={() => void submit()} style={{ margin: '24rpx 0 0', width: '100%', borderRadius: '12rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF' }}>确认提交</Button>
                {canRequestPaper && <Button disabled={paperBusy} loading={paperBusy} onClick={() => void requestPaper()} style={{ margin: '14rpx 0 0', width: '100%', borderRadius: '12rpx', backgroundColor: '#FFFFFF', color: '#31547F', border: '1rpx solid #B9C8DA' }}>申请纸质表决票</Button>}
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  )
}
