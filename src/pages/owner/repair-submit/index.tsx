import { View, Text, ScrollView, Button, Input, Textarea } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import { listMyProperties, type OwnerProperty } from '@/lib/owner-properties'
import { createPrivateRepair, createPublicRepair, type RepairSpaceScope } from '@/lib/repair'
import { toMiniappRichText } from '@/lib/rich-text'
import useStore from '@/lib/store'

const CATEGORY_OPTIONS = [
  { value: 'PLUMBING', label: '给排水' },
  { value: 'ELECTRIC', label: '电气照明' },
  { value: 'ELEVATOR', label: '电梯' },
  { value: 'FIRE', label: '消防' },
  { value: 'PUBLIC_FACILITY', label: '公共设施' }
]

export default function OwnerRepairSubmit() {
  const activeOpid = useStore((s) => s.activeOpid)
  const setActiveOpid = useStore((s) => s.setActiveOpid)
  const [properties, setProperties] = useState<OwnerProperty[]>([])
  const [scope, setScope] = useState<RepairSpaceScope>('PRIVATE')
  const [opid, setOpid] = useState<number | null>(activeOpid)
  const [buildingId, setBuildingId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [locationText, setLocationText] = useState('')
  const [category, setCategory] = useState('PLUMBING')
  const [evidenceText, setEvidenceText] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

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
      itemList: properties.map((p) => `楼栋 ${p.buildingId} · ${p.roomId} 室`)
    }).then((res) => {
      const picked = properties[res.tapIndex]
      if (picked) {
        setOpid(picked.opid)
        setActiveOpid(picked.opid)
      }
    })
  }

  function switchCategory() {
    Taro.showActionSheet({
      itemList: CATEGORY_OPTIONS.map((item) => item.label)
    }).then((res) => {
      const picked = CATEGORY_OPTIONS[res.tapIndex]
      if (picked) setCategory(picked.value)
    })
  }

  async function submit() {
    if (!title.trim()) {
      Taro.showToast({ title: '请填写报修标题', icon: 'none' })
      return
    }
    if (scope === 'PRIVATE' && opid == null) {
      Taro.showToast({ title: '未找到名下房产', icon: 'none' })
      return
    }
    setSubmitting(true)
    try {
      if (scope === 'PRIVATE') {
        await createPrivateRepair({
          opid: opid as number,
          title: title.trim(),
          description: toMiniappRichText(description),
          category,
          evidenceText: evidenceText.trim()
        })
      } else {
        await createPublicRepair({
          buildingId: buildingId.trim() ? Number(buildingId) : null,
          locationText: locationText.trim(),
          title: title.trim(),
          description: toMiniappRichText(description),
          category,
          evidenceText: evidenceText.trim()
        })
      }
      Taro.showToast({ title: '报修已提交', icon: 'success' })
      setTimeout(() => Taro.redirectTo({ url: '/pages/owner/repair-list/index' }), 500)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '提交失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  const current = properties.find((p) => p.opid === opid)
  const categoryLabel = CATEGORY_OPTIONS.find((item) => item.value === category)?.label ?? '未分类'

  return (
    <ScrollView scrollY className="min-h-screen" style={{ backgroundColor: '#F4F6FA' }}>
      <View style={{ padding: '32rpx 32rpx 180rpx' }}>
        <View className="bg-white" style={{ borderRadius: '24rpx', padding: '10rpx', display: 'flex', gap: '10rpx' }}>
          {[
            { value: 'PRIVATE' as const, label: '户内报修' },
            { value: 'PUBLIC' as const, label: '公共区域' }
          ].map((item) => (
            <View
              key={item.value}
              onClick={() => setScope(item.value)}
              className="flex-1"
              style={{
                textAlign: 'center',
                padding: '24rpx 0',
                borderRadius: '18rpx',
                backgroundColor: scope === item.value ? '#1B4F9C' : '#FFFFFF'
              }}
            >
              <Text style={{ color: scope === item.value ? '#FFFFFF' : '#5A6677', fontSize: '28rpx', fontWeight: 700 }}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>

        <View className="bg-white" style={{ marginTop: '24rpx', borderRadius: '24rpx', padding: '30rpx' }}>
          {scope === 'PRIVATE' ? (
            <View onClick={switchProperty} style={{ paddingBottom: '24rpx', borderBottom: '1rpx solid #ECEEF2' }}>
              <Text style={{ display: 'block', color: '#5A6677', fontSize: '24rpx' }}>报修房屋</Text>
              <Text style={{ display: 'block', color: '#1A2230', fontSize: '30rpx', fontWeight: 700, marginTop: '8rpx' }}>
                {loading ? '加载中…' : current ? `楼栋 ${current.buildingId} · ${current.roomId} 室` : '未关联房产'}
              </Text>
            </View>
          ) : (
            <View style={{ paddingBottom: '24rpx', borderBottom: '1rpx solid #ECEEF2' }}>
              <Text style={{ display: 'block', color: '#5A6677', fontSize: '24rpx' }}>公共区域位置</Text>
              <Input
                value={buildingId}
                type="number"
                placeholder="楼栋 ID，可留空由现场定位"
                onInput={(e) => setBuildingId(e.detail.value)}
                style={{ marginTop: '12rpx', fontSize: '30rpx' }}
              />
              <Input
                value={locationText}
                placeholder="位置线索，如 2号楼大堂"
                onInput={(e) => setLocationText(e.detail.value)}
                style={{ marginTop: '20rpx', fontSize: '30rpx' }}
              />
            </View>
          )}

          <View style={{ paddingTop: '24rpx' }}>
            <Text style={{ display: 'block', color: '#5A6677', fontSize: '24rpx' }}>报修标题</Text>
            <Input
              value={title}
              placeholder="例如 厨房水管漏水"
              onInput={(e) => setTitle(e.detail.value)}
              style={{ marginTop: '12rpx', fontSize: '30rpx' }}
            />
          </View>

          <View onClick={switchCategory} style={{ marginTop: '28rpx' }}>
            <Text style={{ display: 'block', color: '#5A6677', fontSize: '24rpx' }}>问题分类</Text>
            <Text style={{ display: 'block', color: '#1A2230', fontSize: '30rpx', marginTop: '12rpx' }}>
              {categoryLabel} ›
            </Text>
          </View>

          <View style={{ marginTop: '28rpx' }}>
            <Text style={{ display: 'block', color: '#5A6677', fontSize: '24rpx' }}>问题描述</Text>
            <Textarea
              value={description}
              placeholder="请说明故障现象、持续时间、影响范围"
              onInput={(e) => setDescription(e.detail.value)}
              style={{ width: '100%', minHeight: '180rpx', marginTop: '12rpx', fontSize: '28rpx' }}
            />
          </View>

          <View style={{ marginTop: '28rpx' }}>
            <Text style={{ display: 'block', color: '#5A6677', fontSize: '24rpx' }}>现场证据</Text>
            <Textarea
              value={evidenceText}
              placeholder="照片、视频或沟通记录摘要"
              onInput={(e) => setEvidenceText(e.detail.value)}
              style={{ width: '100%', minHeight: '140rpx', marginTop: '12rpx', fontSize: '28rpx' }}
            />
          </View>
        </View>

        <Button
          loading={submitting}
          onClick={submit}
          style={{
            marginTop: '32rpx',
            height: '96rpx',
            borderRadius: '18rpx',
            backgroundColor: '#1B4F9C',
            color: '#FFFFFF',
            fontSize: '31rpx',
            fontWeight: 700
          }}
        >
          提交报修
        </Button>
      </View>
    </ScrollView>
  )
}
