
import React, { useState, useCallback, useEffect, useRef } from 'react';
import JSZip from 'jszip';
import CharacterSidebar from './components/CharacterSidebar';
import SceneItem from './components/SceneItem';
import EditorDocument from './components/EditorDocument';
import { Character, Scene } from './types';
import { extractCharacters, extractScenes, generateImage, createScenePrompt, inferArtStyle, refineCharacterPrompt, refineArtStyleDescription } from './services/geminiService';

declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }
  interface Window {
    aistudio?: AIStudio;
  }
}

const DEFAULT_STYLE_PROMPT = 'High-quality Japanese full-color manga style, professional lighting and linework.';

const App: React.FC = () => {
  const [script, setScript] = useState('');
  const [styleImages, setStyleImages] = useState<string[]>([]);
  const [artStyleDescription, setArtStyleDescription] = useState(DEFAULT_STYLE_PROMPT);
  const [styleRefineText, setStyleRefineText] = useState('');
  const [characters, setCharacters] = useState<Character[]>([]);
  const [scenes, setScenes] = useState<Scene[]>([]);
  
  const [isExtractingChars, setIsExtractingChars] = useState(false);
  const [isExtractingScenes, setIsExtractingScenes] = useState(false);
  const [sceneAnalysisProgress, setSceneAnalysisProgress] = useState({ current: 0, total: 0 });
  
  const [isGeneratingAll, setIsGeneratingAll] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isStyleInferring, setIsStyleInferring] = useState(false);
  const [needsApiKey, setNeedsApiKey] = useState(false);
  
  const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
  const [isEditorViewOpen, setIsEditorViewOpen] = useState(false);
  
  const stopSignalRef = useRef(false);

  useEffect(() => {
    const checkKey = async () => {
      if (window.aistudio) {
        try {
          const hasKey = await window.aistudio.hasSelectedApiKey();
          setNeedsApiKey(!hasKey);
        } catch (err) {
          console.error("Failed to check API key status", err);
        }
      }
    };
    checkKey();
  }, []);

  const handleOpenKeyDialog = async () => {
    if (window.aistudio) {
      try {
        await window.aistudio.openSelectKey();
        setNeedsApiKey(false);
      } catch (err) {
        console.error("Failed to open key dialog", err);
      }
    }
  };

  const displayErrorMessage = (error: any) => {
    const code = error instanceof Error ? error.message : String(error);
    const details = (error as any).details || "";
    let message = "AIとの通信中に不明なエラーが発生しました。";
    
    switch (code) {
      case "API_QUOTA_EXCEEDED": message = "APIの利用制限回数に達しました。"; break;
      case "API_KEY_INVALID": message = "APIキーが無効です。"; setNeedsApiKey(true); break;
      case "CONTENT_BLOCKED_BY_SAFETY": message = "安全フィルターによりブロックされました。"; break;
      default: message = `エラー: ${code}`;
    }
    if (details) message += `\n\n${details}`;
    alert(message);
  };

  const handleStyleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setStyleImages(prev => {
          const newImages = [...prev, base64].slice(-5);
          updateInferredStyle(newImages);
          return newImages;
        });
      };
      reader.readAsDataURL(file);
    });
  };

  const updateInferredStyle = async (images: string[]) => {
    if (images.length === 0) return;
    setIsStyleInferring(true);
    try {
      const description = await inferArtStyle(images);
      setArtStyleDescription(description);
    } catch (err) {
      displayErrorMessage(err);
    } finally {
      setIsStyleInferring(false);
    }
  };

  const handleRefineStyle = async () => {
    if (!styleRefineText.trim()) return;
    setIsStyleInferring(true);
    try {
      const newStyle = await refineArtStyleDescription(artStyleDescription, styleRefineText);
      setArtStyleDescription(newStyle);
      setStyleRefineText('');
    } catch (err) {
      displayErrorMessage(err);
    } finally {
      setIsStyleInferring(false);
    }
  };

  const handleAddCharacter = () => {
    const newChar: Character = {
      id: `char-manual-${Date.now()}`,
      name: '新規キャラクター',
      description: '',
      visualPrompt: '',
      outfits: [{ id: `outfit-${Date.now()}`, name: 'Default', description: '' }]
    };
    setCharacters(prev => [newChar, ...prev]);
  };

  const handleRemoveCharacter = (id: string) => {
    if (confirm('このキャラクターを削除しますか？')) {
      setCharacters(prev => prev.filter(c => c.id !== id));
    }
  };

  const handleExtractCharacters = async () => {
    if (!script.trim()) return;
    setIsExtractingChars(true);
    try {
      const updatedCharacters = await extractCharacters(script, characters);
      setCharacters(updatedCharacters);
    } catch (error) {
      displayErrorMessage(error);
    } finally {
      setIsExtractingChars(false);
    }
  };

  const handleExtractScenes = async () => {
    if (!script.trim() || characters.length === 0) {
      alert("先にキャラクターを抽出または作成してください。");
      return;
    }
    setIsExtractingScenes(true);
    try {
      const sceneList = await extractScenes(script, characters, (current, total) => {
        setSceneAnalysisProgress({ current, total });
      });
      setScenes(sceneList);
    } catch (error) {
      displayErrorMessage(error);
    } finally {
      setIsExtractingScenes(false);
    }
  };

  const onUpdateCharacter = (id: string, updates: Partial<Character>) => {
    setCharacters(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
  };

  const onUpdateScene = (id: number, updates: Partial<Scene>) => {
    setScenes(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const handleDeleteScene = (id: number) => {
    if (confirm('このコマを削除しますか？')) {
      setScenes(prev => prev.filter(s => s.id !== id));
    }
  };

  const handleAddScene = () => {
    const nextId = scenes.length > 0 ? Math.max(...scenes.map(s => s.id)) + 1 : 1;
    const newScene: Scene = {
      id: nextId,
      title: '手動追加コマ',
      description: 'ここに描写を入力してください...',
      dialogue: '',
      charactersInScene: [],
      characterOutfitMapping: {},
      status: 'pending'
    };
    setScenes(prev => [...prev, newScene]);
  };

  const handleGenerateAll = async () => {
    if (scenes.length === 0) return;
    setIsGeneratingAll(true);
    stopSignalRef.current = false;
    for (const char of characters) {
      if (stopSignalRef.current) break;
      if (!char.imageUrl) await generateCharacterImage(char.id);
    }
    for (const scene of scenes) {
      if (stopSignalRef.current) break;
      if (!scene.imageUrl) await generateSceneImage(scene.id);
    }
    setIsGeneratingAll(false);
  };

  const generateCharacterImage = useCallback(async (charId: string) => {
    setCharacters(prev => prev.map(c => c.id === charId ? { ...c, isGenerating: true } : c));
    const char = characters.find(c => c.id === charId);
    if (!char) return;
    try {
      const prompt = `Full body manga character sheet. traits: ${char.visualPrompt}. outfit: ${char.outfits[0].description}. Style: ${artStyleDescription}.`;
      const imageUrl = await generateImage(prompt, "1:1", styleImages.length > 0 ? styleImages : undefined);
      setCharacters(prev => prev.map(c => c.id === charId ? { ...c, imageUrl: imageUrl || undefined, isGenerating: false } : c));
    } catch (e: any) {
      displayErrorMessage(e);
      setCharacters(prev => prev.map(c => c.id === charId ? { ...c, isGenerating: false } : c));
    }
  }, [artStyleDescription, styleImages, characters]);

  const generateSceneImage = useCallback(async (sceneId: number) => {
    setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, status: 'generating' } : s));
    const scene = scenes.find(s => s.id === sceneId);
    if (!scene) return;
    try {
      const visualPrompt = await createScenePrompt(scene, characters, artStyleDescription);
      const references = [...styleImages];
      characters.filter(c => scene.charactersInScene.includes(c.name) && c.imageUrl).forEach(c => references.push(c.imageUrl as string));
      const imageUrl = await generateImage(visualPrompt, "16:9", references.length > 0 ? references : undefined);
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, imageUrl: imageUrl || undefined, visualPrompt, status: imageUrl ? 'completed' : 'error' } : s));
    } catch (error: any) {
      displayErrorMessage(error);
      setScenes(prev => prev.map(s => s.id === sceneId ? { ...s, status: 'error' } : s));
    }
  }, [scenes, characters, artStyleDescription, styleImages]);

  const downloadProjectJSON = () => {
    const projectData = {
      version: "1.2",
      timestamp: new Date().toISOString(),
      characters,
      scenes,
      artStyleDescription
    };
    const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Manga_Project_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadAllZip = async () => {
    const completedScenes = scenes.filter(s => s.imageUrl);
    const completedCharacters = characters.filter(c => c.imageUrl);
    if (completedScenes.length === 0 && completedCharacters.length === 0) return;
    setIsDownloading(true);
    try {
      const zip = new JSZip();
      const dataURIToUint8Array = (dataURI: string) => {
        const base64 = dataURI.split(',')[1];
        const binaryString = atob(base64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) bytes[i] = binaryString.charCodeAt(i);
        return bytes;
      };
      const panelsFolder = zip.folder("Panels");
      const charactersFolder = zip.folder("Characters");
      completedScenes.forEach(s => panelsFolder?.file(`Panel_${s.id.toString().padStart(3, '0')}.png`, dataURIToUint8Array(s.imageUrl!)));
      completedCharacters.forEach(c => charactersFolder?.file(`${c.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_ref.png`, dataURIToUint8Array(c.imageUrl!)));
      const content = await zip.generateAsync({ type: "blob" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(content);
      link.download = `Manga_Assets_${new Date().toISOString().split('T')[0]}.zip`;
      link.click();
    } catch (err) {
      alert("ZIP作成に失敗しました。");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleImportProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.characters) setCharacters(data.characters);
        if (data.scenes) setScenes(data.scenes);
        if (data.artStyleDescription) setArtStyleDescription(data.artStyleDescription);
      } catch (err) { alert("無効なファイルです。"); }
    };
    reader.readAsText(file);
  };

  if (needsApiKey) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#f5f5f7] space-y-6">
        <h1 className="text-4xl font-bold">APIキーの選択</h1>
        <button onClick={handleOpenKeyDialog} className="bg-black text-white px-12 py-5 rounded-full font-bold">APIキーを選択する</button>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#f5f5f7] overflow-hidden">
      <CharacterSidebar characters={characters} onAddCharacter={handleAddCharacter} onGenerateImage={generateCharacterImage} onUpdateCharacter={onUpdateCharacter} onRefinePrompt={async (id, req) => {
        const char = characters.find(c => c.id === id);
        if (char) {
          const newPrompt = await refineCharacterPrompt(char.visualPrompt, req);
          onUpdateCharacter(id, { visualPrompt: newPrompt });
        }
      }} onRemoveCharacter={handleRemoveCharacter} />
      
      <main className="flex-1 flex flex-col relative overflow-hidden">
        <header className="h-20 flex items-center justify-between px-12 z-30 border-b border-black/5 glass shrink-0">
          <div className="flex items-center gap-12">
            <h1 className="text-sm font-bold uppercase tracking-[0.5em] text-black/80">MANGA FLOW AI</h1>
          </div>
          <div className="flex items-center gap-3">
             <div className="relative bg-white border border-black/10 hover:bg-gray-50 rounded-full px-4 py-2 text-[10px] font-bold transition-all flex items-center gap-2 cursor-pointer shadow-sm">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>
                PROJECT読込
                <input type="file" accept=".json" onChange={handleImportProject} className="absolute inset-0 opacity-0 cursor-pointer" />
             </div>
             <button onClick={downloadProjectJSON} className="bg-white border border-black/10 text-black px-6 py-2 rounded-full text-[10px] font-bold shadow-sm hover:bg-gray-50 transition-all flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
                PROJECT保存
             </button>
             {scenes.length > 0 && (
               <button onClick={handleDownloadAllZip} disabled={isDownloading} className="px-6 py-2 rounded-full text-[10px] font-bold bg-white border border-black/10 hover:bg-black hover:text-white transition-all shadow-sm">
                 {isDownloading ? "BUNDLING..." : `画像DL (${scenes.filter(s=>s.imageUrl).length})`}
               </button>
             )}
             {scenes.length > 0 && (
              isGeneratingAll ? <button onClick={() => stopSignalRef.current = true} className="bg-red-600 text-white px-8 py-2.5 rounded-full text-[10px] font-black shadow-xl animate-pulse uppercase tracking-widest">STOP</button> : <button onClick={handleGenerateAll} className="button-primary px-10 py-2.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-2xl">RENDER ALL</button>
             )}
          </div>
        </header>

        <div className="flex-1 overflow-y-auto bg-[#f5f5f7]">
          <div className="max-w-7xl mx-auto py-12 px-8">
            <section className="space-y-12 mb-24">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-7 space-y-6">
                  <div className="space-y-3">
                    <label className="text-[11px] font-bold text-black/30 uppercase tracking-[0.3em] px-2">マンガ台本 / Manga Script</label>
                    <textarea value={script} onChange={(e) => setScript(e.target.value)} placeholder="マンガのストーリーを入力してください..." className="w-full h-64 bg-white p-8 text-lg font-light border border-black/5 focus:outline-none focus:border-black/20 rounded-[2.5rem] shadow-sm" />
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    <button onClick={handleExtractCharacters} disabled={isExtractingChars || !script.trim()} className={`flex flex-col items-center justify-center gap-2 p-6 rounded-[2rem] border transition-all ${isExtractingChars ? 'bg-blue-50 border-blue-200 text-blue-600 shadow-inner' : 'bg-white border-black/5 hover:border-black/20 text-black/60 shadow-sm'}`}>
                      <span className="text-[10px] font-black uppercase tracking-[0.2em]">Step 01</span>
                      <span className="text-sm font-bold">{isExtractingChars ? '解析中...' : 'キャラ抽出'}</span>
                    </button>
                    <button onClick={handleExtractScenes} disabled={isExtractingScenes || !script.trim() || characters.length === 0} className={`flex flex-col items-center justify-center gap-2 p-6 rounded-[2rem] border transition-all ${isExtractingScenes ? 'bg-blue-50 border-blue-200 text-blue-600 shadow-inner' : 'bg-white border-black/5 hover:border-black/20 text-black/60 shadow-sm'}`}>
                      <span className="text-[10px] font-black uppercase tracking-[0.2em]">Step 02</span>
                      <span className="text-sm font-bold">{isExtractingScenes ? `解析中(${sceneAnalysisProgress.current}/${sceneAnalysisProgress.total})` : 'コマ作成'}</span>
                    </button>
                    <button onClick={() => setIsEditorViewOpen(true)} disabled={scenes.length === 0} className="flex flex-col items-center justify-center gap-2 p-6 rounded-[2rem] border bg-white border-black/5 hover:border-black/20 text-black/60 shadow-sm disabled:opacity-40">
                      <span className="text-[10px] font-black uppercase tracking-[0.2em]">Step 03</span>
                      <span className="text-sm font-bold">指示書確認</span>
                    </button>
                  </div>
                </div>
                <div className="lg:col-span-5 space-y-4">
                  <label className="text-[11px] font-bold text-black/30 uppercase tracking-[0.3em] px-2">画風ディレクション / Art Direction</label>
                  <div className="bg-white rounded-[2.5rem] border border-black/5 p-6 shadow-sm space-y-6">
                    <div className="space-y-4">
                      <span className="text-[10px] font-black text-black/40 uppercase tracking-widest block">Ref. Images (Max 5)</span>
                      <div className="flex flex-wrap gap-3">
                        {styleImages.map((img, idx) => (
                          <div key={idx} className="relative w-16 h-16 rounded-xl overflow-hidden group">
                             <img src={img} className="w-full h-full object-cover" />
                             <button onClick={() => setStyleImages(prev => prev.filter((_, i) => i !== idx))} className="absolute inset-0 bg-red-500/80 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">×</button>
                          </div>
                        ))}
                        {styleImages.length < 5 && <div className="relative w-16 h-16 bg-gray-50 rounded-xl border-2 border-dashed border-black/5 flex items-center justify-center cursor-pointer hover:border-black/20"><span className="text-xl opacity-20">+</span><input type="file" multiple accept="image/*" onChange={handleStyleImageUpload} className="absolute inset-0 opacity-0 cursor-pointer" /></div>}
                      </div>
                      <div className="pt-4 border-t border-black/5">
                        <span className="text-[10px] font-black text-black/40 uppercase tracking-widest block mb-2">Art Style Style Prompt</span>
                        <p className="text-[10px] leading-relaxed italic text-black/50 bg-black/[0.02] p-4 rounded-2xl border border-black/5 mb-4">{artStyleDescription}</p>
                        <div className="flex gap-2">
                          <input type="text" value={styleRefineText} onChange={(e) => setStyleRefineText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && handleRefineStyle()} placeholder="画風の調整..." className="flex-1 text-[11px] p-2.5 bg-black/[0.03] border border-black/5 rounded-lg focus:outline-none" />
                          <button onClick={handleRefineStyle} disabled={isStyleInferring || !styleRefineText.trim()} className="bg-black text-white px-4 py-2 rounded-lg text-[9px] font-bold uppercase tracking-widest">適用</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
            {scenes.length > 0 && (
              <section className="space-y-6">
                <div className="flex items-center justify-between border-b border-black/5 pb-6 mb-10">
                  <h2 className="text-4xl font-light italic">Manuscript Panels</h2>
                  <button onClick={handleAddScene} className="text-[10px] font-black uppercase tracking-widest bg-white border border-black/10 px-6 py-2.5 rounded-full hover:bg-black hover:text-white transition-all shadow-sm flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    コマを最後に追加
                  </button>
                </div>
                <div className="flex flex-col border border-black/5 rounded-[3rem] bg-white overflow-hidden shadow-sm">
                  <div className="grid grid-cols-12 gap-4 px-10 py-6 bg-gray-50/50 border-b border-black/5 text-[9px] font-black uppercase text-black/20">
                    <div className="col-span-1">No. / Delete</div><div className="col-span-4">Manga Panel</div><div className="col-span-5">Script Context & Dialogue</div><div className="col-span-2 text-right">In-Frame Cast</div>
                  </div>
                  <div className="divide-y divide-black/5">
                    {scenes.map((s) => (
                      <SceneItem 
                        key={s.id} 
                        scene={s} 
                        characters={characters} 
                        onGenerate={generateSceneImage} 
                        onUpdateScene={(updates) => onUpdateScene(s.id, updates)} 
                        onDelete={() => handleDeleteScene(s.id)}
                        onPreviewImage={setPreviewImageUrl} 
                      />
                    ))}
                  </div>
                </div>
                <div className="py-20 flex justify-center">
                   <button onClick={handleAddScene} className="group flex flex-col items-center gap-4 opacity-30 hover:opacity-100 transition-all">
                      <div className="w-16 h-16 rounded-full border-2 border-dashed border-black flex items-center justify-center group-hover:bg-black group-hover:text-white group-hover:border-solid transition-all">
                        <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                      </div>
                      <span className="text-[10px] font-black uppercase tracking-widest">Add New Panel</span>
                   </button>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
      {previewImageUrl && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-12" onClick={() => setPreviewImageUrl(null)}><div className="relative max-w-full max-h-full"><img src={previewImageUrl} className="w-full h-full object-contain rounded-lg shadow-2xl" /><button className="absolute -top-12 right-0 text-white text-4xl" onClick={() => setPreviewImageUrl(null)}>&times;</button></div></div>}
      {isEditorViewOpen && <EditorDocument scenes={scenes} characters={characters} onClose={() => setIsEditorViewOpen(false)} />}
    </div>
  );
};

export default App;
