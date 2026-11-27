import type { UpgradeOffer } from './types.ts';

export const GRAYBOX_UPGRADE_POOL: UpgradeOffer[] = [
  {
    id: 'u_1_1',
    npcId: 'npc_ash',
    npcName: 'Gã Buôn Tro',
    icon: '🗡️',
    name: 'Thanh Kiếm Ăn Lửa',
    shortDesc: '+65% Sát thương & chém rộng hơn',
    fireCost: 18,
    bargainText: 'Đợt tới thêm 1 Quái Tinh Anh đỏ lớn',
    bargainPenalty: 'spawn_elite',
  },
  {
    id: 'u_1_3',
    npcId: 'npc_ash',
    npcName: 'Gã Buôn Tro',
    icon: '🔥',
    name: 'Lò Bát Quái Mini',
    shortDesc: '2 khối lửa xoay quanh đốt quái chạm phải',
    fireCost: 22,
    bargainText: 'Quái chạy nhanh hơn +15%',
    bargainPenalty: 'enemy_haste',
  },
  {
    id: 'u_1_4',
    npcId: 'npc_ash',
    npcName: 'Gã Buôn Tro',
    icon: '⚒️',
    name: 'Xẻng Xúc Than',
    shortDesc: '+30% Tốc đánh & đẩy lùi cực mạnh',
    fireCost: 12,
    bargainText: 'Lửa tự cạn nhanh hơn +15%',
    bargainPenalty: 'fire_drain_up',
  },
  {
    id: 'u_0_2',
    npcId: 'npc_shadow',
    npcName: 'Bà Lão Khâu Bóng',
    icon: '💨',
    name: 'Bước Chân Tro Tàn',
    shortDesc: 'Lướt (Shift) để lại vệt lửa đốt quái 3s',
    fireCost: 14,
    bargainText: 'Quái chạy nhanh hơn +15%',
    bargainPenalty: 'enemy_haste',
  },
  {
    id: 'u_5_1',
    npcId: 'npc_soul',
    npcName: 'Linh Hồn Lạc Lối',
    icon: '💚',
    name: 'Ơn Nghĩa Linh Hồn',
    shortDesc: 'Hồi đầy Tim ngay & +15% tốc chạy',
    fireCost: 12,
    bargainText: 'Đợt tới thêm 1 Quái Tinh Anh đỏ lớn',
    bargainPenalty: 'spawn_elite',
  },
  {
    id: 'u_5_2',
    npcId: 'npc_soul',
    npcName: 'Linh Hồn Lạc Lối',
    icon: '🧲',
    name: 'Đốm Sáng Hút Củi',
    shortDesc: 'Hút Củi Hồn từ xa gấp đôi & +25% lửa mỗi củi',
    fireCost: 15,
    bargainText: 'Lửa tự cạn nhanh hơn +15%',
    bargainPenalty: 'fire_drain_up',
  },
];

export function countUpgrade(owned: string[], id: string): number {
  let count = 0;
  for (const item of owned) {
    if (item === id) count++;
  }
  return count;
}
