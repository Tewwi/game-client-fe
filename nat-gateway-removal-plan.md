# Chuyển backend EC2 sang mô hình không dùng NAT Gateway

Ngày lập kế hoạch: 16/11/2026.

## 1. Mục tiêu và cấu hình đích

Giữ EC2 đang chạy chung các backend, private IP, dữ liệu và cấu hình ứng dụng. Gắn một Elastic IP mới cho backend và chuyển subnet của máy sang public bằng route tới Internet Gateway.

```text
Client → Gateway EC2 → private IP của Backend EC2
                              ├─ Các backend và Redis
                              └─ Internet Gateway → Atlas, API ngoài, AWS services
```

- Gateway tiếp tục gọi backend bằng private IP; DNS và HTTPS hiện tại giữ nguyên.
- Backend có public IP để mở kết nối ra ngoài. Security Group chỉ cho Gateway truy cập các cổng ứng dụng cần thiết.
- Cho phép cửa sổ bảo trì; người chơi cần kết nối lại.
- Thực hiện bằng AWS Console, dự kiến tại `ap-southeast-2`; xác nhận Region trước thao tác.
- Chưa xác minh AWS trực tiếp. Tài liệu repo ghi ECS/ASG, nhưng cách quản lý EC2 hiện tại cần kiểm tra ở bước đầu.
- Người dùng xác nhận tất cả backend dùng ECS network mode `host`, mỗi service có task definition riêng. Giữ nguyên cách tách task definition; các task trên cùng EC2 dùng chung mạng và EIP của host để đi outbound.

Với `host`, không cần gán public IP riêng cho từng task hoặc đổi network mode. Kế hoạch một EIP này áp dụng khi các task thực sự chạy chung một EC2; cùng cluster không bảo đảm cùng host. [AWS ECS host networking](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/networking-networkmode-host.html)

AWS hỗ trợ gắn EIP cho instance hiện có; kết nối Internet yêu cầu subnet có route tới Internet Gateway. [Tài liệu AWS](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/working-with-eips.html)

## 2. Kiểm kê và chuẩn bị

### Ghi lại cấu hình để quay lại

Trong **EC2 → Instances → chọn backend**, ghi:

- Instance ID, VPC, subnet, private IP, ENI chính và toàn bộ Security Group đang gắn.
- IAM instance profile, EBS volumes, cách quản trị qua SSM.
- Các container/service đang chạy, cổng, health endpoint và vị trí dữ liệu Redis/database.
- ECS cluster/service/task revision và ASG/Launch Template nếu có.

Trong **ECS → Clusters → cluster hiện tại → Tasks**, lập bảng cho từng backend:

| Thông tin | Cần ghi nhận |
| --- | --- |
| Service và task definition | Tên service, family và revision đang chạy |
| Nơi chạy | Container instance và EC2 instance ID |
| Network mode | Xác nhận `host` trong đúng revision đang chạy |
| Cổng | Địa chỉ bind, cổng ứng dụng và các container phụ như Redis |
| Dữ liệu và phụ thuộc | Host volume, Redis, database và endpoint gọi service khác |

- Xác nhận mọi task backend trỏ về cùng EC2 dự kiến chuyển đổi. Nếu có nhiều EC2, kiểm kê và cấp đường outbound cho từng máy trước khi xóa NAT; một EIP trên một EC2 không cung cấp outbound cho các host khác.
- Với `host`, các task chia sẻ cổng của EC2: mỗi listener cần địa chỉ/cổng không xung đột. Kiểm tra cả sidecar Redis; nhiều task Redis cùng bind `127.0.0.1:6379` sẽ không chạy đồng thời. Không tự gộp Redis hoặc đổi port trong đợt chuyển mạng; xử lý xung đột trước nếu phát hiện.
- `127.0.0.1` có thể dùng giữa các task `host` trên cùng EC2; chỉ giữ cách gọi này sau khi xác nhận vị trí chạy. Không dùng tên container/Docker DNS như cơ chế discovery mặc định cho các task `host` riêng.

Trong **VPC → Route tables / NAT gateways**, ghi:

