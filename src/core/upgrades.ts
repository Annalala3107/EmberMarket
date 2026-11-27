import { loadMetaProgression } from './persistence.ts';
import type { GameWorldState, PartnerNpcId, TraderNpcId, UpgradeOffer } from './types.ts';

/**
 * Full GDD v3.0 Upgrade Catalog — All 7 Sets (28 Upgrades):
 * - Set 0: Solo (Lửa Tàn Độc Hành) — 4 upgrades
 * - Set 1: npc_ash (Gã Buôn Tro) — 4 upgrades
 * - Set 2: npc_shadow (Bà Lão Khâu Bóng) — 4 upgrades
 * - Set 3: npc_gambler (Kẻ Đánh Cược) — 4 upgrades
 * - Set 4: npc_notary (Công Chứng Viên Ma) — 4 upgrades
 * - Set 5: npc_soul (Linh Hồn Lạc Lối) — 4 upgrades
 * - Set 6: npc_crow (Con Quạ Thu Nợ) — 4 upgrades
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

  // === BỘ 3: CANH BẠC RANH GIỚI (KẺ ĐÁNH CƯỢC - npc_gambler) ===
  {
    id: 'u_3_1',
    npcId: 'npc_gambler',
    npcName: 'Kẻ Đánh Cược',
    icon: '🎁',
    name: 'Hộp Mù Âm Phủ',
    shortDesc: '50% nhận Cực Phẩm (+100% ST), 50% nhận Cục Gạch (+1 ST, -5% tốc chạy)',
    fireCost: 15,
    bargainText: 'Đợt quái sau đông gấp đôi',
    bargainPenalty: 'double_next_wave',
  },
  {
    id: 'u_3_2',
    npcId: 'npc_gambler',
    npcName: 'Kẻ Đánh Cược',
    icon: '🎲',
    name: 'Xúc Xắc Định Mệnh',
    shortDesc: 'Nhặt Củi Hồn có 15% cơ hội x3 lửa, nhưng 5% không nhận được gì',
    fireCost: 20,
    bargainText: 'Quái có 10% cơ hội né đòn của bạn',
    bargainPenalty: 'enemy_dodge_10',
  },
  {
    id: 'u_3_3',
    npcId: 'npc_gambler',
    npcName: 'Kẻ Đánh Cược',
    icon: '🪙',
    name: 'Đồng Xu Hai Mặt',
    shortDesc: 'Khi trúng đòn, 50% miễn nhiễm ST và tăng +50% tốc chạy trong 2s',
    fireCost: 10,
    bargainText: '50% nhận gấp đôi sát thương ở đòn tới',
    bargainPenalty: 'next_hit_double_50',
  },
  {
    id: 'u_3_4',
    npcId: 'npc_gambler',
    npcName: 'Kẻ Đánh Cược',
    icon: '🃏',
    name: 'Gói Nợ May Rủi',
    shortDesc: 'Tăng vĩnh viễn +50% ST & +30% tốc đánh, nhưng ẩn thanh máu trên UI',
    fireCost: 25,
    bargainText: 'Bán kính sáng giảm 20%',
    bargainPenalty: 'light_down_20',
  },

  // === BỘ 4: KHẾ ƯỚC CÂN BẰNG (CÔNG CHỨNG VIÊN MA - npc_notary) ===
  {
    id: 'u_4_1',
    npcId: 'npc_notary',
    npcName: 'Công Chứng Viên Ma',
    icon: '💳',
    name: 'Thẻ Tín Dụng Ma',
    shortDesc: '0% Lửa! +40% ST & +30% tốc đánh, nhưng lửa tự cạn nhanh hơn 25%',
    fireCost: 0,
    bargainText: 'Giảm vĩnh viễn -1 Tim máu tối đa',
    bargainPenalty: 'max_hp_down_1',
  },
  {
    id: 'u_4_2',
    npcId: 'npc_notary',
    npcName: 'Công Chứng Viên Ma',
    icon: '📜',
    name: 'Hợp Đồng Đánh Tráo',
    shortDesc: 'Đổi toàn bộ Tim dư (giữ 1 Tim) thành Lửa (+25%/Tim); bất tử 3s đầu đêm',
    fireCost: 15,
    bargainText: 'Quái tấn công nhanh hơn 20%',
    bargainPenalty: 'enemy_attack_fast_20',
  },
  {
    id: 'u_4_3',
    npcId: 'npc_notary',
    npcName: 'Công Chứng Viên Ma',
    icon: '🖋️',
    name: 'Bút Ký Bằng Máu',
    shortDesc: 'Hạ Quái Tinh Anh nhận +10% ST vĩnh viễn, nhưng lửa trại tự trừ 5%',
    fireCost: 25,
    bargainText: 'Tốc độ di chuyển giảm 10% đêm nay',
    bargainPenalty: 'move_speed_down_night',
  },
  {
    id: 'u_4_4',
    npcId: 'npc_notary',
    npcName: 'Công Chứng Viên Ma',
    icon: '🧾',
    name: 'Biên Lai Thế Chấp',
    shortDesc: 'Nhận ngay 2 nâng cấp ngẫu nhiên NPC khác, lửa cạn +15% đến hết Boss',
    fireCost: 20,
    bargainText: 'Không thể Lướt (Dash) trong đêm nay',
    bargainPenalty: 'no_dash_night',
  },

  // === BỘ 5: LINH HỒN TRỞ VỀ (LINH HỒN LẠC LỐI - npc_soul) ===
  {
    id: 'u_5_1',
    npcId: 'npc_soul',
    npcName: 'Linh Hồn Lạc Lối',
    icon: '🤍',
    name: 'Ơn Nghĩa Linh Hồn',
    shortDesc: 'Hồi đầy máu (Tim) ngay lập tức và tăng vĩnh viễn +10% tốc chạy',
    fireCost: 10,
    bargainText: 'Đợt sau xuất hiện thêm quái tàng hình',
    bargainPenalty: 'spawn_stealth',
  },
  {
    id: 'u_5_2',
    npcId: 'npc_soul',
    npcName: 'Linh Hồn Lạc Lối',
    icon: '✨',
    name: 'Đốm Sáng Chỉ Đường',
    shortDesc: 'Triệu hồi đốm sáng tự động hút Củi Hồn từ rất xa về phía bạn',
    fireCost: 15,
    bargainText: 'Mất khả năng đẩy lùi (Knockback)',
    bargainPenalty: 'no_knockback',
  },
  {
    id: 'u_5_3',
    npcId: 'npc_soul',
    npcName: 'Linh Hồn Lạc Lối',
    icon: '🔰',
    name: 'Lá Chắn Vong Linh',
    shortDesc: 'Tạo lớp khiên chặn hoàn toàn 1 đòn đánh (Hồi lại sau mỗi 20s)',
    fireCost: 25,
    bargainText: 'Sát thương cơ bản giảm 10%',
    bargainPenalty: 'base_dmg_down_10',
  },
  {
    id: 'u_5_4',
    npcId: 'npc_soul',
    npcName: 'Linh Hồn Lạc Lối',
    icon: '🕯️',
    name: 'Lửa Sưởi Ấm',
    shortDesc: 'Giảm 15% tốc độ tự cạn lửa vĩnh viễn và hồi 1 Tim mỗi đêm mới',
    fireCost: 20,
    bargainText: 'Tốc độ Lướt (Dash) giảm 15%',
    bargainPenalty: 'dash_speed_down_15',
  },

  // === BỘ 6: SĂN LÙNG PHẾ LIỆU (CON QUẠ THU NỢ - npc_crow) ===
  {
    id: 'u_6_1',
    npcId: 'npc_crow',
    npcName: 'Con Quạ Thu Nợ',
    icon: '♻️',
    name: 'Thanh Lý Tài Sản',
    shortDesc: 'Hủy 1 đồ cũ ➔ Hồi ngay +60% Lửa trại & tăng +20% ST vĩnh viễn',
    fireCost: 0,
    requiresRecycle: true,
    bargainText: 'Tốc độ quái tăng +15% trong 30s',
    bargainPenalty: 'enemy_haste_30s',
  },
  {
    id: 'u_6_2',
    npcId: 'npc_crow',
    npcName: 'Con Quạ Thu Nợ',
    icon: '🦅',
    name: 'Vuốt Quạ Sắt',
    shortDesc: 'Đòn đánh có 20% tăng +15% tốc đánh cộng dồn (tối đa +60%)',
    fireCost: 20,
    bargainText: 'Bán kính sáng giảm 15%',
    bargainPenalty: 'light_down_15',
  },
  {
    id: 'u_6_3',
    npcId: 'npc_crow',
    npcName: 'Con Quạ Thu Nợ',
    icon: '🪶',
    name: 'Đôi Cánh Kền Kền',
    shortDesc: '+20% tốc chạy. Nhặt Củi Hồn cộng dồn +2% ST trong 5s (không giới hạn)',
    fireCost: 15,
    bargainText: 'Nhận thêm 10% rủi ro mất thêm Tim khi trúng đòn',
    bargainPenalty: 'vuln_extra_10',
  },
  {
    id: 'u_6_4',
    npcId: 'npc_crow',
    npcName: 'Con Quạ Thu Nợ',
    icon: '🗃️',
    name: 'Đống Tro Tàn Đổi Đời',
    shortDesc: 'Hủy 1 đồ cũ ➔ Chọn miễn phí 1 trong 3 nâng cấp bất kỳ của NPC khác',
    fireCost: 0,
    requiresRecycle: true,
    bargainText: 'Đợt quái kế tiếp spawn ngay (bỏ 5s nghỉ Biên Lai)',
    bargainPenalty: 'skip_next_receipt',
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

export function pickThreeOtherNpcUpgrades(excludeNpc: TraderNpcId, seed: number): UpgradeOffer[] {
  const pool = UPGRADE_CATALOG.filter((u) => u.npcId !== excludeNpc && u.npcId !== 'solo');
  const picked: UpgradeOffer[] = [];
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    const idx = Math.abs(seed * 5 + i * 7) % pool.length;
    const item = pool.splice(idx, 1)[0];
    if (item) picked.push(item);
  }
  return picked;
}

/**
 * Picks an upgrade offer respecting:
 * - Unlocked NPCs from meta progression (defaults to npc_ash & npc_shadow, unlocks up to all 6)
 * - GDD 3.3 Exclusivity in Night 7 (standard run) when contractedNPC is signed
 * - GDD 3.2 Solo Streak when skipStreak >= 2
 * - GDD 3.4 Endless Mode: removes duplicate restriction so items stack infinitely
 */
