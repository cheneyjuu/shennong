import { View, Text, ScrollView } from '@tarojs/components'
import Taro, { useDidShow } from '@tarojs/taro'
import { useState } from 'react'
import MiniIcon, { MiniIconName } from '@/components/common/MiniIcon'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import { listPropertyBindingClaims, type PropertyBindingClaim } from '@/lib/owner-properties'

type MessageCat = 'topic' | 'notice' | 'system'

const TABS: { key: MessageCat; label: string; icon: MiniIconName; color: string }[] = [
  { key: 'topic', label: '议题通知', icon: 'vote', color: '#1B4F9C' },
  { key: 'notice', label: '公告', icon: 'megaphone', color: '#0E9DA8' },
  { key: 'system', label: '系统通知', icon: 'bell', color: '#5A6677' }
]

type OwnerMessage = { id: string; cat: MessageCat; title: string; body: string; time: string; unread: boolean }

const MESSAGES: OwnerMessage[] = [
  {
    id: 'm1',
    cat: 'topic',
    title: '电梯更换议案投票进行中',
    body: '您名下有 1 套房产尚未对该重大决议投票，截止 7 月 2 日 20:00。',
    time: '10:24',
    unread: true
  },
  {
    id: 'm2',
    cat: 'topic',
    title: '车库防水议案已结算',
    body: '议案以 83% 赞成通过，结果已司法链存证，点击查看。',
    time: '昨天',
    unread: true
  },
  {
    id: 'm3',
    cat: 'notice',
    title: '业委会公告：电梯错峰施工安排',
    body: '7 月起 1-6 号楼电梯将错峰更换，请关注各单元张贴通知。',
    time: '昨天',
    unread: false
  },
  {
    id: 'm4',
    cat: 'notice',
    title: '居委会：高温季消防安全提示',
    body: '请勿在楼道、电动车棚违规充电，确保消防通道畅通。',
    time: '6-21',
    unread: false
  },
  {
    id: 'm5',
    cat: 'system',
    title: '实名认证升级成功',
    body: '您已完成 L2 实名认证，现可参与一般决议投票。',
    time: '6-19',
    unread: false
  },
  {
    id: 'm6',
    cat: 'system',
    title: '报修单状态更新',
    body: '您的「电梯故障」报修单已进入处理中。',
    time: '6-23',
    unread: false
  }
]

