# Uwu Games

Frontend Next.js độc lập cho Song Guess và Liar Bar; kết nối các backend qua HTTPS. Repo này không chạy API hoặc cơ sở dữ liệu local.

## Chạy local

Yêu cầu Node.js 22+. Chạy `npm --prefix client ci`, sau đó `npm run dev` tại thư mục gốc. Mở `http://localhost:3000` hoặc `/game/song-guess` để tạo và tham gia phòng. Backend mặc định là `https://api.tewwi.io.vn`.

Nếu cần đổi domain API, đặt `NEXT_PUBLIC_SONG_GUESS_API_ORIGIN` trong `client/.env.local` thành một HTTPS origin trước khi chạy hoặc build. HTTP game dùng `/api/song-guess`, Socket.IO dùng `/ws/song-guess/socket.io` trên cùng origin. API phải cho phép origin frontend qua CORS.

## Liar Bar

Vào `/game/liar-bar` để tạo phòng hoặc tham gia bằng mã 10 ký tự; link phòng là `/liar-bar/room/<code>`. Mặc định client dùng `https://api.tewwi.io.vn`; có thể đặt `NEXT_PUBLIC_LIAR_BAR_API_ORIGIN` trong `client/.env.local` để đổi HTTPS origin riêng cho Liar Bar (nếu không đặt thì dùng `NEXT_PUBLIC_SONG_GUESS_API_ORIGIN`). Socket.IO dùng `/ws/liar-bar/socket.io`. Màn vào game kiểm tra gateway `/api/liar-bar/health/ready` qua route Next.js `/api/liar-bar/health` để tránh CORS HTTP. Backend chỉ cho tham gia phòng ở lobby và chưa có API danh sách phòng Liar Bar.

Client lưu `resumeToken` trong trình duyệt để khôi phục phiên trong thời hạn backend cho phép. Chat dùng vé `chat:ticket` từ Liar Bar và Chat Service qua `/ws/chat/socket.io`. Trước khi phát hành, cần xác nhận gateway route Liar Bar, CORS của backend và entry `uwu-liar-bar` trong cấu hình Chat Service.

## Chat Service

Client phòng Song Guess xin `chat:ticket` từ socket game sau khi tham gia/khôi phục phiên, rồi kết nối Chat Service qua `/ws/chat/socket.io` trên cùng API origin. Tin nhắn, lịch sử và GIF dùng Chat Service (`/api/chat/gifs`); chat hoạt động ở mọi giai đoạn của phòng. Khi reconnect, client xin vé mới và tải lịch sử. Lỗi chat không làm gián đoạn trận đấu.

**Điều kiện phát hành:** Song Guess server phải hỗ trợ `chat:ticket`, membership và callback thu hồi theo contract Chat Service; Chat Service và route chat trên gateway phải sẵn sàng. Mã `uwu-song-guess-server` hiện tại vẫn xử lý chat cũ và chưa cấp vé, nên frontend này chưa thể dùng chat mới với backend hiện tại. Phát hành sau khi đã cập nhật server và chuyển khi không còn phòng đang chơi; lịch sử chat cũ không được chuyển sang service mới.

## Tính năng tạm ngừng

- `/admin/songs` chỉ hiển thị thông báo vì API HTTPS chưa có `/api/catalog/songs` (hiện trả 404). Form và token quản trị không được gọi.
- Tìm GIF dùng API của Chat Service. Nếu thiếu `GIPHY_API_KEY`, kết quả tìm sẽ rỗng; chat văn bản vẫn hoạt động.

Các màn tạo phòng, danh sách phòng, chơi và reconnect vẫn gọi API HTTPS. Chạy `npm run build`, `npm run test`, `npm run lint` và `npm run typecheck` để kiểm tra frontend.
