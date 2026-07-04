import { View, Text, ScrollView, Button, Textarea } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { listMyProperties, ownerPropertyTitle, type OwnerProperty } from '@/lib/owner-properties'
import { createPrivateRepair } from '@/lib/repair'
import { toMiniappRichText } from '@/lib/rich-text'
import useStore from '@/lib/store'
import MockStatusBar from '@/components/common/MockStatusBar'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'

const CATEGORY_OPTIONS = [
  { value: 'ELEVATOR', label: '电梯故障' },
  { value: 'ELECTRIC', label: '公共照明' },
  { value: 'PLUMBING', label: '水管漏水' },
  { value: 'PUBLIC_FACILITY', label: '门禁系统' },
  { value: 'PUBLIC_FACILITY', label: '绿化养护' },
  { value: 'PUBLIC_FACILITY', label: '环境卫生' },
  { value: 'FIRE', label: '消防设施' },
  { value: 'PUBLIC_FACILITY', label: '其他' }
]

export default function OwnerRepairSubmit() {
  const activeOpid = useStore((s) => s.activeOpid)
  const setActiveOpid = useStore((s) => s.setActiveOpid)
  const [properties, setProperties] = useState<OwnerProperty[]>([])
  const [opid, setOpid] = useState<number | null>(activeOpid)
  const [category, setCategory] = useState<(typeof CATEGORY_OPTIONS)[number] | null>(null)
  const [description, setDescription] = useState('')
  const [photoIds, setPhotoIds] = useState<number[]>([1, 2])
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

  async function submit() {
    if (!category) {
      Taro.showToast({ title: '请选择报修类型', icon: 'none' })
      return
    }
    if (!description.trim()) {
      Taro.showToast({ title: '请填写问题描述', icon: 'none' })
      return
    }
    if (opid == null) {
      Taro.showToast({ title: '未找到名下房产', icon: 'none' })
      return
    }
    setSubmitting(true)
    try {
      const order = await createPrivateRepair({
        opid,
        title: category.label,
        description: toMiniappRichText(description),
        category: category.value,
        evidenceText: photoIds.length > 0 ? `业主端已上传 ${photoIds.length} 张现场照片` : undefined
      })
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
  const canSubmit = Boolean(category && description.trim())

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
            onClick={() => Taro.redirectTo({ url: '/pages/owner/repair-list/index' })}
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
              报修房产
            </Text>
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
              报修类型
            </Text>
            <View className="flex flex-wrap" style={{ gap: '16rpx' }}>
              {CATEGORY_OPTIONS.map((item) => {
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
              问题描述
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
              上传照片（{photoIds.length}/9）
            </Text>
            <View className="flex flex-wrap" style={{ gap: '16rpx' }}>
              {photoIds.map((id) => (
                <View
                  key={id}
                  className="relative flex items-center justify-center"
                  style={{ width: '144rpx', height: '144rpx', borderRadius: '16rpx', backgroundColor: '#EAF1FB' }}
                >
                  <MiniIcon name="camera" size={50} color="#1B4F9C" />
                  <View
                    className="absolute flex items-center justify-center"
                    onClick={() => setPhotoIds((items) => items.filter((item) => item !== id))}
                    style={{ top: '4rpx', right: '4rpx', width: '36rpx', height: '36rpx', borderRadius: '999rpx', backgroundColor: 'rgba(0,0,0,0.5)' }}
                  >
                    <MiniIcon name="close" size={22} color="#FFFFFF" stroke={3} />
                  </View>
                </View>
              ))}
              {photoIds.length < 9 && (
                <View
                  className="flex flex-col items-center justify-center"
                  onClick={() => setPhotoIds((items) => [...items, Date.now()])}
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
