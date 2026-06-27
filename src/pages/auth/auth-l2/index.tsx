import { View, Text, Input, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useState } from 'react'

/**
 * L2 实名认证页——对齐 shennong 设计稿 AuthL2.tsx。
 *
 * 布局：
 * 1. 顶部提示「信息经国密加密存储，仅用于业主身份核验」
 * 2. 身份证 OCR 拍照区（虚线蓝框，扫描成功后变绿）
 * 3. 姓名 + 身份证号输入卡片
 * 4. 底部「提交实名认证」按钮（绿色）
 *
 * MVP 占位：点击拍照区直接 mock 识别成功，自动填充演示数据。
 */
export default function AuthL2() {
  const [name, setName] = useState('')
  const [idno, setIdno] = useState('')
  const [scanned, setScanned] = useState(false)
  const ok = name.length >= 2 && idno.length >= 15 && scanned

  function mockOcr() {
    setScanned(true)
    setName('张伟')
    setIdno('3201**********1234')
    Taro.showToast({ title: '识别成功（mock）', icon: 'success' })
  }

  function submit() {
    if (!ok) return
    Taro.showToast({ title: '实名认证成功', icon: 'success' })
    setTimeout(() => Taro.navigateBack(), 1000)
  }

  return (
    <View className="min-h-screen" style={{ backgroundColor: '#F4F6FA', padding: '0 32rpx 48rpx' }}>
      {/* 顶部提示 */}
      <View
        className="flex items-center"
        style={{ gap: '12rpx', padding: '28rpx 8rpx 0' }}
      >
        <Text style={{ fontSize: '28rpx', color: '#2E9E5B' }}>🛡</Text>
        <Text style={{ fontSize: '24rpx', color: '#5A6677' }}>
          信息经国密加密存储，仅用于业主身份核验
        </Text>
      </View>

      {/* OCR 拍照区 */}
      <View
        className="bg-white"
        style={{
          marginTop: '24rpx',
          padding: '32rpx',
          borderRadius: '24rpx',
          boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
        }}
      >
        <Text
          style={{
            fontSize: '28rpx',
            fontWeight: 600,
            color: '#1A2230',
            marginBottom: '24rpx',
            display: 'block'
          }}
        >
          身份证人像面
        </Text>
        <View
          onClick={mockOcr}
          className="flex flex-col items-center justify-center"
          style={{
            height: '336rpx',
            borderRadius: '24rpx',
            border: scanned ? '3rpx solid #2E9E5B' : '3rpx dashed #D9E6F8',
            backgroundColor: scanned ? '#E6F4EC' : '#EAF1FB'
          }}
        >
          {scanned ? (
            <>
              <View
                className="flex items-center justify-center"
                style={{
                  width: '96rpx',
                  height: '96rpx',
                  borderRadius: '999rpx',
                  backgroundColor: '#2E9E5B'
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: '52rpx', fontWeight: 700 }}>✓</Text>
              </View>
              <Text
                style={{
                  fontSize: '26rpx',
                  color: '#2E9E5B',
                  marginTop: '20rpx',
                  fontWeight: 600
                }}
              >
                识别成功，信息已自动填充
              </Text>
            </>
          ) : (
            <>
              <Text style={{ fontSize: '80rpx', color: '#1B4F9C' }}>🆔</Text>
              <Text
                style={{
                  fontSize: '28rpx',
                  color: '#1B4F9C',
                  marginTop: '20rpx',
                  fontWeight: 600
                }}
              >
                点击拍摄 / 上传身份证
              </Text>
              <Text style={{ fontSize: '22rpx', color: '#5A6677', marginTop: '8rpx' }}>
                📷 自动 OCR 识别
              </Text>
            </>
          )}
        </View>
      </View>

      {/* 姓名 + 身份证号输入 */}
      <View
        className="bg-white"
        style={{
          marginTop: '24rpx',
          padding: '32rpx',
          borderRadius: '24rpx',
          boxShadow: '0 2rpx 16rpx rgba(20,60,120,0.06)'
        }}
      >
        <Text style={{ fontSize: '26rpx', color: '#5A6677', display: 'block' }}>真实姓名</Text>
        <Input
          placeholder="请输入姓名"
          value={name}
          onInput={(e) => setName(e.detail.value)}
          style={{
            marginTop: '16rpx',
            height: '96rpx',
            borderRadius: '16rpx',
            backgroundColor: '#F4F6FA',
            padding: '0 28rpx',
            fontSize: '32rpx'
          }}
        />
        <Text
          style={{
            fontSize: '26rpx',
            color: '#5A6677',
            display: 'block',
            marginTop: '32rpx'
          }}
        >
          身份证号
        </Text>
        <Input
          placeholder="请输入 18 位身份证号"
          value={idno}
          onInput={(e) => setIdno(e.detail.value)}
          style={{
            marginTop: '16rpx',
            height: '96rpx',
            borderRadius: '16rpx',
            backgroundColor: '#F4F6FA',
            padding: '0 28rpx',
            fontSize: '32rpx'
          }}
        />
      </View>

      <Button
        disabled={!ok}
        onClick={submit}
        style={{
          marginTop: '48rpx',
          height: '96rpx',
          borderRadius: '16rpx',
          backgroundColor: ok ? '#2E9E5B' : '#C5CFDD',
          color: '#FFFFFF',
          fontSize: '30rpx',
          fontWeight: 600,
          lineHeight: '96rpx'
        }}
      >
        提交实名认证
      </Button>
      <Text
        className="text-center"
        style={{
          display: 'block',
          fontSize: '22rpx',
          color: '#8A93A2',
          marginTop: '24rpx',
          lineHeight: 1.6
        }}
      >
        提交即表示同意将上述信息与公安实名库进行一致性核验
      </Text>
    </View>
  )
}
