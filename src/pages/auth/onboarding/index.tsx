/**
 * 关联业务：业主首次进入小程序时的社区自治启动页。
 * 以可感知的小区场景、核心服务价值和低干扰的原生动效，帮助业主先进入首页浏览，再按需授权手机号。
 */
import { Button, Image, Text, View } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useEffect, useState } from 'react'
import MockStatusBar from '@/components/common/MockStatusBar'
import MiniIcon from '@/components/common/MiniIcon'
import communityCourtyard from '@/assets/onboarding/community-courtyard-launch.jpg'

const TRUST_POINTS = [
  { icon: 'shield' as const, title: '身份清晰', desc: '按房产与身份进入服务' },
  { icon: 'vote' as const, title: '共同参与', desc: '议事与表决有序进行' },
  { icon: 'lock' as const, title: '过程可查', desc: '重要操作留存记录' }
]

function goHome() {
  Taro.reLaunch({ url: '/pages/owner/home/index' })
}

export default function Onboarding() {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 24)
    return () => clearTimeout(timer)
  }, [])

  return (
    <View className={`launch-screen${ready ? ' is-ready' : ''}`}>
      <Image className="launch-backdrop" src={communityCourtyard} mode="aspectFill" />
      <View className="launch-scrim" />

      <View className="launch-content">
        <MockStatusBar light />

        <View className="launch-topbar launch-animate launch-topbar-enter">
          <View className="launch-wordmark">
            <View className="launch-wordmark-mark">
              <Text>盘</Text>
            </View>
            <Text>盘古 · 业主自治</Text>
          </View>
          <Text className="launch-skip motion-press" onClick={goHome}>
            跳过
          </Text>
        </View>

        <View className="launch-main">
          <View className="launch-brand-row launch-animate launch-brand-enter">
            <View className="launch-shield-mark">
              <MiniIcon name="shield" size={66} color="#FFFFFF" stroke={3} />
            </View>
            <View>
              <Text className="launch-eyebrow">社区共同事务服务</Text>
              <Text className="launch-brand-name">盘古</Text>
            </View>
          </View>

          <Text className="launch-title launch-animate launch-title-enter">
            把社区的事，{`\n`}办在阳光下
          </Text>
          <Text className="launch-description launch-animate launch-description-enter">
            从身份核验、物业报修到业主表决，重要事项由业主共同参与，也让每一步都有记录。
          </Text>

          <View className="launch-trust-list launch-animate launch-trust-enter">
            {TRUST_POINTS.map((point, index) => (
              <View className={`launch-trust-item launch-trust-item-${index + 1}`} key={point.title}>
                <MiniIcon name={point.icon} size={34} color="#C6D9F3" stroke={2.6} />
                <View className="launch-trust-copy">
                  <Text className="launch-trust-title">{point.title}</Text>
                  <Text className="launch-trust-desc">{point.desc}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        <View className="launch-footer launch-animate launch-footer-enter">
          <Text className="launch-footer-hint">进入后可在“我的”授权微信手机号，查看本人社区服务</Text>
          <Button className="launch-primary motion-press" onClick={goHome}>
            <Text>进入社区</Text>
            <MiniIcon name="chevron-right" size={36} color="#173D72" stroke={3} />
          </Button>
        </View>
      </View>
    </View>
  )
}