export function pickUpgradeOffer(
  world: GameWorldState,
  forcedNpcId?: TraderNpcId,
  unlockedNpcsOverride?: PartnerNpcId[],
): UpgradeOffer {
  const unlockedNpcs =
    unlockedNpcsOverride && unlockedNpcsOverride.length > 0
      ? unlockedNpcsOverride
      : loadMetaProgression().unlockedNpcs;

  const contracted =
    world.runState.contractedNPC &&
    ['npc_ash', 'npc_shadow', 'npc_gambler', 'npc_notary', 'npc_soul', 'npc_crow'].includes(
      world.runState.contractedNPC,
    )
      ? (world.runState.contractedNPC as PartnerNpcId)
      : null;

  const targetNpc: TraderNpcId =
    forcedNpcId ??
    (!world.runState.isEndless && contracted && world.runState.currentNight >= 7
      ? contracted
      : world.skipStreak >= 2
        ? 'solo'
        : (unlockedNpcs[Math.abs(world.nextEntityId) % unlockedNpcs.length] ?? 'npc_ash'));

  if (world.runState.isEndless) {
    const endlessPool = UPGRADE_CATALOG.filter((u) => u.npcId === targetNpc);
    return endlessPool[Math.abs(world.nextEntityId) % endlessPool.length] ?? UPGRADE_CATALOG[0];
  }

  const unownedByNpc = UPGRADE_CATALOG.filter(
    (u) => u.npcId === targetNpc && !world.runState.ownedUpgrades.includes(u.id),
  );
  if (unownedByNpc.length > 0) {
    return unownedByNpc[Math.abs(world.nextEntityId) % unownedByNpc.length];
  }

  if (contracted && world.runState.currentNight >= 7 && !forcedNpcId) {
    const partnerPool = UPGRADE_CATALOG.filter((u) => u.npcId === contracted);
    return partnerPool[Math.abs(world.nextEntityId) % partnerPool.length] ?? UPGRADE_CATALOG[4];
  }

  const anyUnowned = UPGRADE_CATALOG.filter(
    (u) =>
      (u.npcId === 'solo' || unlockedNpcs.includes(u.npcId as PartnerNpcId)) &&
      !world.runState.ownedUpgrades.includes(u.id),
  );
  if (anyUnowned.length > 0) {
    return anyUnowned[Math.abs(world.nextEntityId) % anyUnowned.length];
  }

  const byNpc = UPGRADE_CATALOG.filter((u) => u.npcId === targetNpc);
  return byNpc[Math.abs(world.nextEntityId) % byNpc.length] ?? UPGRADE_CATALOG[0];
}
