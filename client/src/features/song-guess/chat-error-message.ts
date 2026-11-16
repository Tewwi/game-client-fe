const errors: Record<string, string> = {
  INVALID_TICKET: "Vé chat không hợp lệ. Hãy kết nối lại phòng.",
  NOT_IN_ROOM: "Bạn không còn trong phòng chat.",
  GAME_UNAVAILABLE: "Chưa xác minh được thành viên phòng.",
  INVALID_PAYLOAD: "Nội dung tin nhắn không hợp lệ.",
  REQUEST_ID_CONFLICT: "Tin nhắn đã thay đổi khi gửi lại.",
  RATE_LIMITED: "Bạn đang gửi quá nhanh.",
  STORAGE_UNAVAILABLE: "Chưa lưu được tin nhắn. Hãy thử lại.",
  SERVICE_UNAVAILABLE: "Chat tạm thời không sẵn sàng.",
  INTERNAL_ERROR: "Chat gặp lỗi. Hãy thử lại.",
  HISTORY_UNAVAILABLE: "Chưa tải được lịch sử tin nhắn.",
  DISCONNECTED: "Chat đang mất kết nối.",
  TIMEOUT: "Chat chưa phản hồi. Hãy thử lại.",
}

export function chatErrorMessage(error: string) {
  return errors[error] ?? "Không kết nối được chat. Hãy thử lại."
}
