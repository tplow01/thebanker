import { CSSProperties } from 'react'
import Text from '@/components/ds/Text'

interface LabelProps {
  children: React.ReactNode
  style?: CSSProperties
}

// Thin wrapper kept for backwards compatibility — prefer <Text variant="label" />.
export default function Label({ children, style }: LabelProps) {
  return <Text variant="label" style={style}>{children}</Text>
}
