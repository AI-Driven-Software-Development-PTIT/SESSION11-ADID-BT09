# Đặt phòng họp (Session 11 - Bài 09)

Bài thực hành bổ sung bộ test giữ hành vi (characterization tests) trước khi tách phần xử lý API lịch đặt từ `server/index.js` sang `server/bookings.js` mà không thay đổi hành vi ứng dụng.

## Chạy dự án và kiểm thử

```bash
npm test
npm install
npm run server
npm run dev
```

Ứng dụng web chạy tại `http://localhost:5190`, API chạy tại `http://localhost:5191`.

## Tài liệu và minh chứng

- `tests/booking-characterization.test.js`: 6 test giữ hành vi bổ sung và commit riêng trước khi tách tệp.
- `server/bookings.js`: mô-đun mới chứa các hàm xử lý `/api/bookings` và `/api/bookings/:id/cancel`.
- `answers.md`: phân tích lỗ hổng test ban đầu, bảng kết quả làm hỏng, kiểm tra sau tách tệp và kiểm tra 3 màn hình web.
- `ai-log.md`: nhật ký giao việc, bảng kết quả test và thử làm hỏng.
- `evidence/`: bản ghi kết quả làm hỏng, kết quả `npm test` sau refactor và ảnh chụp 3 màn hình web (`Đặt phòng`, `Phòng họp`, `Lịch của tôi`).
