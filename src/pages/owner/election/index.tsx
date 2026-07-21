// 关联业务：业主查看业委会候选人，并在完成 L3 活体实名认证后在线投票。
import { View, Text, ScrollView, Button } from '@tarojs/components'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { useMemo, useState } from 'react'
import useStore from '@/lib/store'
import {
  castVote,
  getOwnerSubject,
  listCandidates,
  type Candidate,
  type OwnerSubject
} from '@/lib/owner-voting'
import { listMyProperties, ownerPropertyTitle, type OwnerProperty } from '@/lib/owner-properties'
import MockStatusBar from '@/components/common/MockStatusBar'
import OwnerNavHeader from '@/components/common/OwnerNavHeader'
import MiniIcon from '@/components/common/MiniIcon'
import { hasRequiredOwnerVotingAuth, ownerVotingAuthPath } from '@/lib/owner-voting-auth'

const COLOR = {
  ink: '#1A2230',
  gray: '#5A6677',
  grayLight: '#8A93A2',
  line: '#ECEEF2',
  bg: '#F4F6FA',
  teal: '#0E9DA8',
  tealSoft: '#E2F4F5',
  green: '#2E9E5B',
  amber: '#E08A1E',
  blue: '#1B4F9C'
}

function fmtCountdown(iso: string | null): string {
  if (!iso) return '未设置'
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return '已截止'
  const days = Math.floor(ms / 86400000)
  if (days >= 1) return `剩 ${days} 天`
  const hours = Math.floor(ms / 3600000)
  return hours >= 1 ? `剩 ${hours} 小时` : '不到 1 小时'
}

function candidateName(candidate: Candidate): string {
  return candidate.name || candidate.nickName || `候选人 ${candidate.candidateId}`
}

