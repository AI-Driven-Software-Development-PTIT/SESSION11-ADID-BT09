# Báo cáo bài làm: S11 Bài 09 - Dọn máy chủ mà không đổi hành vi

Họ tên: Trần Nguyễn Hữu Khánh

## 1. Các hành vi API mà bộ test gốc chưa canh

Ở commit gốc `1d5aeae`, `tests/booking-basics.test.js` chỉ có 9 test. Đọc `server/index.js` cho thấy nhiều hành vi quan trọng của các đường API chưa được kiểm thử:

| STT | Đường API | Hành vi chưa được test canh | Rủi ro khi tách `server/bookings.js` |
|---|---|---|---|
| 1 | `GET /api/bookings?owner=...` | Lọc đúng lịch theo `owner`, nối `roomName` từ bảng `rooms`, sắp xếp theo `date ASC, start_time ASC, id ASC`. | Màn `Lịch của tôi` có thể lẫn lịch của người khác hoặc mất tên phòng. |
| 2 | `POST /api/bookings` (`skipConflicts: true`) | Bỏ qua các tuần trùng, chỉ lưu các tuần còn trống trong cùng transaction, trả `201` kèm `createdCount`, `seriesId`, `dates`. | Nút "Đặt các tuần còn trống" trên giao diện bị lỗi `409` hoặc lưu thiếu/sai `seriesId`. |
| 3 | `POST /api/bookings` (trùng hết tuần và `weeks` sai) | Khi mọi tuần đều trùng trả `409` không có `partialConflict`; khi `weeks < 2`, `weeks > 12` hoặc không nguyên trả `400`. | Hộp thoại trùng lịch hiển thị sai hoặc cho tạo chuỗi vượt giới hạn. |
| 4 | `PATCH /api/bookings/:id/cancel` (`scope: 'following'`) | Hủy từ buổi đang chọn trở về sau trong cùng `seriesId`, giữ nguyên buổi trước đó và chừa các buổi đã bắt đầu/đã qua. | Hủy nhầm các buổi quá khứ hoặc hủy luôn buổi đứng trước ngày chọn. |
| 5 | `GET /api/rooms?date=...` và mở lại slot sau khi hủy | Chỉ đưa lịch `status = 'booked'` vào `bookedSlots`; sau khi hủy (kể cả bằng `POST /api/bookings/:id/cancel`), khung giờ biến mất khỏi `bookedSlots` và đặt lại được. | Phòng vẫn báo bận dù lịch đã hủy, không đặt lại được khung giờ cũ. |
| 6 | `/api/...` không tồn tại | Trả `404` dạng JSON thay vì rơi xuống nhánh phục vụ tệp tĩnh của frontend. | API gọi sai đường dẫn nhận HTML hoặc lỗi không đúng định dạng. |

Kiểm chứng lỗ hổng trước khi viết thêm test: tạm bỏ mệnh đề `WHERE b.owner = ?` trong `GET /api/bookings` ở `server/index.js` rồi chạy `npm test`. Kết quả vẫn `9 tests, 9 pass, 0 fail` (mã thoát 0). Sau đó hoàn tác `server/index.js` về nguyên bản.

## 2. Bổ sung test giữ hành vi và kiểm chứng bằng cách làm hỏng

Tạo tệp mới `tests/booking-characterization.test.js` (giữ nguyên `tests/booking-basics.test.js`) với 6 test bao phủ toàn bộ 6 mục trên. Chạy `npm test` đạt `15 tests, 15 pass, 0 fail`.

Thử làm hỏng lần lượt 4 chỗ trong `server/index.js` để chắc chắn các test mới thực sự canh được hành vi:

| Lần thử làm hỏng | Vị trí sửa tạm trong `server/index.js` | Kết quả `npm test` |
|---|---|---|
| M1 | Bỏ `WHERE b.owner = ?` ở `GET /api/bookings` | Đỏ (`14 pass, 1 fail`): `actual: 6, expected: 2` |
| M2 | Bỏ `&& !skipConflicts` ở nhánh trùng một phần của `POST /api/bookings` | Đỏ (`14 pass, 1 fail`): `actual: 409, expected: 201` |
| M3 | Bỏ `.filter((row) => isBookingNotStarted(row, current))` ở nhánh `scope === 'following'` | Đỏ (`14 pass, 1 fail`): `actual: [ 15, 16, 17 ], expected: [ 17 ]` |
| M4 | Bỏ `AND status = 'booked'` ở `GET /api/rooms?date` | Đỏ (`14 pass, 1 fail`): `actual: [ { startTime: '09:00', endTime: '10:00' } ], expected: []` |

Sau khi khôi phục `server/index.js` và chạy lại `npm test` xanh `15/15`, commit riêng tệp `tests/booking-characterization.test.js` ở commit `a04bccc`.

## 3. Tách phần xử lý lịch đặt sang `server/bookings.js`

Chuyển toàn bộ các hàm xử lý `/api/bookings` và `/api/bookings/:id/cancel` cùng các hàm phụ (`getCurrentLocalDateTime`, `isBookingNotStarted`, `readRawBody`, `listBookings`, `createSingleBooking`, `createWeeklyBooking`, `createBooking`, `cancelBooking`, `handleBookingsRequest`) sang `server/bookings.js`.

Trong `server/index.js`, giữ lại `GET /api/health`, `GET /api/rooms`, phần phục vụ tệp tĩnh và gọi `await handleBookingsRequest(request, response, url, send)`. Không chỉnh sửa bất kỳ tệp nào trong `tests/`.

Kết quả kiểm tra ngay sau khi tách:
- `npm test`: `tests 15, pass 15, fail 0` (mã thoát 0).
- `git status -s`: chỉ có `M server/index.js` và `?? server/bookings.js`.
- `git diff --stat -- tests`: trống hoàn toàn.
- Commit tách tệp: `791bbe9`.

## 4. Kiểm tra ba màn hình trên web

Chạy `npm run server` (cổng `5191`) và `npm run dev` (cổng `5190`), mở `http://localhost:5190` và đi qua đủ 3 màn hình với dữ liệu SQLite thật (0 lỗi console):
1. `Đặt phòng` (`evidence/ex09-web-01-dat-phong.png`): tải đủ 3 phòng `Phòng Sen`, `Phòng Trúc`, `Phòng Mai`, ngày hiển thị `DD/MM/YYYY`.
2. `Phòng họp` (`evidence/ex09-web-02-phong-hop.png`): lọc ngày `14/12/2026` hiển thị đúng `09:00–10:00 đã đặt` ở `Phòng Sen`, `13:30–14:30 đã đặt` ở `Phòng Trúc`, `Còn trống cả ngày` ở `Phòng Mai`.
3. `Lịch của tôi` (`evidence/ex09-web-03-lich-cua-toi.png`): chỉ hiển thị 2 lịch của `Nam` (`Họp nhóm tuần`, `Demo cho khách`), không lẫn lịch của `Hà`.
