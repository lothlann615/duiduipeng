import { DEFAULT_ECONOMY_CONFIG } from '../constants/economyData';
import { DEFAULT_CONFIG } from '../constants/gameData';
import { EconomyConfig, GameConfig } from '../types/game';

export interface PresetFilePayload {
  version: string;
  updatedAt: string;
  gameConfig: GameConfig;
  economyConfig: EconomyConfig;
}

function makeVersionStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}-${pad(d.getHours())}${pad(
    d.getMinutes()
  )}${pad(d.getSeconds())}`;
}

export function normalizeGameConfig(raw?: Partial<GameConfig> | null): GameConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CONFIG;
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    wheelSlices:
      Array.isArray(raw.wheelSlices) && raw.wheelSlices.length >= 2
        ? raw.wheelSlices
        : DEFAULT_CONFIG.wheelSlices,
  };
}

export function normalizeEconomyConfig(raw?: Partial<EconomyConfig> | null): EconomyConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_ECONOMY_CONFIG;
  return {
    ...DEFAULT_ECONOMY_CONFIG,
    ...raw,
    signInDaily:
      Array.isArray(raw.signInDaily) && raw.signInDaily.length === 7
        ? raw.signInDaily
        : DEFAULT_ECONOMY_CONFIG.signInDaily,
    packs:
      Array.isArray(raw.packs) && raw.packs.length >= 2
        ? raw.packs
        : DEFAULT_ECONOMY_CONFIG.packs,
    chests:
      raw.chests &&
      Array.isArray(raw.chests.blue) &&
      Array.isArray(raw.chests.purple) &&
      Array.isArray(raw.chests.gold)
        ? raw.chests
        : DEFAULT_ECONOMY_CONFIG.chests,
  };
}

export function buildPresetPayload(
  gameConfig: GameConfig,
  economyConfig: EconomyConfig
): PresetFilePayload {
  return {
    version: makeVersionStamp(),
    updatedAt: new Date().toISOString(),
    gameConfig: normalizeGameConfig(gameConfig),
    economyConfig: normalizeEconomyConfig(economyConfig),
  };
}

export function serializePresetJson(
  gameConfig: GameConfig,
  economyConfig: EconomyConfig
): string {
  const payload = buildPresetPayload(gameConfig, economyConfig);
  return JSON.stringify(payload, null, 2) + '\n';
}

export function downloadDefaultPresetJson(
  gameConfig: GameConfig,
  economyConfig: EconomyConfig
): void {
  const content = serializePresetJson(gameConfig, economyConfig);
  const blob = new Blob([content], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', 'defaultPreset.json');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function parseImportedPresetJson(rawText: string): {
  gameConfig?: GameConfig;
  economyConfig?: EconomyConfig;
} {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('JSON 格式无效');
  }

  const hasGame = 'gameConfig' in parsed && parsed.gameConfig && typeof parsed.gameConfig === 'object';
  const hasEconomy =
    'economyConfig' in parsed && parsed.economyConfig && typeof parsed.economyConfig === 'object';

  if (!hasGame && !hasEconomy) {
    throw new Error('未在 JSON 中找到 gameConfig 或 economyConfig 字段');
  }

  return {
    gameConfig: hasGame ? normalizeGameConfig(parsed.gameConfig as Partial<GameConfig>) : undefined,
    economyConfig: hasEconomy
      ? normalizeEconomyConfig(parsed.economyConfig as Partial<EconomyConfig>)
      : undefined,
  };
}

export function hasUnsavedPresetChanges(
  gameConfig: GameConfig,
  economyConfig: EconomyConfig
): boolean {
  return (
    JSON.stringify(normalizeGameConfig(gameConfig)) !== JSON.stringify(DEFAULT_CONFIG) ||
    JSON.stringify(normalizeEconomyConfig(economyConfig)) !== JSON.stringify(DEFAULT_ECONOMY_CONFIG)
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function encodePresetShareUrl(
  gameConfig: GameConfig,
  economyConfig: EconomyConfig
): Promise<string> {
  const compact = JSON.stringify({
    g: normalizeGameConfig(gameConfig),
    e: normalizeEconomyConfig(economyConfig),
  });
  const rawBytes = new TextEncoder().encode(compact);

  let token = '';
  if (typeof CompressionStream !== 'undefined') {
    try {
      const cs = new CompressionStream('gzip');
      const writer = cs.writable.getWriter();
      writer.write(rawBytes);
      writer.close();
      const compressedBuffer = await new Response(cs.readable).arrayBuffer();
      token = `gz.${bytesToBase64Url(new Uint8Array(compressedBuffer))}`;
    } catch {
      token = `raw.${bytesToBase64Url(rawBytes)}`;
    }
  } else {
    token = `raw.${bytesToBase64Url(rawBytes)}`;
  }

  return `${window.location.origin}${window.location.pathname}#preset=${token}`;
}

export async function decodeSharePresetFromLocation(): Promise<{
  gameConfig?: GameConfig;
  economyConfig?: EconomyConfig;
} | null> {
  try {
    const hash = window.location.hash || '';
    const search = window.location.search || '';
    let encoded: string | null = null;

    if (hash.includes('preset=')) {
      const idx = hash.indexOf('preset=');
      encoded = hash.slice(idx + 'preset='.length).split('&')[0];
    } else if (search.includes('preset=')) {
      const params = new URLSearchParams(search);
      encoded = params.get('preset');
    }

    if (!encoded) return null;

    let jsonText = '';
    if (encoded.startsWith('gz.') && typeof DecompressionStream !== 'undefined') {
      const bytes = base64UrlToBytes(encoded.slice(3));
      const copy = new Uint8Array(bytes.length);
      copy.set(bytes);
      const ds = new DecompressionStream('gzip');
      const writer = ds.writable.getWriter();
      writer.write(copy);
      writer.close();
      const decompressed = await new Response(ds.readable).arrayBuffer();
      jsonText = new TextDecoder().decode(decompressed);
    } else if (encoded.startsWith('raw.')) {
      const bytes = base64UrlToBytes(encoded.slice(4));
      jsonText = new TextDecoder().decode(bytes);
    } else {
      return null;
    }

    const parsed = JSON.parse(jsonText) as {
      g?: Partial<GameConfig>;
      e?: Partial<EconomyConfig>;
      gameConfig?: Partial<GameConfig>;
      economyConfig?: Partial<EconomyConfig>;
    };

    const g = parsed.g ?? parsed.gameConfig;
    const e = parsed.e ?? parsed.economyConfig;
    if (!g && !e) return null;

    return {
      gameConfig: g ? normalizeGameConfig(g) : undefined,
      economyConfig: e ? normalizeEconomyConfig(e) : undefined,
    };
  } catch {
    return null;
  }
}
