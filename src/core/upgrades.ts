import type { GameWorldState, UpgradeOffer } from './types.ts';

/**
 * Complete MVP Upgrade Catalog:
 * - Set 0 (Solo: Lửa Tàn Độc Hành) — 4 upgrades
 * - Set 1 (npc_ash: Gã Buôn Tro) — 4 upgrades
 * - Set 2 (npc_shadow: Bà Lão Khâu Bóng) — 4 upgrades
 */
export const UPGRADE_CATALOG: UpgradeOffer[] = [
  // === BỘ 0: LỬA TÀN ĐỘC HÀNH (SOLO) ===
  {
    id: 'u_0_1',
    npcId: 'solo',
    npcName: 'Lửa Tàn Độc Hành',
    icon: '🔥',
    name: 'Tàn Lửa Phẫn Nộ',
    shortDesc: 'Ember Frenzy tăng +150% ST (2.5x) & đẩy lùi cực mạnh',
    fireCost: 15,
    bargainText: 'Đợt sau xuất hiện thêm quái đánh xa',
    bargainPenalty: 'spawn_ranged',
  },
  {
    id: 'u_0_2',
    npcId: 'solo',
    npcName: 'Lửa Tàn Độc Hành',
    icon: '💨',
    name: 'Bước Chân Tro Tàn',
    shortDesc: 'Lướt (Shift) để lại vệt lửa đốt quái 3s',
    fireCost: 10,
    bargainText: 'Quái chạy nhanh hơn +15%',
    bargainPenalty: 'enemy_haste_perm',
  },
  {
    id: 'u_0_3',
    npcId: 'solo',
    npcName: 'Lửa Tàn Độc Hành',
    icon: '🏮',
    name: 'Đèn Lồng Quá Tải',
    shortDesc: '+30% bán kính sáng & tự hồi 1% lửa mỗi 5 quái hạ',
    fireCost: 20,
    bargainText: 'Tầm đánh giảm 15% trong đêm này',
    bargainPenalty: 'range_down_night',
  },
  {
    id: 'u_0_4',
    npcId: 'solo',
    npcName: 'Lửa Tàn Độc Hành',
    icon: '🛡️',
    name: 'Ý Chí Kẻ Trả Nợ',
    shortDesc: 'Khi tụt xuống 1 Tim, bất tử 4s (Hồi chiêu: 60s)',
    fireCost: 25,
    bargainText: 'Không thể nhặt Củi Hồn trong 20s tới',
    bargainPenalty: 'wood_block_20s',
  },

  // === BỘ 1: CHỢ LỬA ĐEN (GÃ BUÔN TRO - npc_ash) ===
  {
    id: 'u_1_1',
    npcId: 'npc_ash',
    npcName: 'Gã Buôn Tro',
    icon: '🗡️',
    name: 'Thanh Kiếm Ăn Lửa',
    shortDesc: '+80% Sát thương & chém rộng, mỗi nhát trúng đốt 0.5% lửa',
    fireCost: 20,
    bargainText: 'Đợt sau thêm 1 Quái Tinh Anh',
    bargainPenalty: 'spawn_elite',
  },
  {
    id: 'u_1_2',
    npcId: 'npc_ash',
    npcName: 'Gã Buôn Tro',
    icon: '💥',
    name: 'Đạn Tro Nổ',
    shortDesc: 'Quái bị tiêu diệt phát nổ gây sát thương diện rộng',
    fireCost: 15,
    bargainText: 'Tốc độ quái +20% trong đêm này',
    bargainPenalty: 'enemy_haste_night',
  },
  {
    id: 'u_1_3',
    npcId: 'npc_ash',
    npcName: 'Gã Buôn Tro',
    icon: '☄️',
    name: 'Lò Bát Quái Mini',
    shortDesc: '2 cầu lửa xoay quanh tự thiêu quái chạm phải',
    fireCost: 25,
    bargainText: 'Tốc độ di chuyển của bạn giảm 10%',
    bargainPenalty: 'move_speed_down',
  },
  {
    id: 'u_1_4',
    npcId: 'npc_ash',
    npcName: 'Gã Buôn Tro',
    icon: '⚒️',
    name: 'Xẻng Xúc Than',
    shortDesc: '+50% đẩy lùi & +20% tốc đánh',
    fireCost: 10,
    bargainText: 'Củi Hồn rớt ra nhỏ hơn (khó nhặt hơn)',
    bargainPenalty: 'small_wood_pickup',
  },

  // === BỘ 2: KHÂU BÓNG ĐOẠT MỆNH (BÀ LÃO KHÂU BÓNG - npc_shadow) ===
  {
    id: 'u_2_1',
    npcId: 'npc_shadow',
    npcName: 'Bà Lão Khâu Bóng',
    icon: '🪡',
    name: 'Chỉ Đỏ Hút Hồn',
    shortDesc: 'Cứ tiêu diệt 15 quái sẽ hồi lại 1 Tim máu',
    fireCost: 20,
    bargainText: 'Sát thương giảm 15% trong đêm này',
    bargainPenalty: 'damage_down_night',
  },
  {
    id: 'u_2_2',
    npcId: 'npc_shadow',
    npcName: 'Bà Lão Khâu Bóng',
    icon: '✂️',
    name: 'Kéo Cắt Không Gian',
    shortDesc: 'Lướt để lại vùng bóng làm chậm quái 50% trong 3s',
    fireCost: 20,
    bargainText: 'Thời gian hồi Lướt tăng thêm 1.5s',
    bargainPenalty: 'dash_cd_up',
  },
  {
    id: 'u_2_3',
    npcId: 'npc_shadow',
    npcName: 'Bà Lão Khâu Bóng',
    icon: '🎎',
    name: 'Búp Bê Thế Mạng',
    shortDesc: 'Chặn 1 đòn chí mạng, hồi sinh với 50% Máu & 30% Lửa (1 lần/lượt)',
    fireCost: 30,
    bargainText: 'Tốc độ tắt lửa tăng +10% vĩnh viễn',
    bargainPenalty: 'fire_drain_perm',
  },
  {
    id: 'u_2_4',
    npcId: 'npc_shadow',
    npcName: 'Bà Lão Khâu Bóng',
    icon: '📌',
    name: 'Kim Khâu Tàn Tro',
    shortDesc: '+25% tỉ lệ né đòn hoàn toàn khi ở trạng thái Ember Frenzy',
    fireCost: 15,
    bargainText: 'Mất ngay 1 Tim máu hiện tại',
    bargainPenalty: 'lose_hp_1',
  },
];

