/**
 * ChevronIcon.tsx — 折叠箭头（SVG）。
 *
 * 此前用 Unicode `⌄`（U+2304）：该字形不在多数 CJK 字体里，跨平台大小与基线
 * 随字体回退漂移；同目录的刷新图标早就是内联 SVG，卡片里不该一半矢量一半字符。
 *
 * @module dsh-any-connect/client/ChevronIcon
 */

import { chevronStyle } from './config-styles.js'

/** 折叠箭头：`open` 时朝上（旋转 180°），尺寸沿用原字符图标的视觉大小。 */
export function ChevronIcon({ open, size = 16 }: { open: boolean; size?: number }): React.ReactNode {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      style={{ ...chevronStyle, fontSize: size, transform: open ? 'rotate(180deg)' : 'none' }}
    >
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
