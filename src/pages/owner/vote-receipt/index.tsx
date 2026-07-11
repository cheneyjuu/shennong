import { View, Text, Button } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'

const CHOICE_META: Record<string, { label: string; color: string }> = {
  SUPPORT: { label: '赞成', color: '#2E9E5B' },
  AGAINST: { label: '反对', color: '#D14343' },
  ABSTAIN: { label: '弃权', color: '#5A6677' }
}

/**
 * 投票成功页——对齐 shennong 设计稿 VoteConfirm.tsx 的 done 状态。
 *
 * 设计要点：
 * - 顶部居中绿色圆形勾选图标（96×96 + 浅绿底）
 * - 「投票成功」大标题 + 副标题说明
 * - 蓝底胶囊：「0x9e2c...4f7a 存证成功」
 * - 底部「返回议事大厅」按钮
 */
export default function VoteReceipt() {
  const router = useRouter()
  const { subjectId, voteId, choice, assembly } = router.params
  const m = CHOICE_META[choice ?? ''] ?? CHOICE_META.SUPPORT
  const isAssembly = assembly === '1'

  function backToList() {
    Taro.reLaunch({ url: '/pages/owner/voting-list/index' })
  }

  return (
    <View className="min-h-screen flex flex-col bg-white">
      <MockStatusBar />
      <View
        className="flex-1 flex flex-col items-center justify-center text-center"
        style={{ padding: '80rpx 80rpx 0' }}
      >
        {/* 绿色圆形勾选 */}
        <View
          className="flex items-center justify-center"
          style={{
            width: '192rpx',
            height: '192rpx',
            borderRadius: '999rpx',
            backgroundColor: '#E6F4EC'
          }}
        >
          <MiniIcon name="check" size={112} color="#2E9E5B" stroke={4} />
        </View>

        <Text
          style={{
            fontSize: '46rpx',
            fontWeight: 700,
            color: '#1A2230',
            marginTop: '48rpx',
            display: 'block'
          }}
        >
          投票成功
        </Text>
        <Text
          style={{
            fontSize: '28rpx',
            color: '#5A6677',
            marginTop: '24rpx',
            lineHeight: 1.7,
            display: 'block'
          }}
        >
          您已对该议题投出「
          <Text style={{ color: m.color, fontWeight: 600 }}>{m.label}</Text>
          」票，{isAssembly ? '业主大会电子签名表决记录已保存。' : '投票记录已加密上链存证，可在「我的投票历史」中查看。'}
        </Text>

        {/* 司法链存证胶囊 */}
        <View
          className="flex items-center"
          style={{
            gap: '16rpx',
            marginTop: '32rpx',
            padding: '16rpx 28rpx',
            borderRadius: '999rpx',
            backgroundColor: '#EAF1FB'
          }}
        >
          <MiniIcon name="link" size={28} color="#1B4F9C" stroke={2} />
          <Text style={{ fontSize: '24rpx', color: '#1B4F9C', fontFamily: 'monospace' }}>
            {`0x${(voteId ?? '0000').toString().padStart(4, '0')}...${(subjectId ?? '0000').toString().slice(-4).padStart(4, '0')} 存证成功`}
          </Text>
        </View>

      </View>

      <View style={{ padding: '0 56rpx 80rpx' }}>
        <Button
          onClick={backToList}
          style={{
            height: '96rpx',
            borderRadius: '16rpx',
            backgroundColor: '#2E9E5B',
            color: '#FFFFFF',
            fontSize: '30rpx',
            fontWeight: 600,
            lineHeight: '96rpx'
          }}
        >
          返回议事大厅
        </Button>
      </View>
    </View>
  )
}
