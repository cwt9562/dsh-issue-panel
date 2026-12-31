/** 面板的线性图标：统一描边、尺寸与 currentColor，不新增图标依赖。 */
import * as React from 'react'

import { CHAT_ACTION, FLOW } from '../protocol/workflow.ts'

export type IconName =
  | 'issue'
  | 'pr'
  | 'wiki'
  | 'shield'
  | 'search'
  | 'plus'
  | 'refresh'
  | 'chevronDown'
  | 'user'
  | 'flag'
  | 'flagSolid'
  | 'sparkle'
  | 'code'
  | 'message'
  | 'list'
  | 'target'
  | 'sliders'
  | 'compass'
  | 'help'
  | 'layers'
  | 'bug'
  | 'eye'

interface IconProps {
  readonly name: IconName
  readonly size?: number
  readonly strokeWidth?: number
  readonly style?: React.CSSProperties
}

const ICONS: Readonly<Record<IconName, React.ReactNode>> = {
  issue: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none" />
    </>
  ),
  pr: (
    <>
      <circle cx="6" cy="5" r="2.2" />
      <circle cx="6" cy="19" r="2.2" />
      <path d="M6 7.2v9.6" />
      <circle cx="18" cy="19" r="2.2" />
      <path d="M18 16.8v-4.3a4 4 0 0 0-4-4h-2" />
      <path d="m14 6.5-2 2 2 2" />
    </>
  ),
  wiki: (
    <>
      <path d="M4 5.5c2.7-.6 5.4-.3 8 1 2.6-1.3 5.3-1.6 8-1v13c-2.7-.6-5.4-.3-8 1-2.6-1.3-5.3-1.6-8-1z" />
      <path d="M12 6.5v13" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 4.5 6v6c0 4.5 3.2 7.5 7.5 9 4.3-1.5 7.5-4.5 7.5-9V6L12 3Z" />
      <path d="m8.5 12 2.2 2.2 4.8-4.7" />
    </>
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.2" />
      <path d="m15.2 15.2 4.3 4.3" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  refresh: (
    <>
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </>
  ),
  chevronDown: <path d="m6 9 6 6 6-6" />,
  user: (
    <>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c.7-3.5 3.4-5.5 7-5.5s6.3 2 7 5.5" />
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4" />
      <path d="M5 5h11l-2 3.5 2 3.5H5" />
    </>
  ),
  flagSolid: (
    <>
      <path d="M5 21V4" fill="none" />
      <path d="M5 5h11l-2 3.5 2 3.5H5Z" fill="currentColor" />
    </>
  ),
  sparkle: (
    <>
      <path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z" />
      <path d="m19 15 .7 2.3L22 18l-2.3.7L19 21l-.7-2.3L16 18l2.3-.7L19 15Z" />
    </>
  ),
  code: (
    <>
      <path d="m8 8-4 4 4 4" />
      <path d="m16 8 4 4-4 4" />
      <path d="m13.5 5-3 14" />
    </>
  ),
  message: (
    <>
      <path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-8l-4 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
      <path d="M8 10h8M8 13h5" />
    </>
  ),
  list: (
    <>
      <path d="M8 6h12M8 12h12M8 18h12" />
      <circle cx="4" cy="6" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 6h10M18 6h2M4 12h3M11 12h9M4 18h8M18 18h2" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="14" cy="18" r="2" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2.1 4.9-4.9 2.1 2.1-4.9 4.9-2.1Z" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.2 9.3a2.8 2.8 0 1 1 4.3 2.3c-.9.6-1.5 1.1-1.5 2.1" />
      <circle cx="12" cy="16.8" r="0.9" fill="currentColor" stroke="none" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5" />
      <path d="m3 16 9 5 9-5" />
    </>
  ),
  bug: (
    <>
      <path d="M9 9V7a3 3 0 0 1 6 0v2" />
      <rect x="7" y="9" width="10" height="11" rx="5" />
      <path d="M3 13h4M17 13h4M4 8l3 2M20 8l-3 2M4 19l3-2M20 19l-3-2" />
    </>
  ),
  eye: (
    <>
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </>
  ),
}

const BASE_STYLE: React.CSSProperties = {
  display: 'inline-block',
  flexShrink: 0,
  fill: 'none',
  stroke: 'currentColor',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  verticalAlign: 'middle',
}

export function Icon(props: IconProps): React.ReactElement {
  const { name, size = 14, strokeWidth = 1.8, style } = props
  return (
    <svg
      aria-hidden="true"
      data-icon={name}
      viewBox="0 0 24 24"
      style={{ ...BASE_STYLE, width: size, height: size, strokeWidth, ...style }}
    >
      {ICONS[name]}
    </svg>
  )
}

const SKILL_ICONS: Readonly<Record<string, IconName>> = {
  [FLOW.toIssue]: 'plus',
  [FLOW.triageGrill]: 'sparkle',
  [FLOW.fix]: 'bug',
  [FLOW.toSpec]: 'target',
  [FLOW.toTickets]: 'list',
  [FLOW.assign]: 'user',
  [FLOW.impl]: 'code',
  [FLOW.verify]: 'shield',
  [FLOW.close]: 'flag',
  [FLOW.setup]: 'sliders',
  [FLOW.guide]: 'compass',
  [FLOW.anything]: 'layers',
  'diagnosing-bugs': 'bug',
  research: 'search',
  prototype: 'layers',
  wayfinder: 'compass',
  'code-review': 'eye',
  [CHAT_ACTION]: 'message',
}

/** 与技能名对应的图标；未知技能仍有一个可辨识的默认图标。 */
export function skillIcon(skill: string): IconName {
  return SKILL_ICONS[skill] ?? 'sparkle'
}
