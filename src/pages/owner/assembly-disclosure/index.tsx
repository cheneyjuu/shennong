// 关联业务：业主查看冻结的业主大会材料，并按本人专有部分完成线上、纸质或混合表决。
import { Button, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useMemo, useState } from 'react'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import { downloadAndOpenOwnerDocument, downloadOwnerFileToLocal } from '@/lib/owner-document-preview'
import useStore from '@/lib/store'
import { hasRequiredOwnerVotingAuth, ownerVotingAuthPath } from '@/lib/owner-voting-auth'
import MiniIcon from '@/components/common/MiniIcon'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import { NonResponseTallySummary } from '@/components/common/NonResponseTallySummary'
import {
  acknowledgeOwnerAssemblyMaterials,
  getOwnerAssemblyDisclosure,
  requestOwnerAssemblyPaperAssistance,
  submitOwnerAssemblyOnlineBallot,
  withdrawOwnerAssemblyPaperAssistance,
  type OwnersAssemblyDisclosure,
  type OwnersAssemblyDisclosureMaterial,
  type OwnersAssemblyDisclosureStage,
  type OwnersAssemblyPropertyProgress,
  type OwnersAssemblyVoteChoice
} from '@/lib/owner-assembly-disclosure'

const COLOR = {
  ink: '#1A2230',
  gray: '#5A6677',
  grayLight: '#8A93A2',
  line: '#E1E7EF',
  bg: '#F4F6FA',
  blue: '#1B4F9C',
  blueSoft: '#EAF1FB',
  green: '#197A5A',
  greenSoft: '#E7F4EC',
  amber: '#A45C10',
  amberSoft: '#FFF4DD',
  red: '#B93838'
}

const STAGE_META: Record<OwnersAssemblyDisclosureStage, { label: string; description: string; color: string; soft: string }> = {
  PUBLIC_NOTICE: {
    label: '公告与通知中',
    description: '请先查看正式公告、表决事项和方案材料，表决将在公告所示时间开放。',
    color: COLOR.blue,
    soft: COLOR.blueSoft
  },
  PAPER_VOTING: {
    label: '纸质表决中',
    description: '请按物业实际送达的正式纸质表决票填写并交回。',
    color: COLOR.amber,
    soft: COLOR.amberSoft
  },
  ONLINE_VOTING: {
    label: '线上实名表决中',
    description: '请逐项作出选择并一次提交；确有困难时可申请纸质表决票。',
    color: COLOR.blue,
    soft: COLOR.blueSoft
  },
  PAPER_AND_ONLINE_VOTING: {
    label: '线上与纸质表决中',
    description: '可在线提交，也可使用物业送达的纸质表决票；同一专有部分只计一份有效票。',
    color: COLOR.blue,
    soft: COLOR.blueSoft
  },
  RESULT_FORMED: {
    label: '表决结果已形成',
    description: '结果按本次冻结名册、有效票和议事规则形成。',
    color: COLOR.green,
    soft: COLOR.greenSoft
  }
}

const CHOICES: Array<{ value: OwnersAssemblyVoteChoice; label: string; color: string }> = [
  { value: 'SUPPORT', label: '同意', color: COLOR.green },
  { value: 'AGAINST', label: '不同意', color: COLOR.red },
  { value: 'ABSTAIN', label: '弃权', color: COLOR.amber }
]

const NON_RESPONSE_LABEL: Record<OwnersAssemblyDisclosure['rule']['nonResponsePolicy'], string> = {
  NOT_PARTICIPATED: '未反馈不计入参与',
  FOLLOW_MAJORITY: '未反馈按多数意见处理',
  ABSTAIN: '未反馈按弃权处理'
}

