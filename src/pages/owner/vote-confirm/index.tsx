/**
 * 关联业务：普通公开议题的业主线上确认投票页。
 *
 * 业主大会当前只允许书面征求意见和纸质投票；发现业主大会表决包时，
 * 必须跳转至只读披露页，不能在此提交线上投票或电子签名。
 */
import { View, Text, Textarea, Button, ScrollView } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useState } from 'react'
import useStore from '@/lib/store'
import {
  castVote,
  getOwnerSubject,
  type OwnerSubject,
  type SubjectType,
  type VoteChoice
} from '@/lib/owner-voting'
import { listMyProperties, ownerPropertyTitle, type OwnerProperty } from '@/lib/owner-properties'
import { uploadSignature } from '@/lib/attestation'
import { SignaturePad } from '@/components/signature-pad/SignaturePad'
import { ApiError } from '@/lib/api'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon, { type MiniIconName } from '@/components/common/MiniIcon'

const TYPE_META: Record<SubjectType, { label: string; color: string; soft: string }> = {
  GENERAL: { label: '一般决议', color: '#1B4F9C', soft: '#EAF1FB' },
  MAJOR: { label: '重大决议', color: '#D14343', soft: '#FBEAEA' },
  ELECTION: { label: '业委会选举', color: '#0E9DA8', soft: '#E2F4F5' }
}

const CHOICE_META: Record<VoteChoice, { label: string; color: string; icon: MiniIconName }> = {
  SUPPORT: { label: '赞成', color: '#2E9E5B', icon: 'thumb-up' },
  AGAINST: { label: '反对', color: '#D14343', icon: 'thumb-down' },
  ABSTAIN: { label: '弃权', color: '#5A6677', icon: 'minus-circle' }
}

