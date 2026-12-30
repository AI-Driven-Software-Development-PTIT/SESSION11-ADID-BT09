# Nhật ký giao việc

Sinh viên: Trần Nguyễn Hữu Khánh
Bài tập: S11 Bài 09 - Dọn máy chủ mà không đổi hành vi

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | Đọc `server/index.js` và `tests/booking-basics.test.js`, liệt kê các hành vi của các đường API mà bộ test hiện tại chưa kiểm tra. Chưa sửa code. | Liệt kê 6 nhóm hành vi chưa được canh: lọc `owner` và sắp xếp ở `GET /api/bookings`, đặt lặp với `skipConflicts: true`, đặt lặp trùng toàn bộ tuần và `weeks` ngoài `2..12`, hủy `scope: 'following'` cho chuỗi tương lai và chuỗi hỗn hợp, `GET /api/rooms?date` bỏ qua lịch đã hủy và phương thức `POST` cho cancel, cùng route `/api/...` không tồn tại. | Tự kiểm chứng bằng cách sửa tạm `server/index.js` bỏ `WHERE b.owner = ?`, chạy `npm test` thấy vẫn 9/9 pass. Hoàn tác `server/index.js` và chốt danh sách hành vi cần thêm test. |
| 2 | Viết tệp test mới `tests/booking-characterization.test.js` kiểm tra giữ hành vi cho ít nhất 3 hành vi vừa liệt kê (lọc owner, skipConflicts và trùng hết/weeks sai, hủy scope following, phòng họp bỏ lịch đã hủy và 404 API). Không sửa `tests/booking-basics.test.js` và chưa tách `server/index.js`. | Tạo `tests/booking-characterization.test.js` gồm 6 test giữ hành vi cho đủ các nhánh trên. | Chạy `npm test` được 15/15 pass ngay. Tự thử làm hỏng lần lượt 4 chỗ trong `server/index.js` (owner, skipConflicts, isBookingNotStarted ở following, status=booked ở rooms): cả 4 lần bộ test đều báo đỏ đúng test tương ứng (`14 pass, 1 fail`). Khôi phục `server/index.js`, chạy lại 15/15 pass và commit riêng tệp test ở `a04bccc`. |
| 3 | Tách toàn bộ phần xử lý API lịch đặt (`/api/bookings` và `/api/bookings/:id/cancel`) từ `server/index.js` sang `server/bookings.js`, chia thành các hàm nhỏ rõ ràng, giữ nguyên toàn bộ mã trạng thái, cấu trúc JSON, thông báo lỗi và truy vấn SQL. Không sửa bất kỳ tệp nào trong `tests/`. Tách xong thì dừng. | Tạo `server/bookings.js` xuất `handleBookingsRequest` cùng các hàm nội bộ `listBookings`, `createSingleBooking`, `createWeeklyBooking`, `createBooking`, `cancelBooking`, và rút gọn `server/index.js` giảm 155 dòng. | Chạy `npm test` đạt 15/15 pass. Chạy `git status -s` chỉ thấy `server/index.js` và `server/bookings.js`; `git diff --stat -- tests` trống. Chạy `npm run build` thành công. Mở web đi qua 3 màn hình (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`) không có lỗi console, chụp đủ 3 ảnh lưu vào `evidence/`. Commit refactor ở `791bbe9`. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | `tests 9, pass 9, fail 0` | Không có | `1d5aeae` |
| Thêm test giữ hành vi | `npm test` | `tests 15, pass 15, fail 0` | Không có (xanh ngay, kiểm đỏ bằng làm hỏng bên dưới) | `a04bccc` |
| Sau khi tách `server/bookings.js` | `npm test` | `tests 15, pass 15, fail 0` | Không có | `791bbe9` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Trước khi thêm test: bỏ `WHERE b.owner = ?` ở `GET /api/bookings` | Xanh (`tests 9, pass 9, fail 0`) | Khẳng định bộ test gốc bỏ sót hành vi lọc `owner`, hoàn tác rồi thêm `tests/booking-characterization.test.js`. |
| Sau khi thêm test (M1): bỏ `WHERE b.owner = ?` ở `GET /api/bookings` | Đỏ (`tests 15, pass 14, fail 1`, `actual: 6, expected: 2`) | Xác nhận test lọc `owner` hoạt động đúng, khôi phục `server/index.js`. |
| Sau khi thêm test (M2): bỏ `!skipConflicts` ở `POST /api/bookings` | Đỏ (`tests 15, pass 14, fail 1`, `actual: 409, expected: 201`) | Xác nhận test `skipConflicts=true` hoạt động đúng, khôi phục `server/index.js`. |
| Sau khi thêm test (M3): bỏ `isBookingNotStarted` ở nhánh `scope === 'following'` | Đỏ (`tests 15, pass 14, fail 1`, `actual: [ 15, 16, 17 ], expected: [ 17 ]`) | Xác nhận test hủy chuỗi hỗn hợp hoạt động đúng, khôi phục `server/index.js`. |
| Sau khi thêm test (M4): bỏ `AND status = 'booked'` ở `GET /api/rooms?date` | Đỏ (`tests 15, pass 14, fail 1`, `actual: [ { startTime: '09:00', endTime: '10:00' } ], expected: []`) | Xác nhận test mở lại khung giờ trên màn `Phòng họp` hoạt động đúng, khôi phục `server/index.js`. |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

Không phát hiện chỗ lệch hành vi trong lần tách `server/bookings.js`. Những mục đã kiểm trực tiếp để chắc chắn:
- So sánh từng câu SQL, mã HTTP (`200`, `201`, `400`, `404`, `409`), chuỗi lỗi tiếng Việt và transaction `BEGIN/COMMIT/ROLLBACK` giữa bản cũ trong `server/index.js` và bản mới trong `server/bookings.js`: trùng khớp hoàn toàn.
- Chạy `git diff --stat -- tests` sau khi tách: trống, không có chỉnh sửa nào trên tệp test.
- Chạy ứng dụng web thực tế trên `http://localhost:5190` đi qua đủ 3 tab `Đặt phòng`, `Phòng họp`, `Lịch của tôi`: dữ liệu từ SQLite hiển thị đúng định dạng `DD/MM/YYYY`, bảng console của trình duyệt báo 0 lỗi.

## 5. Giải thích bằng lời của mình

- Test nào canh quy tắc, nó gửi gì và mong gì?
  Tệp `tests/booking-characterization.test.js` khóa 6 hành vi trước khi refactor:
  1. Gửi `GET /api/bookings?owner=Minh` sau khi tạo lịch cho cả `Minh` và `Lan`, mong chỉ nhận 2 lịch của `Minh`, đúng thứ tự ngày giờ tăng dần và có `roomName: 'Phòng Sen'`.
  2. Đặt sẵn 1 lịch chặn tuần 2 rồi gửi `POST /api/bookings` với `repeatWeekly: true, weeks: 3, skipConflicts: true`, mong nhận `201`, `createdCount: 2`, `dates` chỉ gồm tuần 1 và tuần 3, cả 2 dòng lưu cùng `seriesId`.
  3. Chặn kín cả 2 tuần rồi đặt lặp 2 tuần mong nhận `409` không có `partialConflict`; gửi `weeks: 13` mong nhận `400`.
  4. Tạo chuỗi tương lai 3 tuần và chuỗi hỗn hợp (2 buổi quá khứ + 1 buổi tương lai), gọi `PATCH /api/bookings/:id/cancel` với `{scope: 'following'}`, mong chỉ hủy các buổi chưa bắt đầu từ buổi được chọn trở về sau và giữ nguyên `booked` cho các buổi trước đó hoặc đã qua.
  5. Gọi `GET /api/rooms?date=2099-12-01` trước và sau khi hủy bằng `POST /api/bookings/:id/cancel`, mong slot `09:00-10:00` biến mất khỏi `bookedSlots` và đặt lại cùng khung giờ trả về `201`.
  6. Gọi `GET /api/khong-ton-tai`, mong nhận `404`.

- Bộ test còn chưa canh điều gì?
  1. Chưa có test cho trường hợp thân yêu cầu gửi JSON lỗi cú pháp (`JSON.parse` ném ngoại lệ) ở `POST /api/bookings` hoặc `PATCH /api/bookings/:id/cancel`.
  2. Chưa có test cho nhánh phục vụ tệp tĩnh frontend (`serveFrontend`, chặn path traversal `403`, fallback `index.html`) trong `server/index.js`.
  3. Chưa có test cho trường hợp thiếu từng trường đầu vào riêng lẻ (`roomId`, `owner`, `title`, ngày sai định dạng) ở `POST /api/bookings`.
