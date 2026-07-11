import { View, Text, ScrollView, Button, Input, Textarea, Picker, Image, Video } from '@tarojs/components'
import Taro, { useDidShow, usePullDownRefresh } from '@tarojs/taro'
import { useRef, useState } from 'react'
import { StatusChip, type Tone } from '@/components/common/StatusChip'
import MiniIcon from '@/components/common/MiniIcon'
import {
  formatRepairPlace,
  listRepairLocationOptions,
  listRepairDecisionRooms,
  pageRepairWorkOrders,
  repairAction,
  deleteRepairAttachment,
  uploadRepairAttachment,
  REPAIR_STATUS_LABEL,
  type RepairLocationBuildingOption,
  type RepairLocationCommunityOption,
  type RepairLocationRoomOption,
  type RepairDecisionRoom,
  type RepairStatus,
  type RepairWorkOrder
} from '@/lib/repair'
import useStore from '@/lib/store'
import { MiniappRichText } from '@/components/common/MiniappRichText'

const STATUS_TONE: Record<RepairStatus, Tone> = {
  SUBMITTED: 'neutral',
  PENDING_VERIFY: 'info',
  NEED_MANUAL_LOCATION: 'warning',
  VERIFIED: 'tech',
  ASSIGNED: 'primary',
  SURVEYING: 'info',
  SURVEY_COMPLETED: 'tech',
  QUOTE_COLLECTING: 'warning',
  QUOTE_SUBMITTED: 'tech',
  SUPPLIER_RECOMMENDED: 'primary',
  PLAN_SUBMITTED: 'warning',
  LOCAL_DECISION_PENDING: 'warning',
  LOCAL_DECISION_PASSED: 'tech',
  ASSEMBLY_DECISION_PENDING: 'warning',
  APPROVAL_DOCUMENT_PREPARING: 'warning',
  PRICE_REVIEW_PENDING: 'warning',
  GOVERNANCE_PENDING: 'warning',
  GOVERNANCE_CONFIRMED: 'tech',
  SEALED: 'success',
  CONTRACT_SIGNING: 'warning',
  CONTRACT_EFFECTIVE: 'success',
  APPROVED: 'success',
  IN_PROGRESS: 'primary',
  PENDING_ACCEPTANCE: 'tech',
  ACCEPTANCE_EXCEPTION: 'warning',
  RECTIFICATION_REQUIRED: 'danger',
  COMPLETED: 'success',
  EVALUATED: 'success',
  ARCHIVED: 'neutral',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
  SUSPENDED: 'warning',
  ESCALATED: 'danger',
  REASSIGN_REQUIRED: 'warning',
  PLAN_REVISION_REQUIRED: 'warning',
  CHANGE_REVIEW_PENDING: 'warning',
  PAYMENT_EXCEPTION: 'danger',
  HANDOVER_LOCK: 'danger',
  EMERGENCY_REPORTED: 'danger',
  EMERGENCY_MITIGATION: 'danger',
  EMERGENCY_PLAN_PENDING: 'warning',
  EMERGENCY_REPAIRING: 'danger'
}

type FieldEvidenceImage = { path: string; size: number; contentType: string }
type FieldEvidenceVideo = { path: string; size: number; contentType: string; duration: number }
type BuildingChoice = RepairLocationBuildingOption & { communityName: string }
type RoomChoice = RepairLocationRoomOption & { unitName: string }

const DECISION_CHOICES = [
  { value: 'AGREE', label: '同意' },
  { value: 'DISAGREE', label: '不同意' },
  { value: 'ABSTAIN', label: '弃权' },
  { value: 'INVALID', label: '无效' },
  { value: 'NOT_VOTED', label: '未参与' },
  { value: 'CONFLICTED', label: '待核验冲突' }
]

const RISK_LEVELS = [
  { value: 'LOW', label: '低风险' },
  { value: 'MEDIUM', label: '中风险' },
  { value: 'HIGH', label: '高风险' }
]

function fmtDate(value?: string | null): string {
  if (!value) return '-'
  return value.replace('T', ' ').slice(5, 16)
}