export default function VoteConfirm() {
  const router = useRouter()
  const subjectId = Number(router.params.id)
  const choice = router.params.choice as VoteChoice
  const user = useStore((s) => s.user)
  const activeOpid = useStore((s) => s.activeOpid)
  const saveVoteDraft = useStore((s) => s.saveVoteDraft)

  const [subject, setSubject] = useState<OwnerSubject | null>(null)
  const [properties, setProperties] = useState<OwnerProperty[]>([])
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [showSignature, setShowSignature] = useState(false)

  useDidShow(async () => {
    setLoading(true)
    try {
      const [s, props] = await Promise.all([getOwnerSubject(subjectId), listMyProperties()])
      // 关联业务：业主大会当前仅办理纸质投票，不能进入普通议题的线上确认页。
      if (s.assemblyPackage?.packageId) {
        Taro.redirectTo({
          url: `/pages/owner/assembly-disclosure/index?packageId=${s.assemblyPackage.packageId}`
        })
        return
      }
      setSubject(s)
      setProperties(props)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  })

  const activeProperty = properties.find((p) => p.opid === activeOpid) ?? properties[0]
  const meta = subject ? TYPE_META[subject.subjectType] : null
  const choiceMeta = CHOICE_META[choice] ?? CHOICE_META.SUPPORT
  const isMajor = subject?.subjectType === 'MAJOR'
  const authLevel = user?.auth_level ?? 0

  if (loading || !subject || !meta) {
    return (
      <View
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: '#F4F6FA' }}
      >
        <Text style={{ color: '#8A93A2' }}>加载中...</Text>
      </View>
    )
  }

  function ensureCanSubmit(): boolean {
    if (!activeProperty) {
      Taro.navigateTo({ url: '/pages/owner/property-list/index' })
      return false
    }
    if (isMajor && authLevel < 3) {
      saveVoteDraft({ subjectId, choice })
      const returnTo = encodeURIComponent(`/pages/owner/vote-confirm/index?id=${subjectId}&choice=${choice}`)
      Taro.navigateTo({ url: `/pages/auth/auth-l3-face/index?return=${returnTo}` })
      return false
    }
    if (!isMajor && authLevel < 2) {
      saveVoteDraft({ subjectId, choice })
      Taro.navigateTo({ url: '/pages/auth/auth-l2/index' })
      return false
    }
    return true
  }

  async function submit(signatureHash: string | null) {
    if (!activeProperty || !ensureCanSubmit()) return
    setSubmitting(true)
    try {
      const ack = await castVote(subjectId, {
        opid: activeProperty.opid,
        choice,
        signatureHash,
        voteChannel: 'ONLINE'
      })
      saveVoteDraft(null)
      Taro.redirectTo({
        url: `/pages/owner/vote-receipt/index?subjectId=${subjectId}&voteId=${ack.voteId}&choice=${choice}`
      })
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : '投票失败'
      Taro.showToast({ title: msg, icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  async function onSignatureComplete(base64: string) {
    setShowSignature(false)
    try {
      Taro.showLoading({ title: '上传签名...' })
      const { signatureHash } = await uploadSignature(base64)
      Taro.hideLoading()
      await submit(signatureHash)
    } catch (e) {
      Taro.hideLoading()
      Taro.showToast({ title: e instanceof Error ? e.message : '签名上传失败', icon: 'none' })
    }
  }

  function onSubmit() {
    if (!ensureCanSubmit()) return
    if (isMajor) {
      setShowSignature(true)
      return
    }
    submit(null)
  }

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: '#F4F6FA' }}>
      <OwnerNavHeader title="确认投票" />
      <ScrollView scrollY className="flex-1" style={{ minHeight: 0 }}>
        <View style={{ padding: '24rpx 32rpx calc(184rpx + env(safe-area-inset-bottom))' }}>
        <View
          className="bg-white"
          style={{
            padding: '32rpx',
            borderRadius: '24rpx',
            boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
          }}
        >
          <View
            style={{
              alignSelf: 'flex-start',
              display: 'inline-flex',
              padding: '4rpx 14rpx',
              borderRadius: '12rpx',
              backgroundColor: meta.soft
            }}
          >
            <Text style={{ fontSize: '22rpx', color: meta.color, fontWeight: 600 }}>
              {meta.label}
            </Text>
          </View>
          <Text
            style={{
              display: 'block',
              fontSize: '30rpx',
              fontWeight: 600,
              color: '#1A2230',
              marginTop: '16rpx',
              lineHeight: 1.45
            }}
          >
            {subject.title}
          </Text>
        </View>

        <View
          className="bg-white"
          style={{
            marginTop: '24rpx',
            padding: '32rpx',
            borderRadius: '24rpx',
            boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
          }}
        >
          <Text style={{ display: 'block', fontSize: '26rpx', color: '#5A6677', marginBottom: '24rpx' }}>
            我的表决意见
          </Text>
          <View
            className="flex items-center"
            style={{
              gap: '24rpx',
              padding: '28rpx',
              borderRadius: '20rpx',
              backgroundColor: `${choiceMeta.color}12`
            }}
          >
            <View
              className="flex items-center justify-center"
              style={{
                width: '56rpx',
                height: '56rpx',
                borderRadius: '999rpx',
                backgroundColor: `${choiceMeta.color}1F`
              }}
            >
              <MiniIcon name={choiceMeta.icon} size={34} color={choiceMeta.color} stroke={3} />
            </View>
            <Text style={{ fontSize: '40rpx', fontWeight: 700, color: choiceMeta.color }}>
              {choiceMeta.label}
            </Text>
          </View>
        </View>

        <View
          className="bg-white"
          style={{
            marginTop: '24rpx',
            padding: '32rpx',
            borderRadius: '24rpx',
            boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
          }}
        >
          <View className="flex items-center" style={{ gap: '24rpx' }}>
            <View
              className="flex items-center justify-center shrink-0"
              style={{
                width: '80rpx',
                height: '80rpx',
                borderRadius: '20rpx',
                backgroundColor: '#EAF1FB'
              }}
            >
              <MiniIcon name="home" size={38} color="#1B4F9C" />
            </View>
            <View className="flex-1">
              <Text style={{ display: 'block', fontSize: '28rpx', fontWeight: 600, color: '#1A2230' }}>
                {activeProperty ? ownerPropertyTitle(activeProperty) : '未选择表决房产'}
              </Text>
              <Text style={{ display: 'block', fontSize: '24rpx', color: '#5A6677', marginTop: '4rpx' }}>
                专有面积 {activeProperty?.buildAreaSqm ?? '-'} ㎡ · 该面积将计入双过半核算
              </Text>
            </View>
          </View>
        </View>

        <View
          className="bg-white"
          style={{
            marginTop: '24rpx',
            padding: '28rpx',
            borderRadius: '24rpx',
            backgroundColor: '#E6F4EC',
            boxShadow: 'none'
          }}
        >
          <View className="flex items-center" style={{ gap: '16rpx' }}>
            <MiniIcon name="check" size={34} color="#2E9E5B" stroke={4} />
            <Text style={{ fontSize: '26rpx', color: '#2E9E5B', fontWeight: 600 }}>
              {isMajor
                ? 'L3 刷脸认证已通过，可对重大决议投票'
                : `L${authLevel} 实名认证已通过`}
            </Text>
          </View>
        </View>

        <View
          className="bg-white"
          style={{
            marginTop: '24rpx',
            padding: '32rpx',
            borderRadius: '24rpx',
            boxShadow: '0 2rpx 4rpx rgba(20,40,80,0.04), 0 12rpx 32rpx -20rpx rgba(20,40,80,0.10)'
          }}
        >
          <Text style={{ display: 'block', fontSize: '26rpx', color: '#5A6677', marginBottom: '16rpx' }}>
            投票理由（选填，匿名公示）
          </Text>
          <Textarea
            value={reason}
            onInput={(e) => setReason(e.detail.value)}
            maxlength={200}
            placeholder="可简要说明您的考虑，将匿名展示供其他业主参考..."
            style={{
              width: '100%',
              height: '176rpx',
              borderRadius: '16rpx',
              backgroundColor: '#F4F6FA',
              padding: '24rpx',
              fontSize: '28rpx',
              lineHeight: 1.6,
              boxSizing: 'border-box'
            }}
          />
        </View>

        <Text
          style={{
            display: 'block',
            textAlign: 'center',
            fontSize: '24rpx',
            color: '#8A93A2',
            marginTop: '32rpx',
            lineHeight: 1.6
          }}
        >
          投票一经提交不可撤销，请确认无误。每套房产对同一议题仅可投一次。
        </Text>
        </View>
      </ScrollView>

      <View
        className="bg-white"
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          borderTop: '1rpx solid #ECEEF2',
          padding: '32rpx 32rpx calc(56rpx + env(safe-area-inset-bottom))'
        }}
      >
        <Button
          loading={submitting}
          disabled={submitting}
          onClick={onSubmit}
          style={{
            height: '96rpx',
            borderRadius: '16rpx',
            backgroundColor: '#1B4F9C',
            color: '#FFFFFF',
            fontSize: '32rpx',
            fontWeight: 600,
            lineHeight: '96rpx'
          }}
        >
          确认提交投票
        </Button>
      </View>

      {showSignature && (
        <View
          className="fixed inset-0 z-50 flex items-end"
          style={{ backgroundColor: 'rgba(15,25,45,0.45)' }}
        >
          <View
            className="w-full bg-white"
            style={{ borderTopLeftRadius: '40rpx', borderTopRightRadius: '40rpx' }}
          >
            <SignaturePad
              onComplete={onSignatureComplete}
              onCancel={() => setShowSignature(false)}
            />
          </View>
        </View>
      )}
    </View>
  )
}
