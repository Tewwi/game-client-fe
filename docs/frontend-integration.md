# Hướng dẫn tích hợp Frontend cho Shipbattle Service

Tài liệu này hướng dẫn chi tiết cách Frontend (FE) kết nối và tương tác với **Shipbattle Service (Battleship / Bắn tàu)** qua WebSocket (Socket.IO).

---

## 1. Kết nối Socket.IO

### Cấu hình Endpoint

- **Môi trường Production (qua Gateway)**:
  - Server URL: `https://<domain-gateway>` (Ví dụ: `https://your-domain.duckdns.org`)
  - Path: `/ws/shipbattle/socket.io`
- **Môi trường Local (dev trực tiếp với service)**:
  - Server URL: `http://localhost:3004`
  - Path: `/socket.io`

### Khởi tạo Client (TypeScript / React / Vue)

```ts
import { io, Socket } from "socket.io-client";

const GATEWAY_URL = process.env.NEXT_PUBLIC_GATEWAY_URL || "https://your-domain.duckdns.org";
const IS_LOCAL = process.env.NODE_ENV === "development";

export const socket: Socket = io(IS_LOCAL ? "http://localhost:3004" : GATEWAY_URL, {
  path: IS_LOCAL ? "/socket.io" : "/ws/shipbattle/socket.io",
  transports: ["polling", "websocket"],
  autoConnect: true,
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 1000,
});
```

---

## 2. Quy ước giao tiếp chung

### Acknowledgment (ACK)
Mọi event emit lên server đều nhận phản hồi qua callback ACK theo chuẩn:

```ts
type Ack<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: string; message: string } };
```

### `requestId` & `resumeToken`
- **`requestId`**: Bắt buộc là chuỗi **UUID v4** duy nhất cho mỗi hành động thay đổi trạng thái. Khi retry do rớt mạng, **giữ nguyên `requestId`** cũ để đảm bảo tính idempotent (server lưu cache receipt 24h).
- **`resumeToken`**: Chuỗi ngẫu nhiên dài đúng **43 ký tự base64url** (32 random bytes). Client tự tạo trước khi gọi `room:create` hoặc `room:join`, lưu vào `localStorage/sessionStorage` để phục vụ reconnect / resume khi mất kết nối.

> **Helper tạo `resumeToken` & `requestId` trên client:**
> ```ts
> export function generateResumeToken(): string {
>   const bytes = new Uint8Array(32);
>   crypto.getRandomValues(bytes);
>   return btoa(String.fromCharCode(...bytes))
>     .replace(/\+/g, "-")
>     .replace(/\//g, "_")
>     .replace(/=+$/, ""); // đúng 43 ký tự
> }
> 
> export const generateRequestId = (): string => crypto.randomUUID();
> ```

---

## 3. Danh sách Socket Events (Client ➡️ Server)

### 3.1. Quản lý phòng

#### `room:create` — Tạo phòng mới
```ts
socket.emit(
  "room:create",
  {
    requestId: generateRequestId(),
    name: "Tên người chơi",
    resumeToken: generateResumeToken(),
    config: {
      turnTimeSeconds: 60, // 15..300 giây (hoặc null nếu không giới hạn)
      mode: "classic", // "classic" | "tournament"
      matchStartMode: "manualReady", // "manualReady" | "automatic" (chỉ có tác dụng với tournament)
      revealShipsToSpectators: true // Mặc định false, áp dụng cho cả hai chế độ
    }
  },
  (res: Ack<{ code: string; participantId: string }>) => {
    if (res.ok) {
      console.log("Phòng tạo:", res.data.code, "Participant ID:", res.data.participantId);
      // Lưu code, participantId, resumeToken vào storage!
    } else {
      console.error("Lỗi:", res.error.code);
    }
  }
);
```

#### `room:join` — Vào phòng
```ts
socket.emit(
  "room:join",
  {
    requestId: generateRequestId(),
    code: "ABC123", // 6 ký tự
    name: "Tên người chơi",
    resumeToken: generateResumeToken(),
    role: "contestant" // Tùy chọn: "contestant" (thí sinh) | "spectator" (khán giả)
  },
  (res: Ack<{ code: string; participantId: string }>) => {
    if (res.ok) {
      // Lưu thông tin phiên vào storage
    }
  }
);
```

#### `room:resume` — Khôi phục phiên sau khi rớt mạng / F5
```ts
socket.emit(
  "room:resume",
  {
    code: savedCode,
    participantId: savedParticipantId,
    resumeToken: savedResumeToken
  },
  (res: Ack<RoomSnapshot>) => {
    if (res.ok) {
      console.log("Khôi phục phiên thành công, snapshot:", res.data);
    } else {
      console.warn("Phiên hết hạn hoặc phòng đã đóng:", res.error.code);
    }
  }
);
```

