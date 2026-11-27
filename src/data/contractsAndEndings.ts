import { GREED_ENDING_FIRE_SOLD_THRESHOLD } from '../core/constants.ts';
import type {
  EndingId,
  EndlessWeaponId,
  PartnerNpcId,
  PlayerRunState,
  UltimateId,
} from '../core/types.ts';

export interface UltimateMetadata {
  id: UltimateId;
  npcId: PartnerNpcId;
  npcName: string;
  icon: string;
  name: string;
  cooldown: number;
  shortDesc: string;
  contractPitch: string;
  companionDesc: string;
}

export interface EndingMetadata {
  id: EndingId;
  endingNumber: number;
  title: string;
  subtitle: string;
  story: string;
  rewardHint: string;
  isNoir: boolean;
  unlocksCompanion?: PartnerNpcId;
  unlocksWeapon?: EndlessWeaponId;
}

export interface EndlessWeaponMeta {
  id: EndlessWeaponId;
  name: string;
  icon: string;
  desc: string;
  requiredEnding: EndingId | null;
}

export const NPC_UNLOCK_ORDER: PartnerNpcId[] = [
  'npc_ash',
  'npc_shadow',
  'npc_gambler',
  'npc_notary',
  'npc_soul',
  'npc_crow',
];

export const ULTIMATE_BY_NPC: Record<PartnerNpcId, UltimateMetadata> = {
  npc_ash: {
    id: 'ult_ash_meteor',
    npcId: 'npc_ash',
    npcName: 'Gã Buôn Tro',
    icon: '☄️',
    name: 'Mưa Thiên Thạch Tro',
    cooldown: 26,
    shortDesc: 'Gọi 5 cầu lửa rơi quanh sân, thiêu rụi quái thường trong 1 hit (CD: 26s).',
    contractPitch: 'Ký với ta! Ta sẽ cho ngươi mượn lửa địa ngục đốt sạch sổ nợ của đám Thanh Tra!',
    companionDesc: 'Tọa trấn lửa: Cứ 8s ném 1 bom tro đốt diện rộng quanh lửa trại.',
  },
  npc_shadow: {
    id: 'ult_shadow_freeze',
    npcId: 'npc_shadow',
    npcName: 'Bà Lão Khâu Bóng',
    icon: '✂️',
    name: 'Đóng Băng Bóng Đêm',
    cooldown: 28,
    shortDesc: 'Khâu chặt bóng toàn bộ quái trên màn hình, bất động trong 4 giây (CD: 28s).',
    contractPitch: 'Đưa ngón tay điểm chỉ đây... Lão sẽ khâu xác gã Thanh Tra thế chỗ cho cháu!',
    companionDesc: 'Tọa trấn lửa: Cứ 10s cắt bóng quái, làm chậm toàn bộ quái 50% trong 3s.',
  },
  npc_gambler: {
    id: 'ult_gambler_wheel',
    npcId: 'npc_gambler',
    npcName: 'Kẻ Đánh Cược',
    icon: '🎲',
    name: 'Vòng Quay Tố Tất',
    cooldown: 25,
    shortDesc: 'Ngẫu nhiên hồi +40% Lửa trại HOẶC x3 sát thương trong 6 giây (CD: 25s).',
    contractPitch: 'Sống là phải tố tất! Bắt tay với ta, lật kèo cả sòng bạc âm phủ này!',
    companionDesc: 'Bay đi theo: Cứ 15s tung xúc xắc, ngẫu nhiên hồi +15% lửa hoặc +50% tốc đánh.',
  },
  npc_notary: {
    id: 'ult_notary_seize',
    npcId: 'npc_notary',
    npcName: 'Công Chứng Viên Ma',
    icon: '⚖️',
    name: 'Tịch Thu Tài Sản',
    cooldown: 26,
    shortDesc:
      'Hút toàn bộ Củi Hồn trên sân nạp ngay lập tức & biến 3 quái gần nhất thành củi (CD: 26s).',
    contractPitch: 'Hợp đồng của ngươi đầy lỗi chính tả! Ký ủy quyền đi, ta kiện ngược Tập Đoàn!',
    companionDesc: 'Bay đi theo: Tự động hút Củi Hồn từ xa và tăng +20% giá trị mỗi khúc củi.',
  },
  npc_soul: {
    id: 'ult_soul_salvation',
    npcId: 'npc_soul',
    npcName: 'Linh Hồn Lạc Lối',
    icon: '🕊️',
    name: 'Ánh Sáng Cứu Rỗi',
    cooldown: 28,
    shortDesc:
      'Phóng to vòng sáng lên 100% trong 5s và đẩy văng toàn bộ quái ra rìa sân (CD: 28s).',
    contractPitch:
      'Đừng dập tắt hy vọng... Hãy để ánh sáng của chúng tôi soi đường ngươi rời ngã tư.',
    companionDesc: 'Tọa trấn lửa: Tạo khiên chặn 1 đòn mỗi 12s và giảm tốc độ tắt lửa 15%.',
  },
  npc_crow: {
    id: 'ult_crow_flock',
    npcId: 'npc_crow',
    npcName: 'Con Quạ Thu Nợ',
    icon: '🐦‍⬛',
    name: 'Đàn Quạ Đòi Nợ',
    cooldown: 27,
    shortDesc:
      'Triệu hồi đàn quạ bay quanh bạn 6s, tự động rỉa máu Quái Tinh Anh & Boss (CD: 27s).',
    contractPitch:
      'Quác! Tại sao phải trả nợ khi ta và ngươi có thể biến thành Sếp mới thu nợ kẻ khác?',
    companionDesc: 'Bay đi theo: Tự động lao vào mổ Quái Tinh Anh & Boss gây sát thương theo % máu.',
  },
};

