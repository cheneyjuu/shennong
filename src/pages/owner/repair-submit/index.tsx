// 关联业务：业主在小程序登记私有或公共区域报修，提交标题、问题描述和现场照片供物业勘验。
import { View, Text, ScrollView, Button, Textarea, Input, Image } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { listMyProperties, ownerPropertyCommunity, ownerPropertyTitle, type OwnerProperty } from '@/lib/owner-properties'
import { createPrivateRepair, createPublicRepair, uploadMyRepairAttachment } from '@/lib/repair'
import { toMiniappRichText } from '@/lib/rich-text'
import useStore from '@/lib/store'
import MockStatusBar from '@/components/common/MockStatusBar'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'

type RepairTarget = 'PRIVATE' | 'PUBLIC'
type PublicRepairScope = 'BUILDING' | 'COMMUNITY'

interface RepairCategoryOption {
  value: string
  label: string
}

interface RepairPhoto {
  id: string
  path: string
  uploaded: boolean
}

const TARGET_OPTIONS: Array<{ value: RepairTarget; label: string }> = [
  { value: 'PRIVATE', label: '房产报修' },
  { value: 'PUBLIC', label: '公共报修' }
]

const PUBLIC_SCOPE_OPTIONS: Array<{ value: PublicRepairScope; label: string }> = [
  { value: 'BUILDING', label: '本楼栋公共区域' },
  { value: 'COMMUNITY', label: '小区公共区域' }
]

const CATEGORY_OPTIONS: Record<RepairTarget, RepairCategoryOption[]> = {
  PRIVATE: [
    { value: 'PLUMBING', label: '水管漏水' },
    { value: 'ELECTRICAL', label: '电路故障' },
    { value: 'DOOR_WINDOW', label: '门窗故障' },
    { value: 'WATERPROOFING', label: '墙面渗漏' },
    { value: 'OTHER', label: '其他' }
  ],
  PUBLIC: [
    { value: 'ELEVATOR', label: '电梯故障' },
    { value: 'PUBLIC_LIGHTING', label: '公共照明' },
    { value: 'PLUMBING', label: '公共水管' },
    { value: 'ROAD', label: '路面破损' },
    { value: 'GREENING', label: '绿化养护' },
    { value: 'ACCESS_CONTROL', label: '门禁系统' },
    { value: 'SANITATION', label: '环境卫生' },
    { value: 'FIRE_PROTECTION', label: '消防设施' },
    { value: 'OTHER', label: '其他' }
  ]
}