#### `room:sync` — Lấy snapshot mới nhất
```ts
socket.emit("room:sync", (res: Ack<RoomSnapshot>) => {
  if (res.ok) setRoomState(res.data);
});
```

#### `room:leave` — Rời phòng
```ts
socket.emit("room:leave", { requestId: generateRequestId() }, (res: Ack<{ ok: boolean }>) => {});
```

#### `room:close` — Đóng phòng (chỉ Host)
```ts
socket.emit("room:close", { requestId: generateRequestId() }, (res: Ack<{ ok: boolean }>) => {});
```

---

### 3.2. Gameplay (Bắn tàu)

#### Quy tắc đặt tàu (Grid 10x10)
- Tọa độ: `x` từ `0` đến `9`, `y` từ `0` đến `9`.
- Chỉ số ô (cell index): `cell = y * 10 + x` (từ `0` đến `99`).
- Hạm đội gồm đúng **5 tàu** theo đúng thứ tự kích thước:
  1. Tàu 1: dài **5** (Carrier)
  2. Tàu 2: dài **4** (Battleship)
  3. Tàu 3: dài **3** (Cruiser)
  4. Tàu 4: dài **3** (Submarine)
  5. Tàu 5: dài **2** (Destroyer)
- Hướng `direction`: `"horizontal"` (ngang sang phải) | `"vertical"` (dọc xuống dưới).
- Các tàu **không được đè lên nhau** và **không được vượt ra ngoài bàn cờ** (10x10).

#### `game:place` — Đặt tàu
```ts
socket.emit(
  "game:place",
  {
    requestId: generateRequestId(),
    ships: [
      { x: 0, y: 0, direction: "horizontal" }, // dài 5: (0,0) -> (4,0)
      { x: 0, y: 2, direction: "horizontal" }, // dài 4: (0,2) -> (3,2)
      { x: 0, y: 4, direction: "horizontal" }, // dài 3: (0,4) -> (2,4)
      { x: 0, y: 6, direction: "horizontal" }, // dài 3: (0,6) -> (2,6)
      { x: 0, y: 8, direction: "horizontal" }, // dài 2: (0,8) -> (1,8)
    ]
  },
  (res: Ack<void>) => {
    if (res.ok) {
      console.log("Xếp tàu thành công");
    }
  }
);
```

#### `game:ready` — Báo sẵn sàng bắt đầu trận
Khi cả 2 người chơi cùng báo Ready, server sẽ tự động chuyển trận đấu sang trạng thái chơi (`playing`).
```ts
socket.emit("game:ready", { requestId: generateRequestId() }, (res: Ack<void>) => {});
```

#### `game:fire` — Bắn một ô trên bàn đối thủ
- Chỉ người đang tới lượt (`snapshot.turn === snapshot.seat`) mới được bắn.
- Tọa độ `x: 0..9`, `y: 0..9`.
```ts
socket.emit(
  "game:fire",
  {
    requestId: generateRequestId(),
    x: 4,
    y: 5
  },
  (res: Ack<void>) => {
    if (!res.ok) console.error("Bắn không thành công:", res.error.code);
  }
);
```

#### `game:rematch` — Yêu cầu đấu lại (chế độ Classic)
Cần cả 2 người chơi cùng xác nhận đấu lại.
```ts
socket.emit("game:rematch", { requestId: generateRequestId() }, (res: Ack<void>) => {});
```

---

### 3.3. Chế độ Giải đấu (Tournament)

#### `tournament:start` — Bắt đầu giải đấu (chỉ Host)
Host chốt danh sách thí sinh (2 đến 16 người) để hệ thống tự động bốc thăm bảng đấu loại trực tiếp.
```ts
socket.emit("tournament:start", { requestId: generateRequestId() }, (res: Ack<void>) => {});
```

---

### 3.4. Tích hợp Chat Service

Chat trong phòng được tách riêng sang **Chat Service** của hệ thống `uwu`. Để mở khung chat:

1. Gửi `chat:ticket` tới Shipbattle socket để lấy ticket xác thực:
```ts
socket.emit("chat:ticket", (res: Ack<{ ticket: string }>) => {
  if (res.ok) {
    const { ticket } = res.data;
    // Dùng ticket này để kết nối tới Chat Service
    connectToChatService(ticket);
  }
});
```

2. Kết nối tới Chat Service qua Gateway:
```ts
const chatSocket = io(CHAT_GATEWAY_URL, {
  path: "/ws/chat/socket.io",
  auth: { ticket }
});
```

---

## 4. Server Events (Server ➡️ Client)

