export interface DebtReceiptEntry {
  line: string;
  feeAmount: number;
}

export const DEBT_RECEIPTS: DebtReceiptEntry[] = [
  { line: 'Phí thở oxy âm phủ: Đã tự động trừ vào lương tháng này.', feeAmount: 500 },
  { line: 'Phí hao mòn đế giày khi chạy vòng quanh đống lửa.', feeAmount: 120 },
  { line: 'Phí bảo trì bóng tối & sương mù ngoài giờ hành chính.', feeAmount: 340 },
  { line: 'Phụ thu ánh sáng vượt định mức KPI của Tập Đoàn.', feeAmount: 280 },
  { line: 'Phí tư vấn hợp đồng đa cấp (không hoàn lại dưới mọi hình thức).', feeAmount: 750 },
  { line: 'Tiền phạt vì nhìn chằm chằm vào đồng nghiệp khi đang trực.', feeAmount: 95 },
  { line: 'Phí vệ sinh tro tàn & quét dọn xương quái sau ca.', feeAmount: 210 },
  { line: 'Thuế hít khói bếp ranh giới (áp dụng cho nhân viên thử việc).', feeAmount: 165 },
  { line: 'Phí cấp phép sử dụng ô-xi dự phòng lúc lửa dưới 30%.', feeAmount: 420 },
  { line: 'Phí khấu hao đèn lồng công vụ & dầu hỏa cao cấp.', feeAmount: 190 },
  { line: 'Phí xử lý khiếu nại từ Quái Tinh Anh bị bạn đẩy lùi.', feeAmount: 310 },
  { line: 'Chi phí in tờ biên lai đòi nợ này (bạn tự trả).', feeAmount: 50 },
];

export type BarkEvent = 'BUY' | 'BARGAIN' | 'LEAVE';

export const NPC_BARKS: Record<string, Record<BarkEvent, string[]>> = {
  npc_ash: {
    BUY: ['Chốt đơn, miễn đổi trả!', 'Lửa ngon đấy, bạn hiền!', 'Cầm lấy mà đốt sạch!'],
    BARGAIN: ['Cẩn thận cháy túi nhé!', 'Liều ăn nhiều, ta thích!', 'Nợ thêm một chút nhé!'],
    LEAVE: ['Keo kiệt thế!', 'Lạnh lẽo quá đi!', 'Lần sau đừng hối hận!'],
  },
  npc_shadow: {
    BUY: ['Khâu chặt vào nhé...', 'Bóng của ngươi thơm lắm.', 'Giao kèo đã khâu xong!'],
    BARGAIN: ['Cắt bớt đường lui rồi đấy.', 'Cái kéo không nói dối đâu.', 'Rồi ngươi sẽ trả giá...'],
    LEAVE: ['Đứng lại nào...', 'Chạy nhanh thế cháu!', 'Bóng đêm vẫn đợi ngươi.'],
  },
  solo: {
    BUY: ['Tự lực cánh sinh!', 'Ngọn lửa đáp lời ngươi.', 'Không cần ai ban ơn!'],
    BARGAIN: ['Đốt hết giới hạn!', 'Khô máu tới cùng!', 'Đừng hối hận nhé!'],
    LEAVE: ['Giữ vững lập trường.', 'Độc hành vẫn sống tốt.'],
  },
};

export function pickRandomReceipt(night: number, seed: number): DebtReceiptEntry {
  const idx = Math.abs(night * 7 + seed * 3) % DEBT_RECEIPTS.length;
  return DEBT_RECEIPTS[idx];
}

export function pickNpcBark(npcId: string, event: BarkEvent, seed: number): string {
  const table = NPC_BARKS[npcId] ?? NPC_BARKS.npc_ash;
  const list = table[event];
  return list[Math.abs(seed) % list.length];
}