- Route table thực tế áp dụng cho subnet backend, kể cả trường hợp dùng main route table.
- NAT ID, EIP của NAT, các route và subnet đang sử dụng NAT này.
- Các ENI/tài nguyên khác trong subnet backend và các subnet cùng dùng NAT. Đối chiếu với EC2, ECS, RDS, Lambda hoặc dịch vụ sở hữu ENI.

### Điều kiện chuyển đổi

- Chỉ tiếp tục khi không còn tài nguyên khác cần NAT này, hoặc chúng đã có đường outbound thay thế được kiểm chứng.
- Nếu subnet backend chứa tài nguyên bắt buộc giữ private, dừng trước bước đổi mạng. Cách giữ nguyên EC2 và chuyển cả subnet thành public cần được điều chỉnh cho trường hợp đó.
- Không xóa NAT khi chưa xác định được toàn bộ bên sử dụng.

### Sao lưu

- Lưu cấu hình Gateway, Compose/task definitions, biến môi trường và mount paths tại nơi bảo mật.
- Trong cửa sổ bảo trì, ngừng nhận phiên chơi mới, dừng tiến trình ghi dữ liệu và tạo bản sao lưu nhất quán của Redis/database cục bộ cùng EBS liên quan.
- Ghi lại health check và trạng thái ECS/container trước chuyển. Không đổi image, secret hoặc schema trong đợt này.

## 3. Chuyển mạng cho EC2 hiện tại

### Chuẩn bị quyền truy cập và EIP

1. Kiểm tra **tất cả Security Group gắn vào backend** vì quyền của chúng được cộng gộp:
   - Cho phép `3000`, `3002` và các cổng backend thực sự được Gateway gọi, với source là **SG của Gateway**.
   - Không mở các cổng backend, Redis, MongoDB hay SSH ra Internet.
   - Các task `host` chạy chung máy có thể gọi nhau qua localhost và đúng cổng. Gateway gọi private IP của EC2; service nhận traffic Gateway phải bind private IP hoặc `0.0.0.0`, còn Redis nội bộ chỉ bind loopback.
   - Giữ outbound hiện tại trong đợt chuyển để tránh đồng thời thay đổi đường mạng và chính sách egress.
2. Kiểm tra NACL cho phép traffic ứng dụng, outbound và response tương ứng.
3. Vào **EC2 → Elastic IP addresses → Allocate Elastic IP address**, tạo EIP mới, đặt tên `backend-egress`.
4. Thêm EIP mới dưới dạng `/32` vào MongoDB Atlas IP access list và mọi dịch vụ đang whitelist EIP NAT. Giữ whitelist EIP NAT để phục vụ rollback.
5. Associate EIP mới với ENI chính và private IP chính của backend. Không lấy EIP đang gắn với NAT.

### Đổi route chỉ cho subnet backend

1. Trong **VPC → Route tables**, tạo route table riêng cho subnet backend, trong cùng VPC.
2. Sao chép các route cần thiết từ bảng cũ, giữ route nội bộ VPC và các route đặc thù hiện có; thay default route bằng:

   ```text
   0.0.0.0/0 → Internet Gateway hiện có của VPC
   ```

3. Associate rõ ràng route table mới với **duy nhất subnet backend**. Không sửa route table dùng chung.
4. Giữ NAT và route table cũ trong giai đoạn kiểm tra. Subnet backend lúc này là public subnet.
5. Khởi động lại các service đã dừng để sao lưu. Kiểm tra lại các kết nối Atlas/API đang mở vì địa chỉ outbound đã đổi.

Không cần bật auto-assign public IP cho cả subnet để cấp IP cho máy hiện tại; EIP được associate trực tiếp.

### Nếu EC2 thuộc ASG

- Không chạy Instance Refresh, terminate hoặc thay máy trong đợt chuyển này.
- Tạo Launch Template revision mới, giữ nguyên cấu hình máy, bật public IPv4 trên ENI chính và giữ đúng SG/IAM/user data.
- Cập nhật ASG dùng revision mới và chỉ chọn subnet đã chuyển đổi; giữ quy mô một backend.
- Ghi rõ quy trình phục hồi khi ASG thay máy: associate lại EIP `backend-egress` với máy mới, phục hồi dữ liệu cần thiết và cập nhật private IP upstream của Gateway trước nghiệm thu.
- EIP không tự chuyển sang máy thay thế. Kế hoạch này chấp nhận phục hồi thủ công cho mô hình một EC2.

