import type { ReactNode } from 'react'

/** 1920×1080으로 설계한 무대. 화면에 맞춰 줄이되 키우지는 않는다(계획서 8.5). */
export function Stage({ children }: { children: ReactNode }) {
  return <main className="stage">{children}</main>
}
