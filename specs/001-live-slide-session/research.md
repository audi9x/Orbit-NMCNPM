# Các quyết định kỹ thuật

| Chủ đề | Quyết định và căn cứ | Phương án đã xét |
|---|---|---|
| PostgreSQL local | Bản nhị phân PostgreSQL qua embedded-postgres chỉ là devDependency. Local dùng cụm bền vững, test dùng cụm và thư mục mới. `DATABASE_URL` cho phép dùng PostgreSQL bên ngoài. | Docker cần daemon trên máy Windows này. DB giả lập thiếu bằng chứng cho transaction và FK. |
| Dữ liệu | Migration SQL có sổ theo dõi và khóa transaction. Seed nạp revision đã niêm phong, đủ sáu slide và notes riêng. | Architecture §1.2 xếp ORM ở mức nên dùng. Lát cắt nhỏ dùng pg để kiểm soát khóa và FK trực tiếp. |
| Kết nối | Một Socket.IO gateway phát bản tin sau commit. UI nạp snapshot đúng vai trò lúc đăng ký lại, khi nhận thay đổi hoặc thấy head đi trước. Guest giữ con trỏ review tại tab. | Chỉ dựa vào socket đang kết nối sẽ bỏ sót thay đổi trong thời gian mất mạng. |
| Triển khai | Mỗi vai trò dùng đúng origin của trang cho HTTP và socket. Hai host vào ingress, chuyển API và WebSocket tới Nest và có thể lấy static assets từ Vercel. Cookie Presenter là host-only. | Gateway đặt tại Nest theo Architecture. Vercel Functions đã hỗ trợ WebSocket. Một external rewrite tới upstream WebSocket dùng cơ chế riêng. [Thông báo Vercel](https://vercel.com/changelog/websocket-support-is-now-generally-available) |

[Next.js static export](https://nextjs.org/docs/app/guides/static-exports) · [Render WebSockets](https://render.com/docs/websocket) · [Vercel WebSockets](https://vercel.com/kb/guide/do-vercel-serverless-functions-support-websocket-connections) · [PostgreSQL cho phát triển](https://github.com/leinelissen/embedded-postgres) · [Socket.IO delivery](https://socket.io/docs/v4/delivery-guarantees/)
