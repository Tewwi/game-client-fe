const messages: Record<string, string> = {
  DISCONNECTED: "Mất kết nối với phòng.",
  TIMEOUT: "Server chưa phản hồi. Hãy thử lại.",
  ROOM_NOT_FOUND: "Không tìm thấy phòng.",
  ROOM_FULL: "Phòng đã đủ người.",
  NAME_TAKEN: "Tên này đã có người dùng trong phòng.",
  INVALID_SESSION: "Phiên chơi đã hết hạn. Hãy tham gia lại.",
  HOST_ONLY: "Chỉ host mới thực hiện được thao tác này.",
  INVALID_PHASE: "Trạng thái phòng đã thay đổi.",
  TOO_LATE: "Đã hết thời gian trả lời.",
  ALREADY_ANSWERED: "Bạn đã trả lời vòng này.",
  ROUND_MISMATCH: "Vòng chơi đã thay đổi.",
  ROUND_REVISION_MISMATCH: "Vòng chơi đã được cập nhật.",
  ROUND_PAUSED: "Vòng chơi đang tạm dừng.",
  CHAT_DISABLED: "Chat hiện không mở ở giai đoạn này.",
  RATE_LIMITED: "Bạn đang gửi quá nhanh.",
  CATALOG_TOO_SMALL: "Chưa đủ bài hát để bắt đầu.",
  CATALOG_CHANGED: "Danh sách bài hát vừa thay đổi. Hãy thử lại.",
  SERVICE_UNAVAILABLE: "Dịch vụ hiện không sẵn sàng.",
}

export function songGuessErrorMessage(error: string) {
  return messages[error] ?? error
}
