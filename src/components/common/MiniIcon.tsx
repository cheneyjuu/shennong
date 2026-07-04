import { View } from '@tarojs/components'

export type MiniIconName =
  | 'alert'
  | 'bell'
  | 'camera'
  | 'chevron-down'
  | 'chevron-right'
  | 'check'
  | 'clock'
  | 'close'
  | 'download'
  | 'file'
  | 'face'
  | 'help'
  | 'home'
  | 'id-card'
  | 'info'
  | 'link'
  | 'lock'
  | 'megaphone'
  | 'minus-circle'
  | 'phone'
  | 'plus'
  | 'settings'
  | 'shield'
  | 'thumb-down'
  | 'thumb-up'
  | 'trend'
  | 'vote'
  | 'wallet'
  | 'wrench'

interface Props {
  name: MiniIconName
  size?: number
  color?: string
  stroke?: number
}

export default function MiniIcon({ name, size = 32, color = '#1B4F9C', stroke = 3 }: Props) {
  const u = (value: number) => `${Math.round((value / 32) * size)}rpx`
  const border = `${stroke}rpx solid ${color}`
  const common = { position: 'absolute' as const, boxSizing: 'border-box' as const }

  const line = (style: Record<string, string | number>) => (
    <View style={{ ...common, height: `${stroke}rpx`, borderRadius: '999rpx', backgroundColor: color, ...style }} />
  )

  const circle = (style: Record<string, string | number>, fill = 'transparent') => (
    <View style={{ ...common, border, borderRadius: '999rpx', backgroundColor: fill, ...style }} />
  )

  function body() {
    if (name === 'home') {
      return (
        <>
          <View
            style={{
              ...common,
              left: u(7),
              top: u(6),
              width: u(18),
              height: u(18),
              borderLeft: border,
              borderTop: border,
              borderRadius: u(2),
              transform: 'rotate(45deg)'
            }}
          />
          <View
            style={{
              ...common,
              left: u(8),
              top: u(15),
              width: u(16),
              height: u(12),
              border,
              borderTop: 'none',
              borderRadius: u(2)
            }}
          />
        </>
      )
    }

    if (name === 'bell') {
      return (
        <>
          <View
            style={{
              ...common,
              left: u(7),
              top: u(8),
              width: u(18),
              height: u(15),
              border,
              borderTopLeftRadius: u(10),
              borderTopRightRadius: u(10),
              borderBottom: 'none'
            }}
          />
          {line({ left: u(5), top: u(22), width: u(22) })}
          {circle({ left: u(13), top: u(24), width: u(6), height: u(6) }, color)}
        </>
      )
    }

    if (name === 'vote') {
      return (
        <>
          <View style={{ ...common, left: u(6), top: u(13), width: u(20), height: u(15), border, borderRadius: u(4) }} />
          <View
            style={{
              ...common,
              left: u(11),
              top: u(5),
              width: u(12),
              height: u(10),
              border,
              borderBottom: 'none',
              borderRadius: u(3),
              transform: 'skew(-8deg)'
            }}
          />
          {line({ left: u(11), top: u(18), width: u(11) })}
        </>
      )
    }

    if (name === 'megaphone') {
      return (
        <>
          <View
            style={{
              ...common,
              left: u(7),
              top: u(11),
              width: u(14),
              height: u(10),
              border,
              borderRight: 'none',
              transform: 'skewY(-12deg)'
            }}
          />
          {line({ left: u(18), top: u(10), width: u(7), transform: 'rotate(-22deg)' })}
          {line({ left: u(18), top: u(21), width: u(7), transform: 'rotate(22deg)' })}
          {line({ left: u(10), top: u(22), width: u(8), transform: 'rotate(62deg)' })}
        </>
      )
    }

    if (name === 'wrench') {
      return (
        <>
          {line({ left: u(9), top: u(17), width: u(17), transform: 'rotate(-42deg)' })}
          <View style={{ ...common, left: u(6), top: u(18), width: u(8), height: u(8), border, borderRadius: u(2), transform: 'rotate(45deg)' }} />
          <View style={{ ...common, left: u(20), top: u(5), width: u(8), height: u(8), border, borderRadius: '999rpx', borderRightColor: 'transparent' }} />
        </>
      )
    }

    if (name === 'wallet') {
      return (
        <>
          <View style={{ ...common, left: u(5), top: u(9), width: u(22), height: u(17), border, borderRadius: u(5) }} />
          <View style={{ ...common, left: u(16), top: u(14), width: u(11), height: u(8), border, borderRight: 'none', borderRadius: u(4) }} />
          {circle({ left: u(20), top: u(17), width: u(3), height: u(3) }, color)}
        </>
      )
    }

    if (name === 'trend') {
      return (
        <>
          {line({ left: u(6), top: u(22), width: u(19), transform: 'rotate(-30deg)', transformOrigin: 'left center' })}
          {line({ left: u(20), top: u(11), width: u(7), transform: 'rotate(45deg)' })}
          {line({ left: u(23), top: u(11), width: u(7), transform: 'rotate(135deg)' })}
        </>
      )
    }

    if (name === 'clock') {
      return (
        <>
          {circle({ left: u(5), top: u(5), width: u(22), height: u(22) })}
          {line({ left: u(16), top: u(9), width: `${stroke}rpx`, height: u(8) })}
          {line({ left: u(16), top: u(16), width: u(7), transform: 'rotate(24deg)', transformOrigin: 'left center' })}
        </>
      )
    }

    if (name === 'shield') {
      return (
        <View
          style={{
            ...common,
            left: u(7),
            top: u(4),
            width: u(18),
            height: u(23),
            border,
            borderRadius: `${u(8)} ${u(8)} ${u(10)} ${u(10)}`,
            transform: 'perspective(40rpx) rotateX(-6deg)'
          }}
        />
      )
    }

    if (name === 'link') {
      return (
        <>
          <View style={{ ...common, left: u(5), top: u(13), width: u(14), height: u(8), border, borderRadius: u(6), transform: 'rotate(-25deg)' }} />
          <View style={{ ...common, right: u(5), top: u(11), width: u(14), height: u(8), border, borderRadius: u(6), transform: 'rotate(-25deg)' }} />
        </>
      )
    }

    if (name === 'file') {
      return (
        <>
          <View style={{ ...common, left: u(8), top: u(4), width: u(17), height: u(24), border, borderRadius: u(3) }} />
          <View style={{ ...common, right: u(7), top: u(4), width: u(7), height: u(7), borderLeft: border, borderBottom: border, transform: 'skew(-8deg)' }} />
          {line({ left: u(11), top: u(15), width: u(10) })}
          {line({ left: u(11), top: u(20), width: u(10) })}
        </>
      )
    }

    if (name === 'download') {
      return (
        <>
          {line({ left: u(16), top: u(6), width: `${stroke}rpx`, height: u(14) })}
          {line({ left: u(10), top: u(17), width: u(8), transform: 'rotate(45deg)', transformOrigin: 'right center' })}
          {line({ left: u(15), top: u(17), width: u(8), transform: 'rotate(-45deg)', transformOrigin: 'left center' })}
          {line({ left: u(8), top: u(25), width: u(16) })}
        </>
      )
    }

    if (name === 'settings') {
      return (
        <>
          {circle({ left: u(10), top: u(10), width: u(12), height: u(12) })}
          {line({ left: u(15), top: u(4), width: `${stroke}rpx`, height: u(6) })}
          {line({ left: u(15), bottom: u(4), width: `${stroke}rpx`, height: u(6) })}
          {line({ left: u(4), top: u(15), width: u(6) })}
          {line({ right: u(4), top: u(15), width: u(6) })}
        </>
      )
    }

    if (name === 'phone') {
      return (
        <View
          style={{
            ...common,
            left: u(9),
            top: u(5),
            width: u(14),
            height: u(22),
            border,
            borderRadius: u(4)
          }}
        />
      )
    }

    if (name === 'lock') {
      return (
        <>
          <View style={{ ...common, left: u(10), top: u(5), width: u(12), height: u(11), border, borderBottom: 'none', borderRadius: `${u(7)} ${u(7)} 0 0` }} />
          <View style={{ ...common, left: u(7), top: u(14), width: u(18), height: u(13), border, borderRadius: u(4) }} />
        </>
      )
    }

    if (name === 'info' || name === 'help') {
      return (
        <>
          {circle({ left: u(5), top: u(5), width: u(22), height: u(22) })}
          {name === 'info' ? (
            <>
              {circle({ left: u(15), top: u(10), width: u(3), height: u(3) }, color)}
              {line({ left: u(16), top: u(15), width: `${stroke}rpx`, height: u(8) })}
            </>
          ) : (
            <>
              <View style={{ ...common, left: u(12), top: u(10), width: u(8), height: u(7), border, borderBottom: 'none', borderRadius: `${u(8)} ${u(8)} 0 0` }} />
              {line({ left: u(16), top: u(17), width: `${stroke}rpx`, height: u(4) })}
              {circle({ left: u(15), top: u(24), width: u(3), height: u(3) }, color)}
            </>
          )}
        </>
      )
    }

    if (name === 'alert') {
      return (
        <>
          <View
            style={{
              ...common,
              left: u(7),
              top: u(6),
              width: u(18),
              height: u(18),
              borderLeft: border,
              borderTop: border,
              borderRadius: u(2),
              transform: 'rotate(45deg)'
            }}
          />
          {line({ left: u(16), top: u(11), width: `${stroke}rpx`, height: u(9) })}
          {circle({ left: u(15), top: u(23), width: u(3), height: u(3) }, color)}
        </>
      )
    }

    if (name === 'id-card') {
      return (
        <>
          <View style={{ ...common, left: u(4), top: u(8), width: u(24), height: u(17), border, borderRadius: u(4) }} />
          {circle({ left: u(8), top: u(13), width: u(6), height: u(6) })}
          {line({ left: u(17), top: u(14), width: u(7) })}
          {line({ left: u(17), top: u(19), width: u(6) })}
        </>
      )
    }

    if (name === 'face') {
      return (
        <>
          <View style={{ ...common, left: u(7), top: u(7), width: u(18), height: u(18), border, borderRadius: u(6) }} />
          {circle({ left: u(11), top: u(13), width: u(2), height: u(2) }, color)}
          {circle({ right: u(11), top: u(13), width: u(2), height: u(2) }, color)}
          {line({ left: u(12), top: u(20), width: u(8) })}
        </>
      )
    }

    if (name === 'camera') {
      return (
        <>
          <View style={{ ...common, left: u(5), top: u(10), width: u(22), height: u(15), border, borderRadius: u(4) }} />
          {circle({ left: u(12), top: u(14), width: u(8), height: u(8) })}
          {line({ left: u(10), top: u(7), width: u(8) })}
        </>
      )
    }

    if (name === 'check') {
      return (
        <>
          {line({ left: u(8), top: u(17), width: u(8), transform: 'rotate(45deg)' })}
          {line({ left: u(14), top: u(15), width: u(13), transform: 'rotate(-45deg)' })}
        </>
      )
    }

    if (name === 'close') {
      return (
        <>
          {line({ left: u(8), top: u(16), width: u(17), transform: 'rotate(45deg)' })}
          {line({ left: u(8), top: u(16), width: u(17), transform: 'rotate(-45deg)' })}
        </>
      )
    }

    if (name === 'plus') {
      return (
        <>
          {line({ left: u(8), top: u(16), width: u(17) })}
          {line({ left: u(16), top: u(8), width: `${stroke}rpx`, height: u(17) })}
        </>
      )
    }

    if (name === 'chevron-right' || name === 'chevron-down') {
      const rotate = name === 'chevron-down' ? '90deg' : '0deg'
      return (
        <View style={{ ...common, left: 0, top: 0, width: `${size}rpx`, height: `${size}rpx`, transform: `rotate(${rotate})` }}>
          {line({ left: u(11), top: u(10), width: u(11), transform: 'rotate(45deg)', transformOrigin: 'right center' })}
          {line({ left: u(11), top: u(21), width: u(11), transform: 'rotate(-45deg)', transformOrigin: 'right center' })}
        </View>
      )
    }

    if (name === 'minus-circle') {
      return (
        <>
          {circle({ left: u(5), top: u(5), width: u(22), height: u(22) })}
          {line({ left: u(11), top: u(16), width: u(10) })}
        </>
      )
    }

    if (name === 'thumb-up' || name === 'thumb-down') {
      const rotate = name === 'thumb-up' ? '0deg' : '180deg'
      return (
        <View style={{ ...common, left: 0, top: 0, width: `${size}rpx`, height: `${size}rpx`, transform: `rotate(${rotate})` }}>
          <View style={{ ...common, left: u(12), top: u(6), width: u(8), height: u(15), border, borderRadius: u(3) }} />
          <View
            style={{
              ...common,
              left: u(6),
              top: u(15),
              width: u(20),
              height: u(10),
              border,
              borderRadius: u(4)
            }}
          />
          {line({ left: u(18), top: u(11), width: u(7), transform: 'rotate(55deg)' })}
        </View>
      )
    }

    return null
  }

  return (
    <View
      style={{
        width: `${size}rpx`,
        height: `${size}rpx`,
        position: 'relative',
        flexShrink: 0
      }}
    >
      {body()}
    </View>
  )
}
