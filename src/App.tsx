/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Type } from "@google/genai";
import { 
  Keyboard, 
  Play, 
  Download, 
  Copy, 
  Check, 
  Settings2, 
  Type as TypeIcon,
  Loader2,
  AlertCircle,
  FileCode
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import jtypeLogo from './jtypelogo.svg';

// --- Types ---
type TypingSequence = [string, number];

interface GeminiResponse {
  sequence: TypingSequence[];
}

// --- Constants ---
const PROFICIENCY_LEVELS = [
  { id: 'beginner', label: 'Beginner', description: 'Slow, deliberate, maybe some backspaces.' },
  { id: 'intermediate', label: 'Intermediate', description: 'Standard typing speed.' },
  { id: 'expert', label: 'Expert', description: 'Fast, minimal delays between conversions.' },
];

const SYSTEM_INSTRUCTION = `
# Role
You are an expert After Effects ExtendScript generator for Japanese typing motion graphics. Your task is to decompose a given Japanese sentence into a step-by-step sequence based on the PC Romaji input method (MS-IME standard) and determine the duration (in frames) for each step.

# Goals
1. Convert the input Japanese sentence into a 2D array of [input string, duration in frames].
2. Strictly follow the steps: Romaji consonant input -> Vowel combination -> Hiragana completion.
3. Reflect human typing habits by varying frame intervals.

# Strict Constraints (CRITICAL)
- **Language Purity**: All strings in the output must ONLY contain Japanese (Hiragana, Katakana, Kanji), English (Romaji), or half-width symbols. No other languages (especially Korean) should be included in the sequence strings.
- **Romaji Conversion Rules**:
  - 'づ' must go through 'd' -> 'du' -> 'づ'.
  - 'っ' (small tsu) should reflect the double consonant method (e.g., 'tte').
  - 'ん' must go through 'n' -> 'nn' -> 'ん'.
- **Conversion Habit (CRITICAL)**: Japanese users typically type an entire sentence or a long clause in Hiragana first, and then press Space to convert the entire string into Kanji at once (連文節変換). Do NOT convert word-by-word. Build up the entire sentence in Hiragana, then show the final converted Kanji sentence.
- **Human Rhythm Guide**:
  - Base interval: 2 frames.
  - Consonant only (e.g., 'k'): 2-3 frames.
  - End of word/clause: 4-6 frame delay.
  - Just before the final Kanji conversion (Space): 10-15 frame delay (review time).
  - After Kanji conversion before confirmation (Enter): 5-8 frame delay.

# Proficiency Context
- Beginner: Increase overall frame counts, add occasional backspace/correction sequences.
- Intermediate: Standard human rhythm as described above.
- Expert: Fix most frames to 1-2, shorten Kanji conversion delays significantly.

# Output Format (JSON Only)
{
  "sequence": [
    ["k", 2], ["き", 2],
    ["ky", 2], ["きょ", 2],
    ["kyou", 2], ["きょう", 2],
    ["kyouh", 2], ["きょうは", 2],
    ["kyouhai", 2], ["きょうはい", 2],
    ["kyouhaii", 2], ["きょうはいい", 2],
    ["kyouhaiit", 2], ["きょうはいいｔ", 2],
    ["kyouhaiite", 2], ["きょうはいいって", 2],
    ["kyouhaiiten", 2], ["きょうはいいってん", 2],
    ["kyouhaiitenk", 2], ["きょうはいいってんき", 2],
    ["kyouhaiitenki", 2], ["きょうはいいってんき", 2],
    ["kyouhaiitenki ", 15], ["今日はいい天気", 5],
    ["今日はいい天気", 8]
  ]
}
`;

// --- Translations ---
const TRANSLATIONS = {
  en: {
    title: "JP Typing Gen",
    subtitle: "AE ExtendScript Generator",
    docs: "Documentation",
    inputLabel: "Input Text",
    inputPlaceholder: "Enter Japanese text (e.g., こんにちは、세계)",
    proficiencyLabel: "Proficiency Level",
    generateBtn: "Generate Script",
    generating: "Analyzing Sequence...",
    livePreview: "Live Preview",
    stop: "Stop",
    replay: "Replay",
    generatedScript: "Generated Script (.jsx)",
    sequenceBreakdown: "Sequence Breakdown",
    howToUse: "How to use:",
    step1: "Enter Japanese text",
    step2: "Select proficiency level",
    step3: "Generate and download .jsx",
    step4: "In After Effects: File > Scripts > Run Script File",
    compatibility: "Compatibility:",
    aeVersion: "After Effects CC 2019+",
    imeStandard: "MS-IME Romaji Standard",
    awaitingInput: "Awaiting Input",
    awaitingDesc: "Enter Japanese text and click generate to create your After Effects typing script.",
    errorInvalid: "Generated sequence contained invalid characters. Please try again.",
    settings: "Settings",
    apiKeyLabel: "Gemini API Key",
    apiKeyPlaceholder: "Enter your API key...",
    save: "Save",
    apiKeyHint: "By default, the app uses the environment key. You can override it here.",
    howToGet: "How to get a free API key?",
    guideStep1: "1. Visit Google AI Studio (aistudio.google.com)",
    guideStep2: "2. Click 'Create API key' button",
    guideStep3: "3. Copy the key and paste it above",
    getLink: "Get API Key",
    proficiency: {
      beginner: { label: "Beginner", desc: "Slow, deliberate, maybe some backspaces." },
      intermediate: { label: "Intermediate", desc: "Standard typing speed." },
      expert: { label: "Expert", desc: "Fast, minimal delays between conversions." }
    }
  },
  ko: {
    title: "JType(일본어 타이핑 생성기)",
    subtitle: "AE 익스텐드스크립트 생성 도구",
    docs: "문서",
    inputLabel: "입력 텍스트",
    inputPlaceholder: "일본어 텍스트를 입력하세요 (예: こんにちは、世界)",
    proficiencyLabel: "타이핑 숙련도",
    generateBtn: "스크립트 생성",
    generating: "시퀀스 분석 중...",
    livePreview: "실시간 미리보기",
    stop: "정지",
    replay: "재생",
    generatedScript: "생성된 스크립트 (.jsx)",
    sequenceBreakdown: "시퀀스 상세 정보",
    howToUse: "사용 방법:",
    step1: "일본어 텍스트 입력",
    step2: "숙련도 레벨 선택",
    step3: "생성 후 .jsx 다운로드",
    step4: "애프터 이펙트에서: File > Scripts > Run Script File",
    compatibility: "호환성:",
    aeVersion: "After Effects CC 2019 이상",
    imeStandard: "MS-IME 로마자 표준",
    awaitingInput: "입력 대기 중",
    awaitingDesc: "일본어 텍스트를 입력하고 생성 버튼을 눌러 애프터 이펙트 타이핑 스크립트를 만드세요.",
    errorInvalid: "생성된 시퀀스에 유효하지 않은 문자가 포함되었습니다. 다시 시도해 주세요.",
    settings: "설정",
    apiKeyLabel: "Gemini API 키",
    apiKeyPlaceholder: "API 키를 입력하세요...",
    save: "저장",
    apiKeyHint: "기본적으로 환경 변수에 설정된 키를 사용합니다. 여기서 수동으로 덮어쓸 수 있습니다.",
    howToGet: "무료 API 키를 발급받는 방법",
    guideStep1: "1. Google AI Studio(aistudio.google.com)에 접속",
    guideStep2: "2. 'Create API key' 버튼 클릭",
    guideStep3: "3. 생성된 키를 복사하여 위에 붙여넣기",
    getLink: "API 키 발급받기",
    proficiency: {
      beginner: { label: "초보자", desc: "느리고 신중하며, 가끔 오타 수정을 포함합니다." },
      intermediate: { label: "중급자", desc: "일반적인 인간의 타자 속도입니다." },
      expert: { label: "전문가", desc: "매우 빠르며 변환 지연이 거의 없습니다." }
    }
  },
  ja: {
    title: "日本語タイピング生成",
    subtitle: "AE ExtendScript ジェネレーター",
    docs: "ドキュメント",
    inputLabel: "入力テキスト",
    inputPlaceholder: "日本語を入力してください (例: こんにちは、世界)",
    proficiencyLabel: "タイピング熟練度",
    generateBtn: "スクリプト生成",
    generating: "シーケンス分析中...",
    livePreview: "ライブプレビュー",
    stop: "停止",
    replay: "再生",
    generatedScript: "生成されたスクリプト (.jsx)",
    sequenceBreakdown: "シーケンス詳細",
    howToUse: "使い方:",
    step1: "日本語テキストを入力",
    step2: "熟練度レベルを選択",
    step3: "生成して .jsx をダウンロード",
    step4: "After Effectsで: File > Scripts > Run Script File",
    compatibility: "互환性:",
    aeVersion: "After Effects CC 2019+",
    imeStandard: "MS-IME ローマ字標準",
    awaitingInput: "入力待ち",
    awaitingDesc: "日本語テキストを入力して生成ボタンを押し、After Effects用のタイピングスクリプトを作成してください。",
    errorInvalid: "生成されたシーケンスに無効な文字が含まれています。もう一度やり直してください。",
    settings: "設定",
    apiKeyLabel: "Gemini API キー",
    apiKeyPlaceholder: "API キーを入力してください...",
    save: "保存",
    apiKeyHint: "デフォルトでは環境変数に設定されたキーを使用します。ここで手動で上書きできます。",
    howToGet: "無料 API キーを取得する方法",
    guideStep1: "1. Google AI Studio (aistudio.google.com) にアクセス",
    guideStep2: "2. 'Create API key' ボタンをクリック",
    guideStep3: "3. 生成されたキーをコピーして上に貼り付け",
    getLink: "API キーを取得する",
    proficiency: {
      beginner: { label: "初心者", desc: "ゆっくり丁寧で、たまに修正が入ります。" },
      intermediate: { label: "中級者", desc: "標準的なタイピング速度です。" },
      expert: { label: "上級者", desc: "非常に速く、変換の遅延が最小限です。" }
    }
  }
};

export default function App() {
  const [language, setLanguage] = useState<'en' | 'ko' | 'ja'>('ko');
  const t = TRANSLATIONS[language];
  const languageFlags: Record<'en' | 'ko' | 'ja', { label: string; src: string }> = {
    ko: {
      label: 'Korean',
      src: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f1f0-1f1f7.svg',
    },
    en: {
      label: 'English',
      src: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f1fa-1f1f8.svg',
    },
    ja: {
      label: 'Japanese',
      src: 'https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f1ef-1f1f5.svg',
    },
  };

  const [inputText, setInputText] = useState('');
  const [proficiency, setProficiency] = useState('intermediate');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sequence, setSequence] = useState<TypingSequence[] | null>(null);
  const [copied, setCopied] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [customApiKey, setCustomApiKey] = useState('');

  const previewTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const getEffectiveApiKey = () => {
    return customApiKey.trim() || process.env.GEMINI_API_KEY;
  };

  // --- Cookie Management ---
  useEffect(() => {
    const cookieValue = document.cookie
      .split('; ')
      .find(row => row.startsWith('gemini_api_key='))
      ?.split('=')[1];
    if (cookieValue) {
      setCustomApiKey(cookieValue);
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      setShowSettings(true);
    }
  }, []);

  const saveApiKey = () => {
    // Save to cookie for 30 days
    const date = new Date();
    date.setTime(date.getTime() + (30 * 24 * 60 * 60 * 1000));
    document.cookie = `gemini_api_key=${customApiKey}; expires=${date.toUTCString()}; path=/; SameSite=Strict; Secure`;
    setShowSettings(false);
  };

  const PROFICIENCY_LEVELS = [
    { id: 'beginner', label: t.proficiency.beginner.label, description: t.proficiency.beginner.desc },
    { id: 'intermediate', label: t.proficiency.intermediate.label, description: t.proficiency.intermediate.desc },
    { id: 'expert', label: t.proficiency.expert.label, description: t.proficiency.expert.desc },
  ];

  // --- Gemini Logic ---
  const generateSequence = async () => {
    if (!inputText.trim()) return;

    const apiKey = getEffectiveApiKey();
    if (!apiKey) {
      setError(null);
      setShowSettings(true);
      return;
    }

    setIsGenerating(true);
    setError(null);
    setSequence(null);
    setPreviewIndex(0);
    setIsPlaying(false);

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Input Japanese Text: "${inputText}"\nProficiency Level: ${proficiency}`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              sequence: {
                type: Type.ARRAY,
                items: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "A pair of [text, duration]"
                }
              }
            },
            required: ["sequence"]
          }
        },
      });

      const data = JSON.parse(response.text) as GeminiResponse;
      
      const cleanedSequence = data.sequence.map(item => [
        String(item[0]), 
        Number(item[1]) || 2
      ] as TypingSequence);

      const containsKorean = (str: string) => /[ㄱ-ㅎ|ㅏ-ㅣ|가-힣]/.test(str);
      const hasKorean = cleanedSequence.some(item => containsKorean(item[0]));

      if (hasKorean) {
        throw new Error(t.errorInvalid);
      }

      setSequence(cleanedSequence);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : "An unexpected error occurred.");
    } finally {
      setIsGenerating(false);
    }
  };

  // --- Script Generation ---
  const generateAEScript = (seq: TypingSequence[]) => {
    return `(function() {
    var comp = app.project.activeItem;
    if (!comp || !(comp instanceof CompItem)) {
        alert("Please select a composition first.");
        return;
    }

    var layer = comp.selectedLayers[0];
    if (!layer || !(layer instanceof TextLayer)) {
        // Create new text layer if none selected
        layer = comp.layers.addText("");
    }

    var sourceText = layer.property("Source Text");
    var typingData = ${JSON.stringify(seq)};
    var currentTime = comp.time;
    var accumulatedTime = 0;

    app.beginUndoGroup("Generate Japanese Typing");
    try {
        for (var i = 0; i < typingData.length; i++) {
            var textDoc = new TextDocument(typingData[i][0]);
            sourceText.setValueAtTime(currentTime + accumulatedTime, textDoc);
            accumulatedTime += (typingData[i][1] * comp.frameDuration);
        }
    } catch (e) {
        alert("Error: " + e.toString());
    }
    app.endUndoGroup();
})();`;
  };

  const handleCopy = () => {
    if (!sequence) return;
    navigator.clipboard.writeText(generateAEScript(sequence));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!sequence) return;
    const script = generateAEScript(sequence);
    const blob = new Blob([script], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'JapaneseTyping.jsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // --- Preview Logic ---
  useEffect(() => {
    if (isPlaying && sequence && previewIndex < sequence.length) {
      const duration = sequence[previewIndex][1] * (1000 / 30); // Assume 30fps for preview
      previewTimeoutRef.current = setTimeout(() => {
        if (previewIndex < sequence.length - 1) {
          setPreviewIndex(prev => prev + 1);
        } else {
          setIsPlaying(false);
        }
      }, duration);
    }
    return () => {
      if (previewTimeoutRef.current) clearTimeout(previewTimeoutRef.current);
    };
  }, [isPlaying, previewIndex, sequence]);

  const togglePreview = () => {
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      setPreviewIndex(0);
      setIsPlaying(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#E4E3E0] font-sans selection:bg-[#F27D26] selection:text-black">
      {/* Header */}
      <header className="border-b border-[#222] p-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-[#F27D26] rounded-lg flex items-center justify-center">
            <Keyboard className="text-black w-6 h-6" />
          </div>
          <div>
            <h1 className="leading-none">
              <img src={jtypeLogo} alt="JType by Pindang2" className="h-7 w-auto sm:h-8" />
            </h1>
            <p className="text-[10px] text-[#888] uppercase tracking-widest font-mono">{t.subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-6">
          {/* Language Switcher */}
          <div className="flex items-center bg-[#141414] border border-[#333] rounded-lg p-1">
            {(['ko', 'en', 'ja'] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => setLanguage(lang)}
                aria-label={languageFlags[lang].label}
                title={languageFlags[lang].label}
                className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider rounded transition-all ${
                  language === lang 
                    ? 'bg-[#F27D26] text-black' 
                    : 'text-[#666] hover:text-white'
                }`}
              >
                <img
                  src={languageFlags[lang].src}
                  alt=""
                  aria-hidden="true"
                  className="h-4 w-4"
                />
              </button>
            ))}
          </div>
          <button 
            onClick={() => setShowSettings(true)}
            className="p-2 hover:bg-[#222] rounded-lg transition-colors text-[#888] hover:text-white"
            title={t.settings}
          >
            <Settings2 size={20} />
          </button>
          <a 
            href="https://scripts.pindang2.com/jtype" 
            target="_blank" 
            rel="noopener noreferrer"
            className="text-[11px] uppercase tracking-wider opacity-50 hover:opacity-100 transition-opacity font-mono hidden sm:block"
          >
            {t.docs}
          </a>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Input & Config */}
        <div className="lg:col-span-5 space-y-8">
          <section className="space-y-4">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-[#F27D26] font-mono">
              <TypeIcon size={14} />
              <span>{t.inputLabel}</span>
            </div>
            <textarea
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t.inputPlaceholder}
              className="w-full h-32 bg-[#141414] border border-[#333] rounded-xl p-4 focus:outline-none focus:border-[#F27D26] transition-colors resize-none text-lg leading-relaxed"
            />
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-[#F27D26] font-mono">
              <Settings2 size={14} />
              <span>{t.proficiencyLabel}</span>
            </div>
            <div className="grid grid-cols-1 gap-3">
              {PROFICIENCY_LEVELS.map((level) => (
                <button
                  key={level.id}
                  onClick={() => setProficiency(level.id)}
                  className={`text-left p-4 rounded-xl border transition-all ${
                    proficiency === level.id 
                      ? 'bg-[#F27D26] border-[#F27D26] text-black' 
                      : 'bg-[#141414] border-[#333] hover:border-[#555]'
                  }`}
                >
                  <div className="font-bold text-sm uppercase italic">{level.label}</div>
                  <div className={`text-[11px] mt-1 ${proficiency === level.id ? 'text-black/70' : 'text-[#888]'}`}>
                    {level.description}
                  </div>
                </button>
              ))}
            </div>
          </section>

          <button
            onClick={generateSequence}
            disabled={isGenerating || !inputText.trim()}
            className="w-full py-4 bg-white text-black rounded-xl font-bold uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#F27D26] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="animate-spin" size={20} />
                <span>{t.generating}</span>
              </>
            ) : (
              <>
                <Play size={20} />
                <span>{t.generateBtn}</span>
              </>
            )}
          </button>

          {error && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 bg-red-500/10 border border-red-500/50 rounded-xl flex items-start gap-3 text-red-400 text-sm"
            >
              <AlertCircle className="shrink-0" size={18} />
              <p>{error}</p>
            </motion.div>
          )}
        </div>

        {/* Right Column: Output & Preview */}
        <div className="lg:col-span-7 space-y-8">
          <AnimatePresence mode="wait">
            {sequence ? (
              <motion.div
                key="output"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="space-y-8"
              >
                {/* Preview Section */}
                <section className="bg-[#141414] border border-[#333] rounded-2xl overflow-hidden">
                  <div className="p-4 border-b border-[#333] flex items-center justify-between bg-[#1A1A1A]">
                    <div className="text-[10px] uppercase tracking-widest font-mono text-[#888]">{t.livePreview}</div>
                    <button 
                      onClick={togglePreview}
                      className="text-[10px] uppercase tracking-widest font-mono text-[#F27D26] hover:underline"
                    >
                      {isPlaying ? t.stop : t.replay}
                    </button>
                  </div>
                  <div className="h-48 flex items-center justify-center p-8 relative">
                    <div className="text-4xl font-bold tracking-tight text-center">
                      {sequence[previewIndex][0]}
                      <motion.span 
                        animate={{ opacity: [1, 0] }}
                        transition={{ repeat: Infinity, duration: 0.6 }}
                        className="inline-block w-1 h-10 bg-[#F27D26] ml-1 align-middle"
                      />
                    </div>
                    {/* Progress Bar */}
                    <div className="absolute bottom-0 left-0 h-1 bg-[#333] w-full">
                      <motion.div 
                        className="h-full bg-[#F27D26]"
                        initial={{ width: 0 }}
                        animate={{ width: `${((previewIndex + 1) / sequence.length) * 100}%` }}
                      />
                    </div>
                  </div>
                </section>

                {/* Script Section */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[11px] uppercase tracking-widest text-[#F27D26] font-mono">
                      <FileCode size={14} />
                      <span>{t.generatedScript}</span>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={handleCopy}
                        className="p-2 hover:bg-[#222] rounded-lg transition-colors text-[#888] hover:text-white"
                        title="Copy to clipboard"
                      >
                        {copied ? <Check size={18} className="text-green-500" /> : <Copy size={18} />}
                      </button>
                      <button 
                        onClick={handleDownload}
                        className="p-2 hover:bg-[#222] rounded-lg transition-colors text-[#888] hover:text-white"
                        title="Download file"
                      >
                        <Download size={18} />
                      </button>
                    </div>
                  </div>
                  <div className="bg-[#141414] border border-[#333] rounded-xl p-4 font-mono text-[12px] overflow-x-auto max-h-96 custom-scrollbar">
                    <pre className="text-[#AAA]">
                      {generateAEScript(sequence)}
                    </pre>
                  </div>
                </section>

                {/* Sequence Table */}
                <section className="space-y-4">
                  <div className="text-[11px] uppercase tracking-widest text-[#888] font-mono">{t.sequenceBreakdown}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {sequence.map((item, idx) => (
                      <div 
                        key={idx} 
                        className={`p-2 rounded border text-center transition-colors ${
                          idx === previewIndex ? 'bg-[#F27D26]/20 border-[#F27D26] text-[#F27D26]' : 'bg-[#141414] border-[#222] text-[#666]'
                        }`}
                      >
                        <div className="text-sm font-bold truncate">{item[0]}</div>
                        <div className="text-[9px] font-mono opacity-50">{item[1]}f</div>
                      </div>
                    ))}
                  </div>
                </section>
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-30"
              >
                <Keyboard size={64} strokeWidth={1} />
                <div className="max-w-xs">
                  <p className="text-sm uppercase tracking-widest">{t.awaitingInput}</p>
                  <p className="text-[11px] mt-2">{t.awaitingDesc}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Settings Modal */}
      <AnimatePresence>
        {showSettings && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSettings(false)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="relative w-full max-w-md bg-[#141414] border border-[#333] rounded-2xl p-8 shadow-2xl"
            >
              <h2 className="text-xl font-bold uppercase italic font-serif mb-6">{t.settings}</h2>
              
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[11px] uppercase tracking-widest text-[#888] font-mono">{t.apiKeyLabel}</label>
                  <input 
                    type="password"
                    value={customApiKey}
                    onChange={(e) => setCustomApiKey(e.target.value)}
                    placeholder={t.apiKeyPlaceholder}
                    className="w-full bg-[#0A0A0A] border border-[#333] rounded-lg p-3 focus:outline-none focus:border-[#F27D26] transition-colors font-mono text-sm"
                  />
                  <p className="text-[10px] text-[#555] leading-relaxed">{t.apiKeyHint}</p>
                </div>

                <div className="p-4 bg-[#0A0A0A] rounded-xl border border-[#222] space-y-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#F27D26]">{t.howToGet}</h3>
                  <div className="text-[11px] text-[#888] space-y-1">
                    <p>{t.guideStep1}</p>
                    <p>{t.guideStep2}</p>
                    <p>{t.guideStep3}</p>
                  </div>
                  <a 
                    href="https://aistudio.google.com/app/apikey" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="inline-block mt-2 text-[10px] font-bold uppercase tracking-widest text-white hover:text-[#F27D26] transition-colors"
                  >
                    {t.getLink} →
                  </a>
                </div>

                <button 
                  onClick={saveApiKey}
                  className="w-full py-3 bg-[#F27D26] text-black rounded-xl font-bold uppercase tracking-widest hover:bg-white transition-colors"
                >
                  {t.save}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer Info */}
      <footer className="mt-auto border-t border-[#222] p-8">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between gap-8 text-[11px] font-mono text-[#555] uppercase tracking-widest">
          <div className="space-y-2">
            <p className="text-[#888]">{t.howToUse}</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>{t.step1}</li>
              <li>{t.step2}</li>
              <li>{t.step3}</li>
              <li>{t.step4}</li>
            </ol>
          </div>
          <div className="space-y-2">
            <p className="text-[#888]">{t.compatibility}</p>
            <p>{t.aeVersion}</p>
            <p>{t.imeStandard}</p>
          </div>
        </div>
      </footer>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 8px;
          height: 8px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #0A0A0A;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #333;
          border-radius: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #444;
        }
      `}</style>
    </div>
  );
}
