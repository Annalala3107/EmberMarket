import { GREED_ENDING_FIRE_SOLD_THRESHOLD } from '../core/constants.ts';
import type { EndingId, PartnerNpcId, PlayerRunState, UltimateId } from '../core/types.ts';

export interface UltimateMetadata {
  id: UltimateId;
  npcId: PartnerNpcId;
  npcName: string;
  icon: string;
  name: string;
  cooldown: number;
  shortDesc: string;
  contractPitch: string;
}

export interface EndingMetadata {
  id: EndingId;
  endingNumber: number;
  title: string;
  subtitle: string;
  story: string;
  rewardHint: string;
  isNoir: boolean;
}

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
  },
};

export const ULTIMATE_DEFINITIONS: Record<UltimateId, UltimateMetadata> = {
  ult_ash_meteor: ULTIMATE_BY_NPC.npc_ash,
  ult_shadow_freeze: ULTIMATE_BY_NPC.npc_shadow,
};

export const ENDING_DEFINITIONS: Record<EndingId, EndingMetadata> = {
  end_npc_ash: {
    id: 'end_npc_ash',
    endingNumber: 1,
    title: 'Ending #1 • Đốt Sạch Sổ Nợ',
    subtitle: 'Hợp Đồng Độc Quyền — Gã Buôn Tro',
    story:
      'Cùng Gã Buôn Tro, bạn châm lửa thiêu rụi Thanh Tra Nợ và toàn bộ thùng hồ sơ kiểm toán. Ngã tư ranh giới hóa thành chợ đen rực lửa — nơi không một nhân viên thu thuế nào của Tập Đoàn Âm Phủ dám bén mảng tới nữa.',
    rewardHint: 'Mở khóa tiến trình: Gã Buôn Tro (Trợ thủ ném bom tro ở Endless Mode).',
    isNoir: false,
  },
  end_npc_shadow: {
    id: 'end_npc_shadow',
    endingNumber: 2,
    title: 'Ending #2 • Đổi Xác Trốn Nợ',
    subtitle: 'Hợp Đồng Độc Quyền — Bà Lão Khâu Bóng',
    story:
      'Đường kéo lạnh lẽo của Bà Lão khâu chặt bóng của bạn đè lên cái xác còn choáng váng của Thanh Tra Nợ. Hắn ngơ ngác cầm lấy cây đèn lồng đứng gác thay bạn vĩnh viễn, còn bạn lặng lẽ bước khỏi ngã tư trong sương mù.',
    rewardHint: 'Mở khóa tiến trình: Bà Lão Khâu Bóng (Trợ thủ cắt bóng làm chậm ở Endless Mode).',
    isNoir: false,
  },
  end_solo: {
    id: 'end_solo',
    endingNumber: 7,
    title: 'Ending #7 • Nhân Viên Gương Mẫu',
    subtitle: 'Nhánh Độc Hành — Tổng lửa đã bán ≤ 250%',
    story:
      'Chẳng cần phe phái nào chống lưng, bạn tự tay quật ngã Thanh Tra và đóng đủ từng đồng nợ gốc lẫn lãi! Tập Đoàn Âm Phủ xúc động trao tặng chiếc Cúp Nhựa "Nhân Viên Xuất Sắc"... kèm quyết định tự động gia hạn hợp đồng trực đêm thêm 100 năm.',
    rewardHint: 'Mở khóa tiến trình: Vũ khí Cúp Nhựa Âm Phủ (+Đẩy lùi cực mạnh).',
    isNoir: false,
  },
  end_greed: {
    id: 'end_greed',
    endingNumber: 8,
    title: 'Ending #8 • Kẻ Tham Lam Quá Tải',
    subtitle: 'Nhánh Độc Hành (Bad) — Tổng lửa đã bán > 250%',
    story:
      'Bán trên 250% ngọn lửa để nhồi nhét hàng tá cổ vật hắc ám vào người, cơ thể bạn quá tải và phát nổ kinh hoàng ngay khoảnh khắc hạ gục Thanh Tra — thổi bay luôn cả trụ sở Tập Đoàn Âm Phủ. Khoản nợ chính thức xóa sổ vì chủ nợ đã bay màu!',
    rewardHint: 'Mở khóa tiến trình: Vũ khí Túi Lửa Bất Ổn (+Sát thương cực đại).',
    isNoir: false,
  },
  end_quit: {
    id: 'end_quit',
    endingNumber: 9,
    title: 'Ending #9 • Dập Tắt / Nghỉ Việc Ngang',
    subtitle: 'Kết Thúc Bí Mật — ĐƠN XIN NGHỈ VIỆC',
    story:
      'Bạn dốc trọn 100% ngọn lửa cuối cùng ném thẳng vào mặt Thanh Tra Nợ cùng tấm thẻ nhân viên nứt toác. Bóng tối sập xuống nuốt chửng ngã tư — không còn ánh đèn, không còn biên lai KPI, bạn thản nhiên đút tay túi quần đi thẳng vào màn đêm.',
    rewardHint: 'Mở khóa hiệu ứng Noir Đen Trắng & Danh hiệu Kẻ Nghỉ Việc Ngang.',
    isNoir: true,
  },
};

export const MVP_TOTAL_ENDINGS = 5;

/**
 * GDD Section 7 exact priority order:
 * 1. soldFinalFireToBoss -> 'end_quit' (Ending 9)
 * 2. contractedNPC -> 'end_npc_ash' (Ending 1) / 'end_npc_shadow' (Ending 2)
 * 3. totalFireSold > 250 -> 'end_greed' (Ending 8)
 * 4. default -> 'end_solo' (Ending 7)
 */
export function resolveEnding(state: PlayerRunState): EndingId {
  if (state.soldFinalFireToBoss) {
    return 'end_quit';
  }
  if (state.contractedNPC === 'npc_ash') {
    return 'end_npc_ash';
  }
  if (state.contractedNPC === 'npc_shadow') {
    return 'end_npc_shadow';
  }
  if (state.totalFireSold > GREED_ENDING_FIRE_SOLD_THRESHOLD) {
    return 'end_greed';
  }
  return 'end_solo';
}
