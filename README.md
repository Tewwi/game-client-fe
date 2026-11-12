# Uwu Song Guess

Frontend Next.js độc lập, chỉ kết nối với Song Guess API qua HTTPS. Repo backend hiện có là `uwu-song-guess-service`; repo này không chạy API hoặc cơ sở dữ liệu local.

## Chạy local

Yêu cầu Node.js 22+. Chạy `npm --prefix client ci`, sau đó `npm run dev` tại thư mục gốc. Mở `http://localhost:3000` hoặc `/game/song-guess` để tạo và tham gia phòng. Backend mặc định là `https://api.tewwi.io.vn`.

Nếu cần đổi domain API, đặt `NEXT_PUBLIC_SONG_GUESS_API_ORIGIN` trong `client/.env.local` thành một HTTPS origin trước khi chạy hoặc build. HTTP game dùng `/api/song-guess`, Socket.IO dùng `/ws/song-guess/socket.io` trên cùng origin. API phải cho phép origin frontend qua CORS.

## Tính năng tạm ngừng

- `/admin/songs` chỉ hiển thị thông báo vì API HTTPS chưa có `/api/catalog/songs` (hiện trả 404). Form và token quản trị không được gọi.
- Nút gửi GIF trong chat bị khóa vì API tìm GIF hiện trả danh sách rỗng. Tin nhắn văn bản vẫn hoạt động.

Các màn tạo phòng, danh sách phòng, chơi, chat văn bản và reconnect vẫn gọi API HTTPS. Chạy `npm run build`, `npm run test`, `npm run lint` và `npm run typecheck` để kiểm tra frontend.
