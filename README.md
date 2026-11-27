# Chợ Đêm Ranh Giới (*Ember Market*)

> **2.5D Action Roguelike + Risk-Reward Trading** — Sprite 2D Pixel Art dựng đứng (*Billboard Standee*) có đổ bóng 3D trong đấu trường tròn tối giản.

## Tiến độ hiện tại — Hoàn thành Ngày 1 & Ngày 2
- [x] **Sân khấu 2.5D Pixel Billboard:** Nhân vật, Quái (Càn, Trộm lửa, Đánh xa, Tinh Anh), Lửa trại, Củi Hồn, và 2 NPC (`Gã Buôn Tro`, `Bà Lão Khâu Bóng`) dựng 2D Billboard đổ bóng 3D sắc nét.
- [x] **Nhịp Đêm & Tờ Biên Lai Đòi Nợ (5s):** State Machine `COMBAT ⇄ NIGHT_RECEIPT` kèm hóa đơn châm biếm giữa các đêm, hiệu ứng **Mưa Tro Đỏ** từ Đêm 3+.
- [x] **Trọn bộ 12 Nâng cấp (Bộ 0 Solo, Bộ 1 Buôn Tro, Bộ 2 Khâu Bóng):** Đầy đủ hiệu ứng *Mua (-% Lửa)*, *Mặc cả (nhận bất lợi)*, *Bỏ đi* (mở khóa Bộ 0 khi bỏ đi liên tiếp), nổ diện rộng (`u_1_2`), vùng bóng làm chậm (`u_2_2`), búp bê hồi sinh (`u_2_3`), né đòn Frenzy (`u_2_4`).
- [x] **UX Giao dịch & Debug (`F1`):** Mũi tên chỉ hướng khi NPC ở ngoài khung nhìn, bong bóng thoại (*Barking*), và ngăn kéo **Debug Console (`F1`)**.
- [x] **Kiểm thử tự động (`Vitest`):** 17/17 unit tests pass.

## Điều khiển
- `W A S D` / Phím mũi tên: Di chuyển
- `Chuột`: Nhắm hướng chém (tự động chém khi quái vào tầm hoặc Click chuột trái)
- `Shift` / `Space`: Lướt (*Dash*) — hoặc bấm `Space` để bỏ qua chờ ở màn hình Biên Lai
- `1` / `2` / `3`: Mua / Mặc cả / Bỏ đi khi đứng trong vòng vàng NPC
- `F1`: Bật/tắt bảng **Debug Console** (nhảy đêm, gọi NPC/quái, nhận nhanh 12 nâng cấp, test Biên Lai)
- `R`: Bắt đầu lại ca trực

## Chạy dự án cục bộ
```powershell
npm.cmd install
npm.cmd run dev
```
