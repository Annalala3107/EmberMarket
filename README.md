# Chợ Đêm Ranh Giới (*Ember Market*)

> **2.5D Action Roguelike + Risk-Reward Trading** — Bạn là **Kẻ Gác Đèn**, một nhân viên quèn lỡ ký nhầm hợp đồng đa cấp với Tập Đoàn Âm Phủ, phải giữ ngọn lửa thu phí qua đường tại ngã tư ranh giới.

## Tiến độ hiện tại — Increment 1, Ngày 1
- [x] Khởi tạo `Vite + TypeScript + Three.js + Vitest` với kiến trúc tách lớp (`core/`, `render/`, `data/`, `ui/`)
- [x] `spriteGenerator.ts` sinh Procedural Pixel Art 16x16 (`NearestFilter`, Billboard đổ bóng 3D)
- [x] Đấu trường tròn 2.5D, đống lửa trung tâm (`PointLight` + `FogExp2`), camera nghiêng ~45°
- [x] Điều khiển `WASD` (8 hướng chuẩn hóa), `Shift` Lướt (*Dash*) kèm hồi chiêu & giới hạn biên đấu trường
- [x] Unit tests kiểm chứng logic di chuyển & va chạm (`Vitest`)

## Chạy dự án cục bộ

```bash
npm install
npm run dev
```

*(Trên Windows nếu PowerShell chặn `npm.ps1`, dùng `npm.cmd install`, `npm.cmd run dev`, `npm.cmd test`, `npm.cmd run build`.)*

## Điều khiển (Ngày 1)
- `W A S D` hoặc phím mũi tên: Di chuyển quanh đống lửa trung tâm
- `Shift`: Lướt (*Dash*)
