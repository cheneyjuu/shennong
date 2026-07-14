/**
 * 关联业务：业主依据已认证姓名和手机号定位产权基础名册房屋，并在不一致时提交人工核验材料。
 */
import { View, Text, ScrollView, Button, Picker, Switch, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import type { ReactNode } from 'react'
import { useEffect, useMemo, useState } from 'react'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'
import { loadSession } from '@/lib/auth'
import {
  listPropertyBindingClaims,
  listPropertyBindingOptions,
  submitPropertyBindingClaim,
  type BuildingOption,
  type CommunityOption,
  type PropertyBindingClaim,
  type RoomOption,
  type UnitOption
} from '@/lib/owner-properties'

type ProofImage = { path: string; base64: string }
type MatchedRoomSelection = {
  communityIndex: number
  buildingIndex: number
  unitIndex: number
  roomIndex: number
}

const PROOF_TYPES = [
  { value: 'PROPERTY_CERT', label: '不动产权证书 / 房产证' },
  { value: 'SALE_CONTRACT', label: '商品房买卖合同' },
  { value: 'TAX_OR_UTILITY_INVOICE', label: '契税发票或近三个月物业 / 水电费票据' }
]

const CLAIM_STATUS_LABEL: Record<PropertyBindingClaim['claimStatus'], string> = {
  AUTO_APPROVED: '自动通过',
  PENDING_VERIFY: '待人工审核',
  APPROVED: '已通过',
  REJECTED: '已驳回'
}

const CLAIM_STATUS_COLOR: Record<PropertyBindingClaim['claimStatus'], string> = {
  AUTO_APPROVED: '#2E9E5B',
  PENDING_VERIFY: '#E08A1E',
  APPROVED: '#2E9E5B',
  REJECTED: '#D14343'
}

export default function PropertyBindPage() {
  const [loading, setLoading] = useState(true)
  const [communities, setCommunities] = useState<CommunityOption[]>([])
  const [claims, setClaims] = useState<PropertyBindingClaim[]>([])
  const [communityIndex, setCommunityIndex] = useState<number | null>(null)
  const [buildingIndex, setBuildingIndex] = useState<number | null>(null)
  const [unitIndex, setUnitIndex] = useState<number | null>(null)
  const [roomIndex, setRoomIndex] = useState<number | null>(null)
  const [jointOwnership, setJointOwnership] = useState(false)
  const [votingDelegate, setVotingDelegate] = useState(true)
  const [evidenceMode, setEvidenceMode] = useState(false)
  const [proofTypeIndex, setProofTypeIndex] = useState(0)
  const [proofImages, setProofImages] = useState<ProofImage[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')

  const authLevel = loadSession()?.user.auth_level ?? 0
  const community = pick(communities, communityIndex)
  const building = pick(community?.buildings ?? [], buildingIndex)
  const unit = pick(building?.units ?? [], unitIndex)
  const room = pick(unit?.rooms ?? [], roomIndex)

  const canSubmit = useMemo(() => {
    if (!room || submitting || authLevel < 2) return false
    if (jointOwnership && !votingDelegate) return false
    if (!evidenceMode) return true
    return proofImages.length > 0 && PROOF_TYPES[proofTypeIndex] != null
  }, [authLevel, evidenceMode, jointOwnership, proofImages.length, proofTypeIndex, room, submitting, votingDelegate])

  useEffect(() => {
    refresh()
  }, [])

  async function refresh() {
    setLoading(true)
    try {
      const [optionResult, claimResult] = await Promise.all([
        listPropertyBindingOptions(),
        listPropertyBindingClaims()
      ])
      setCommunities(optionResult.communities)
      const matchedRoom = findIdentityMatchedRoom(optionResult.communities)
      if (matchedRoom) {
        setCommunityIndex(matchedRoom.communityIndex)
        setBuildingIndex(matchedRoom.buildingIndex)
        setUnitIndex(matchedRoom.unitIndex)
        setRoomIndex(matchedRoom.roomIndex)
      }
      setClaims(claimResult)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  function selectCommunity(index: number) {
    setCommunityIndex(index)
    setBuildingIndex(null)
    setUnitIndex(null)
    setRoomIndex(null)
    setMessage('')
  }

  function selectBuilding(index: number) {
    setBuildingIndex(index)
    setUnitIndex(null)
    setRoomIndex(null)
    setMessage('')
  }

  function selectUnit(index: number) {
    setUnitIndex(index)
    setRoomIndex(null)
    setMessage('')
  }

  async function chooseProofImages() {
    const remaining = 3 - proofImages.length
    if (remaining <= 0) return
    try {
      const res = await Taro.chooseImage({
        count: remaining,
        sizeType: ['compressed'],
        sourceType: ['camera', 'album']
      })
      const fs = Taro.getFileSystemManager()
      const images = res.tempFilePaths.map((path) => ({
        path,
        base64: fs.readFileSync(path, 'base64') as string
      }))
      setProofImages((current) => [...current, ...images].slice(0, 3))
    } catch {
      Taro.showToast({ title: '未选择证明材料', icon: 'none' })
    }
  }

  async function submit() {
    if (!room || !canSubmit) return
    setSubmitting(true)
    setMessage('')
    try {
      const result = await submitPropertyBindingClaim({
        rosterId: room.rosterId,
        jointOwnership,
        votingDelegate,
        proofType: evidenceMode ? PROOF_TYPES[proofTypeIndex].value : undefined,
        proofImagesBase64: evidenceMode ? proofImages.map((item) => item.base64) : undefined
      })
      setMessage(result.message)
      if (result.status === 'BOUND') {
        Taro.showToast({ title: '绑定成功', icon: 'success' })
        setTimeout(() => Taro.redirectTo({ url: '/pages/owner/my-properties/index' }), 700)
      } else if (result.status === 'NEED_EVIDENCE') {
        setEvidenceMode(true)
      } else {
        Taro.showToast({ title: '已提交审核', icon: 'success' })
        await refresh()
      }
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '提交失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="绑定房产" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(64rpx + env(safe-area-inset-bottom))' }}>
          {authLevel < 2 && (
            <Notice
              tone="warning"
              title="请先完成实名认证"
              text="房产绑定会使用实名认证姓名和当前登录手机号与物业基础名册自动对账。"
              action="去认证"
              onAction={() => Taro.navigateTo({ url: '/pages/auth/auth-l2/index' })}
            />
          )}

          {message && (
            <Notice
              tone={evidenceMode ? 'warning' : 'success'}
              title={evidenceMode ? '登记信息未自动匹配' : '处理结果'}
              text={message}
            />
          )}

          <Section title="选择房产" icon="home">
            <Picker
              mode="selector"
              range={communities.map((item) => item.communityName)}
              value={communityIndex ?? 0}
              disabled={loading || communities.length === 0}
              onChange={(e) => selectCommunity(Number(e.detail.value))}
            >
              <SelectorRow label="小区" value={community?.communityName ?? '请选择小区'} active={!!community} />
            </Picker>
            <Picker
              mode="selector"
              range={(community?.buildings ?? []).map((item) => item.buildingName)}
              value={buildingIndex ?? 0}
              disabled={!community}
              onChange={(e) => selectBuilding(Number(e.detail.value))}
            >
              <SelectorRow label="楼栋" value={building?.buildingName ?? '请选择楼栋'} active={!!building} />
            </Picker>
            <Picker
              mode="selector"
              range={(building?.units ?? []).map((item) => item.unitName)}
              value={unitIndex ?? 0}
              disabled={!building}
              onChange={(e) => selectUnit(Number(e.detail.value))}
            >
              <SelectorRow label="单元" value={unit?.unitName ?? '请选择单元'} active={!!unit} />
            </Picker>
            <Picker
              mode="selector"
              range={(unit?.rooms ?? []).map((item) => item.roomName)}
              value={roomIndex ?? 0}
              disabled={!unit}
              onChange={(e) => {
                setRoomIndex(Number(e.detail.value))
                setMessage('')
              }}
            >
              <SelectorRow label="房号" value={room?.roomName ?? '请选择房号'} active={!!room} />
            </Picker>
            {room && (
              <Text style={{ display: 'block', fontSize: '22rpx', color: '#8A93A2', marginTop: '14rpx' }}>
                名册面积：{room.buildArea} ㎡
              </Text>
            )}
            {room?.identityMatched && (
              <Text style={{ display: 'block', fontSize: '22rpx', color: '#2E9E5B', marginTop: '10rpx' }}>
                该房屋的名册登记与当前账号已认证的姓名和手机号一致，可自动完成绑定。
              </Text>
            )}
          </Section>

          <Section title="表决权代表确认" icon="shield">
            <SwitchRow
              label="该房屋为多人共有"
              desc="如存在共有人，需确认本次绑定人是否为唯一表决权代表。"
              checked={jointOwnership}
              onChange={(value) => {
                setJointOwnership(value)
                if (!value) setVotingDelegate(true)
              }}
            />
            {jointOwnership && (
              <SwitchRow
                label="确认本人为唯一表决权代表"
                desc="同一套房屋只能保留一名表决权代表，后续投票以该代表为准。"
                checked={votingDelegate}
                onChange={setVotingDelegate}
              />
            )}
          </Section>

          {evidenceMode && (
            <Section title="补充物权证明" icon="file">
              <Picker
                mode="selector"
                range={PROOF_TYPES.map((item) => item.label)}
                value={proofTypeIndex}
                onChange={(e) => setProofTypeIndex(Number(e.detail.value))}
              >
                <SelectorRow label="证明类型" value={PROOF_TYPES[proofTypeIndex].label} active />
              </Picker>
              <View style={{ marginTop: '22rpx' }}>
                <Text style={{ display: 'block', fontSize: '24rpx', color: '#5A6677', lineHeight: 1.6 }}>
                  上传姓名与房号清晰可见的材料照片，最多 3 张；资产价格等敏感信息可遮挡。
                </Text>
                <View className="flex" style={{ gap: '16rpx', marginTop: '18rpx', flexWrap: 'wrap' }}>
                  {proofImages.map((image, index) => (
                    <View key={image.path} style={{ position: 'relative' }}>
                      <Image
                        src={image.path}
                        mode="aspectFill"
                        style={{ width: '152rpx', height: '152rpx', borderRadius: '16rpx', backgroundColor: '#EAF1FB' }}
                      />
                      <View
                        onClick={() => setProofImages((current) => current.filter((_, i) => i !== index))}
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
                  {proofImages.length < 3 && (
                    <View
                      onClick={chooseProofImages}
                      className="flex flex-col items-center justify-center"
                      style={{
                        width: '152rpx',
                        height: '152rpx',
                        borderRadius: '16rpx',
                        border: '2rpx dashed #B8C7DC',
                        backgroundColor: '#F8FAFD'
                      }}
                    >
                      <MiniIcon name="camera" size={42} color="#1B4F9C" />
                      <Text style={{ fontSize: '22rpx', color: '#1B4F9C', marginTop: '10rpx' }}>上传</Text>
                    </View>
                  )}
                </View>
              </View>
            </Section>
          )}

          <Button
            disabled={!canSubmit}
            onClick={submit}
            style={{
              marginTop: '32rpx',
              height: '96rpx',
              lineHeight: '96rpx',
              borderRadius: '16rpx',
              backgroundColor: canSubmit ? '#1B4F9C' : '#B8C7DC',
              color: '#FFFFFF',
              fontSize: '30rpx',
              fontWeight: 600
            }}
          >
            {submitting ? '提交中...' : evidenceMode ? '提交审核' : '提交绑定'}
          </Button>

          {claims.length > 0 && (
            <Section title="最近申报" icon="clock">
              {claims.map((claim) => (
                <View
                  key={claim.claimId}
                  style={{
                    padding: '24rpx 0',
                    borderBottom: '1rpx solid #ECEEF2'
                  }}
                >
                  <View className="flex items-center justify-between" style={{ gap: '20rpx' }}>
                    <Text style={{ fontSize: '28rpx', fontWeight: 600, color: '#1A2230' }}>
                      {claim.buildingName} {claim.unitName} {claim.roomName}
                    </Text>
                    <Text style={{ fontSize: '24rpx', fontWeight: 600, color: CLAIM_STATUS_COLOR[claim.claimStatus] }}>
                      {CLAIM_STATUS_LABEL[claim.claimStatus]}
                    </Text>
                  </View>
                  {claim.rejectReason && (
                    <Text style={{ display: 'block', marginTop: '10rpx', fontSize: '24rpx', color: '#D14343' }}>
                      驳回原因：{claim.rejectReason}
                    </Text>
                  )}
                </View>
              ))}
            </Section>
          )}
        </View>
      </ScrollView>
    </View>
  )
}

function Section({
  title,
  icon,
  children
}: {
  title: string
  icon: 'home' | 'shield' | 'file' | 'clock'
  children: ReactNode
}) {
  return (
    <View
      className="bg-white"
      style={{
        marginTop: '24rpx',
        padding: '32rpx',
        borderRadius: '24rpx',
        boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
      }}
    >
      <View className="flex items-center" style={{ gap: '14rpx', marginBottom: '22rpx' }}>
        <MiniIcon name={icon} size={34} color="#1B4F9C" />
        <Text style={{ fontSize: '30rpx', fontWeight: 700, color: '#1A2230' }}>{title}</Text>
      </View>
      {children}
    </View>
  )
}

function SelectorRow({ label, value, active }: { label: string; value: string; active: boolean }) {
  return (
    <View
      className="flex items-center justify-between"
      style={{
        height: '92rpx',
        borderBottom: '1rpx solid #ECEEF2'
      }}
    >
      <Text style={{ fontSize: '26rpx', color: '#5A6677' }}>{label}</Text>
      <View className="flex items-center" style={{ gap: '10rpx' }}>
        <Text style={{ fontSize: '28rpx', color: active ? '#1A2230' : '#A3ACBA', fontWeight: active ? 600 : 400 }}>
          {value}
        </Text>
        <MiniIcon name="chevron-right" size={24} color="#8A93A2" stroke={3} />
      </View>
    </View>
  )
}

function SwitchRow({
  label,
  desc,
  checked,
  onChange
}: {
  label: string
  desc: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <View className="flex items-center justify-between" style={{ gap: '24rpx', padding: '18rpx 0' }}>
      <View className="flex-1">
        <Text style={{ display: 'block', fontSize: '28rpx', fontWeight: 600, color: '#1A2230' }}>{label}</Text>
        <Text style={{ display: 'block', fontSize: '23rpx', color: '#8A93A2', marginTop: '8rpx', lineHeight: 1.5 }}>
          {desc}
        </Text>
      </View>
      <Switch checked={checked} color="#1B4F9C" onChange={(e) => onChange(e.detail.value)} />
    </View>
  )
}

function Notice({
  tone,
  title,
  text,
  action,
  onAction
}: {
  tone: 'warning' | 'success'
  title: string
  text: string
  action?: string
  onAction?: () => void
}) {
  const color = tone === 'success' ? '#2E9E5B' : '#E08A1E'
  const bg = tone === 'success' ? '#E6F4EC' : '#FFF7E6'
  return (
    <View
      style={{
        padding: '24rpx',
        borderRadius: '20rpx',
        border: `2rpx solid ${color}`,
        backgroundColor: bg,
        marginBottom: '24rpx'
      }}
    >
      <View className="flex items-center" style={{ gap: '10rpx' }}>
        <MiniIcon name={tone === 'success' ? 'check' : 'alert'} size={30} color={color} />
        <Text style={{ fontSize: '28rpx', fontWeight: 700, color }}>{title}</Text>
      </View>
      <Text style={{ display: 'block', marginTop: '12rpx', fontSize: '24rpx', color: '#5A6677', lineHeight: 1.6 }}>
        {text}
      </Text>
      {action && onAction && (
        <Button
          onClick={onAction}
          style={{
            marginTop: '18rpx',
            height: '72rpx',
            lineHeight: '72rpx',
            borderRadius: '14rpx',
            backgroundColor: color,
            color: '#FFFFFF',
            fontSize: '26rpx',
            fontWeight: 600
          }}
        >
          {action}
        </Button>
      )}
    </View>
  )
}

function pick<T extends CommunityOption | BuildingOption | UnitOption | RoomOption>(items: T[], index: number | null): T | null {
  if (index == null) return null
  return items[index] ?? null
}

/** 按后端仅返回给当前用户的匹配标记定位首套可自动核验房屋，不读取任何他人名册身份信息。 */
function findIdentityMatchedRoom(communities: CommunityOption[]): MatchedRoomSelection | null {
  for (let communityIndex = 0; communityIndex < communities.length; communityIndex += 1) {
    const community = communities[communityIndex]
    for (let buildingIndex = 0; buildingIndex < community.buildings.length; buildingIndex += 1) {
      const building = community.buildings[buildingIndex]
      for (let unitIndex = 0; unitIndex < building.units.length; unitIndex += 1) {
        const unit = building.units[unitIndex]
        const roomIndex = unit.rooms.findIndex((room) => room.identityMatched)
        if (roomIndex >= 0) {
          return { communityIndex, buildingIndex, unitIndex, roomIndex }
        }
      }
    }
  }
  return null
}
