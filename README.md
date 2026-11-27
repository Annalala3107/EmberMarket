# Chợ Đêm Ranh Giới (*Ember Market*)

> **2.5D Action Roguelike + Risk-Reward Trading** — Sprite 2D Pixel Art dựng đứng (*Billboard Standee*) có đổ bóng 3D trong đấu trường tròn tối giản.

## Tiến độ hiện tại — Hoàn thành Ngày 1, Ngày 2 & Ngày 3 (Mốc MVP 8 Đêm)
- [x] **Sân khấu 2.5D Pixel Billboard:** Nhân vật, Quái (Càn, Trộm lửa, Đánh xa, Tinh Anh), Boss cuối **Thanh Tra Nợ**, Lửa trại, Củi Hồn và NPC dựng 2D Billboard đổ bóng 3D sắc nét.
- [x] **Nhịp 8 Đêm & Không khí chuyển pha:** Đêm 1–2 (*Sương Mù Xanh*) ➔ Đêm 3–5 (*Mưa Tro Đỏ*) ➔ Cuối Đêm 6 (*Sự kiện Hợp Đồng Độc Quyền*) ➔ Đêm 7–8 (*Nhật Thực Tím*, lửa cạn nhanh +30%) kèm **Tờ Biên Lai Đòi Nợ (5s)** giữa các đêm.
- [x] **Trọn bộ 12 Nâng cấp (Bộ 0 Solo, Bộ 1 Buôn Tro, Bộ 2 Khâu Bóng) & 2 Kỹ năng Tối Thượng:**
  - *Mưa Thiên Thạch Tro* (`npc_ash`, CD 26s): 5 cầu lửa rơi quanh sân thiêu rụi quái thường trong 1 đòn.
  - *Đóng Băng Bóng Đêm* (`npc_shadow`, CD 28s): Khâu chặt bóng toàn bộ kẻ địch bất động 4 giây.
- [x] **Boss Đêm 8 (Thanh Tra Nợ) & 5 Ending MVP (`1, 2, 7, 8, 9`) + Lưu Tiến Trình:**
  - AI Boss 2 Phase (vệt cảnh báo lao húc, trát đòi nợ tỏa vòng tròn, triệu hồi đệ & rớt Củi Hồn theo mốc máu).
  - Tương tác bí mật áp sát Boss bấm `F` **Bán 100% Ngọn Lửa Cuối (Ending 9 — Noir Đen Trắng)**.
  - Tự động lưu các Ending đã mở khóa vào `localStorage` (`persistence.ts`).

## Điều khiển
- `W A S D` / Phím mũi tên: Di chuyển
- `Chuột`: Nhắm hướng chém (tự động chém khi quái/Boss vào tầm hoặc Click chuột trái)
- `Shift`: Lướt (*Dash*)
- `E` (hoặc `Space` khi đã có Ultimate): Kích hoạt **Kỹ năng Tối Thượng**
- `1` / `2` / `3`: Giao dịch trong vòng vàng NPC (hoặc ký Hợp Đồng / chọn đồ Bộ 0 ở cuối Đêm 6)
- `F`: Bán 100% ngọn lửa cuối cùng khi đứng sát Boss Đêm 8 (*Nghỉ Việc Ngang*)
- `F1`: Bật/tắt bảng **Debug Console** (nhảy Đêm 1–8, test Hợp Đồng Đêm 6, Boss Đêm 8, cấp Ultimate/Nâng cấp)
- `R`: Bắt đầu lại ca trực

## Chạy dự án cục bộ
```powershell
npm.cmd install
npm.cmd run dev
```