### 4.1. `room:snapshot` — Dữ liệu trạng thái phòng
Server tự động phát event này mỗi khi có bất kỳ thay đổi nào (người vào/ra, đặt tàu, bắn, đổi lượt, kết thúc trận,...).

```ts
socket.on("room:snapshot", (snapshot: RoomSnapshot) => {
  // Cập nhật UI theo snapshot
});
```

#### Cấu trúc `RoomSnapshot`:
```ts
interface RoomSnapshot {
  code: string;
  phase: "lobby" | "preparing" | "playing" | "paused" | "finished" | "closed";
  selfId: string;       // ID của chính socket client này
  seat: 0 | 1 | null;   // null cho khán giả và thí sinh ngoài trận hiện tại
  hostId: string;       // ID của chủ phòng
  members: {
    id: string;
    name: string;
    seat: 0 | 1 | null;
    role: "contestant" | "spectator";
    ready: boolean;
    online: boolean;
  }[];
  boards: [
    { seat: 0; ships: { cells: number[]; hits: number[] }[] },
    { seat: 1; ships: { cells: number[]; hits: number[] }[] }
  ];
  shots: {
    by: string;          // participantId người bắn
    cell: number;        // ô bị bắn (0..99)
    hit: boolean;        // trúng hay trượt
    sunk: boolean;       // phát bắn làm chìm nguyên con tàu hay không
    at: string;          // ISO Date
    automatic: boolean;  // bắn tự động do hết giờ lượt
  }[];
  turn: 0 | 1 | null;    // Ghế của người đang tới lượt bắn
  turnDeadline: string | null;   // Thời hạn hết lượt (ISO Date)
  turnTimeSeconds: number | null;
  revealShipsToSpectators: boolean;
  mode: "classic" | "tournament";
  tournament: TournamentState | null;
  winner: string | null;         // participantId người chiến thắng
  finishReason: string | null;   // Lý do kết thúc (ví dụ: "all_ships_sunk", "surrender", "timeout")
  rematchVotes: string[];        // Danh sách participantId đã vote rematch
  stateVersion: number;
  serverTime: string;            // ISO Date của server để client căn giờ đồng hồ đếm ngược
}
```

> **Bảo mật Fog-of-War (Sương mù chiến tranh):**
> Trong trận, người đang thi đấu nhận toàn bộ tàu của mình và các tàu đã chìm của đối thủ. Khi bật `revealShipsToSpectators`, khán giả và thí sinh chờ lượt (`seat === null`) nhận toàn bộ tàu hai bên ở pha `playing` và `paused`. Với tùy chọn tắt, họ chỉ nhận các tàu đã chìm cho tới khi phòng chuyển sang `finished`.

### 4.2. `room:closed` — Phòng đã bị đóng
```ts
socket.on("room:closed", ({ code }: { code: string }) => {
  alert("Phòng đã đóng!");
  // Điều hướng về màn hình danh sách phòng
});
```

---

## 5. Bảng mã lỗi thường gặp (`error.code`)

| Mã lỗi | Ý nghĩa | Xử lý đề xuất cho FE |
|---|---|---|
| `NOT_IN_ROOM` | Socket chưa tham gia phòng nào | Điều hướng về lobby hoặc gọi `room:resume` |
| `ALREADY_IN_ROOM` | Socket hiện tại đã gắn với một phòng | Gọi `room:leave` trước khi join phòng mới |
| `ROOM_NOT_FOUND` | Mã phòng không tồn tại | Báo cho user kiểm tra lại mã phòng |
| `ROOM_CLOSED` | Phòng đã bị đóng | Không cho vào phòng nữa |
| `ROOM_FULL` | Phòng đã đủ 2 thí sinh (chế độ classic) | Hỏi user có muốn vào làm khán giả (spectator) |
| `INVALID_FLEET` | Đặt tàu không hợp lệ (sai số lượng, đè nhau, ra ngoài bàn) | Kiểm tra lại ma trận tàu trước khi emit `game:place` |
| `NOT_YOUR_TURN` | Bắn khi chưa đến lượt mình | Vô hiệu hóa click chuột trên bàn đối thủ khi chưa tới lượt |
| `CELL_ALREADY_SHOT` | Ô này đã được bắn trước đó | Không cho click lại các ô đã có vết đạn |
| `INVALID_PHASE` | Hành động không đúng giai đoạn trận đấu | Chặn nút bấm tương ứng trên giao diện |
| `RATE_LIMITED` | Spam thao tác quá 30 req/giây | Hiển thị cảnh báo thao tác quá nhanh |
| `SERVICE_UNAVAILABLE` | Lỗi kết nối CSDL phía server | Thử lại sau vài giây |
