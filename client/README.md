# Báo Tuổi Trẻ — React + Vite

Ứng dụng React Router dùng Redux Toolkit để chia sẻ dữ liệu tin tức giữa trang chủ, tìm kiếm, danh sách tin và trang chi tiết. Dữ liệu HTTP được phục vụ bởi fake API trong `fake-api/`.

## Chạy ứng dụng

Yêu cầu Node.js 20.19 trở lên. Mở hai terminal trong thư mục `client`:

```bash
npm run api
npm run dev
```

Vite chạy tại `http://localhost:5173` và chuyển tiếp `/api` tới fake API ở `http://127.0.0.1:4000`.

## API

- `GET /api/news` — danh sách tin; hỗ trợ `?zone=Thế%20giới` để lọc theo chuyên mục.
- `GET /api/news?withContent=true` — danh sách tin kèm nội dung để tìm kiếm và mở trang chi tiết.
- `GET /api/articles` — toàn bộ bài biên tập (endpoint tổng hợp); giao diện chuyên mục hiện tải theo slug qua `/api/categories/:slug`.
- `GET /api/categories/:slug` — bài viết cho chuyên mục, gồm `giao-duc`, `thoi-su`, `the-gioi`, `phap-luat`, `kinh-doanh`, `cong-nghe`, `nha-dat`, `suc-khoe`, `gia-that`, `xe`, `du-lich`, `van-hoa`, `giai-tri`, `the-thao`.

Trang chủ tải tin qua React Router loader, kiểm tra dữ liệu rồi đưa vào Redux. Header tìm kiếm, trang chủ và chi tiết bài dùng chung danh sách đó. Các khối tin biên tập ở trang chủ và các trang chuyên mục dùng chung hook `useCategoryNews`, gọi `/api/categories/:slug`, rồi lưu kết quả vào Redux để dùng lại ở trang danh sách và chi tiết. Hook hiển thị trạng thái tải/lỗi và hỗ trợ thử lại.

## Phạm vi dữ liệu demo

Fake API đọc dữ liệu từ `fake-api/db.json`; đây là backend giả lập cho đồ án, không phải API sản xuất. Tính năng Cộng đồng hiện dùng fixture và `localStorage` trên trình duyệt hiện tại, chưa đồng bộ qua API. Các lượt xem bài cũng được lưu cục bộ.

## Lệnh

- `npm run dev` — chạy giao diện.
- `npm run api` — chạy fake API.
- `npm run typecheck` — kiểm tra TypeScript.
- `npm run build` — tạo bản production.
- `npm run lint` — kiểm tra lint.
