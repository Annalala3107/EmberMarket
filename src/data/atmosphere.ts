export interface AtmospherePreset {
  id: 'BLUE_FOG' | 'RED_ASH' | 'PURPLE_ECLIPSE';
  label: string;
  fogColor: number;
  fogDensity: number;
  ambientColor: number;
  ambientIntensity: number;
  fireLightColor: number;
  groundTint: number;
}

export const ATMOSPHERE_PRESETS: Record<AtmospherePreset['id'], AtmospherePreset> = {
  BLUE_FOG: {
    id: 'BLUE_FOG',
    label: 'Đêm 1–2 • Sương Mù Xanh',
    fogColor: 0x07101c,
    fogDensity: 0.042,
    ambientColor: 0x3b5c85,
    ambientIntensity: 0.55,
    fireLightColor: 0xff8a3d,
    groundTint: 0x9ab3cc,
  },
  RED_ASH: {
    id: 'RED_ASH',
    label: 'Đêm 3–5 • Mưa Tro Đỏ',
    fogColor: 0x1a0909,
    fogDensity: 0.048,
    ambientColor: 0x80382e,
    ambientIntensity: 0.5,
    fireLightColor: 0xff6229,
    groundTint: 0xc29388,
  },
  PURPLE_ECLIPSE: {
    id: 'PURPLE_ECLIPSE',
    label: 'Đêm 7–8 • Nhật Thực Tím',
    fogColor: 0x11071c,
    fogDensity: 0.056,
    ambientColor: 0x5c3682,
    ambientIntensity: 0.45,
    fireLightColor: 0xff7b4d,
    groundTint: 0xa68ec4,
  },
};

export function getAtmosphereForNight(night: number): AtmospherePreset {
  if (night <= 2) return ATMOSPHERE_PRESETS.BLUE_FOG;
  if (night <= 5) return ATMOSPHERE_PRESETS.RED_ASH;
  return ATMOSPHERE_PRESETS.PURPLE_ECLIPSE;
}