function formatDateTime(value: string | null): string {
  if (!value) return '待发布'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  const pad = (number: number) => String(number).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatFileSize(size: number | null): string | null {
  if (size == null || size < 0) return null
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

function propertyLabel(property: OwnersAssemblyPropertyProgress): string {
  return [property.buildingName, property.unitName, property.roomName].filter(Boolean).join(' ')
}

function paperProgressText(property: OwnersAssemblyPropertyProgress): string {
  if (property.paperBallotStatus === 'COMPLETED') return '纸质表决票已完成录入和核对'
  if (property.paperBallotStatus === 'IN_ENTRY') return '纸质表决票已回收，正在核对录入结果'
  if (property.paperBallotStatus === 'RECEIVED') return '纸质表决票已回收，等待录入'
  if (property.paperDeliveryStatus === 'CONFIRMED') return '纸质材料已送达，请按票面说明填写并交回'
  if (property.paperDeliveryStatus === 'PENDING_REVIEW') return '物业已登记送达，正在核对送达凭证'
  if (property.paperAssistanceStatus === 'REQUESTED') return '已申请纸质表决票，请等待物业联系送达'
  return '请等待物业按公告安排送达正式纸质表决票'
}

function StageBadge({ stage }: { stage: OwnersAssemblyDisclosureStage }) {
  const meta = STAGE_META[stage]
  return <View style={{ display: 'inline-flex', padding: '7rpx 14rpx', borderRadius: '10rpx', backgroundColor: meta.soft }}><Text style={{ color: meta.color, fontSize: '22rpx', fontWeight: 700 }}>{meta.label}</Text></View>
}

function MaterialRow({ material, opening, onOpen }: {
  material: OwnersAssemblyDisclosureMaterial
  opening: boolean
  onOpen: (material: OwnersAssemblyDisclosureMaterial) => void
}) {
  const size = formatFileSize(material.fileSize)
  return (
    <View className="motion-press flex items-center" onClick={() => onOpen(material)} style={{ gap: '18rpx', padding: '22rpx 0', minHeight: '72rpx', borderTop: `1rpx solid ${COLOR.line}` }}>
      <View className="flex items-center justify-center shrink-0" style={{ width: '64rpx', height: '64rpx', borderRadius: '14rpx', backgroundColor: COLOR.blueSoft }}><MiniIcon name="file" size={32} color={COLOR.blue} /></View>
      <View className="flex-1" style={{ minWidth: 0 }}><Text style={{ display: 'block', color: COLOR.ink, fontSize: '26rpx', fontWeight: 600, lineHeight: 1.4 }}>{material.fileName}</Text>{size && <Text style={{ display: 'block', marginTop: '6rpx', color: COLOR.grayLight, fontSize: '22rpx' }}>{size}</Text>}</View>
      {opening ? <Text style={{ color: COLOR.grayLight, fontSize: '23rpx' }}>打开中</Text> : <MiniIcon name="chevron-right" size={28} color={COLOR.grayLight} />}
    </View>
  )
}

export default function OwnerAssemblyDisclosurePage() {
  const router = useRouter()
  const packageId = Number(router.params.packageId)
  const authLevel = useStore((state) => state.user?.auth_level ?? 1)
  const [disclosure, setDisclosure] = useState<OwnersAssemblyDisclosure | null>(null)
  const [selectedOpid, setSelectedOpid] = useState<number | null>(null)
  const [decisions, setDecisions] = useState<Record<number, OwnersAssemblyVoteChoice>>({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [paperBusy, setPaperBusy] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [openingMaterialId, setOpeningMaterialId] = useState<number | null>(null)

  const selectedProperty = useMemo(
    () => disclosure?.participation.properties.find((item) => item.opid === selectedOpid)
      ?? disclosure?.participation.properties[0]
      ?? null,
    [disclosure, selectedOpid]
  )
  const votingOpen = disclosure?.stage === 'ONLINE_VOTING' || disclosure?.stage === 'PAPER_AND_ONLINE_VOTING'
  const assistanceActive = selectedProperty?.paperAssistanceStatus === 'REQUESTED' || selectedProperty?.paperAssistanceStatus === 'FULFILLED'
  const canVoteOnline = Boolean(votingOpen && selectedProperty && !selectedProperty.participated && !assistanceActive)
  const canRequestPaper = Boolean(disclosure?.stage === 'ONLINE_VOTING' && selectedProperty && !selectedProperty.participated && selectedProperty.paperAssistanceStatus === 'NOT_REQUESTED')
  const canWithdrawPaper = Boolean(
    disclosure?.stage === 'ONLINE_VOTING'
      && selectedProperty?.paperAssistanceStatus === 'REQUESTED'
      && selectedProperty.paperAssistanceRequestId
      && selectedProperty.paperDeliveryStatus === 'NOT_REGISTERED'
      && selectedProperty.paperBallotStatus === 'NOT_RECEIVED'
  )
  const allSubjectsDecided = Boolean(disclosure && disclosure.subjects.every((subject) => decisions[subject.subjectId]))

  async function reload() {
    if (!Number.isSafeInteger(packageId) || packageId <= 0) {
      setLoadError('业主大会资料参数无效')
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const response = await getOwnerAssemblyDisclosure(packageId)
      setDisclosure(response)
      setSelectedOpid((current) => response.participation.properties.some((item) => item.opid === current)
        ? current
        : response.participation.properties[0]?.opid ?? null)
      setLoadError(null)
    } catch (error) {
      setDisclosure(null)
      setLoadError(error instanceof Error ? error.message : '业主大会材料暂不可查看')
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => { void reload() })

  async function openMaterial(material: OwnersAssemblyDisclosureMaterial) {
    if (!disclosure) return
    setOpeningMaterialId(material.materialId)
    Taro.showLoading({ title: '正在打开材料' })
    try {
      const requestPath = `/me/owners-assembly-disclosures/${disclosure.packageId}/materials/${material.materialId}/content`
      if (material.contentType?.startsWith('image/')) {
        const localPath = await downloadOwnerFileToLocal({
          requestPath,
          fileName: material.fileName,
          contentType: material.contentType
        })
        await Taro.previewImage({ current: localPath, urls: [localPath] })
      } else {
        await downloadAndOpenOwnerDocument({
          requestPath,
          fileName: material.fileName,
          contentType: material.contentType
        })
      }
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '材料暂时无法打开', icon: 'none' })
    } finally {
      Taro.hideLoading()
      setOpeningMaterialId(null)
    }
  }

  async function submitOnline() {
    if (!disclosure || !selectedProperty || !disclosure.participation.packageHash || !canVoteOnline || !allSubjectsDecided) return
    if (!hasRequiredOwnerVotingAuth(authLevel, 'COMMON_DECISION')) {
      Taro.navigateTo({
        url: ownerVotingAuthPath(
          'COMMON_DECISION',
          `/pages/owner/assembly-disclosure/index?packageId=${packageId}`
        )
      })
      return
    }
    const summary = disclosure.subjects.map((subject) => `${subject.title}：${CHOICES.find((item) => item.value === decisions[subject.subjectId])?.label}`).join('\n')
    const confirmation = await Taro.showModal({
      title: '确认提交全部表决选择',
      content: `${propertyLabel(selectedProperty)}\n${summary}\n\n提交后不能修改。`,
      confirmText: '确认提交'
    })
    if (!confirmation.confirm) return
    setSubmitting(true)
    try {
      const common = { opid: selectedProperty.opid, packageHash: disclosure.participation.packageHash, confirmed: true }
      await acknowledgeOwnerAssemblyMaterials(packageId, common)
      await submitOwnerAssemblyOnlineBallot(packageId, `assembly-${packageId}-${selectedProperty.opid}-${Date.now()}`, {
        ...common,
        decisions: disclosure.subjects.map((subject) => ({ subjectId: subject.subjectId, choice: decisions[subject.subjectId] }))
      })
      setDecisions({})
      await reload()
      Taro.showToast({ title: '表决已提交', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '表决提交失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  async function requestPaper() {
    if (!disclosure || !selectedProperty || !disclosure.participation.packageHash || !canRequestPaper) return
    const confirmation = await Taro.showModal({ title: '申请纸质表决票', content: `将为 ${propertyLabel(selectedProperty)} 申请纸质表决票。物业开始送达后，本专有部分不能再在线提交。`, confirmText: '确认申请' })
    if (!confirmation.confirm) return
    setPaperBusy(true)
    try {
      await requestOwnerAssemblyPaperAssistance(packageId, { opid: selectedProperty.opid, packageHash: disclosure.participation.packageHash })
      await reload()
      Taro.showToast({ title: '申请已提交', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '申请失败', icon: 'none' })
    } finally {
      setPaperBusy(false)
    }
  }

  async function withdrawPaper() {
    if (!disclosure || !selectedProperty?.paperAssistanceRequestId || !disclosure.participation.packageHash || !canWithdrawPaper) return
    const confirmation = await Taro.showModal({ title: '撤回纸质办理申请', content: '撤回后，可在表决期内恢复在线提交。', confirmText: '确认撤回' })
    if (!confirmation.confirm) return
    setPaperBusy(true)
    try {
      await withdrawOwnerAssemblyPaperAssistance(packageId, selectedProperty.paperAssistanceRequestId, { opid: selectedProperty.opid, packageHash: disclosure.participation.packageHash })
      await reload()
      Taro.showToast({ title: '申请已撤回', icon: 'success' })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '撤回失败', icon: 'none' })
    } finally {
      setPaperBusy(false)
    }
  }

  if (loading || !disclosure) {
    return (
      <View className="min-h-screen flex flex-col" style={{ backgroundColor: COLOR.bg }}>
        <OwnerNavHeader title="业主大会" />
        <View className="flex-1 flex flex-col items-center justify-center" style={{ padding: '64rpx' }}><Text style={{ color: COLOR.grayLight }}>{loading ? '正在加载已发布材料…' : loadError || '暂无可查看的正式材料'}</Text>{!loading && <Button onClick={() => void reload()} style={{ marginTop: '28rpx', borderRadius: '12rpx', backgroundColor: COLOR.blue, color: '#FFFFFF' }}>重新加载</Button>}</View>
      </View>
    )
  }

  const stage = STAGE_META[disclosure.stage]
  const materials = [disclosure.publicNotice, ...disclosure.planAttachments, disclosure.paperBallotTemplate]

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: COLOR.bg }}>
      <OwnerNavHeader title="业主大会" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(56rpx + env(safe-area-inset-bottom))' }}>
          <View className="bg-white" style={{ padding: '30rpx', borderRadius: '18rpx' }}>
            <StageBadge stage={disclosure.stage} />
            <Text style={{ display: 'block', marginTop: '16rpx', color: COLOR.ink, fontSize: '34rpx', fontWeight: 700, lineHeight: 1.45 }}>{disclosure.assemblyTitle}</Text>
            <Text style={{ display: 'block', marginTop: '12rpx', color: COLOR.gray, fontSize: '24rpx', lineHeight: 1.65 }}>{stage.description}</Text>
            <View style={{ marginTop: '20rpx', padding: '20rpx', borderRadius: '12rpx', backgroundColor: '#F7F9FC' }}><Text style={{ display: 'block', color: COLOR.gray, fontSize: '23rpx' }}>公告与通知：{formatDateTime(disclosure.publicNoticeStartAt)} 至 {formatDateTime(disclosure.publicNoticeEndAt)}</Text><Text style={{ display: 'block', marginTop: '8rpx', color: COLOR.gray, fontSize: '23rpx' }}>表决时间：{formatDateTime(disclosure.voteStartAt)} 至 {formatDateTime(disclosure.voteEndAt)}</Text></View>
          </View>

          <View className="bg-white" style={{ marginTop: '20rpx', padding: '28rpx', borderRadius: '18rpx' }}>
            <Text style={{ display: 'block', color: COLOR.ink, fontSize: '28rpx', fontWeight: 700 }}>正式材料</Text>
            <Text style={{ display: 'block', marginTop: '8rpx', color: COLOR.gray, fontSize: '22rpx', lineHeight: 1.6 }}>表决以本次已发布并冻结的公告、方案附件和纸质票样为准。</Text>
            {materials.map((material) => <MaterialRow key={material.materialId} material={material} opening={openingMaterialId === material.materialId} onOpen={openMaterial} />)}
          </View>

          <View className="bg-white" style={{ marginTop: '20rpx', padding: '28rpx', borderRadius: '18rpx' }}>
            <Text style={{ display: 'block', color: COLOR.ink, fontSize: '28rpx', fontWeight: 700 }}>表决事项</Text>
            {disclosure.subjects.map((subject, index) => (
              <View key={subject.subjectId} style={{ marginTop: '20rpx', paddingTop: index === 0 ? 0 : '20rpx', borderTop: index === 0 ? 'none' : `1rpx solid ${COLOR.line}` }}>
                <Text style={{ display: 'block', color: COLOR.ink, fontSize: '27rpx', fontWeight: 700, lineHeight: 1.45 }}>{subject.title}</Text>
                {subject.content && <View style={{ marginTop: '10rpx', color: COLOR.gray, fontSize: '24rpx', lineHeight: 1.7 }}><MiniappRichText html={subject.content} /></View>}
                {subject.result && <View style={{ marginTop: '14rpx', padding: '16rpx', borderRadius: '10rpx', backgroundColor: subject.result.passed ? COLOR.greenSoft : COLOR.amberSoft }}><Text style={{ display: 'block', color: subject.result.passed ? COLOR.green : COLOR.amber, fontSize: '25rpx', fontWeight: 700 }}>{subject.result.passed ? '表决通过' : subject.result.quorumSatisfied ? '表决未通过' : '参与人数或面积未达到规定比例'}</Text><Text style={{ display: 'block', marginTop: '6rpx', color: COLOR.gray, fontSize: '22rpx' }}>参与 {subject.result.participatingOwnerCount} / {subject.result.totalOwnerCount} 人，{subject.result.participatingArea} / {subject.result.totalArea} ㎡</Text>{subject.result.supportOwnerCount != null && <Text style={{ display: 'block', marginTop: '6rpx', color: COLOR.gray, fontSize: '22rpx', lineHeight: 1.6 }}>同意 {subject.result.supportOwnerCount} 人 / {subject.result.supportArea} ㎡，不同意 {subject.result.againstOwnerCount} 人 / {subject.result.againstArea} ㎡，弃权 {subject.result.abstainOwnerCount} 人 / {subject.result.abstainArea} ㎡</Text>}<NonResponseTallySummary summary={subject.result.nonResponse} /></View>}
              </View>
            ))}
          </View>

          <View style={{ marginTop: '20rpx', padding: '24rpx', borderRadius: '16rpx', backgroundColor: COLOR.blueSoft }}><Text style={{ display: 'block', color: COLOR.blue, fontSize: '26rpx', fontWeight: 700 }}>本次办理说明</Text><Text style={{ display: 'block', marginTop: '9rpx', color: '#31547F', fontSize: '23rpx', lineHeight: 1.7 }}>{disclosure.votingInstruction}</Text><Text style={{ display: 'block', marginTop: '8rpx', color: '#31547F', fontSize: '22rpx' }}>{NON_RESPONSE_LABEL[disclosure.rule.nonResponsePolicy]}；结果形成后至少公示 {disclosure.rule.resultAnnouncementDays} 天。</Text></View>

          {selectedProperty && (
            <View className="bg-white" style={{ marginTop: '20rpx', padding: '28rpx', borderRadius: '18rpx' }}>
              <Text style={{ display: 'block', color: COLOR.ink, fontSize: '28rpx', fontWeight: 700 }}>我的表决</Text>
              {disclosure.participation.properties.length > 1 && <View className="flex flex-wrap" style={{ gap: '12rpx', marginTop: '18rpx' }}>{disclosure.participation.properties.map((property) => <View key={property.opid} className="motion-press" onClick={() => { setSelectedOpid(property.opid); setDecisions({}) }} style={{ padding: '13rpx 16rpx', borderRadius: '10rpx', border: property.opid === selectedProperty.opid ? `2rpx solid ${COLOR.blue}` : `1rpx solid ${COLOR.line}` }}><Text style={{ color: property.opid === selectedProperty.opid ? COLOR.blue : COLOR.gray, fontSize: '23rpx' }}>{propertyLabel(property)}</Text></View>)}</View>}
              <Text style={{ display: 'block', marginTop: '18rpx', color: COLOR.gray, fontSize: '24rpx' }}>{propertyLabel(selectedProperty)}</Text>

              {selectedProperty.participated ? (
                <View style={{ marginTop: '18rpx', padding: '20rpx', borderRadius: '12rpx', backgroundColor: COLOR.greenSoft }}><View className="flex items-center" style={{ gap: '10rpx' }}><MiniIcon name="check" size={26} color={COLOR.green} /><Text style={{ color: COLOR.green, fontSize: '26rpx', fontWeight: 700 }}>{selectedProperty.participationChannel === 'PAPER' ? '纸质表决票已完成核对' : '已完成线上表决'}</Text></View>{selectedProperty.receiptId && <Text style={{ display: 'block', marginTop: '8rpx', color: '#557263', fontSize: '22rpx' }}>电子回执号：{selectedProperty.receiptId} · {formatDateTime(selectedProperty.submittedAt)}</Text>}</View>
              ) : disclosure.stage === 'PAPER_VOTING' || assistanceActive ? (
                <View style={{ marginTop: '18rpx', padding: '20rpx', borderRadius: '12rpx', backgroundColor: COLOR.amberSoft }}><Text style={{ color: COLOR.amber, fontSize: '24rpx', lineHeight: 1.7 }}>{paperProgressText(selectedProperty)}</Text>{canWithdrawPaper && <Button disabled={paperBusy} loading={paperBusy} onClick={() => void withdrawPaper()} style={{ margin: '16rpx 0 0', width: '100%', borderRadius: '12rpx', backgroundColor: '#FFFFFF', color: COLOR.amber, border: '1rpx solid #D8B77D' }}>撤回申请，改为线上办理</Button>}</View>
              ) : !votingOpen ? (
                <View style={{ marginTop: '18rpx', padding: '20rpx', borderRadius: '12rpx', backgroundColor: '#F7F9FC' }}><Text style={{ color: COLOR.gray, fontSize: '24rpx' }}>{disclosure.stage === 'RESULT_FORMED' ? '本次表决已经结束' : '表决尚未开始'}</Text></View>
              ) : (
                <>
                  {disclosure.subjects.map((subject) => <View key={subject.subjectId} style={{ marginTop: '22rpx', paddingTop: '20rpx', borderTop: `1rpx solid ${COLOR.line}` }}><Text style={{ display: 'block', color: COLOR.ink, fontSize: '25rpx', fontWeight: 700 }}>{subject.title} *</Text><View className="flex" style={{ gap: '10rpx', marginTop: '14rpx' }}>{CHOICES.map((choice) => { const selected = decisions[subject.subjectId] === choice.value; return <View key={choice.value} className="motion-press flex-1 flex items-center justify-center" onClick={() => setDecisions((current) => ({ ...current, [subject.subjectId]: choice.value }))} style={{ minHeight: '72rpx', borderRadius: '10rpx', border: selected ? `2rpx solid ${choice.color}` : `1rpx solid ${COLOR.line}`, backgroundColor: selected ? '#F7FAFD' : '#FFFFFF' }}><Text style={{ color: selected ? choice.color : COLOR.gray, fontSize: '25rpx', fontWeight: selected ? 700 : 500 }}>{choice.label}</Text></View> })}</View></View>)}
                  <Button disabled={submitting || !allSubjectsDecided || !canVoteOnline} loading={submitting} onClick={() => void submitOnline()} style={{ margin: '24rpx 0 0', width: '100%', borderRadius: '12rpx', backgroundColor: COLOR.blue, color: '#FFFFFF' }}>核对并提交全部选择</Button>
                  {canRequestPaper && <Button disabled={paperBusy} loading={paperBusy} onClick={() => void requestPaper()} style={{ margin: '14rpx 0 0', width: '100%', borderRadius: '12rpx', backgroundColor: '#FFFFFF', color: '#31547F', border: '1rpx solid #B9C8DA' }}>申请纸质表决票</Button>}
                </>
              )}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  )
}