export default function OwnerMessages() {
  const [active, setActive] = useState<MessageCat>('topic')
  const [propertyMessages, setPropertyMessages] = useState<OwnerMessage[]>([])
  const messages = [...propertyMessages, ...MESSAGES]
  const list = messages.filter((item) => item.cat === active)
  const activeMeta = TABS.find((item) => item.key === active) ?? TABS[0]

  useDidShow(async () => {
    try {
      const claims = await listPropertyBindingClaims()
      setPropertyMessages(claims.map(toPropertyBindingMessage).filter((item): item is OwnerMessage => item != null))
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '消息加载失败', icon: 'none' })
    }
  })

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <View className="bg-white">
        <OwnerNavHeader title="消息中心" transparent />
        <View className="flex" style={{ padding: '4rpx 32rpx 0', borderBottom: '1rpx solid #ECEEF2' }}>
          {TABS.map((tab) => {
            const on = tab.key === active
            const unread = messages.filter((item) => item.cat === tab.key && item.unread).length
            return (
              <View
                key={tab.key}
                className="flex-1 relative"
                onClick={() => setActive(tab.key)}
                style={{ padding: '8rpx 0 20rpx', textAlign: 'center' }}
              >
                <View className="inline-flex items-center" style={{ gap: '8rpx' }}>
                  <Text
                    style={{
                      fontSize: '28rpx',
                      fontWeight: on ? 600 : 400,
                      color: on ? '#1B4F9C' : '#5A6677'
                    }}
                  >
                    {tab.label}
                  </Text>
                  {unread > 0 && (
                    <View style={{ width: '12rpx', height: '12rpx', borderRadius: '999rpx', backgroundColor: '#D14343' }} />
                  )}
                </View>
                {on && (
                  <View
                    className="absolute"
                    style={{
                      left: '50%',
                      bottom: 0,
                      transform: 'translateX(-50%)',
                      width: '48rpx',
                      height: '6rpx',
                      borderRadius: '6rpx',
                      backgroundColor: '#1B4F9C'
                    }}
                  />
                )}
              </View>
            )
          })}
        </View>
      </View>

      <ScrollView scrollY style={{ flex: 1, minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx 48rpx' }}>
          <View className="flex flex-col" style={{ gap: '24rpx' }}>
            {list.map((message) => (
              <View
                key={message.id}
                className="bg-white"
                style={{ padding: '28rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
              >
                <View className="flex" style={{ gap: '24rpx' }}>
                  <View
                    className="relative flex items-center justify-center shrink-0"
                    style={{
                      width: '76rpx',
                      height: '76rpx',
                      borderRadius: '20rpx',
                      backgroundColor: `${activeMeta.color}14`
                    }}
                  >
                    <MiniIcon name={activeMeta.icon} size={38} color={activeMeta.color} stroke={3} />
                    {message.unread && (
                      <View
                        className="absolute"
                        style={{
                          top: '-4rpx',
                          right: '-4rpx',
                          width: '16rpx',
                          height: '16rpx',
                          borderRadius: '999rpx',
                          backgroundColor: '#D14343'
                        }}
                      />
                    )}
                  </View>
                  <View className="flex-1" style={{ minWidth: 0 }}>
                    <View className="flex items-center justify-between" style={{ gap: '16rpx' }}>
                      <Text
                        className="flex-1"
                        style={{
                          minWidth: 0,
                          fontSize: '28rpx',
                          fontWeight: 600,
                          color: '#1A2230',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {message.title}
                      </Text>
                      <Text className="shrink-0" style={{ fontSize: '22rpx', color: '#8A93A2' }}>{message.time}</Text>
                    </View>
                    <Text style={{ display: 'block', fontSize: '26rpx', color: '#5A6677', lineHeight: 1.55, marginTop: '8rpx' }}>
                      {message.body}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  )
}

function toPropertyBindingMessage(claim: PropertyBindingClaim): OwnerMessage | null {
  const property = `${claim.buildingName} ${claim.unitName} ${claim.roomName}`
  if (claim.claimStatus === 'APPROVED' || claim.claimStatus === 'AUTO_APPROVED') {
    return {
      id: `property-${claim.claimId}-${claim.claimStatus}`,
      cat: 'system',
      title: claim.claimStatus === 'AUTO_APPROVED' ? '房产绑定成功' : '房产绑定审核通过',
      body: `${property} 已完成产权核验，可参与投票并查看对应小区账务。`,
      time: formatTime(claim.reviewedAt ?? claim.createTime),
      unread: true
    }
  }
  if (claim.claimStatus === 'REJECTED') {
    return {
      id: `property-${claim.claimId}-rejected`,
      cat: 'system',
      title: '房产绑定审核被驳回',
      body: `${property} 未通过人工核销。原因：${claim.rejectReason ?? '证明材料不符合要求'}。`,
      time: formatTime(claim.reviewedAt ?? claim.createTime),
      unread: true
    }
  }
  if (claim.claimStatus === 'PENDING_VERIFY') {
    return {
      id: `property-${claim.claimId}-pending`,
      cat: 'system',
      title: '房产绑定审核中',
      body: `${property} 已进入居委会/业委会人工核销，请等待审核结果。`,
      time: formatTime(claim.createTime),
      unread: false
    }
  }
  return null
}

function formatTime(value?: string | null): string {
  if (!value) return '刚刚'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value.slice(0, 10)
  const now = new Date()
  if (date.toDateString() === now.toDateString()) {
    return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
  }
  return `${date.getMonth() + 1}-${date.getDate()}`
}