export default function OwnerElection() {
  const router = useRouter()
  const subjectId = Number(router.params.id)
  const activeOpid = useStore((s) => s.activeOpid)
  const setActiveOpid = useStore((s) => s.setActiveOpid)
  const authLevel = useStore((s) => s.user?.auth_level ?? 1)
  const [subject, setSubject] = useState<OwnerSubject | null>(null)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [properties, setProperties] = useState<OwnerProperty[]>([])
  const [picked, setPicked] = useState<number[]>([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)

  async function reload() {
    setLoading(true)
    try {
      const [nextSubject, nextCandidates, nextProperties] = await Promise.all([
        getOwnerSubject(subjectId),
        listCandidates(subjectId),
        listMyProperties()
      ])
      setSubject(nextSubject)
      setCandidates(nextCandidates)
      setProperties(nextProperties)
      if (activeOpid == null && nextProperties.length > 0) {
        setActiveOpid(nextProperties[0].opid)
      }
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '加载失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    reload()
  })

  const currentOpid = activeOpid ?? properties[0]?.opid ?? null
  const currentProperty = properties.find((item) => item.opid === currentOpid) ?? properties[0]
  const max = subject?.maxWinners ?? 5
  const canSubmit = picked.length > 0 && currentOpid != null && !submitting

  const propertyText = useMemo(() => {
    if (!currentProperty) return '未关联房产'
    return ownerPropertyTitle(currentProperty)
  }, [currentProperty])

  function toggle(candidateId: number) {
    setPicked((items) => {
      if (items.includes(candidateId)) return items.filter((item) => item !== candidateId)
      if (items.length >= max) return items
      return [...items, candidateId]
    })
  }

  async function submit() {
    if (!canSubmit || !currentOpid) return
    if (!hasRequiredOwnerVotingAuth(authLevel, 'COMMITTEE_ELECTION')) {
      Taro.navigateTo({
        url: ownerVotingAuthPath(
          'COMMITTEE_ELECTION',
          `/pages/owner/election/index?id=${subjectId}`
        )
      })
      return
    }
    setSubmitting(true)
    try {
      for (const candidateId of picked) {
        await castVote(subjectId, {
          opid: currentOpid,
          targetId: candidateId,
          choice: 'SUPPORT',
          voteChannel: 'ONLINE'
        })
      }
      setDone(true)
    } catch (e) {
      Taro.showToast({ title: e instanceof Error ? e.message : '投票失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <View className="min-h-screen bg-white flex flex-col">
        <MockStatusBar />
        <View className="flex-1 flex flex-col items-center justify-center" style={{ padding: '0 80rpx', textAlign: 'center' }}>
          <View
            className="flex items-center justify-center"
            style={{ width: '192rpx', height: '192rpx', borderRadius: '999rpx', backgroundColor: COLOR.tealSoft }}
          >
            <MiniIcon name="check" size={116} color={COLOR.teal} stroke={7} />
          </View>
          <Text style={{ display: 'block', fontSize: '46rpx', fontWeight: 700, color: COLOR.ink, marginTop: '48rpx' }}>
            投票成功
          </Text>
          <Text style={{ display: 'block', fontSize: '28rpx', color: COLOR.gray, marginTop: '24rpx', lineHeight: 1.7 }}>
            您已为 {picked.length} 名候选人投票，选举结果将在投票截止后依法公示。
          </Text>
        </View>
        <View style={{ padding: '0 56rpx 80rpx' }}>
          <Button
            onClick={() => Taro.switchTab({ url: '/pages/owner/voting-list/index' })}
            style={{
              height: '96rpx',
              borderRadius: '16rpx',
              backgroundColor: COLOR.teal,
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

  return (
    <View className="min-h-screen flex flex-col" style={{ backgroundColor: COLOR.bg }}>
      <OwnerNavHeader title="业委会选举" />

      <ScrollView scrollY className="flex-1">
        <View style={{ padding: '24rpx 32rpx 240rpx' }}>
          {loading || !subject ? (
            <Text style={{ display: 'block', textAlign: 'center', color: COLOR.grayLight, padding: '120rpx 0' }}>
              加载中…
            </Text>
          ) : (
            <>
              <View
                className="bg-white"
                style={{ padding: '32rpx', borderRadius: '24rpx', boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)' }}
              >
                <Text
                  style={{
                    display: 'inline-block',
                    padding: '6rpx 14rpx',
                    borderRadius: '8rpx',
                    backgroundColor: COLOR.tealSoft,
                    fontSize: '22rpx',
                    fontWeight: 600,
                    color: COLOR.teal
                  }}
                >
                  业委会选举
                </Text>
                <Text
                  style={{
                    display: 'block',
                    fontSize: '34rpx',
                    fontWeight: 700,
                    color: COLOR.ink,
                    marginTop: '16rpx',
                    lineHeight: 1.45
                  }}
                >
                  {subject.title}
                </Text>
                <View className="flex items-center" style={{ gap: '32rpx', marginTop: '20rpx' }}>
                  <Text style={{ fontSize: '25rpx', color: COLOR.gray }}>
                    应选 {max} 名 · {candidates.length} 名候选人
                  </Text>
                  <Text style={{ fontSize: '25rpx', color: COLOR.amber }}>
                    {fmtCountdown(subject.voteEndAt)}
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: '24rpx', padding: '24rpx', borderRadius: '24rpx', backgroundColor: COLOR.tealSoft }}>
                <Text style={{ display: 'block', fontSize: '25rpx', color: '#0A6F77', lineHeight: 1.6 }}>
                  请勾选您支持的候选人，最多可投 {max} 名。已选 {picked.length}/{max}。
                </Text>
              </View>

              <View className="flex flex-col" style={{ gap: '24rpx', marginTop: '24rpx' }}>
                {candidates.map((candidate) => {
                  const name = candidateName(candidate)
                  const on = picked.includes(candidate.candidateId)
                  const isPartyMember = candidate.partyMember === true || candidate.partyMember === 1
                  return (
                    <View
                      key={candidate.candidateId}
                      className="bg-white"
                      onClick={() => toggle(candidate.candidateId)}
                      style={{
                        padding: '28rpx',
                        borderRadius: '24rpx',
                        border: on ? `3rpx solid ${COLOR.teal}` : '3rpx solid transparent',
                        boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
                      }}
                    >
                      <View className="flex items-center" style={{ gap: '24rpx' }}>
                        <View
                          className="flex items-center justify-center shrink-0"
                          style={{
                            width: '92rpx',
                            height: '92rpx',
                            borderRadius: '999rpx',
                            backgroundColor: COLOR.tealSoft
                          }}
                        >
                          <Text style={{ fontSize: '36rpx', fontWeight: 700, color: COLOR.teal }}>
                            {name.slice(0, 1)}
                          </Text>
                        </View>
                        <View className="flex-1" style={{ minWidth: 0 }}>
                          <View className="flex items-center" style={{ gap: '16rpx' }}>
                            <Text style={{ fontSize: '30rpx', fontWeight: 600, color: COLOR.ink }}>{name}</Text>
                            <Text style={{ fontSize: '23rpx', color: COLOR.grayLight }}>
                              {isPartyMember ? '党员候选人' : `UID ${candidate.uid}`}
                            </Text>
                          </View>
                          <Text style={{ display: 'block', fontSize: '25rpx', color: COLOR.gray, marginTop: '8rpx', lineHeight: 1.5 }}>
                            {candidate.manifesto || '候选人已通过资格审查，承诺依法履行业委会委员职责。'}
                          </Text>
                        </View>
                        <View
                          className="flex items-center justify-center shrink-0"
                          style={{
                            width: '48rpx',
                            height: '48rpx',
                            borderRadius: '12rpx',
                            backgroundColor: on ? COLOR.teal : 'transparent',
                            border: on ? 'none' : `3rpx solid ${COLOR.line}`
                          }}
                        >
                          {on && <MiniIcon name="check" size={30} color="#FFFFFF" stroke={4} />}
                        </View>
                      </View>
                    </View>
                  )
                })}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <View
        className="bg-white"
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          padding: '24rpx 32rpx calc(56rpx + env(safe-area-inset-bottom))',
          borderTop: `1rpx solid ${COLOR.line}`,
          boxShadow: '0 -16rpx 48rpx -32rpx rgba(0,0,0,0.2)'
        }}
      >
        <View className="flex items-center" style={{ gap: '12rpx', marginBottom: '20rpx' }}>
          <MiniIcon name="shield" size={28} color={authLevel >= 3 ? COLOR.green : COLOR.amber} stroke={2} />
          <Text style={{ fontSize: '24rpx', color: COLOR.gray }}>
            {authLevel >= 3 ? `L3 活体实名认证已通过 · ${propertyText}` : '业委会选举线上投票需 L3 活体实名认证'}
          </Text>
        </View>
        <Button
          disabled={!canSubmit}
          loading={submitting}
          onClick={submit}
          style={{
            height: '96rpx',
            borderRadius: '16rpx',
            backgroundColor: canSubmit ? COLOR.teal : '#C5CFDD',
            color: '#FFFFFF',
            fontSize: '30rpx',
            fontWeight: 600,
            lineHeight: '96rpx'
          }}
        >
          确认投票（已选 {picked.length} 名）
        </Button>
      </View>
    </View>
  )
}