AWS cho phép cấu hình public IP trong Launch Template; thay cấu hình tạo máy không tự sửa instance đang chạy. [Tài liệu AWS](https://docs.aws.amazon.com/autoscaling/ec2/userguide/create-launch-template.html)

## 4. Kiểm thử và rollback

Phải đạt toàn bộ trước khi tính đến xóa NAT:

| Kiểm tra | Kết quả yêu cầu |
| --- | --- |
| Outbound từ backend | IPv4 nguồn là EIP mới |
| Từng backend task `host` | Healthy; kiểm tra outbound từ từng container có nhu cầu ra ngoài, không chỉ từ shell EC2 |
| Giao tiếp giữa các task | Đúng địa chỉ/cổng, không có lỗi bind hoặc kết nối nhầm Redis |
| MongoDB Atlas, Redis | Kết nối được; dữ liệu cần giữ còn nguyên |
| SSM, ECS nếu dùng | Máy online; agent/service ổn định |
| Registry/ECR, secrets, logging nếu dùng | Truy cập và tải image được qua đường mới |
| API ngoài như GIPHY | Hoạt động với cấu hình hiện có |
| Gateway → backend | Health check qua private IP thành công |
| Client → Gateway | Đăng nhập, tạo/vào phòng, chat và luồng game đang dùng hoạt động |
| WebSocket | Kết nối, reconnect và gửi/nhận sự kiện thành công |
| Truy cập public IP backend từ ngoài VPC | Các cổng backend/database không truy cập được |

Theo dõi ít nhất **24 giờ** sau chuyển: health checks, lỗi Atlas/API, ECS/container restarts và lỗi Gateway `502/503`. NAT vẫn phát sinh phí trong thời gian giữ để rollback.

### Rollback trước khi xóa NAT

1. Associate subnet backend trở lại route table cũ có default route tới NAT.
2. Disassociate EIP backend nếu cần khôi phục chính xác trạng thái ban đầu.
3. Giữ whitelist EIP NAT, khôi phục Launch Template/ASG cũ nếu đã cập nhật.
4. Khởi tạo lại các kết nối ứng dụng và kiểm tra private health, API, WebSocket.

Rollback mạng không yêu cầu phục hồi dữ liệu, trừ khi kiểm tra phát hiện vấn đề dữ liệu độc lập.

## 5. Xóa NAT và hoàn tất

Sau khi toàn bộ kiểm thử đạt, theo dõi đủ 24 giờ và kiểm kê lại xác nhận không còn bên sử dụng:

1. Xóa các route còn tham chiếu NAT không còn dùng. Giữ nguyên route table cũ trong cửa sổ rollback trước thời điểm này.
2. Vào **VPC → NAT gateways → chọn đúng NAT → Delete NAT gateway**.
3. Sau khi NAT được xóa, release **EIP cũ của NAT** nếu không còn nhu cầu; giữ EIP của Gateway và backend.
4. Xóa EIP NAT khỏi whitelist Atlas và các dịch vụ khác.
5. Kiểm tra không còn route `blackhole` hoặc NAT khác chưa được kiểm kê.
6. Cập nhật tài liệu kiến trúc, địa chỉ tài nguyên và quy trình khởi động/phục hồi theo mô hình mới.

AWS không tự release EIP hoặc xóa route khi xóa NAT Gateway. [Tài liệu AWS](https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-working-with.html)

**Hoàn tất khi:** ứng dụng hoạt động qua Gateway, backend đi Internet bằng EIP riêng, các cổng nội bộ không truy cập được từ Internet và không còn NAT Gateway của hệ thống. Public IPv4/EIP, EC2 và EBS vẫn có chi phí; kế hoạch này loại bỏ phần NAT Gateway.