export default function WorkerRepairList() {
  const mediaPickerActiveRef = useRef(false)
  const mediaPickerClosedAtRef = useRef(0)
  const canRead = useStore((s) => s.hasPermission('repair:workorder:read'))
  const canField = useStore((s) => s.hasPermission('repair:workorder:field'))
  const canLocalDecision = useStore((s) => s.hasPermission('repair:workorder:local-decision'))
  const [items, setItems] = useState<RepairWorkOrder[]>([])
  const [selected, setSelected] = useState<RepairWorkOrder | null>(null)
  const [locationCommunities, setLocationCommunities] = useState<RepairLocationCommunityOption[]>([])
  const [loading, setLoading] = useState(true)
  const [acting, setActing] = useState(false)
  const [uploadProgress, setUploadProgress] = useState('')
  const [buildingIndex, setBuildingIndex] = useState<number | null>(null)
  const [roomIndex, setRoomIndex] = useState<number | null>(null)
  const [locationText, setLocationText] = useState('')
  const [fieldSupplement, setFieldSupplement] = useState('')
  const [fieldEvidenceImages, setFieldEvidenceImages] = useState<FieldEvidenceImage[]>([])
  const [fieldEvidenceVideo, setFieldEvidenceVideo] = useState<FieldEvidenceVideo | null>(null)
  const [surveySummary, setSurveySummary] = useState('')
  const [riskLevel, setRiskLevel] = useState('LOW')
  const [localScopeLabel, setLocalScopeLabel] = useState('')
  const [decisionRooms, setDecisionRooms] = useState<RepairDecisionRoom[]>([])
  const [decisionChoices, setDecisionChoices] = useState<Record<number, string>>({})
  const [localEvidenceHash, setLocalEvidenceHash] = useState('')
  const [acceptanceName, setAcceptanceName] = useState('')

  const locationBuildings = flattenBuildings(locationCommunities)
  const selectedBuilding = pick(locationBuildings, buildingIndex)
  const roomChoices = selectedBuilding ? flattenRooms(selectedBuilding) : []
  const selectedRoom = pick(roomChoices, roomIndex)

  async function reload(keepId?: number) {
    if (!canRead) {
      setLoading(false)
      return
    }
    setLoading(true)
    try {
      const [page, options] = await Promise.all([
        pageRepairWorkOrders({ page: 1, size: 50 }),
        canField ? listRepairLocationOptions() : Promise.resolve({ communities: [] })
      ])
      setItems(page.items)
      setLocationCommunities(options.communities)
      const next = page.items.find((item) => item.workOrderId === (keepId ?? selected?.workOrderId)) ?? page.items[0] ?? null
      setSelected(next)
      if (next) {
        applySelected(next, options.communities)
        await loadDecisionRooms(next)
      } else {
        setDecisionRooms([])
        setDecisionChoices({})
      }
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '工单加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  function applySelected(order: RepairWorkOrder, communities = locationCommunities) {
    const buildings = flattenBuildings(communities)
    const nextBuildingIndex = order.buildingId
      ? buildings.findIndex((item) => item.buildingId === order.buildingId)
      : -1
    const rooms = nextBuildingIndex >= 0 ? flattenRooms(buildings[nextBuildingIndex]) : []
    const nextRoomIndex = order.roomId ? rooms.findIndex((item) => item.roomId === order.roomId) : -1
    setBuildingIndex(nextBuildingIndex >= 0 ? nextBuildingIndex : null)
    setRoomIndex(nextRoomIndex >= 0 ? nextRoomIndex : null)
    setLocationText(order.locationText ?? '')
    setFieldSupplement('')
    setFieldEvidenceImages([])
    setFieldEvidenceVideo(null)
    setSurveySummary(order.surveySummary ?? '')
    setRiskLevel(order.riskLevel ?? 'LOW')
    setLocalScopeLabel('')
    setLocalEvidenceHash('')
    setAcceptanceName('')
  }

  useDidShow(() => {
    if (mediaPickerActiveRef.current || Date.now() - mediaPickerClosedAtRef.current < 1500) {
      return
    }
    reload()
  })

  usePullDownRefresh(async () => {
    await reload()
    Taro.stopPullDownRefresh()
  })

  async function select(order: RepairWorkOrder) {
    setSelected(order)
    applySelected(order)
    try {
      await loadDecisionRooms(order)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '工单数据加载失败', icon: 'none' })
    }
  }

  async function loadDecisionRooms(order: RepairWorkOrder) {
    if (order.status !== 'LOCAL_DECISION_PENDING' || !canLocalDecision) {
      setDecisionRooms([])
      setDecisionChoices({})
      return
    }
    const rooms = await listRepairDecisionRooms(order.workOrderId)
    setDecisionRooms(rooms)
    setDecisionChoices(Object.fromEntries(rooms.map((room) => [room.roomId, 'NOT_VOTED'])))
  }

  async function doAction(action: string, body: unknown, message: string) {
    if (!selected) return
    setActing(true)
    try {
      const next = await repairAction(selected.workOrderId, action, body)
      Taro.showToast({ title: message, icon: 'success' })
      await reload(next.workOrderId)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '操作失败', icon: 'none' })
    } finally {
      setActing(false)
    }
  }

  async function chooseFieldEvidenceImages() {
    const remaining = 3 - fieldEvidenceImages.length
    if (remaining <= 0) return
    mediaPickerActiveRef.current = true
    try {
      const res = await Taro.chooseImage({
        count: remaining,
        sizeType: ['compressed'],
        sourceType: ['camera', 'album']
      })
      const images = res.tempFiles.map((file) => ({
        path: file.path,
        size: file.size,
        contentType: mediaContentType(file.path, 'image/jpeg')
      }))
      setFieldEvidenceImages((current) => [...current, ...images].slice(0, 3))
    } catch {
      Taro.showToast({ title: '未选择现场证据', icon: 'none' })
    } finally {
      mediaPickerActiveRef.current = false
      mediaPickerClosedAtRef.current = Date.now()
    }
  }

  async function chooseFieldEvidenceMedia() {
    const mediaType: Array<'image' | 'video'> = []
    if (fieldEvidenceImages.length < 3) mediaType.push('image')
    if (!fieldEvidenceVideo) mediaType.push('video')
    if (mediaType.length === 0) {
      Taro.showToast({ title: '最多上传 3 张照片和 1 段视频', icon: 'none' })
      return
    }
    mediaPickerActiveRef.current = true
    try {
      const res = await Taro.chooseMedia({
        count: 4 - fieldEvidenceImages.length - (fieldEvidenceVideo ? 1 : 0),
        mediaType,
        sourceType: ['camera', 'album'],
        sizeType: ['compressed'],
        maxDuration: 15,
        camera: 'back'
      })
      const nextImages = [...fieldEvidenceImages]
      let nextVideo = fieldEvidenceVideo
      let rejectedVideo = false
      res.tempFiles.forEach((file) => {
        if (file.fileType === 'video') {
          if (file.size > 5 * 1024 * 1024 || file.duration > 15) {
            rejectedVideo = true
          } else if (!nextVideo) {
            nextVideo = {
              path: file.tempFilePath,
              size: file.size,
              contentType: mediaContentType(file.tempFilePath, 'video/mp4'),
              duration: Math.ceil(file.duration)
            }
          }
        } else if (nextImages.length < 3) {
          nextImages.push({
            path: file.tempFilePath,
            size: file.size,
            contentType: mediaContentType(file.tempFilePath, 'image/jpeg')
          })
        }
      })
      setFieldEvidenceImages(nextImages)
      setFieldEvidenceVideo(nextVideo)
      if (rejectedVideo) {
        Taro.showToast({ title: '视频需在 15 秒、5MB 以内', icon: 'none' })
      }
    } catch {
      Taro.showToast({ title: '未选择现场记录', icon: 'none' })
    } finally {
      mediaPickerActiveRef.current = false
      mediaPickerClosedAtRef.current = Date.now()
    }
  }

  async function submitFieldSupplement() {
    if (!selected) return
    if (!selectedBuilding) {
      Taro.showToast({ title: '请选择楼栋', icon: 'none' })
      return
    }
    if (selected.spaceScope === 'PRIVATE' && roomChoices.length > 0 && !selectedRoom) {
      Taro.showToast({ title: '请选择房号', icon: 'none' })
      return
    }
    if (!fieldSupplement.trim()) {
      Taro.showToast({ title: '请填写现场补充说明', icon: 'none' })
      return
    }
    await submitAttachmentAction(
      'correct-location', 'LOCATION_IMAGE', false, {
        buildingId: selectedBuilding.buildingId,
        roomId: selectedRoom?.roomId,
        locationText: locationText.trim(),
        reason: '物业现场补充信息',
        fieldSupplement: fieldSupplement.trim()
      },
      '现场信息已补充'
    )
  }

  async function submitSurvey() {
    if (!surveySummary.trim()) {
      Taro.showToast({ title: '请填写勘验结论与维修建议', icon: 'none' })
      return
    }
    if (fieldEvidenceImages.length === 0) {
      Taro.showToast({ title: '现场勘验至少上传 1 张照片', icon: 'none' })
      return
    }
    await submitAttachmentAction(
      'submit-survey', 'SURVEY_IMAGE', true,
      {
        surveySummary: surveySummary.trim(),
        riskLevel,
        remark: '小程序提交现场勘验记录'
      },
      '勘验记录已提交'
    )
  }

  async function submitAttachmentAction(
    action: string,
    imageKind: 'LOCATION_IMAGE' | 'SURVEY_IMAGE',
    includeVideo: boolean,
    body: Record<string, unknown>,
    message: string
  ) {
    if (!selected) return
    const uploadedIds: number[] = []
    setActing(true)
    try {
      const imageAttachmentIds: number[] = []
      for (let index = 0; index < fieldEvidenceImages.length; index += 1) {
        const image = fieldEvidenceImages[index]
        setUploadProgress(`正在上传照片 ${index + 1}/${fieldEvidenceImages.length}`)
        const attachment = await uploadRepairAttachment(selected.workOrderId, {
          attachmentKind: imageKind,
          filePath: image.path,
          contentType: image.contentType
        })
        imageAttachmentIds.push(attachment.attachmentId)
        uploadedIds.push(attachment.attachmentId)
      }

      let evidenceVideoAttachmentId: number | undefined
      if (includeVideo && fieldEvidenceVideo) {
        setUploadProgress('正在上传现场视频')
        const attachment = await uploadRepairAttachment(selected.workOrderId, {
          attachmentKind: 'SURVEY_VIDEO',
          filePath: fieldEvidenceVideo.path,
          contentType: fieldEvidenceVideo.contentType
        })
        evidenceVideoAttachmentId = attachment.attachmentId
        uploadedIds.push(attachment.attachmentId)
      }

      setUploadProgress('正在提交现场记录')
      const next = await repairAction(selected.workOrderId, action, {
        ...body,
        evidenceImageAttachmentIds: imageAttachmentIds,
        evidenceVideoAttachmentId
      })
      uploadedIds.length = 0
      Taro.showToast({ title: message, icon: 'success' })
      await reload(next.workOrderId)
    } catch (error) {
      await Promise.all(uploadedIds.map((attachmentId) =>
        deleteRepairAttachment(selected.workOrderId, attachmentId).catch(() => undefined)
      ))
      Taro.showToast({ title: error instanceof Error ? error.message : '附件上传失败', icon: 'none' })
    } finally {
      setUploadProgress('')
      setActing(false)
    }
  }

  if (!canRead) {
    return (
      <View className="min-h-screen bg-neutral-50" style={{ padding: '48rpx 32rpx' }}>
        <Text style={{ color: '#5A6677' }}>当前身份没有维修工单查看权限</Text>
      </View>
    )
  }

  return (
    <ScrollView scrollY className="min-h-screen" style={{ backgroundColor: '#F4F5F7' }}>
      <View style={{ padding: '24rpx 24rpx 180rpx' }}>
        <View className="flex items-center justify-between" style={{ marginBottom: '24rpx' }}>
          <View>
            <Text style={{ display: 'block', fontSize: '34rpx', fontWeight: 700, color: '#111827' }}>
              维修工单
            </Text>
            <Text style={{ display: 'block', fontSize: '23rpx', color: '#6B7280', marginTop: '4rpx' }}>
              待我处理与责任范围内共 {items.length} 单
            </Text>
          </View>
          <Button size="mini" onClick={() => reload()} loading={loading} style={{ margin: 0, borderRadius: '8rpx', color: '#1B4F9C' }}>
            刷新
          </Button>
        </View>

        {selected && (
          <View className="bg-white" style={{ padding: '24rpx', borderRadius: '16rpx', marginBottom: '28rpx', border: '1rpx solid #E5E9EF' }}>
            <Text style={{ display: 'block', fontSize: '21rpx', color: '#7A8493', marginBottom: '12rpx', fontWeight: 600 }}>
              当前工单
            </Text>
            <View className="flex items-start justify-between" style={{ gap: '18rpx' }}>
              <View className="flex-1">
                <Text style={{ display: 'block', fontSize: '29rpx', lineHeight: 1.4, fontWeight: 700, color: '#111827' }}>
                  {selected.title}
                </Text>
                <Text style={{ display: 'block', fontSize: '22rpx', color: '#9A9AA5', marginTop: '6rpx' }}>
                  {selected.orderNo} · {formatRepairPlace(selected)}
                </Text>
              </View>
              <StatusChip tone={STATUS_TONE[selected.status]}>{REPAIR_STATUS_LABEL[selected.status]}</StatusChip>
            </View>
            <View style={{ color: '#717182', fontSize: '24rpx', lineHeight: 1.6, marginTop: '16rpx' }}>
              <MiniappRichText html={selected.description} emptyText="未填写详细描述" />
            </View>

            {canField && (
              <View style={{ marginTop: '24rpx', paddingTop: '24rpx', borderTop: '1rpx solid #E8EBF0' }}>
                {selected.status === 'NEED_MANUAL_LOCATION' && (
                  <View style={{ padding: '24rpx', borderRadius: '22rpx', backgroundColor: '#F8FAFD' }}>
                    <View className="flex items-center" style={{ gap: '12rpx', marginBottom: '14rpx' }}>
                      <MiniIcon name="building" size={30} color="#1B4F9C" />
                      <Text style={{ fontSize: '28rpx', fontWeight: 700, color: '#1A2230' }}>
                        物业现场补充信息
                      </Text>
                    </View>
                    <Picker
                      mode="selector"
                      range={locationBuildings.map(formatBuildingChoice)}
                      value={buildingIndex ?? 0}
                      disabled={locationBuildings.length === 0}
                      onChange={(e) => {
                        setBuildingIndex(Number(e.detail.value))
                        setRoomIndex(null)
                      }}
                    >
                      <SelectorRow
                        label="楼栋"
                        value={selectedBuilding ? formatBuildingChoice(selectedBuilding) : '请选择楼栋'}
                        active={!!selectedBuilding}
                      />
                    </Picker>
                    <Picker
                      mode="selector"
                      range={roomChoices.map(formatRoomChoice)}
                      value={roomIndex ?? 0}
                      disabled={!selectedBuilding || roomChoices.length === 0}
                      onChange={(e) => setRoomIndex(Number(e.detail.value))}
                    >
                      <SelectorRow
                        label="房号"
                        value={selectedRoom ? formatRoomChoice(selectedRoom) : '请选择房号（可选）'}
                        active={!!selectedRoom}
                      />
                    </Picker>
                    <Input
                      value={locationText}
                      placeholder="现场位置"
                      onInput={(e) => setLocationText(e.detail.value)}
                      style={{ padding: '18rpx 0', borderBottom: '1rpx solid #ECEEF2' }}
                    />
                    <Textarea
                      value={fieldSupplement}
                      placeholder="现场情况、纠偏原因、处理建议"
                      onInput={(e) => setFieldSupplement(e.detail.value)}
                      style={{
                        width: '100%',
                        minHeight: '140rpx',
                        fontSize: '26rpx',
                        marginTop: '20rpx',
                        padding: '18rpx',
                        borderRadius: '16rpx',
                        backgroundColor: '#FFFFFF'
                      }}
                    />
                    <View className="flex" style={{ gap: '16rpx', marginTop: '18rpx', flexWrap: 'wrap' }}>
                      {fieldEvidenceImages.map((image, index) => (
                        <View key={image.path} style={{ position: 'relative' }}>
                          <Image
                            src={image.path}
                            mode="aspectFill"
                            style={{
                              width: '144rpx',
                              height: '144rpx',
                              borderRadius: '16rpx',
                              backgroundColor: '#EAF1FB'
                            }}
                          />
                          <View
                            onClick={() => setFieldEvidenceImages((current) => current.filter((_, i) => i !== index))}
                            className="flex items-center justify-center"
                            style={{
                              position: 'absolute',
                              right: '-10rpx',
                              top: '-10rpx',
                              width: '40rpx',
                              height: '40rpx',
                              borderRadius: '999rpx',
                              backgroundColor: '#1A2230'
                            }}
                          >
                            <MiniIcon name="close" size={20} color="#FFFFFF" stroke={4} />
                          </View>
                        </View>
                      ))}
                      {fieldEvidenceImages.length < 3 && (
                        <View
                          onClick={chooseFieldEvidenceImages}
                          className="flex flex-col items-center justify-center"
                          style={{
                            width: '144rpx',
                            height: '144rpx',
                            borderRadius: '16rpx',
                            border: '2rpx dashed #B8C7DC',
                            backgroundColor: '#FFFFFF'
                          }}
                        >
                          <MiniIcon name="camera" size={40} color="#1B4F9C" />
                          <Text style={{ fontSize: '22rpx', color: '#1B4F9C', marginTop: '10rpx' }}>上传</Text>
                        </View>
                      )}
                    </View>
                    <Button
                      loading={acting}
                      onClick={submitFieldSupplement}
                      style={{ marginTop: '20rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                    >
                      {uploadProgress || '保存现场补充'}
                    </Button>
                  </View>
                )}

                {['SUBMITTED', 'PENDING_VERIFY'].includes(selected.status) && (
                  <Button
                    loading={acting}
                    onClick={() => doAction('verify-location', { remark: '小程序现场核验通过' }, '已核验')}
                    style={{ backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                  >
                    现场核验通过
                  </Button>
                )}

                {selected.status === 'ASSIGNED' && (
                  <Button
                    loading={acting}
                    onClick={() => doAction('start-survey', { remark: '开始现场勘验' }, '已开始勘验')}
                    style={{ backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                  >
                    开始勘验
                  </Button>
                )}

                {selected.status === 'SURVEYING' && (
                  <View>
                    <View className="flex items-start justify-between" style={{ gap: '20rpx' }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ display: 'block', fontSize: '30rpx', fontWeight: 700, color: '#1A2230' }}>
                          现场勘验
                        </Text>
                        <Text style={{ display: 'block', fontSize: '23rpx', color: '#6B7686', marginTop: '6rpx', lineHeight: 1.5 }}>
                          记录问题、风险和影像证据，不在此环节填报预算
                        </Text>
                      </View>
                      <View style={{ padding: '7rpx 12rpx', borderRadius: '8rpx', backgroundColor: '#EAF2FF' }}>
                        <Text style={{ fontSize: '21rpx', color: '#1B4F9C', fontWeight: 600 }}>现场任务</Text>
                      </View>
                    </View>

                    <Text style={{ display: 'block', fontSize: '24rpx', color: '#435063', marginTop: '26rpx', fontWeight: 600 }}>
                      勘验结论与维修建议 <Text style={{ color: '#C63D32' }}>*</Text>
                    </Text>
                    <Textarea
                      value={surveySummary}
                      placeholder="故障现状、原因判断、影响范围、维修建议"
                      onInput={(e) => setSurveySummary(e.detail.value)}
                      maxlength={2000}
                      style={{
                        boxSizing: 'border-box',
                        width: '100%',
                        minHeight: '180rpx',
                        fontSize: '26rpx',
                        lineHeight: 1.55,
                        marginTop: '12rpx',
                        padding: '20rpx',
                        borderRadius: '12rpx',
                        backgroundColor: '#F5F7FA'
                      }}
                    />
                    <Text style={{ display: 'block', fontSize: '24rpx', color: '#435063', marginTop: '24rpx', fontWeight: 600 }}>
                      风险等级
                    </Text>
                    <Picker
                      mode="selector"
                      range={RISK_LEVELS.map((item) => item.label)}
                      value={Math.max(0, RISK_LEVELS.findIndex((item) => item.value === riskLevel))}
                      onChange={(e) => setRiskLevel(RISK_LEVELS[Number(e.detail.value)]?.value ?? 'LOW')}
                    >
                      <SelectorRow
                        label="现场风险"
                        value={RISK_LEVELS.find((item) => item.value === riskLevel)?.label ?? '低风险'}
                        active
                      />
                    </Picker>

                    <Text style={{ display: 'block', fontSize: '24rpx', color: '#435063', marginTop: '24rpx', fontWeight: 600 }}>
                      现场记录 <Text style={{ color: '#C63D32' }}>*</Text>
                    </Text>
                    <Text style={{ display: 'block', fontSize: '22rpx', color: '#8993A2', marginTop: '6rpx' }}>
                      至少上传 1 张照片；需要时可附 15 秒内短视频
                    </Text>
                    <View className="flex" style={{ gap: '14rpx', marginTop: '16rpx', flexWrap: 'wrap' }}>
                      {fieldEvidenceImages.map((image, index) => (
                        <View key={image.path} style={{ position: 'relative' }}>
                          <Image
                            src={image.path}
                            mode="aspectFill"
                            style={{ width: '136rpx', height: '136rpx', borderRadius: '12rpx', backgroundColor: '#EAF1FB' }}
                          />
                          <View
                            onClick={() => setFieldEvidenceImages((current) => current.filter((_, i) => i !== index))}
                            className="flex items-center justify-center"
                            style={{
                              position: 'absolute',
                              right: '-10rpx',
                              top: '-10rpx',
                              width: '40rpx',
                              height: '40rpx',
                              borderRadius: '999rpx',
                              backgroundColor: '#1A2230'
                            }}
                          >
                            <MiniIcon name="close" size={20} color="#FFFFFF" stroke={4} />
                          </View>
                        </View>
                      ))}
                      {fieldEvidenceVideo && (
                        <View style={{ position: 'relative', width: '136rpx', height: '136rpx' }}>
                          <Video
                            src={fieldEvidenceVideo.path}
                            controls={false}
                            showCenterPlayBtn={false}
                            style={{ width: '136rpx', height: '136rpx', borderRadius: '12rpx', backgroundColor: '#17202D' }}
                          />
                          <View
                            className="flex items-center justify-center"
                            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '40rpx', backgroundColor: 'rgba(17,24,39,0.72)', borderRadius: '0 0 12rpx 12rpx' }}
                          >
                            <Text style={{ fontSize: '20rpx', color: '#FFFFFF' }}>视频 {fieldEvidenceVideo.duration}s</Text>
                          </View>
                          <View
                            onClick={() => setFieldEvidenceVideo(null)}
                            className="flex items-center justify-center"
                            style={{ position: 'absolute', right: '-10rpx', top: '-10rpx', width: '40rpx', height: '40rpx', borderRadius: '999rpx', backgroundColor: '#1A2230' }}
                          >
                            <MiniIcon name="close" size={20} color="#FFFFFF" stroke={4} />
                          </View>
                        </View>
                      )}
                      {(fieldEvidenceImages.length < 3 || !fieldEvidenceVideo) && (
                        <View
                          onClick={chooseFieldEvidenceMedia}
                          className="flex flex-col items-center justify-center"
                          style={{ width: '136rpx', height: '136rpx', borderRadius: '12rpx', border: '2rpx dashed #B8C7DC', backgroundColor: '#F8FAFC' }}
                        >
                          <MiniIcon name="camera" size={36} color="#1B4F9C" />
                          <Text style={{ fontSize: '21rpx', color: '#1B4F9C', marginTop: '8rpx' }}>
                            上传附件
                          </Text>
                        </View>
                      )}
                    </View>
                    <Button
                      loading={acting}
                      disabled={!surveySummary.trim() || fieldEvidenceImages.length === 0}
                      onClick={submitSurvey}
                      style={{ marginTop: '28rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '12rpx', fontWeight: 600 }}
                    >
                      {uploadProgress || '提交勘验记录'}
                    </Button>
                  </View>
                )}

                {selected.status === 'SURVEY_COMPLETED' && (
                  <View style={{ padding: '22rpx', borderRadius: '12rpx', backgroundColor: '#F2F7F4', borderLeft: '6rpx solid #2C8A5A' }}>
                    <View className="flex items-center" style={{ gap: '12rpx' }}>
                      <MiniIcon name="check" size={30} color="#237249" />
                      <Text style={{ fontSize: '27rpx', fontWeight: 700, color: '#1E593B' }}>勘验记录已提交</Text>
                    </View>
                    <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '23rpx', lineHeight: 1.55, color: '#4D6759' }}>
                      维修范围、资金来源和预算由物业经理在管理后台确认，现场人员无需重复填报。
                    </Text>
                  </View>
                )}

                {canLocalDecision && selected.status === 'SUPPLIER_RECOMMENDED' && (
                  <View style={{ padding: '24rpx', borderRadius: '22rpx', backgroundColor: '#F8FAFD' }}>
                    <Text style={{ display: 'block', fontSize: '28rpx', fontWeight: 700, color: '#1A2230' }}>
                      发起楼栋微信接龙
                    </Text>
                    <Input
                      value={localScopeLabel}
                      placeholder="接龙范围，如 1号楼公共立管维修"
                      onInput={(e) => setLocalScopeLabel(e.detail.value)}
                      style={{ padding: '18rpx 0', borderBottom: '1rpx solid #ECEEF2' }}
                    />
                    <Button
                      loading={acting}
                      onClick={() => doAction('start-local-decision', {
                        scopeType: 'BUILDING',
                        scopeLabel: localScopeLabel,
                        remark: '楼组长发起微信接龙正式表决'
                      }, '接龙已发起')}
                      style={{ marginTop: '18rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                    >
                      发起接龙
                    </Button>
                  </View>
                )}

                {canLocalDecision && selected.status === 'LOCAL_DECISION_PENDING' && (
                  <View style={{ padding: '24rpx', borderRadius: '22rpx', backgroundColor: '#F8FAFD' }}>
                    <Text style={{ display: 'block', fontSize: '28rpx', fontWeight: 700, color: '#1A2230' }}>
                      核验接龙结果
                    </Text>
                    <View style={{ marginTop: '14rpx', maxHeight: '640rpx', overflowY: 'auto' }}>
                      {decisionRooms.map((room) => {
                        const choice = decisionChoices[room.roomId] ?? 'NOT_VOTED'
                        const choiceIndex = Math.max(0, DECISION_CHOICES.findIndex((item) => item.value === choice))
                        return (
                          <Picker
                            key={room.roomId}
                            mode="selector"
                            range={DECISION_CHOICES.map((item) => item.label)}
                            value={choiceIndex}
                            onChange={(event) => {
                              const next = DECISION_CHOICES[Number(event.detail.value)]?.value ?? 'NOT_VOTED'
                              setDecisionChoices((current) => ({ ...current, [room.roomId]: next }))
                            }}
                          >
                            <SelectorRow
                              label={`房屋 ${room.roomId} · ${room.buildArea}㎡`}
                              value={DECISION_CHOICES[choiceIndex].label}
                              active={choice !== 'NOT_VOTED'}
                            />
                          </Picker>
                        )
                      })}
                    </View>
                    <Input value={localEvidenceHash} placeholder="微信接龙截图文件标识" onInput={(e) => setLocalEvidenceHash(e.detail.value)} style={{ marginTop: '12rpx' }} />
                    <Button
                      loading={acting}
                      disabled={decisionRooms.length === 0 || !localEvidenceHash || Object.values(decisionChoices).includes('CONFLICTED')}
                      onClick={() => doAction('complete-local-decision', {
                        entries: decisionRooms.map((room) => ({
                          roomId: room.roomId,
                          choice: decisionChoices[room.roomId] ?? 'NOT_VOTED'
                        })),
                        evidenceAttachmentHash: localEvidenceHash,
                        remark: '楼组长核验微信接龙结果'
                      }, '接龙结果已提交')}
                      style={{ marginTop: '18rpx', backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                    >
                      提交接龙结果
                    </Button>
                  </View>
                )}

                {['APPROVED', 'CONTRACT_EFFECTIVE'].includes(selected.status) && (
                  <Button
                    loading={acting}
                    onClick={() => doAction('start-work', { remark: '小程序确认开工' }, '已开工')}
                    style={{ backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                  >
                    确认开工
                  </Button>
                )}

                {['IN_PROGRESS', 'RECTIFICATION_REQUIRED'].includes(selected.status) && (
                  <Button
                    loading={acting}
                    onClick={() => doAction('submit-acceptance', { remark: '小程序提交验收' }, '已提交验收')}
                    style={{ backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                  >
                    提交验收
                  </Button>
                )}

                {canLocalDecision && ['PENDING_ACCEPTANCE', 'ACCEPTANCE_EXCEPTION'].includes(selected.status) && (
                  <View style={{ padding: '24rpx', borderRadius: '22rpx', backgroundColor: '#F8FAFD' }}>
                    <Text style={{ display: 'block', fontSize: '28rpx', fontWeight: 700, color: '#1A2230' }}>
                      楼组长验收
                    </Text>
                    <Input
                      value={acceptanceName}
                      placeholder="楼组长姓名"
                      onInput={(e) => setAcceptanceName(e.detail.value)}
                      style={{ padding: '18rpx 0', borderBottom: '1rpx solid #ECEEF2' }}
                    />
                    <View className="flex" style={{ gap: '14rpx', marginTop: '18rpx' }}>
                      <Button
                        loading={acting}
                        disabled={!acceptanceName}
                        onClick={() => doAction('acceptance-records', {
                          participantType: 'OWNER_REPRESENTATIVE',
                          participantName: acceptanceName,
                          conclusion: 'PASSED',
                          remark: '楼组长现场验收通过'
                        }, '楼组长验收已记录')}
                        style={{ flex: 1, backgroundColor: '#1B4F9C', color: '#FFFFFF', borderRadius: '16rpx' }}
                      >
                        验收通过
                      </Button>
                      <Button
                        loading={acting}
                        onClick={() => doAction('accept-completed', { remark: '汇总受影响业主与楼组长验收结论' }, '验收已定案')}
                        style={{ flex: 1, borderRadius: '16rpx' }}
                      >
                        完成定案
                      </Button>
                    </View>
                  </View>
                )}
              </View>
            )}

          </View>
        )}

        {loading ? (
          <Text style={{ display: 'block', textAlign: 'center', color: '#9A9AA5', padding: '48rpx 0' }}>
            加载中…
          </Text>
        ) : items.length === 0 ? (
          <View className="bg-white" style={{ padding: '52rpx 0', borderRadius: '16rpx', textAlign: 'center' }}>
            <Text style={{ color: '#9A9AA5' }}>当前责任范围暂无维修工单</Text>
          </View>
        ) : (
          <View>
            {items.some((order) => order.workOrderId !== selected?.workOrderId) && (
              <Text style={{ display: 'block', fontSize: '25rpx', fontWeight: 700, color: '#344054', marginBottom: '14rpx' }}>
                其他工单
              </Text>
            )}
            <View className="flex flex-col" style={{ gap: '14rpx' }}>
            {items.filter((order) => order.workOrderId !== selected?.workOrderId).map((order) => (
              <View
                key={order.workOrderId}
                onClick={() => select(order)}
                className="bg-white"
                style={{
                  padding: '22rpx',
                  borderRadius: '16rpx',
                  border: '1rpx solid #E5E9EF'
                }}
              >
                <View className="flex items-center justify-between" style={{ gap: '16rpx' }}>
                  <Text style={{ flex: 1, color: '#0B0B0F', fontSize: '28rpx', fontWeight: 700 }}>
                    {order.title}
                  </Text>
                  <StatusChip tone={STATUS_TONE[order.status]}>{REPAIR_STATUS_LABEL[order.status]}</StatusChip>
                </View>
                <Text style={{ display: 'block', color: '#717182', fontSize: '23rpx', marginTop: '10rpx' }}>
                  {formatRepairPlace(order)} · {fmtDate(order.updateTime)}
                </Text>
              </View>
            ))}
            </View>
          </View>
        )}
      </View>
    </ScrollView>
  )
}

function flattenBuildings(communities: RepairLocationCommunityOption[]): BuildingChoice[] {
  return communities.flatMap((community) =>
    community.buildings.map((building) => ({
      ...building,
      communityName: community.communityName
    }))
  )
}

function flattenRooms(building: RepairLocationBuildingOption): RoomChoice[] {
  return building.units.flatMap((unit) =>
    unit.rooms.map((room) => ({
      ...room,
      unitName: unit.unitName
    }))
  )
}

function formatBuildingChoice(building: BuildingChoice): string {
  return `${building.communityName} · ${building.buildingName}`
}

function formatRoomChoice(room: RoomChoice): string {
  return `${room.unitName} ${room.roomName}`
}

function SelectorRow({ label, value, active }: { label: string; value: string; active: boolean }) {
  return (
    <View
      className="flex items-center justify-between"
      style={{
        height: '86rpx',
        borderBottom: '1rpx solid #ECEEF2'
      }}
    >
      <Text style={{ fontSize: '25rpx', color: '#5A6677' }}>{label}</Text>
      <View className="flex items-center" style={{ gap: '8rpx', maxWidth: '72%' }}>
        <Text
          style={{
            fontSize: '26rpx',
            color: active ? '#1A2230' : '#A3ACBA',
            fontWeight: active ? 600 : 400,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          {value}
        </Text>
        <MiniIcon name="chevron-right" size={22} color="#8A93A2" stroke={3} />
      </View>
    </View>
  )
}

function pick<T>(items: T[], index: number | null): T | null {
  if (index == null) return null
  return items[index] ?? null
}

function mediaContentType(path: string, fallback: string): string {
  const normalized = path.toLowerCase().split('?')[0]
  if (normalized.endsWith('.png')) return 'image/png'
  if (normalized.endsWith('.webp')) return 'image/webp'
  if (normalized.endsWith('.heic')) return 'image/heic'
  if (normalized.endsWith('.heif')) return 'image/heif'
  if (normalized.endsWith('.mov')) return 'video/quicktime'
  if (normalized.endsWith('.mp4')) return 'video/mp4'
  return fallback
}
