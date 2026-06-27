import { View, Canvas, Text, Button } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { useRef, useState } from 'react'

interface Props {
  /** Canvas 高度 rpx；宽度自适应父容器 */
  heightRpx?: number
  /** 签名完成回调，参数为 base64（去掉 data: 前缀） */
  onComplete: (base64: string) => void
  onCancel: () => void
}

/**
 * 手写签名 Canvas——Taro <Canvas> + Touch 事件 + 贝塞尔平滑。
 *
 * 设计要点：
 * - 用 quadraticCurveTo 把相邻三点中点连成贝塞尔曲线，避免直线段锯齿；
 * - `canvas-id` + `wx.canvasToTempFilePath` 导出（Taro.canvasToTempFilePath）；
 * - 笔触色固定政务蓝 #143C78，3rpx 粗细；
 * - 「清空」按钮调 ctx.clearRect 重置。
 */
export function SignaturePad({ heightRpx = 480, onComplete, onCancel }: Props) {
  const ctxRef = useRef<Taro.CanvasContext | null>(null)
  const pointsRef = useRef<{ x: number; y: number }[]>([])
  const [hasInk, setHasInk] = useState(false)
  const canvasId = 'signature-canvas'

  function ensureCtx() {
    if (!ctxRef.current) {
      const ctx = Taro.createCanvasContext(canvasId)
      ctx.setStrokeStyle('#143C78')
      ctx.setLineWidth(3)
      ctx.setLineCap('round')
      ctx.setLineJoin('round')
      ctxRef.current = ctx
    }
    return ctxRef.current
  }

  function onTouchStart(e: any) {
    const t = e.touches[0]
    pointsRef.current = [{ x: t.x, y: t.y }]
  }

  function onTouchMove(e: any) {
    const t = e.touches[0]
    const pts = pointsRef.current
    pts.push({ x: t.x, y: t.y })
    if (pts.length < 3) return

    const ctx = ensureCtx()
    const n = pts.length
    const p0 = pts[n - 3]
    const p1 = pts[n - 2]
    const p2 = pts[n - 1]
    // 中点平滑
    const m1 = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 }
    const m2 = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }
    ctx.beginPath()
    ctx.moveTo(m1.x, m1.y)
    ctx.quadraticCurveTo(p1.x, p1.y, m2.x, m2.y)
    ctx.stroke()
    ctx.draw(true)
    if (!hasInk) setHasInk(true)
  }

  function onTouchEnd() {
    pointsRef.current = []
  }

  function clear() {
    const ctx = ensureCtx()
    // Taro 小程序无 ctx.canvas，clearRect 用很大的矩形覆盖
    ctx.clearRect(0, 0, 1000, 1000)
    ctx.draw()
    setHasInk(false)
    pointsRef.current = []
  }

  async function complete() {
    if (!hasInk) {
      Taro.showToast({ title: '请先签名', icon: 'none' })
      return
    }
    try {
      const res = await Taro.canvasToTempFilePath({ canvasId, fileType: 'png' })
      const fs = Taro.getFileSystemManager()
      const base64 = fs.readFileSync(res.tempFilePath, 'base64') as string
      onComplete(base64)
    } catch (e) {
      Taro.showToast({ title: '签名导出失败', icon: 'none' })
    }
  }

  return (
    <View className="bg-white">
      <View className="px-4 py-3 border-b border-neutral-200">
        <Text className="text-base font-semibold text-neutral-900">手写签名</Text>
        <Text className="block mt-1 text-xs text-neutral-700">
          请在下方空白区域签下您的姓名，签名将作为本次投票的法律凭证。
        </Text>
      </View>
      <Canvas
        canvasId={canvasId}
        id={canvasId}
        className="block w-full bg-neutral-50"
        style={{ height: `${heightRpx}rpx` }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        disableScroll
      />
      <View className="grid grid-cols-3 gap-2 p-4">
        <Button className="bg-neutral-200 text-neutral-700 rounded-btn" onClick={onCancel}>
          取消
        </Button>
        <Button className="bg-neutral-200 text-neutral-700 rounded-btn" onClick={clear}>
          清空重签
        </Button>
        <Button
          className="bg-primary text-white rounded-btn"
          disabled={!hasInk}
          onClick={complete}
        >
          确认签名
        </Button>
      </View>
    </View>
  )
}