export const ULTIMATE_DEFINITIONS: Record<UltimateId, UltimateMetadata> = {
  ult_ash_meteor: ULTIMATE_BY_NPC.npc_ash,
  ult_shadow_freeze: ULTIMATE_BY_NPC.npc_shadow,
  ult_gambler_wheel: ULTIMATE_BY_NPC.npc_gambler,
  ult_notary_seize: ULTIMATE_BY_NPC.npc_notary,
  ult_soul_salvation: ULTIMATE_BY_NPC.npc_soul,
  ult_crow_flock: ULTIMATE_BY_NPC.npc_crow,
};

export const ENDING_DEFINITIONS: Record<EndingId, EndingMetadata> = {
  end_npc_ash: {
    id: 'end_npc_ash',
    endingNumber: 1,
    title: 'Ending #1 • Đốt Sạch Sổ Nợ',
    subtitle: 'Hợp Đồng Độc Quyền — Gã Buôn Tro',
    story:
      'Cùng Gã Buôn Tro, bạn châm lửa thiêu rụi Thanh Tra Nợ và toàn bộ thùng hồ sơ kiểm toán. Ngã tư ranh giới hóa thành chợ đen rực lửa — nơi không một nhân viên thu thuế nào của Tập Đoàn Âm Phủ dám bén mảng tới nữa.',
    rewardHint: 'Mở khóa Trợ Thủ Endless: Gã Buôn Tro (ném bom tro quanh lửa mỗi 8s).',
    isNoir: false,
    unlocksCompanion: 'npc_ash',
  },
  end_npc_shadow: {
    id: 'end_npc_shadow',
    endingNumber: 2,
    title: 'Ending #2 • Đổi Xác Trốn Nợ',
    subtitle: 'Hợp Đồng Độc Quyền — Bà Lão Khâu Bóng',
    story:
      'Đường kéo lạnh lẽo của Bà Lão khâu chặt bóng của bạn đè lên cái xác còn choáng váng của Thanh Tra Nợ. Hắn ngơ ngác cầm lấy cây đèn lồng đứng gác thay bạn vĩnh viễn, còn bạn lặng lẽ bước khỏi ngã tư trong sương mù.',
    rewardHint: 'Mở khóa Trợ Thủ Endless: Bà Lão Khâu Bóng (làm chậm toàn bộ quái 50% mỗi 10s).',
    isNoir: false,
    unlocksCompanion: 'npc_shadow',
  },
  end_npc_gambler: {
    id: 'end_npc_gambler',
    endingNumber: 3,
    title: 'Ending #3 • Sòng Bạc Âm Phủ',
    subtitle: 'Hợp Đồng Độc Quyền — Kẻ Đánh Cược',
    story:
      'Bạn cùng Kẻ Đánh Cược đặt cả ngã tư ranh giới lên bàn xúc xắc với Thanh Tra Nợ và thắng trắng! Thanh Tra phải nộp lại sổ đỏ ngã tư, còn bạn đường hoàng khai trương sòng bạc đêm sầm uất nhất cõi âm.',
    rewardHint: 'Mở khóa Trợ Thủ Endless: Kẻ Đánh Cược (tung xúc xắc mỗi 15s hồi lửa/+tốc đánh).',
    isNoir: false,
    unlocksCompanion: 'npc_gambler',
  },
  end_npc_notary: {
    id: 'end_npc_notary',
    endingNumber: 4,
    title: 'Ending #4 • Lỗ Hổng Hợp Đồng',
    subtitle: 'Hợp Đồng Độc Quyền — Công Chứng Viên Ma',
    story:
      'Công Chứng Viên Ma chỉ ra Tập Đoàn Âm Phủ đã viết sai ngày ký và thiếu dấu giáp lai ở điều khoản 404. Tòa án âm phủ tuyên xóa trắng nợ gốc lẫn lãi, buộc Tập Đoàn bồi thường cho bạn nghỉ hưu non hưởng lương trọn đời!',
    rewardHint: 'Mở khóa Trợ Thủ Endless: Công Chứng Viên Ma (hút củi từ xa & +20% giá trị củi).',
    isNoir: false,
    unlocksCompanion: 'npc_notary',
  },
  end_npc_soul: {
    id: 'end_npc_soul',
    endingNumber: 5,
    title: 'Ending #5 • Ánh Sáng Ranh Giới',
    subtitle: 'Hợp Đồng Độc Quyền — Linh Hồn Lạc Lối',
    story:
      'Những linh hồn bạn từng sưởi ấm kéo về hàng nghìn bóng trắng, chung tay góp từng đồng xu thanh toán sạch sẽ khoản nợ thay bạn. Sương mù tan biến, bạn rời ngã tư ranh giới dưới ánh bình minh rực rỡ.',
    rewardHint: 'Mở khóa Trợ Thủ Endless: Linh Hồn Lạc Lối (khiên chặn 1 đòn/12s & -15% cạn lửa).',
    isNoir: false,
    unlocksCompanion: 'npc_soul',
  },
  end_npc_crow: {
    id: 'end_npc_crow',
    endingNumber: 6,
    title: 'Ending #6 • Sếp Mới',
    subtitle: 'Hợp Đồng Độc Quyền — Con Quạ Thu Nợ',
    story:
      'Bạn bán sạch mọi thứ từ củi thừa cho tới KPI đồng nghiệp, rồi thu mua luôn cổ phần của gã Thanh Tra vừa bị đánh bại. Hội đồng quản trị Tập Đoàn Âm Phủ lập tức thăng chức cho bạn làm Tổng Thanh Tra Nợ mới!',
    rewardHint: 'Mở khóa Trợ Thủ Endless: Con Quạ Thu Nợ (tự lao mổ Tinh Anh & Boss theo % máu).',
    isNoir: false,
    unlocksCompanion: 'npc_crow',
  },
  end_solo: {
    id: 'end_solo',
    endingNumber: 7,
    title: 'Ending #7 • Nhân Viên Gương Mẫu',
    subtitle: 'Nhánh Độc Hành — Tổng lửa đã bán ≤ 250%',
    story:
      'Chẳng cần phe phái nào chống lưng, bạn tự tay quật ngã Thanh Tra và đóng đủ từng đồng nợ gốc lẫn lãi! Tập Đoàn Âm Phủ xúc động trao tặng chiếc Cúp Nhựa "Nhân Viên Xuất Sắc"... kèm quyết định tự động gia hạn hợp đồng trực đêm thêm 100 năm.',
    rewardHint: 'Mở khóa Vũ Khí Endless: Cúp Nhựa Âm Phủ (+80% lực đẩy lùi quái).',
    isNoir: false,
    unlocksWeapon: 'weapon_cup',
  },
  end_greed: {
    id: 'end_greed',
    endingNumber: 8,
    title: 'Ending #8 • Kẻ Tham Lam Quá Tải',
    subtitle: 'Nhánh Độc Hành (Bad) — Tổng lửa đã bán > 250%',
    story:
      'Bán trên 250% ngọn lửa để nhồi nhét hàng tá cổ vật hắc ám vào người, cơ thể bạn quá tải và phát nổ kinh hoàng ngay khoảnh khắc hạ gục Thanh Tra — thổi bay luôn cả trụ sở Tập Đoàn Âm Phủ. Khoản nợ chính thức xóa sổ vì chủ nợ đã bay màu!',
    rewardHint: 'Mở khóa Vũ Khí Endless: Túi Lửa Bất Ổn (+55% ST, lửa cạn nhanh hơn 20%).',
    isNoir: false,
    unlocksWeapon: 'weapon_unstable_bag',
  },
  end_quit: {
    id: 'end_quit',
    endingNumber: 9,
    title: 'Ending #9 • Dập Tắt / Nghỉ Việc Ngang',
    subtitle: 'Kết Thúc Bí Mật — ĐƠN XIN NGHỈ VIỆC',
    story:
      'Bạn dốc trọn 100% ngọn lửa cuối cùng ném thẳng vào mặt Thanh Tra Nợ cùng tấm thẻ nhân viên nứt toác. Bóng tối sập xuống nuốt chửng ngã tư — không còn ánh đèn, không còn biên lai KPI, bạn thản nhiên đút tay túi quần đi thẳng vào màn đêm.',
    rewardHint: 'Mở khóa Vũ Khí Endless: Thẻ Nghỉ Việc Noir (+25% ST khi Ember Frenzy + màu Noir).',
    isNoir: true,
    unlocksWeapon: 'weapon_noir_frenzy',
  },
};

