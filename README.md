# Bateco · Hồ sơ năng lực dạng sách lật

Trang xem hồ sơ năng lực / catalogue PDF dạng sách lật, kèm trang quản trị để tải PDF lên, chỉnh thông tin, chia sẻ link/QR và xem thống kê.

## Stack

| Nhóm       | Công nghệ                                                       |
| ---------- | --------------------------------------------------------------- |
| Core       | Next.js 16 (App Router), React 19, TypeScript, pnpm             |
| Giao diện  | Tailwind CSS 4, shadcn/ui, next-intl (`vi` mặc định, `en`)      |
| Dữ liệu    | Neon Postgres + Prisma 7, Neon Auth (đăng nhập admin)           |
| Lưu file   | Cloudflare R2 qua `files-sdk` (bucket riêng tư)                 |
| Form / lọc | react-hook-form + zod (dùng chung client và server), nuqs + SWR |
| Sách lật   | pdf.js (dựng trang), page-flip                                  |
| Kiểm thử   | Vitest, Playwright                                              |

## Đường dẫn

| URL               | Là gì                                                                                           |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| `/`               | Trình đọc sách lật mở PDF mẫu; người xem có thể mở/thả PDF của mình (chỉ đọc trong trình duyệt) |
| `/p/<slug>`       | Hồ sơ đã xuất bản (có thể đặt mật khẩu)                                                         |
| `/admin`          | Quản trị: Tổng quan, Hồ sơ, Thư viện file, Thống kê (cần đăng nhập)                             |
| `/api/profiles/…` | PDF, ảnh bìa, logo, ảnh trang của hồ sơ (kiểm tra quyền như trang xem)                          |
| `/api/admin/…`    | API JSON cho admin (SWR), tải lên                                                               |

## Cài đặt

```bash
pnpm install            # chạy luôn prisma generate
cp .env.example .env.local   # rồi điền giá trị (xem chú thích trong file)
pnpm db:deploy          # áp migration lên database
pnpm dev:https          # https://localhost:3000 (Neon Auth cần HTTPS cho cookie __Secure-)
```

Tài khoản admin không tự đăng ký được: tạo bằng `neon neon-auth user create --email … --name …`, rồi đặt mật khẩu ở `/admin/forgot-password` (mã OTP gửi qua email).

## Lệnh

| Lệnh                           | Việc                                                             |
| ------------------------------ | ---------------------------------------------------------------- |
| `pnpm dev:https`               | Chạy dev                                                         |
| `pnpm db:migrate`              | Tạo + áp migration khi sửa `prisma/schema.prisma`                |
| `pnpm pages:generate`          | Tạo ảnh trang cho PDF chưa có (`--force` để tạo lại tất cả)      |
| `pnpm test`                    | Unit test (Vitest)                                               |
| `pnpm typecheck` / `pnpm lint` | Kiểm tra kiểu / lint                                             |
| `pnpm build`                   | Lint, format, typecheck, test rồi build (`output: 'standalone'`) |

## Cách lưu PDF

- PDF gốc lưu ở `pdf/<id>.pdf` trên R2, giữ nguyên chất lượng cho nút "Tải xuống".
- Admin upload thẳng lên R2 bằng URL ký sẵn (tránh giới hạn body ~4.5 MB của Vercel Functions). Bucket R2 cần CORS cho origin app (`PUT` + `GET`/`HEAD`, header `*`), ví dụ `https://b-profile-rho.vercel.app` và `http://localhost:3000`.
- Khi tải lên, trình duyệt của admin dựng mỗi trang thành JPEG 2000px: `pages/<id>/N.jpg` + `manifest.json` (số trang, tỷ lệ, mục lục). Trang xem chỉ tải các ảnh này, nên mở nhanh dù PDF gốc hàng trăm MB. PDF cũ chưa có ảnh trang thì chạy `pnpm pages:generate`.
- Mục lục: lấy từ bookmark của PDF, không có thì lấy tiêu đề từng trang; admin có thể nhập tay trong trang chỉnh sửa (ưu tiên hơn).

## Cấu trúc chính

```text
src/
  app/[locale]/page.tsx        # trang chủ = trình đọc sách lật
  app/[locale]/p/[slug]/       # trang xem hồ sơ công khai
  app/[locale]/admin/          # trang quản trị
  app/api/                     # route trả file và API admin
  components/flipbook/         # trình đọc sách lật
  components/admin/            # sidebar, upload, thẻ thống kê…
  lib/admin/                   # schema zod, server actions, tham số URL (dùng được ở client)
  lib/server/                  # db, lưu file, thống kê, quyền truy cập (chỉ server)
prisma/                        # schema + migrations
scripts/generate-pages.mjs     # tạo ảnh trang cho PDF đã có
messages/                      # chuỗi giao diện vi / en
```
