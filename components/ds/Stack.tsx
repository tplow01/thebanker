import { CSSProperties, ReactNode } from 'react'

interface StackProps {
  direction?: 'row' | 'column'
  gap?: number | string
  align?: CSSProperties['alignItems']
  justify?: CSSProperties['justifyContent']
  wrap?: boolean
  children: ReactNode
  style?: CSSProperties
  className?: string
}

export default function Stack({
  direction = 'column',
  gap = 12,
  align,
  justify,
  wrap,
  children,
  style,
  className,
}: StackProps) {
  return (
    <div
      className={className}
      style={{
        display:        'flex',
        flexDirection:  direction,
        gap,
        alignItems:     align,
        justifyContent: justify,
        flexWrap:       wrap ? 'wrap' : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  )
}
