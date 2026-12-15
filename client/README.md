# Báo Tuổi Trẻ — đồ án React

Ứng dụng React + TypeScript + Vite dùng React Router cho điều hướng, Redux Toolkit cho một số trạng thái dùng chung và các custom hook để tải dữ liệu. Giao diện gọi fake API của đồ án qua `fetch`; Vite chuyển tiếp `/api` đến máy chủ Node ở cổng 4000.

## Chạy dự án

Yêu cầu Node.js 20.19 trở lên. Trong thư mục `client`, cài phụ thuộc nếu cần bằng `npm install`.

Mở hai terminal:

1. `npm run api` — chạy fake API tại `http://localhost:4000`.
2. `npm run dev` — chạy giao diện Vite tại `http://localhost:5173`.

Khi mở một bài chưa có toàn văn trong cache, giao diện yêu cầu fake API lấy bài gốc tương ứng từ RSS, kiểm tra tiêu đề và URL, rồi lưu nội dung vào `fake-api/content.json`. Lần mở sau dùng cache. Muốn làm nóng cache trước buổi demo, chạy `npm run crawl -- --limit 20`; có thể thử parser với `npm run crawl -- --test https://tuoitre.vn/...`.

## Luồng dữ liệu

- `src/router/Router.tsx` khai báo route; các trang lấy dữ liệu qua hook như `useAPI` hoặc `useCategoryNews`, sau đó chuẩn hóa dữ liệu bằng service tương ứng.
- `fake-api/server.mjs` là fake API trung gian. Trang chủ và các trang tin/chuyên mục gọi các endpoint `/api`; giao diện không đọc trực tiếp RSS hay `db.json`.
- Với tin, Video và các chuyên mục có feed, máy chủ lấy RSS công khai từ [Tuổi Trẻ](https://tuoitre.vn/rss.htm), chuyển XML thành JSON theo hợp đồng dữ liệu mà giao diện đang dùng và cache kết quả khoảng 3 phút.
- Danh sách tin có feed lấy trực tiếp từ RSS. Nếu RSS lỗi, API trả lỗi để giao diện hiển thị trạng thái tải lại; không âm thầm thay tin mới bằng dữ liệu cũ trong `db.json`.
- Khi mở chi tiết, endpoint `/api/articles/:id/content?feed=:slug&url=:sourceUrl` chỉ xử lý bài có ID và URL khớp một mục RSS hiện tại. Fake API tải trang bài gốc, xác thực tiêu đề, tách nội dung và cache kết quả trong `content.json`. Khi lấy toàn văn thất bại, giao diện giữ sapo và cho thử lại hoặc mở nguồn Tuổi Trẻ.
- Trang Video và khung Video ở trang chủ dùng feed Video RSS; feed dẫn tới trang xem video của Tuổi Trẻ.
- Cộng đồng tiếp tục đọc fixture trong `db.json`; bài đăng, bình luận và bình chọn demo lưu trên trình duyệt, không chuyển thành nội dung RSS.

## Fake API

| GET | Dữ liệu |
| --- | --- |
| `/api/news?withContent=true` | Tin Trang chủ, Tin mới, Xem nhiều, Cần biết, Chủ đề và trang chi tiết `/bai/:id`; tin theo mục có thể lọc bằng `?zone=Thể%20thao`, Chủ đề lọc trong tiêu đề/tóm tắt qua `?q=...` |
| `/api/articles` | Tin RSS của Xe, Du lịch, Văn hóa, Giải trí và Thể thao; lọc bằng `?slug=xe` |
| `/api/categories/:slug` | Tin RSS theo slug chuyên mục; slug không có feed thì đọc dữ liệu trong `db.json` |
| `/api/articles/:id/content?feed=:slug&url=:sourceUrl` | Lấy/cache toàn văn bài đã xác thực với RSS |
| `/api/videos` | Video RSS Tuổi Trẻ |
| `/api/community` | Dữ liệu mẫu Cộng đồng trong `db.json` |

Các feed chỉ cung cấp chuyên mục chính, không đảm bảo nhãn chuyên mục con. Giao diện ẩn hoặc bỏ lọc chủ đề con khi dữ liệu hiện tại không có nhãn tương ứng.

## Scripts

- `npm run dev`: chạy giao diện phát triển
- `npm run api`: chạy fake API
- `npm run crawl -- --limit 20`: lấy nội dung chi tiết cho tối đa 20 bài RSS mới vào `fake-api/content.json`
- `npm run build`: kiểm tra TypeScript và build production vào `dist/`
- `npm run lint`: kiểm tra quy tắc code
- `npm run typecheck`: kiểm tra TypeScript
