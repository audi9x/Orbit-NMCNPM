'use client'
import { Button, RoomState } from './foundation/ui'

export default function GlobalErrorBoundary({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <RoomState
      kind="error"
      title="Đã xảy ra lỗi hiển thị"
      detail="Giao diện gặp sự cố không mong muốn. Bạn có thể thử lại để tiếp tục."
    >
      <Button tone="primary" onClick={reset}>
        Thử lại
      </Button>
    </RoomState>
  )
}