export const ALL_ENDING_IDS: EndingId[] = [
  'end_npc_ash',
  'end_npc_shadow',
  'end_npc_gambler',
  'end_npc_notary',
  'end_npc_soul',
  'end_npc_crow',
  'end_solo',
  'end_greed',
  'end_quit',
];

export const TOTAL_ENDINGS_COUNT = 9;

export const ENDLESS_WEAPONS: EndlessWeaponMeta[] = [
  {
    id: 'default',
    name: 'Đèn Lồng Công Vụ',
    icon: '🔦',
    desc: 'Vũ khí tiêu chuẩn của Kẻ Gác Đèn (cân bằng).',
    requiredEnding: null,
  },
  {
    id: 'weapon_cup',
    name: 'Cúp Nhựa Âm Phủ',
    icon: '🏆',
    desc: 'Mở từ Ending #7: Tăng +80% lực đẩy lùi mọi đòn đánh.',
    requiredEnding: 'end_solo',
  },
  {
    id: 'weapon_unstable_bag',
    name: 'Túi Lửa Bất Ổn',
    icon: '💣',
    desc: 'Mở từ Ending #8: +55% Sát thương cơ bản, nhưng lửa cạn nhanh hơn +20%.',
    requiredEnding: 'end_greed',
  },
  {
    id: 'weapon_noir_frenzy',
    name: 'Thẻ Nghỉ Việc Noir',
    icon: '🪪',
    desc: 'Mở từ Ending #9: Chế độ màu Đen Trắng (Noir) + vĩnh viễn +25% ST khi Ember Frenzy.',
    requiredEnding: 'end_quit',
  },
];

/**
 * GDD Section 7 exact priority order (Full 9 Endings):
 * 1. soldFinalFireToBoss -> 'end_quit' (Ending 9)
 * 2. contractedNPC -> 'end_npc_ash' .. 'end_npc_crow' (Endings 1-6)
 * 3. totalFireSold > 250 -> 'end_greed' (Ending 8)
 * 4. default -> 'end_solo' (Ending 7)
 */
export function resolveEnding(state: PlayerRunState): EndingId {
  if (state.soldFinalFireToBoss) {
    return 'end_quit';
  }
  if (state.contractedNPC) {
    const candidate = `end_${state.contractedNPC}` as EndingId;
    if (candidate in ENDING_DEFINITIONS) {
      return candidate;
    }
  }
  if (state.totalFireSold > GREED_ENDING_FIRE_SOLD_THRESHOLD) {
    return 'end_greed';
  }
  return 'end_solo';
}
