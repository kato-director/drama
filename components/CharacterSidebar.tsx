
import React, { useState } from 'react';
import { Character, Outfit } from '../types';

interface CharacterSidebarProps {
  characters: Character[];
  onAddCharacter: () => void;
  onGenerateImage: (id: string) => void;
  onUpdateCharacter: (id: string, updates: Partial<Character>) => void;
  onRefinePrompt: (id: string, request: string) => Promise<void>;
  onRemoveCharacter: (id: string) => void;
}

const CharacterSidebar: React.FC<CharacterSidebarProps> = ({ 
  characters, 
  onAddCharacter,
  onGenerateImage, 
  onUpdateCharacter, 
  onRefinePrompt,
  onRemoveCharacter
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [refineTexts, setRefineTexts] = useState<Record<string, string>>({});
  const [isRefining, setIsRefining] = useState<Record<string, boolean>>({});

  const handleRefine = async (charId: string) => {
    const text = refineTexts[charId];
    if (!text?.trim()) return;
    
    setIsRefining(prev => ({ ...prev, [charId]: true }));
    await onRefinePrompt(charId, text);
    setIsRefining(prev => ({ ...prev, [charId]: false }));
    setRefineTexts(prev => ({ ...prev, [charId]: '' }));
  };

  const handleAddOutfit = (charId: string) => {
    const char = characters.find(c => c.id === charId);
    if (!char) return;
    const newOutfit: Outfit = {
      id: `outfit-${Date.now()}`,
      name: 'New Outfit',
      description: ''
    };
    onUpdateCharacter(charId, { outfits: [...char.outfits, newOutfit] });
  };

  const handleUpdateOutfit = (charId: string, outfitId: string, updates: Partial<Outfit>) => {
    const char = characters.find(c => c.id === charId);
    if (!char) return;
    const updatedOutfits = char.outfits.map(o => o.id === outfitId ? { ...o, ...updates } : o);
    onUpdateCharacter(charId, { outfits: updatedOutfits });
  };

  const handleRemoveOutfit = (charId: string, outfitId: string) => {
    const char = characters.find(c => c.id === charId);
    if (!char || char.outfits.length <= 1) return;
    const updatedOutfits = char.outfits.filter(o => o.id !== outfitId);
    onUpdateCharacter(charId, { outfits: updatedOutfits });
  };

  return (
    <div className="w-[450px] h-full flex flex-col glass border-r border-black/10 z-20 overflow-hidden">
      <div className="p-10 pb-4 flex justify-between items-center">
        <h2 className="text-xs font-bold text-black/30 uppercase tracking-[0.3em]">
          主要人物 / Cast
        </h2>
        <button 
          onClick={onAddCharacter}
          className="text-[10px] font-black bg-black text-white px-3 py-1.5 rounded-full hover:bg-gray-800 transition-all uppercase tracking-widest shadow-lg"
        >
          ＋ 新規キャラクター
        </button>
      </div>
      
      <div className="flex-1 overflow-y-auto px-8 space-y-16 pb-20">
        {characters.length === 0 ? (
          <div className="py-32 flex flex-col items-center justify-center text-center opacity-30 space-y-6">
            <div className="w-12 h-12 border border-black/20 rounded-full flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="16" x2="22" y1="11" y2="11"/></svg>
            </div>
            <p className="italic text-sm font-light tracking-widest">
              キャラクターを定義するか、<br/>台本を解析してください
            </p>
          </div>
        ) : (
          characters.map((char) => (
            <div key={char.id} className="group animate-in fade-in slide-in-from-left-4 duration-700">
              <div className="flex justify-between items-start mb-6 px-2">
                <div className="flex-1 mr-4">
                  <input 
                    type="text"
                    value={char.name}
                    onChange={(e) => onUpdateCharacter(char.id, { name: e.target.value })}
                    className="text-3xl font-light text-black tracking-tight bg-transparent border-none focus:outline-none focus:ring-0 w-full p-0"
                    placeholder="名前を入力..."
                  />
                  <p className="text-[10px] text-black/30 mt-1 uppercase tracking-widest font-bold">Cast ID: {char.id.slice(-6)}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <div className="flex gap-4">
                    <button 
                      onClick={() => setEditingId(editingId === char.id ? null : char.id)}
                      className="text-[10px] font-bold text-black/40 hover:text-black uppercase tracking-widest transition-all"
                    >
                      {editingId === char.id ? '閉じる' : '詳細設定'}
                    </button>
                    {!char.isGenerating && (
                      <button 
                        onClick={() => onGenerateImage(char.id)}
                        className="text-[10px] font-bold text-blue-600 hover:text-black uppercase tracking-widest transition-all"
                      >
                        {char.imageUrl ? '再生成' : 'シート生成'}
                      </button>
                    )}
                  </div>
                  <button 
                    onClick={() => onRemoveCharacter(char.id)}
                    className="text-[8px] font-bold text-red-400 hover:text-red-600 uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-all"
                  >
                    削除
                  </button>
                </div>
              </div>
              
              {editingId === char.id && (
                <div className="mb-6 px-2 space-y-8 animate-in zoom-in-95 duration-300">
                  <div className="space-y-3">
                    <label className="text-[9px] font-black text-black/30 uppercase tracking-[0.2em] mb-1 block">Base Visual (顔/体型)</label>
                    <textarea
                      value={char.visualPrompt}
                      onChange={(e) => onUpdateCharacter(char.id, { visualPrompt: e.target.value })}
                      className="w-full h-20 text-xs p-3 bg-white border border-black/10 rounded-xl focus:outline-none focus:border-black/30 transition-all leading-relaxed font-mono"
                      placeholder="顔立ち、髪型、体格などを英語で..."
                    />
                  </div>

                  <div className="space-y-4">
                    <div className="flex justify-between items-center">
                      <label className="text-[9px] font-black text-black/30 uppercase tracking-[0.2em]">Outfits / 衣装バリエーション</label>
                      <button 
                        onClick={() => handleAddOutfit(char.id)}
                        className="text-[8px] font-bold text-blue-500 hover:underline"
                      >
                        + 衣装追加
                      </button>
                    </div>
                    <div className="space-y-3">
                      {char.outfits.map(outfit => (
                        <div key={outfit.id} className="p-4 bg-black/[0.02] border border-black/5 rounded-2xl relative group/outfit">
                          <div className="flex items-center gap-2 mb-2">
                            <input 
                              type="text"
                              value={outfit.name}
                              onChange={(e) => handleUpdateOutfit(char.id, outfit.id, { name: e.target.value })}
                              className="bg-transparent text-[10px] font-black uppercase tracking-widest border-none focus:outline-none focus:ring-0 p-0 text-black/60 w-full"
                              placeholder="衣装名 (例: スーツ)"
                            />
                            {char.outfits.length > 1 && (
                              <button onClick={() => handleRemoveOutfit(char.id, outfit.id)} className="opacity-0 group-hover/outfit:opacity-100 text-red-400">
                                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                              </button>
                            )}
                          </div>
                          <textarea
                            value={outfit.description}
                            onChange={(e) => handleUpdateOutfit(char.id, outfit.id, { description: e.target.value })}
                            className="w-full h-16 text-[10px] bg-white/50 border border-black/5 rounded-lg p-2 focus:outline-none focus:border-black/10 leading-relaxed italic"
                            placeholder="衣装の具体的な描写を英語で..."
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-black/5">
                    <label className="text-[9px] font-bold text-black/30 uppercase tracking-widest mb-2 block">AIでベース設定をブラッシュアップ</label>
                    <div className="flex gap-2">
                      <input 
                        type="text"
                        value={refineTexts[char.id] || ''}
                        onChange={(e) => setRefineTexts(prev => ({ ...prev, [char.id]: e.target.value }))}
                        onKeyDown={(e) => e.key === 'Enter' && handleRefine(char.id)}
                        placeholder="例: もっと背を高く、髪を短く..."
                        className="flex-1 text-[11px] p-2.5 bg-black/[0.03] border border-black/5 rounded-lg focus:outline-none focus:bg-white focus:border-black/20 transition-all"
                      />
                      <button 
                        onClick={() => handleRefine(char.id)}
                        disabled={isRefining[char.id] || !refineTexts[char.id]?.trim()}
                        className="bg-black text-white px-3 py-2 rounded-lg text-[9px] font-bold uppercase tracking-widest disabled:opacity-20 transition-all hover:bg-gray-800"
                      >
                        {isRefining[char.id] ? '...' : '適用'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
              
              <div 
                className="relative bg-white border border-black/5 rounded-2xl overflow-hidden shadow-sm hover:shadow-2xl transition-all duration-500 cursor-pointer" 
                onClick={() => !char.imageUrl && !char.isGenerating && onGenerateImage(char.id)}
              >
                {char.isGenerating ? (
                  <div className="aspect-[1.6/1] flex flex-col items-center justify-center gap-6 bg-gray-50/50">
                    <div className="w-12 h-[1px] bg-black/10 overflow-hidden">
                       <div className="w-full h-full bg-black animate-[translateX_1.5s_infinite]"></div>
                    </div>
                    <span className="text-[10px] uppercase tracking-[0.3em] text-black/40 font-bold">Creating Sheet...</span>
                  </div>
                ) : char.imageUrl ? (
                  <div className="flex flex-col bg-white text-black p-4 character-sheet-container transition-all hover:scale-[1.02] duration-500">
                    <div className="flex justify-between items-end border-b-[3px] border-black pb-1 mb-3">
                       <h4 className="text-2xl font-black italic uppercase tracking-tighter leading-none">CHARACTER SHEET</h4>
                       <span className="text-[9px] font-bold italic tracking-widest">STUDIO REFERENCE</span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 aspect-[1.6/1]">
                       <div className="col-span-3 h-full relative group/sheet">
                         <img src={char.imageUrl} alt={char.name} className="w-full h-full object-cover contrast-[1.1] brightness-[1.05]" />
                         <div className="absolute inset-0 border border-black/20 pointer-events-none"></div>
                       </div>
                       <div className="bg-gray-100/50 flex items-center justify-center border border-black/10 overflow-hidden relative">
                          <img src={char.imageUrl} alt="Face" className="w-full h-full object-cover scale-[2.5] contrast-[1.2] translate-y-[-10%]" />
                          <div className="absolute inset-0 bg-black/5"></div>
                       </div>
                    </div>
                  </div>
                ) : (
                  <div className="aspect-[1.6/1] flex flex-col items-center justify-center bg-gray-50/50 group-hover:bg-white transition-all">
                     <div className="w-10 h-10 border border-black/5 rounded-full flex items-center justify-center mb-3">
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="opacity-20"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M18 7a4 4 0 0 0-3-3.87"/></svg>
                     </div>
                     <span className="text-[9px] font-bold uppercase tracking-[0.2em] opacity-20">Click to Create Visual Reference</span>
                  </div>
                )}
              </div>
              
              {!editingId && (
                <div className="mt-6 px-2">
                  <p className="text-sm text-black/50 leading-relaxed font-light line-clamp-2 hover:line-clamp-none transition-all">{char.description || '（設定が入力されていません）'}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {char.outfits.map(o => (
                      <span key={o.id} className="text-[8px] px-1.5 py-0.5 bg-black/5 text-black/40 rounded uppercase font-bold">{o.name}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default CharacterSidebar;