export function getUpgradeById(id: string): UpgradeOffer | undefined {
  return UPGRADE_CATALOG.find((u) => u.id === id);
}

export function getSoloUpgrades(): UpgradeOffer[] {
  return UPGRADE_CATALOG.filter((u) => u.npcId === 'solo');
}

export function countUpgrade(owned: string[], id: string): number {
  let count = 0;
  for (const item of owned) {
    if (item === id) count++;
  }
  return count;
}

/**
 * Picks an unowned upgrade:
 * - GDD 3.3 Exclusivity: In Night 7+, if contractedNPC is signed, ONLY that partner appears!
 * - GDD 3.2 Solo Streak: If player skipped >= 2 trades consecutively (and no exclusive contract), surfaces Set 0 Solo.
 */
export function pickUpgradeOffer(
  world: GameWorldState,
  forcedNpcId?: 'solo' | 'npc_ash' | 'npc_shadow',
): UpgradeOffer {
  const contracted =
    world.runState.contractedNPC === 'npc_ash' || world.runState.contractedNPC === 'npc_shadow'
      ? world.runState.contractedNPC
      : null;

  const targetNpc =
    forcedNpcId ??
    (contracted && world.runState.currentNight >= 7
      ? contracted
      : world.skipStreak >= 2
        ? 'solo'
        : world.nextEntityId % 2 === 0
          ? 'npc_ash'
          : 'npc_shadow');

  const unownedByNpc = UPGRADE_CATALOG.filter(
    (u) => u.npcId === targetNpc && !world.runState.ownedUpgrades.includes(u.id),
  );
  if (unownedByNpc.length > 0) {
    return unownedByNpc[world.nextEntityId % unownedByNpc.length];
  }

  // If contracted in Night 7+ and all 4 items of partner are owned, allow partner duplicates rather than breaking exclusivity
  if (contracted && world.runState.currentNight >= 7 && !forcedNpcId) {
    const partnerPool = UPGRADE_CATALOG.filter((u) => u.npcId === contracted);
    return partnerPool[world.nextEntityId % partnerPool.length] ?? UPGRADE_CATALOG[4];
  }

  const anyUnowned = UPGRADE_CATALOG.filter((u) => !world.runState.ownedUpgrades.includes(u.id));
  if (anyUnowned.length > 0) {
    return anyUnowned[world.nextEntityId % anyUnowned.length];
  }

  const byNpc = UPGRADE_CATALOG.filter((u) => u.npcId === targetNpc);
  return byNpc[world.nextEntityId % byNpc.length] ?? UPGRADE_CATALOG[0];
}
