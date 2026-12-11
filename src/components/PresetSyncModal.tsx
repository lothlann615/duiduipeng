import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Github,
  Link2,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { EconomyConfig, GameConfig } from '../types/game';
import {
  downloadDefaultPresetJson,
  encodePresetShareUrl,
  parseImportedPresetJson,
  serializePresetJson,
} from '../utils/presetSync';

interface PresetSyncModalProps {
  isOpen: boolean;
  gameConfig: GameConfig;
  economyConfig: EconomyConfig;
  hasLocalDiff: boolean;
  onImportPreset: (next: { gameConfig?: GameConfig; economyConfig?: EconomyConfig }) => void;
  onResetToRepoDefault: () => void;
  onClose: () => void;
}

export const PresetSyncModal: React.FC<PresetSyncModalProps> = ({
  isOpen,
  gameConfig,
  economyConfig,
  hasLocalDiff,
  onImportPreset,
  onResetToRepoDefault,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!isOpen) return null;

  const copyText = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyJson = async () => {
    const json = serializePresetJson(gameConfig, economyConfig);
    const ok = await copyText(json);
    if (ok) {
      setCopiedJson(true);
      setFeedback({ type: 'ok', text: '已复制最新默认配置 JSON，可直接覆盖 src/constants/defaultPreset.json' });
      window.setTimeout(() => setCopiedJson(false), 2200);
    } else {
      setFeedback({ type: 'err', text: '剪贴板复制失败，请使用「下载 defaultPreset.json」按钮' });
    }
  };

  const handleDownloadPreset = () => {
    downloadDefaultPresetJson(gameConfig, economyConfig);
    setFeedback({
      type: 'ok',
      text: '已下载 defaultPreset.json，替换仓库 src/constants/defaultPreset.json 并提交即可生效',
    });
  };

  const handleCopyShareUrl = async () => {
    const url = await encodePresetShareUrl(gameConfig, economyConfig);
    const ok = await copyText(url);
    if (ok) {
      setCopiedLink(true);
      setFeedback({ type: 'ok', text: '已复制配置直达链接，别人打开该链接将直接加载你当前的修改' });
      window.setTimeout(() => setCopiedLink(false), 2200);
    } else {
      setFeedback({ type: 'err', text: '复制链接失败，请检查浏览器剪贴板权限' });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseImportedPresetJson(String(reader.result ?? ''));
        onImportPreset(parsed);
        setFeedback({ type: 'ok', text: `已成功导入配置文件：${file.name}` });
      } catch (err) {
        setFeedback({
          type: 'err',
          text: err instanceof Error ? err.message : '导入失败，请确认是有效的配置 JSON',
        });
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleApplyPastedJson = () => {
    try {
      const parsed = parseImportedPresetJson(pasteText);
      onImportPreset(parsed);
      setPasteText('');
      setPasteOpen(false);
      setFeedback({ type: 'ok', text: '已导入粘贴的配置并应用到当前模拟器' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'JSON 解析失败',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl bg-[#132238] border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-700/70 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Github className="w-5 h-5 text-amber-300 shrink-0" />
            <div>
              <h2 className="text-lg font-bold text-slate-100">保存为 GitHub 默认 / 分享配置</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                网页端修改默认存在本地浏览器；更新仓库默认文件或分享链接即可让其他人默认看到你的版本
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/70 transition-colors"
            aria-label="关闭"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 overflow-y-auto space-y-4">
          {/* Status line */}
          <div
            className={`rounded-xl px-4 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2 ${
              hasLocalDiff
                ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
            }`}
          >
            <span>
              {hasLocalDiff
                ? '检测到本地有新修改（消除参数或礼包宝箱配置），尚未固化到 GitHub 默认文件中'
                : '当前浏览器配置与仓库内置默认版本完全一致'}
            </span>
            {hasLocalDiff && (
              <button
                type="button"
                onClick={() => {
                  onResetToRepoDefault();
                  setFeedback({ type: 'ok', text: '已恢复为仓库当前内置默认配置' });
                }}
                className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 underline underline-offset-2"
              >
                <RotateCcw className="w-3 h-3" />
                还原仓库默认
              </button>
            )}
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-2.5 text-xs border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-500/15 border-rose-500/35 text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Method 1: GitHub Default File */}
          <div className="rounded-xl bg-[#0B1526] border border-slate-700/80 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  方式 1：固化到 GitHub 默认版本（全员默认生效）
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  包含你当前改过的所有「消除/潜规则/怀表转盘」与「签到/礼包/蓝紫金宝箱奖池」数值。下载或复制后覆盖仓库中的{' '}
                  <code className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-[11px]">
                    src/constants/defaultPreset.json
                  </code>{' '}
                  并提交推送，其他人打开你的 GitHub 页面默认就是这套配置。
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownloadPreset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                下载 defaultPreset.json
              </button>

              <button
                type="button"
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#132238] border border-slate-700 text-slate-200 hover:border-amber-400/60 hover:text-amber-200 transition-colors"
              >
                {copiedJson ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    已复制 JSON
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    复制完整 JSON（可粘贴到 GitHub 或发给我写入）
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Method 2: Share Link */}
          <div className="rounded-xl bg-[#0B1526] border border-slate-700/80 p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-slate-100">
              方式 2：免改仓库 · 生成当前配置直达链接
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              无需提交代码，直接把当前整套参数打包进链接。发给策划或同事点开后会自动应用你改过后的版本。
            </p>
            <div className="pt-0.5">
              <button
                type="button"
                onClick={handleCopyShareUrl}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-sky-500/20 border border-sky-400/40 text-sky-200 hover:bg-sky-500/30 transition-colors"
              >
                {copiedLink ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    已复制直达链接
                  </>
                ) : (
                  <>
                    <Link2 className="w-3.5 h-3.5" />
                    复制带当前配置的分享链接
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Method 3: Import JSON */}
          <div className="rounded-xl bg-[#0B1526] border border-slate-700/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-100">导入配置恢复 / 迁移</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  支持导入 defaultPreset.json 或之前导出的完整配置 JSON 文件
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#132238] border border-slate-700 text-slate-200 hover:border-slate-500 hover:text-white transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  选择 JSON 文件
                </button>
                <button
                  type="button"
                  onClick={() => setPasteOpen((v) => !v)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800/70 transition-colors"
                >
                  {pasteOpen ? '收起粘贴框' : '粘贴 JSON'}
                </button>
              </div>
            </div>

            {pasteOpen && (
              <div className="space-y-2 pt-1">
                <textarea
                  rows={4}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  placeholder="在此粘贴 defaultPreset.json 或配置报告 JSON 内容..."
                  className="w-full rounded-lg bg-[#132238] border border-slate-700 p-2.5 text-xs font-mono text-slate-100 focus:outline-none focus:border-amber-400"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!pasteText.trim()}
                    onClick={handleApplyPastedJson}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-40 transition-colors"
                  >
                    解析并应用配置
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-700/70 bg-[#0F1B2E] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
