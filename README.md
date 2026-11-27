# Chợ Đêm Ranh Giới (*Ember Market*)

> **2.5D Action Roguelike + Risk-Reward Trading** — Bản nguyên mẫu trực quan (**3D Graybox Capsule/Cube**) cho phép chơi thử ngay toàn bộ vòng lặp cốt lõi.

## Quy ước Màu Sắc Trực Quan (Graybox)
- **🔵 Xanh lam (Capsule):** Bạn (*Kẻ Gác Đèn*) — di chuyển, lướt, chém quạt theo hướng chuột, vác Củi Hồn sau lưng.
- **🔴 Đỏ (Capsule / Cube):** Quái vật (Quái càn, Kẻ Trộm Than lao vào hút lửa, Quái Tinh Anh khổng lồ có sừng).
- **🟠 Cam (Khối lửa & Củi nhỏ):** Lửa Trại trung tâm (nguồn sáng co giãn theo `%` lửa) & Củi Hồn rớt ra khi hạ quái.
- **🟡 Vàng (Capsule + Vòng tròn vàng):** NPC Giao dịch — tạo vùng đình chiến chặn quái, cho phép **Mua (-% Lửa)**, **Mặc cả (nhận bất lợi)** hoặc **Bỏ đi**, kết thúc bằng sóng xung kích vàng đẩy văng quái.

## Điều khiển & Phím Test Nhanh
- `W A S D` / Phím mũi tên: Di chuyển
- `Chuột`: Nhắm hướng chém (tự động chém khi quái vào tầm hoặc Click chuột trái)
- `Shift` / `Space`: Lướt (*Dash*)
- `1` / `2` / `3` (hoặc bấm nút trên đầu NPC): Mua / Mặc cả / Bỏ đi khi đứng trong vòng vàng
- Thanh công cụ Test nhanh góc dưới phải: `T` (Gọi NPC Vàng), `G` (Gọi đợt Quái Đỏ), `F` (Test Ember Frenzy `<30%` lửa), `H` (+30% Lửa), `R` (Chơi lại)

## Chạy dự án
```powershell
npm.cmd install
npm.cmd run dev
```
