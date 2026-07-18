/**
 * 关联业务：业主大会已发布材料的业主端只读披露页。
 *
 * 当前只支持书面征求意见和纸质投票。页面只展示后端已发布的公告、方案材料、
 * 表决时间、纸质办理说明及当前业主的参与状态；不展示线上表决入口、电子签名、
 * 其他房屋或业主的个人选择，也不以本地静态资料替代尚未发布的正式材料。
 */
import { Button, ScrollView, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useState } from 'react'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'
import { MiniappRichText } from '@/components/common/MiniappRichText'
import {
  getOwnerAssemblyDisclosure,
  getOwnerAssemblyMaterialDownloadTicket,
  type OwnersAssemblyDisclosure,
  type OwnersAssemblyDisclosureMaterial,
  type OwnersAssemblyDisclosureStage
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
  amberSoft: '#FFF4DD'
}

const STAGE_META: Record<OwnersAssemblyDisclosureStage, { label: string; description: string; color: string; soft: string }> = {
  PUBLIC_NOTICE: {
    label: '公示中',
    description: '方案与表决材料正在公示，纸质选票尚未开始回收。',
    color: COLOR.blue,
    soft: COLOR.blueSoft
  },
  PAPER_VOTING: {
    label: '纸质投票中',
    description: '请以物业送达的盖章纸质选票为准，按通知时间和方式办理。',
    color: COLOR.amber,
    soft: COLOR.amberSoft
  },
  RESULT_FORMED: {
    label: '结果待正式公告',
    description: '计票结果已形成，正式结果公告发布后将以公告材料为准。',
    color: COLOR.green,
    soft: COLOR.greenSoft
  }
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

function periodLabel(startAt: string | null, endAt: string | null): string {
  if (!startAt && !endAt) return '时间待发布'
  return `${formatDateTime(startAt)} 至 ${formatDateTime(endAt)}`
}

function StageBadge({ stage }: { stage: OwnersAssemblyDisclosureStage }) {
  const meta = STAGE_META[stage]
  return (
    <View
      style={{
        display: 'inline-flex',
        padding: '7rpx 14rpx',
        borderRadius: '10rpx',
        backgroundColor: meta.soft
      }}
    >
      <Text style={{ color: meta.color, fontSize: '22rpx', fontWeight: 700 }}>{meta.label}</Text>
    </View>
  )
}

interface MaterialRowProps {
  material: OwnersAssemblyDisclosureMaterial
  opening: boolean
  onOpen: (material: OwnersAssemblyDisclosureMaterial) => void
}

function MaterialRow({ material, opening, onOpen }: MaterialRowProps) {
  const size = formatFileSize(material.fileSize)
  return (
    <View
      className="flex items-center"
      onClick={() => onOpen(material)}
      style={{
        gap: '18rpx',
        padding: '22rpx 0',
        minHeight: '72rpx',
        borderTop: `1rpx solid ${COLOR.line}`
      }}
    >
      <View
        className="flex items-center justify-center shrink-0"
        style={{ width: '64rpx', height: '64rpx', borderRadius: '16rpx', backgroundColor: COLOR.blueSoft }}
      >
        <MiniIcon name="file" size={32} color={COLOR.blue} />
      </View>
      <View className="flex-1" style={{ minWidth: 0 }}>
        <Text style={{ display: 'block', color: COLOR.ink, fontSize: '26rpx', fontWeight: 600, lineHeight: 1.4 }}>
          {material.fileName}
        </Text>
        {(material.contentType || size) && (
          <Text style={{ display: 'block', marginTop: '6rpx', color: COLOR.grayLight, fontSize: '22rpx' }}>
            {[material.contentType, size].filter(Boolean).join(' · ')}
          </Text>
        )}
      </View>
      {opening ? (
        <Text style={{ color: COLOR.grayLight, fontSize: '23rpx' }}>打开中</Text>
      ) : (
        <MiniIcon name="chevron-right" size={28} color={COLOR.grayLight} />
      )}
    </View>
  )
}

/** 业主大会披露仅从后端正式发布快照读取，未发布时不渲染任何旧议题兜底内容。 */
export default function OwnerAssemblyDisclosurePage() {
  const router = useRouter()
  const packageId = Number(router.params.packageId)
  const [disclosure, setDisclosure] = useState<OwnersAssemblyDisclosure | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [openingMaterialId, setOpeningMaterialId] = useState<number | null>(null)

  async function reload() {
    if (!Number.isFinite(packageId) || packageId <= 0) {
      setLoadError('业主大会资料参数无效')
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const response = await getOwnerAssemblyDisclosure(packageId)
      setDisclosure(response)
      setLoadError(null)
    } catch (error) {
      // 后端对未发布或无权查看的材料按不存在处理，不能以缓存或静态内容替代。
      setDisclosure(null)
      setLoadError(error instanceof Error ? error.message : '业主大会材料暂不可查看')
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    void reload()
  })

  async function openMaterial(material: OwnersAssemblyDisclosureMaterial) {
    if (!disclosure) return
    setOpeningMaterialId(material.materialId)
    Taro.showLoading({ title: '正在打开材料' })
    try {
      const ticket = await getOwnerAssemblyMaterialDownloadTicket(disclosure.packageId, material.materialId)
      if (ticket.contentType?.startsWith('image/')) {
        await Taro.previewImage({ current: ticket.downloadUrl, urls: [ticket.downloadUrl] })
        return
      }
      const downloaded = await Taro.downloadFile({ url: ticket.downloadUrl })
      if (downloaded.statusCode < 200 || downloaded.statusCode >= 300) {
        throw new Error('材料下载失败')
      }
      await Taro.openDocument({ filePath: downloaded.tempFilePath, showMenu: true })
    } catch (error) {
      Taro.showToast({ title: error instanceof Error ? error.message : '材料暂时无法打开', icon: 'none' })
    } finally {
      Taro.hideLoading()
      setOpeningMaterialId(null)
    }
  }

  if (loading) {
    return (
      <View className="min-h-screen flex flex-col" style={{ backgroundColor: COLOR.bg }}>
        <OwnerNavHeader title="业主大会" />
        <View className="flex-1 flex items-center justify-center">
          <Text style={{ color: COLOR.grayLight }}>正在加载已发布材料...</Text>
        </View>
      </View>
    )
  }

  if (!disclosure) {
    return (
      <View className="min-h-screen flex flex-col" style={{ backgroundColor: COLOR.bg }}>
        <OwnerNavHeader title="业主大会" />
        <View className="flex-1 flex flex-col items-center justify-center" style={{ padding: '64rpx' }}>
          <View
            className="flex items-center justify-center"
            style={{ width: '104rpx', height: '104rpx', borderRadius: '999rpx', backgroundColor: COLOR.blueSoft }}
          >
            <MiniIcon name="file" size={52} color={COLOR.blue} />
          </View>
          <Text style={{ display: 'block', marginTop: '26rpx', color: COLOR.ink, fontSize: '32rpx', fontWeight: 700 }}>
            暂无可查看的正式材料
          </Text>
          <Text style={{ display: 'block', marginTop: '14rpx', color: COLOR.gray, fontSize: '25rpx', lineHeight: 1.65, textAlign: 'center' }}>
            {loadError || '业主大会材料发布后，会在这里展示公告、方案和纸质投票安排。'}
          </Text>
          <Button
            onClick={() => void reload()}
            style={{
              marginTop: '36rpx',
              height: '80rpx',
              lineHeight: '80rpx',
              borderRadius: '14rpx',
              backgroundColor: COLOR.blue,
              color: '#FFFFFF',
              fontSize: '28rpx',
              fontWeight: 600
            }}
          >
            重新加载
          </Button>
        </View>
      </View>
    )
  }

  const stage = STAGE_META[disclosure.stage]
  const noticeMaterial = disclosure.publicNotice
  const participationText = disclosure.participation.eligible
    ? disclosure.participation.participated
      ? `已参与${disclosure.participation.participatedAt ? ` · ${formatDateTime(disclosure.participation.participatedAt)}` : ''}`
      : '尚未参与'
    : '不在本次表决范围'

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: COLOR.bg }}>
      <OwnerNavHeader title="业主大会" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(56rpx + env(safe-area-inset-bottom))' }}>
          <View className="bg-white" style={{ padding: '32rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}>
            <StageBadge stage={disclosure.stage} />
            <Text style={{ display: 'block', marginTop: '16rpx', color: COLOR.ink, fontSize: '36rpx', fontWeight: 700, lineHeight: 1.45 }}>
              {disclosure.assemblyTitle}
            </Text>
            <Text style={{ display: 'block', marginTop: '14rpx', color: COLOR.gray, fontSize: '25rpx', lineHeight: 1.65 }}>
              {stage.description}
            </Text>
          </View>

          <View className="bg-white" style={{ marginTop: '22rpx', padding: '30rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}>
            <View className="flex items-center" style={{ gap: '12rpx' }}>
              <MiniIcon name="megaphone" size={30} color={COLOR.blue} />
              <Text style={{ color: COLOR.ink, fontSize: '28rpx', fontWeight: 700 }}>业主大会公告</Text>
            </View>
            <Text style={{ display: 'block', marginTop: '12rpx', color: COLOR.gray, fontSize: '23rpx', lineHeight: 1.55 }}>
              发布于 {formatDateTime(noticeMaterial.publishedAt)}
            </Text>
            <MaterialRow
              material={noticeMaterial}
              opening={openingMaterialId === noticeMaterial.materialId}
              onOpen={openMaterial}
            />
          </View>

          <View className="bg-white" style={{ marginTop: '22rpx', padding: '30rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}>
            <Text style={{ display: 'block', color: COLOR.ink, fontSize: '28rpx', fontWeight: 700 }}>办理时间</Text>
            <View style={{ marginTop: '18rpx', paddingTop: '18rpx', borderTop: `1rpx solid ${COLOR.line}` }}>
              <Text style={{ display: 'block', color: COLOR.grayLight, fontSize: '22rpx' }}>方案公示</Text>
              <Text style={{ display: 'block', marginTop: '7rpx', color: COLOR.ink, fontSize: '25rpx', lineHeight: 1.5 }}>
                {periodLabel(disclosure.publicNoticeStartAt, disclosure.publicNoticeEndAt)}
              </Text>
            </View>
            <View style={{ marginTop: '20rpx', paddingTop: '20rpx', borderTop: `1rpx solid ${COLOR.line}` }}>
              <Text style={{ display: 'block', color: COLOR.grayLight, fontSize: '22rpx' }}>纸质投票与回收</Text>
              <Text style={{ display: 'block', marginTop: '7rpx', color: COLOR.ink, fontSize: '25rpx', lineHeight: 1.5 }}>
                {periodLabel(disclosure.voteStartAt, disclosure.voteEndAt)}
              </Text>
            </View>
          </View>

          <View style={{ marginTop: '22rpx', padding: '28rpx', borderRadius: '24rpx', backgroundColor: COLOR.amberSoft }}>
            <View className="flex items-start" style={{ gap: '14rpx' }}>
              <MiniIcon name="info" size={30} color={COLOR.amber} />
              <View className="flex-1" style={{ minWidth: 0 }}>
                <Text style={{ display: 'block', color: COLOR.amber, fontSize: '27rpx', fontWeight: 700 }}>纸质投票办理说明</Text>
                <Text style={{ display: 'block', marginTop: '10rpx', color: '#78501F', fontSize: '24rpx', lineHeight: 1.65 }}>
                  {disclosure.paperVotingInstruction || '纸质投票办理说明尚未发布'}
                </Text>
              </View>
            </View>
          </View>

          <View className="bg-white" style={{ marginTop: '22rpx', padding: '30rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}>
            <View className="flex items-center justify-between" style={{ gap: '20rpx' }}>
              <View>
                <Text style={{ display: 'block', color: COLOR.ink, fontSize: '28rpx', fontWeight: 700 }}>我的参与状态</Text>
                <Text style={{ display: 'block', marginTop: '8rpx', color: COLOR.gray, fontSize: '23rpx', lineHeight: 1.55 }}>
                  仅展示本人是否参与，不展示本人或其他业主的具体表决选择。
                </Text>
              </View>
              <View style={{ flexShrink: 0, padding: '8rpx 14rpx', borderRadius: '10rpx', backgroundColor: disclosure.participation.participated ? COLOR.greenSoft : COLOR.blueSoft }}>
                <Text style={{ color: disclosure.participation.participated ? COLOR.green : COLOR.blue, fontSize: '22rpx', fontWeight: 700 }}>{participationText}</Text>
              </View>
            </View>
          </View>

          <View className="bg-white" style={{ marginTop: '22rpx', padding: '30rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}>
            <Text style={{ display: 'block', color: COLOR.ink, fontSize: '28rpx', fontWeight: 700 }}>表决事项</Text>
            {disclosure.subjects.map((subject, index) => (
              <View key={subject.subjectId} style={{ marginTop: '22rpx', paddingTop: index === 0 ? 0 : '22rpx', borderTop: index === 0 ? 'none' : `1rpx solid ${COLOR.line}` }}>
                <Text style={{ display: 'block', color: COLOR.ink, fontSize: '27rpx', fontWeight: 700, lineHeight: 1.45 }}>{subject.title}</Text>
                {subject.content && (
                  <View style={{ marginTop: '12rpx', color: COLOR.gray, fontSize: '25rpx', lineHeight: 1.7 }}>
                    <MiniappRichText html={subject.content} />
                  </View>
                )}
              </View>
            ))}
          </View>

          <View className="bg-white" style={{ marginTop: '22rpx', padding: '30rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}>
            <Text style={{ display: 'block', color: COLOR.ink, fontSize: '28rpx', fontWeight: 700 }}>方案附件</Text>
            {disclosure.planAttachments.length === 0 ? (
              <Text style={{ display: 'block', marginTop: '18rpx', color: COLOR.grayLight, fontSize: '24rpx' }}>暂无已发布的方案附件</Text>
            ) : disclosure.planAttachments.map((attachment) => (
              <MaterialRow
                key={attachment.materialId}
                material={attachment}
                opening={openingMaterialId === attachment.materialId}
                onOpen={openMaterial}
              />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  )
}
