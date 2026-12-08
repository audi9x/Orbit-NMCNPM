# Implementation Plan · Phiên trình chiếu trực tiếp

Nhánh `001-live-slide-session` · 2026-11-23 · [Spec](spec.md)

## Summary

Đưa bài mẫu TicketBox qua vòng đời mở lớp, theo trực tiếp, xem lại và kết thúc. Ba giao diện theo vai trò và trang nhận link tham gia dùng chung một frontend tĩnh, một backend và một cơ sở dữ liệu. Các quyết định nền đã nằm trong Architecture §2–4/§9.

## Technical Context

Node 24.19+, TypeScript, Next.js/React static export, NestJS với Socket.IO và PostgreSQL thật. Dùng migration SQL qua node-postgres cho các FK hoãn được và khóa giao dịch. Renderer nằm ở package dùng chung. Playwright kiểm nhiều ngữ cảnh trình duyệt. Máy Windows local có thể dùng PostgreSQL nhúng cho phát triển và test. Hosting dùng PostgreSQL qua DATABASE_URL.

## Constitution Check

1. US1–3 có test độc lập và nguồn FR/BR/AC trong spec.
2. Chỉ renderer nhận SlidePublic. Dữ liệu mẫu, notes và toàn bộ deck nằm phía server.
3. Khóa dòng phiên, ghi công bố và version nguyên tử. Snapshot từ DB phục hồi sau reconnect.
4. Origin giảng viên và origin lớp khác hostname. Guest và Projector có quyền riêng.
5. Mọi địa chỉ dịch vụ do môi trường cấp. Cấu hình triển khai và secrets ở ngoài nghiệp vụ.

Đã kiểm lại năm nguyên tắc sau khi thiết kế hợp đồng và dữ liệu. Không có ngoại lệ kiến trúc.

## Project Structure

| Đường dẫn | Trách nhiệm |
|---|---|
| `apps/api/src/` | Khởi động Nest, xác thực, chính sách phiên, REST, Socket.IO |
| `apps/web/app/` | Presenter, Projector, Guest và giao diện vào lớp |
| `packages/slides/` | Hợp đồng Slide JSON, snapshot và renderer React dùng chung |
| `db/` | Migration SQL và dữ liệu mẫu riêng cho backend |
| `scripts/` | Cấu hình phát triển, migrate, seed, build/serve và môi trường kiểm thử cách ly |
| `tests/` | Kiểm tích hợp PostgreSQL/HTTP và trình duyệt nhiều vai trò |
| `specs/001-live-slide-session/` | Hồ sơ SDD và kết quả Verify |

## Complexity Tracking

Dùng một tiến trình NestJS cho API và gateway. Local/self-host có thể phục vụ luôn static export. Khi đặt bản tĩnh ở Vercel, hai host công khai qua cùng ingress. Ingress đưa `/api` và `/socket.io` ở chính host của trang tới Nest trên Render, còn nội dung tĩnh lấy từ Vercel. Giai đoạn sau lần lượt gồm (002) soạn bài và phiên bản, (003) quiz/Q&A/reactions, (004) Gemini và phê duyệt, (005) PPTX, (006) hoàn thiện và nghiệm thu trên thiết bị thật.

## Cập nhật triển khai · Realtime phiên bản

Thực hiện trong các module hiện có apps/api/src/{identity,realtime,session}.ts. Giữ hợp đồng giao dịch, phân quyền và tương thích các bản ghi trước thay đổi theo SRS. Kiểm bằng tests/api.test.mjs, tests/restart-session.mjs và tests/classroom.spec.mjs. Kết quả của bản tích hợp ghi tại [biên bản kiểm chứng](verification.md).
