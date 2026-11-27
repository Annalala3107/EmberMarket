# Chợ Đêm Ranh Giới (*Ember Market*)

> **2.5D Action Roguelike + Risk-Reward Trading** — Sprite 2D Pixel Art dựng đứng (*Billboard Standee*) có đổ bóng 3D trong đấu trường tròn tối giản.

## Tiến độ hiện tại — Hoàn thành Increment 1–4 (100% Nội dung GDD v3.0)
- [x] **Sân khấu 2.5D Pixel Billboard:** Nhân vật, Quái (Càn, Trộm lửa, Đánh xa, Tàng hình, Tinh Anh), Boss cuối **Thanh Tra Nợ**, Lửa trại, Củi Hồn, Trợ Thủ và đủ **6 NPC** dựng 2D Billboard đổ bóng 3D sắc nét.
- [x] **Nhịp 8 Đêm & Không khí chuyển pha:** Đêm 1–2 (*Sương Mù Xanh*) ➔ Đêm 3–5 (*Mưa Tro Đỏ*) ➔ Cuối Đêm 6 (*Hợp Đồng Độc Quyền Top 3 NPC*) ➔ Đêm 7–8 (*Nhật Thực Tím*, lửa cạn +30%) kèm **Tờ Biên Lai Đòi Nợ (5s)**.
- [x] **Trọn bộ 7 Bộ Nâng Cấp (28 Món Đồ) & 6 Kỹ năng Tối Thượng:**
  - Bộ 0 (`Solo`), Bộ 1 (`npc_ash` — *Gã Buôn Tro*), Bộ 2 (`npc_shadow` — *Bà Lão Khâu Bóng*), Bộ 3 (`npc_gambler` — *Kẻ Đánh Cược*), Bộ 4 (`npc_notary` — *Công Chứng Viên Ma*), Bộ 5 (`npc_soul` — *Linh Hồn Lạc Lối*), Bộ 6 (`npc_crow` — *Con Quạ Thu Nợ*).
- [x] **Boss Đêm 8 (Thanh Tra Nợ) & 9/9 Ending + Sổ Nợ (Codex):** Đủ 6 Ending hợp đồng NPC (`1–6`), 2 Ending Độc Hành (`7, 8`) và Ending Bí Mật (`9` Noir), mở khóa tuần tự NPC mới & xem tiến trình trong **Sổ Nợ (`Tab`)**.
- [x] **Chế Độ Bất Tận (Endless Mode) & Tay Cầm (Gamepad API):** Chọn **1 Trợ Thủ** + **1 Vũ Khí Khởi Đầu**, stack đồ vô hạn, lửa cạn +15% mỗi 5 đêm, Boss xuất hiện mỗi 8 đêm.

## Điều khiển (Phong cách Don't Starve Together)
- `W A S D` / Phím mũi tên (hoặc Left Stick / D-Pad Tay cầm): Di chuyển tương đối theo góc xoay camera hiện tại (`W` luôn đi thẳng lên phía trên màn hình)
- `Q` / `E`: Xoay góc camera mượt mà `±45°`
- `Chuột` (hoặc Right Stick / `X` / `RT`): Nhắm & Chém
- `Shift` (hoặc `A` / `LB`): Lướt (*Dash*)
- `Space` (hoặc `Y` / `RB`): Kích hoạt **Kỹ năng Tối Thượng** (hoặc bỏ qua Biên Lai Đòi Nợ)
- `1` / `2` / `3`: Mua / Mặc cả / Bỏ đi trong vòng vàng NPC (hoặc chọn Hợp Đồng Đêm 6)
- `F` (hoặc `B`): Bán 100% ngọn lửa cuối khi đứng sát Boss Đêm 8 (*Nghỉ Việc Ngang*)
- `Tab`: Mở/đóng **Sổ Nợ (Codex)**
- `F1`: Bật/tắt bảng **Debug Console** (test 6 NPC, 6 Ultimate, 28 nâng cấp, Endless Mode)
- `R`: Bắt đầu lại ca trực

## Chạy dự án cục bộ
```powershell
npm.cmd install
npm.cmd run dev
```
