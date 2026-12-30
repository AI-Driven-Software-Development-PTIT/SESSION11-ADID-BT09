import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

const shiftLocalDate = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

test('GET /api/bookings?owner lọc đúng chủ lịch và giữ thứ tự ngày giờ', async () => {
  assert.equal((await app.book({owner: 'Minh', date: '2099-07-02', startTime: '14:00', endTime: '15:00', title: 'Minh chiều'})).status, 201);
  assert.equal((await app.book({owner: 'Minh', date: '2099-07-01', startTime: '08:00', endTime: '09:00', title: 'Minh sáng'})).status, 201);
  assert.equal((await app.book({owner: 'Lan', date: '2099-07-01', startTime: '10:00', endTime: '11:00', title: 'Lan sáng'})).status, 201);

  const response = await app.api('/api/bookings?owner=Minh');
  assert.equal(response.status, 200);
  assert.equal(response.body.length, 2);
  assert.ok(response.body.every((item) => item.owner === 'Minh'));
  assert.deepEqual(
    response.body.map((item) => item.title),
    ['Minh sáng', 'Minh chiều'],
  );
  assert.equal(response.body[0].roomName, 'Phòng Sen');
});

test('POST /api/bookings với skipConflicts=true chỉ tạo các tuần trống', async () => {
  assert.equal((await app.book({roomId: 2, date: '2099-08-10', startTime: '09:00', endTime: '10:00', title: 'Chặn tuần 2'})).status, 201);

  const response = await app.book({
    roomId: 2,
    date: '2099-08-03',
    startTime: '09:00',
    endTime: '10:00',
    title: 'Lặp bỏ trùng',
    repeatWeekly: true,
    weeks: 3,
    skipConflicts: true,
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.createdCount, 2);
  assert.ok(response.body.seriesId);
  assert.deepEqual(response.body.dates, ['2099-08-03', '2099-08-17']);

  const saved = (await app.listBookings()).filter((item) => item.title === 'Lặp bỏ trùng');
  assert.equal(saved.length, 2);
  assert.equal(saved[0].seriesId, response.body.seriesId);
  assert.equal(saved[1].seriesId, response.body.seriesId);
});

test('POST /api/bookings lặp trùng toàn bộ tuần trả 409 không có partialConflict và weeks ngoài 2..12 trả 400', async () => {
  assert.equal((await app.book({roomId: 3, date: '2099-09-07', title: 'Kín tuần 1'})).status, 201);
  assert.equal((await app.book({roomId: 3, date: '2099-09-14', title: 'Kín tuần 2'})).status, 201);

  const allBlocked = await app.book({
    roomId: 3,
    date: '2099-09-07',
    title: 'Chuỗi kín hết',
    repeatWeekly: true,
    weeks: 2,
  });
  assert.equal(allBlocked.status, 409);
  assert.equal(allBlocked.body.partialConflict, undefined);

  const badWeeks = await app.book({
    roomId: 3,
    date: '2099-10-05',
    title: 'Tuần sai',
    repeatWeekly: true,
    weeks: 13,
  });
  assert.equal(badWeeks.status, 400);
});

test('PATCH /api/bookings/:id/cancel với scope=following hủy từ buổi chọn trở đi và chừa buổi đã qua', async () => {
  const futureSeries = await app.book({
    roomId: 2,
    date: '2099-11-02',
    startTime: '13:00',
    endTime: '14:00',
    title: 'Chuỗi tương lai',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(futureSeries.status, 201);
  const items = (await app.listBookings()).filter((item) => item.title === 'Chuỗi tương lai');
  assert.equal(items.length, 3);

  const cancelFromSecond = await app.api(`/api/bookings/${items[1].id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(cancelFromSecond.status, 200);
  assert.deepEqual(cancelFromSecond.body.cancelledIds, [items[1].id, items[2].id]);

  const afterFuture = (await app.listBookings()).filter((item) => item.title === 'Chuỗi tương lai');
  assert.deepEqual(afterFuture.map((item) => item.status), ['booked', 'cancelled', 'cancelled']);

  const mixedSeries = await app.book({
    roomId: 3,
    date: shiftLocalDate(-10),
    startTime: '15:00',
    endTime: '16:00',
    title: 'Chuỗi quá khứ và tương lai',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(mixedSeries.status, 201);
  const mixedItems = (await app.listBookings()).filter((item) => item.title === 'Chuỗi quá khứ và tương lai');

  const cancelMixed = await app.api(`/api/bookings/${mixedItems[0].id}/cancel`, 'PATCH', {scope: 'following'});
  assert.equal(cancelMixed.status, 200);
  assert.deepEqual(cancelMixed.body.cancelledIds, [mixedItems[2].id]);

  const afterMixed = (await app.listBookings()).filter((item) => item.title === 'Chuỗi quá khứ và tương lai');
  assert.deepEqual(afterMixed.map((item) => item.status), ['booked', 'booked', 'cancelled']);
});

test('GET /api/rooms?date bỏ qua lịch đã hủy và cho đặt lại khung giờ đã mở', async () => {
  const date = '2099-12-01';
  assert.equal((await app.book({roomId: 1, date, startTime: '09:00', endTime: '10:00', title: 'Mở lại slot'})).status, 201);
  const target = (await app.listBookings()).find((item) => item.title === 'Mở lại slot');

  const beforeRooms = await app.api(`/api/rooms?date=${date}`);
  assert.equal(beforeRooms.status, 200);
  const room1Before = beforeRooms.body.find((room) => room.id === 1);
  assert.deepEqual(room1Before.bookedSlots, [{startTime: '09:00', endTime: '10:00'}]);

  assert.equal((await app.api(`/api/bookings/${target.id}/cancel`, 'POST', {scope: 'single'})).status, 200);

  const afterRooms = await app.api(`/api/rooms?date=${date}`);
  const room1After = afterRooms.body.find((room) => room.id === 1);
  assert.deepEqual(room1After.bookedSlots, []);

  const rebook = await app.book({roomId: 1, date, startTime: '09:00', endTime: '10:00', title: 'Đặt lại thành công'});
  assert.equal(rebook.status, 201);
});

test('đường API không tồn tại trả 404', async () => {
  const response = await app.api('/api/khong-ton-tai');
  assert.equal(response.status, 404);
});