export default function OwnerRepairSubmit() {
  const activeOpid = useStore((s) => s.activeOpid)
  const setActiveOpid = useStore((s) => s.setActiveOpid)
  const [properties, setProperties] = useState<OwnerProperty[]>([])
  const [opid, setOpid] = useState<number | null>(activeOpid)
  const [target, setTarget] = useState<RepairTarget>('PRIVATE')
  const [publicScope, setPublicScope] = useState<PublicRepairScope>('BUILDING')
  const [category, setCategory] = useState<RepairCategoryOption | null>(null)
  const [locationText, setLocationText] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [photos, setPhotos] = useState<RepairPhoto[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [successNo, setSuccessNo] = useState<string | null>(null)

  useDidShow(async () => {
    setLoading(true)
    try {
      const list = await listMyProperties()
      setProperties(list)
      const nextOpid = activeOpid ?? list[0]?.opid ?? null
      setOpid(nextOpid)
      if (nextOpid != null) setActiveOpid(nextOpid)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '房产加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  function switchProperty() {
    if (properties.length === 0) return
    Taro.showActionSheet({
      itemList: properties.map(ownerPropertyTitle)
    }).then((res) => {
      const picked = properties[res.tapIndex]
      if (picked) {
        setOpid(picked.opid)
        setActiveOpid(picked.opid)
      }
    })
  }

  function switchTarget(next: RepairTarget) {
    if (next === target) return
    setTarget(next)
    setCategory(null)
  }

  function imageContentType(path: string): string {
    const extension = path.split('?')[0].split('.').pop()?.toLowerCase()
    return ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' } as Record<string, string>)[extension ?? '']
      ?? 'image/jpeg'
  }

  async function choosePhotos() {
    const remaining = 9 - photos.length
    if (remaining <= 0) return
    try {
      const result = await Taro.chooseImage({ count: remaining, sizeType: ['compressed'], sourceType: ['album', 'camera'] })
      const selected = result.tempFilePaths.map((path) => ({ id: `${Date.now()}-${path}`, path, uploaded: false }))
      setPhotos((currentPhotos) => [...currentPhotos, ...selected].slice(0, 9))
    } catch (error) {
      if ((error as { errMsg?: string } | undefined)?.errMsg?.includes('cancel')) return
      Taro.showToast({ title: '选择照片失败，请重试', icon: 'none' })
    }
  }

  async function submit() {
    if (!title.trim()) {
      Taro.showToast({ title: '请填写报修标题', icon: 'none' })
      return
    }
    if (!category) {
      Taro.showToast({ title: '请选择维修专业', icon: 'none' })
      return
    }
    if (!description.trim()) {
      Taro.showToast({ title: '请填写问题描述', icon: 'none' })
      return
    }
    if (target === 'PRIVATE' && opid == null) {
      Taro.showToast({ title: '未找到名下房产', icon: 'none' })
      return
    }
    const selectedProperty = properties.find((p) => p.opid === opid)
    if (target === 'PUBLIC' && publicScope === 'BUILDING' && !selectedProperty) {
      Taro.showToast({ title: '请选择用于定位楼栋的房产', icon: 'none' })
      return
    }
    if (target === 'PUBLIC' && !locationText.trim()) {
      Taro.showToast({ title: '请填写公共区域位置', icon: 'none' })
      return
    }
    setSubmitting(true)
    try {
      const descriptionHtml = toMiniappRichText(description)
      const order = target === 'PRIVATE'
        ? await createPrivateRepair({
          opid: opid as number,
          title: title.trim(),
          description: descriptionHtml,
          category: category.value
        })
        : await createPublicRepair({
          publicAreaScope: publicScope,
          buildingId: publicScope === 'BUILDING' ? selectedProperty?.buildingId : null,
          title: title.trim(),
          description: descriptionHtml,
          category: category.value,
          locationText: locationText.trim()
        })
      for (const photo of photos.filter((item) => !item.uploaded)) {
        await uploadMyRepairAttachment(order.workOrderId, {
          filePath: photo.path,
          contentType: imageContentType(photo.path)
        })
        setPhotos((currentPhotos) => currentPhotos.map((item) => item.id === photo.id ? { ...item, uploaded: true } : item))
      }
      setSuccessNo(order.orderNo)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '提交失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  const current = properties.find((p) => p.opid === opid)
  const propertyText = loading
    ? '加载中…'
    : current
      ? ownerPropertyTitle(current)
      : '未关联房产'
  const communityText = current ? ownerPropertyCommunity(current) : '当前小区公共区域'
  const targetReady = target === 'PRIVATE'
    ? opid != null
    : Boolean(locationText.trim()) && (publicScope === 'COMMUNITY' || Boolean(current?.buildingId))
  const canSubmit = Boolean(title.trim() && category && description.trim() && targetReady)
  const categoryOptions = CATEGORY_OPTIONS[target]

  if (successNo) {
    return (
      <View className="min-h-screen bg-white flex flex-col">
        <MockStatusBar />
        <View className="flex-1 flex flex-col items-center justify-center" style={{ padding: '0 80rpx', textAlign: 'center' }}>
          <View
            className="flex items-center justify-center"
            style={{
              width: '192rpx',
              height: '192rpx',
              borderRadius: '999rpx',
              backgroundColor: '#EAF1FB'
            }}
          >
            <MiniIcon name="check" size={116} color="#1B4F9C" stroke={7} />
          </View>
          <Text style={{ display: 'block', fontSize: '46rpx', fontWeight: 700, color: '#1A2230', marginTop: '48rpx' }}>
            报修已提交
          </Text>
          <Text style={{ display: 'block', fontSize: '28rpx', color: '#5A6677', marginTop: '24rpx', lineHeight: 1.7 }}>
            工单号 {successNo}，物业将在 2 小时内接单，您可在「我的报修单」查看进度。
          </Text>
        </View>
        <View style={{ padding: '0 56rpx 80rpx' }}>
          <Button
            onClick={() => Taro.switchTab({ url: '/pages/owner/repair-list/index' })}
            style={{
              height: '96rpx',
              borderRadius: '16rpx',
              backgroundColor: '#1B4F9C',
              color: '#FFFFFF',
              fontSize: '30rpx',
              fontWeight: 600,
              lineHeight: '96rpx'
            }}
          >
            查看我的报修单
          </Button>
        </View>
      </View>
    )
  }

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="发起报修" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View
          style={{
            width: '100%',
            boxSizing: 'border-box',
            padding: '24rpx 32rpx calc(184rpx + env(safe-area-inset-bottom))'
          }}
        >
          <View
            className="bg-white"
            style={{ padding: '32rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
          >
            <Text style={{ display: 'block', fontSize: '26rpx', color: '#5A6677', marginBottom: '20rpx' }}>
              报修对象
            </Text>
            <View className="flex" style={{ gap: '16rpx', marginBottom: '20rpx' }}>
              {TARGET_OPTIONS.map((item) => {
                const on = target === item.value
                return (
                  <View
                    key={item.value}
                    className="flex-1"
                    onClick={() => switchTarget(item.value)}
                    style={{
                      padding: '18rpx 0',
                      borderRadius: '16rpx',
                      textAlign: 'center',
                      backgroundColor: on ? '#1B4F9C' : '#F4F6FA'
                    }}
                  >
                    <Text style={{ fontSize: '26rpx', fontWeight: on ? 600 : 400, color: on ? '#FFFFFF' : '#5A6677' }}>
                      {item.label}
                    </Text>
                  </View>
                )
              })}
            </View>
            {target === 'PRIVATE' ? (
              <View
                className="flex items-center"
                onClick={switchProperty}
                style={{ gap: '24rpx', padding: '20rpx 24rpx', borderRadius: '16rpx', backgroundColor: '#F4F6FA' }}
              >
                <MiniIcon name="home" size={38} color="#1B4F9C" />
                <Text className="flex-1" style={{ fontSize: '28rpx', color: '#1A2230' }}>
                  {propertyText}
                </Text>
                <MiniIcon name="chevron-down" size={30} color="#8A93A2" stroke={2} />
              </View>
            ) : (
              <View className="flex flex-col" style={{ gap: '16rpx' }}>
                <View className="flex" style={{ gap: '12rpx' }}>
                  {PUBLIC_SCOPE_OPTIONS.map((item) => {
                    const on = publicScope === item.value
                    return (
                      <View
                        key={item.value}
                        className="flex-1"
                        onClick={() => setPublicScope(item.value)}
                        style={{
                          padding: '16rpx 0',
                          borderRadius: '14rpx',
                          textAlign: 'center',
                          backgroundColor: on ? '#EAF1FB' : '#F4F6FA',
                          border: on ? '2rpx solid #1B4F9C' : '2rpx solid transparent'
                        }}
                      >
                        <Text style={{ fontSize: '24rpx', fontWeight: on ? 600 : 400, color: on ? '#1B4F9C' : '#5A6677' }}>
                          {item.label}
                        </Text>
                      </View>
                    )
                  })}
                </View>
                <View
                  className="flex items-center"
                  onClick={publicScope === 'BUILDING' ? switchProperty : undefined}
                  style={{ gap: '24rpx', padding: '20rpx 24rpx', borderRadius: '16rpx', backgroundColor: '#F4F6FA' }}
                >
                  <MiniIcon name="building" size={38} color="#1B4F9C" />
                  <Text className="flex-1" style={{ fontSize: '28rpx', color: '#1A2230' }}>
                    {publicScope === 'BUILDING'
                      ? (current ? `${communityText} · ${current.buildingName ?? `${current.buildingId} 号楼`}` : '请选择用于定位楼栋的房产')
                      : communityText}
                  </Text>
                  {publicScope === 'BUILDING' && <MiniIcon name="chevron-down" size={30} color="#8A93A2" stroke={2} />}
                </View>
                <Input
                  value={locationText}
                  placeholder={publicScope === 'BUILDING'
                    ? '如大堂门禁、楼前绿化带、楼道照明'
                    : '如小区主路东侧、地下车库入口、中心花园'}
                  onInput={(e) => setLocationText(e.detail.value)}
                  style={{
                    boxSizing: 'border-box',
                    width: '100%',
                    height: '80rpx',
                    borderRadius: '16rpx',
                    backgroundColor: '#F4F6FA',
                    padding: '0 24rpx',
                    fontSize: '28rpx'
                  }}
                />
              </View>
            )}
          </View>

          <View
            className="bg-white"
            style={{
              marginTop: '24rpx',
              padding: '32rpx',
              borderRadius: '24rpx',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            <Text style={{ display: 'block', fontSize: '26rpx', color: '#5A6677', marginBottom: '24rpx' }}>
              维修专业
            </Text>
            <View className="flex flex-wrap" style={{ gap: '16rpx' }}>
              {categoryOptions.map((item) => {
                const on = category?.label === item.label
                return (
                  <View
                    key={item.label}
                    onClick={() => setCategory(item)}
                    style={{
                      padding: '16rpx 28rpx',
                      borderRadius: '16rpx',
                      backgroundColor: on ? '#1B4F9C' : '#F4F6FA'
                    }}
                  >
                    <Text style={{ fontSize: '26rpx', fontWeight: on ? 600 : 400, color: on ? '#FFFFFF' : '#5A6677' }}>
                      {item.label}
                    </Text>
                  </View>
                )
              })}
            </View>
          </View>

          <View
            className="bg-white"
            style={{
              marginTop: '24rpx',
              padding: '32rpx',
              borderRadius: '24rpx',
              boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
            }}
          >
            <Text style={{ display: 'block', fontSize: '26rpx', color: '#5A6677', marginBottom: '16rpx' }}>
              报修标题 <Text style={{ color: '#C63D32' }}>*</Text>
            </Text>
            <Input
              value={title}
              maxlength={120}
              placeholder="如：楼前大理石盖板破损"
              onInput={(e) => setTitle(e.detail.value)}
              style={{
                boxSizing: 'border-box',
                width: '100%',
                height: '80rpx',
                borderRadius: '16rpx',
                backgroundColor: '#F4F6FA',
                padding: '0 24rpx',
                fontSize: '28rpx'
              }}
            />
            <Text style={{ display: 'block', fontSize: '26rpx', color: '#5A6677', margin: '28rpx 0 16rpx' }}>
              问题描述 <Text style={{ color: '#C63D32' }}>*</Text>
            </Text>
            <Textarea
              value={description}
              placeholder="请描述具体问题、位置与发生时间，便于物业快速处理…"
              onInput={(e) => setDescription(e.detail.value)}
              style={{
                width: '100%',
                height: '192rpx',
                borderRadius: '16rpx',
                backgroundColor: '#F4F6FA',
                padding: '24rpx',
                fontSize: '28rpx',
                lineHeight: 1.6
              }}
            />
            <Text style={{ display: 'block', fontSize: '26rpx', color: '#5A6677', margin: '28rpx 0 16rpx' }}>
              上传照片（{photos.length}/9）
            </Text>
            <View className="flex flex-wrap" style={{ gap: '16rpx' }}>
              {photos.map((photo) => (
                <View
                  key={photo.id}
                  className="relative flex items-center justify-center"
                  style={{ width: '144rpx', height: '144rpx', borderRadius: '16rpx', backgroundColor: '#EAF1FB' }}
                >
                  <Image src={photo.path} mode="aspectFill" style={{ width: '144rpx', height: '144rpx', borderRadius: '16rpx' }} />
                  <View
                    className="absolute flex items-center justify-center"
                    onClick={() => setPhotos((items) => items.filter((item) => item.id !== photo.id))}
                    style={{ top: '4rpx', right: '4rpx', width: '36rpx', height: '36rpx', borderRadius: '999rpx', backgroundColor: 'rgba(0,0,0,0.5)' }}
                  >
                    <MiniIcon name="close" size={22} color="#FFFFFF" stroke={3} />
                  </View>
                </View>
              ))}
              {photos.length < 9 && (
                <View
                  className="flex flex-col items-center justify-center"
                  onClick={choosePhotos}
                  style={{ width: '144rpx', height: '144rpx', borderRadius: '16rpx', border: '3rpx dashed #D9E6F8', backgroundColor: '#FFFFFF' }}
                >
                  <MiniIcon name="camera" size={44} color="#8A93A2" />
                  <Text style={{ fontSize: '20rpx', color: '#8A93A2', marginTop: '4rpx' }}>添加</Text>
                </View>
              )}
            </View>
          </View>
        </View>
      </ScrollView>

      <View
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          padding: '32rpx 32rpx calc(56rpx + env(safe-area-inset-bottom))',
          backgroundColor: '#FFFFFF',
          borderTop: '1rpx solid #ECEEF2'
        }}
      >
        <Button
          loading={submitting}
          disabled={!canSubmit}
          onClick={submit}
          style={{
            height: '96rpx',
            borderRadius: '16rpx',
            backgroundColor: canSubmit ? '#1B4F9C' : '#C5CFDD',
            color: '#FFFFFF',
            fontSize: '30rpx',
            fontWeight: 600,
            lineHeight: '96rpx'
          }}
        >
          提交报修
        </Button>
      </View>
    </View>
  )
}
