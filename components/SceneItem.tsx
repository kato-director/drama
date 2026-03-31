
import React from 'react';
import { Scene, Character } from '../types';

interface SceneItemProps {
  scene: Scene;
  characters: Character[];
  onGenerate: (id: number) => void;
  onUpdateScene: (updates: Partial<Scene>) => void;
  onDelete: () => void;
  onPreviewImage: (url: string) => void;
}

const SceneItem: React.FC<SceneItemProps> = ({ scene, characters, onGenerate, onUpdateScene, onDelete, onPreviewImage }) => {
  const handleOutfitChange = (charName: string, outfitId: string) => {
    const newMapping = { ...(scene.characterOutfitMapping || {}), [charName]: outfitId };
    onUpdateScene({ characterOutfitMapping: newMapping });
  };

  const removeCharacterFromScene = (charName: string) => {
    const newChars = scene.charactersInScene.filter(name => name !== charName);
    const newMapping = { ...(scene.characterOutfitMapping || {}) };
    delete newMapping[charName];
    onUpdateScene({ 
      charactersInScene: newChars,
      characterOutfitMapping: newMapping
    });
  };

  const addCharacterToScene = (charName: string) => {
    if (scene.charactersInScene.includes(charName)) return;
    const char = characters.find(c => c.name === charName);
    const newChars = [...scene.charactersInScene, charName];
    const newMapping = { 
      ...(scene.characterOutfitMapping || {}), 
      [charName]: char?.outfits[0]?.id || '' 
    };
    onUpdateScene({ 
      charactersInScene: newChars,
      characterOutfitMapping: newMapping
    });
  };

  const availableCharacters = characters.filter(c => !scene.charactersInScene.includes(c.name));

  return (
    <div className={`grid grid-cols-12 gap-6 items-start px-8 py-10 group transition-all duration-500 ${scene.status === 'completed' ? 'bg-white' : 'hover:bg-gray-50/80'}`}>
      {/* ID & Management Column */}
      <div className="col-span-1 pt-1 flex flex-col gap-4">
        <span className="text-xs font-black text-black/10 tabular-nums tracking-tighter">
          Panel {scene.id.toString().padStart(3, '0')}
        </span>
        <button 
          onClick={onDelete}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-red-50 text-red-300 hover:bg-red-500 hover:text-white transition-all opacity-0 group-hover:opacity-100 shadow-sm"
          title="このコマを削除"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
        </button>
      </div>

      {/* Frame Image Column */}
      <div className="col-span-4">
        <div 
          className={`aspect-[16/9] bg-gray-50 rounded-2xl overflow-hidden border border-black/5 relative group/img shadow-sm transition-all duration-700 ${scene.imageUrl ? 'cursor-zoom-in' : 'cursor-default'}`}
          onClick={() => scene.imageUrl && onPreviewImage(scene.imageUrl)}
        >
          {scene.imageUrl ? (
            <>
              <img 
                src={scene.imageUrl} 
                className="w-full h-full object-cover animate-in fade-in duration-1000" 
              />
              {scene.status === 'generating' ? (
                <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center gap-3">
                  <div className="w-10 h-[2px] bg-white/30 overflow-hidden rounded-full">
                    <div className="w-1/2 h-full bg-white animate-[translateX_1.5s_infinite] rounded-full" />
                  </div>
                  <span className="text-xs font-bold text-white uppercase tracking-widest">再生成中</span>
                </div>
              ) : (
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                  <button 
                    onClick={(e) => { e.stopPropagation(); onGenerate(scene.id); }}
                    className="bg-white/90 hover:bg-white text-black text-[10px] font-black uppercase tracking-widest px-6 py-2.5 rounded-full shadow-xl"
                  >
                    RE-DRAW
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-gray-50/50">
              {scene.status === 'generating' ? (
                <div className="flex flex-col items-center justify-center gap-4">
                   <div className="w-12 h-[2px] bg-black/5 overflow-hidden rounded-full">
                      <div className="w-1/2 h-full bg-blue-600 animate-[translateX_1.5s_infinite]"></div>
                   </div>
                   <span className="text-[10px] font-bold uppercase tracking-widest text-black/50">再生成中</span>
                </div>
              ) : (
                <button 
                  onClick={(e) => { e.stopPropagation(); onGenerate(scene.id); }}
                  className="flex flex-col items-center gap-2 opacity-20 hover:opacity-100 transition-all"
                >
                   <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>
                   <span className="text-[9px] font-black uppercase tracking-widest">Render</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Description & Dialogue Column */}
      <div className="col-span-5 space-y-4">
        <div className="space-y-2">
          <div className="flex items-center gap-3 mb-1.5">
            <h3 className="text-xs font-black text-black/80 uppercase tracking-widest">{scene.title}</h3>
          </div>
          
          <div className="group/desc relative">
            <textarea
              value={scene.description}
              onChange={(e) => onUpdateScene({ description: e.target.value })}
              className="w-full bg-transparent text-sm text-black/60 leading-relaxed font-light hover:text-black focus:text-black focus:outline-none transition-all resize-none"
              rows={3}
              placeholder="描写を入力..."
            />
            <div className="absolute bottom-0 left-0 w-full h-[1px] bg-black/5 group-focus-within/desc:bg-black/20 transition-all"></div>
          </div>
          
          <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded-r-2xl space-y-2">
            <label className="text-[9px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2">
              <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
              Dialogue / セリフ編集
            </label>
            <textarea
              value={scene.dialogue || ''}
              onChange={(e) => onUpdateScene({ dialogue: e.target.value })}
              className="w-full bg-transparent text-sm font-bold text-blue-900 leading-snug italic focus:outline-none resize-none overflow-hidden"
              rows={2}
              placeholder="セリフを入力してください..."
              style={{ height: 'auto' }}
              onInput={(e) => {
                const target = e.target as HTMLTextAreaElement;
                target.style.height = 'auto';
                target.style.height = target.scrollHeight + 'px';
              }}
            />
          </div>
        </div>

        <div className="pt-2">
           <label className="text-[9px] font-black text-black/20 uppercase tracking-widest block mb-2">Director's Note</label>
           <textarea
             value={scene.directorNote || ''}
             onChange={(e) => onUpdateScene({ directorNote: e.target.value })}
             className="w-full h-16 bg-black/[0.02] border border-black/5 rounded-xl p-3 text-xs focus:outline-none focus:bg-white transition-all placeholder:text-black/10"
             placeholder="例: 表情をもっと切なく..."
           />
        </div>
      </div>

      {/* Characters Selection Column */}
      <div className="col-span-2">
        <div className="flex flex-col gap-4 items-end">
          <label className="text-[9px] font-black text-black/20 uppercase tracking-[0.2em] mb-1">In Frame</label>
          <div className="flex flex-col gap-3 w-full items-end">
            {scene.charactersInScene.map(charName => {
              const char = characters.find(c => c.name === charName);
              const selectedOutfitId = scene.characterOutfitMapping?.[charName];
              
              return (
                <div key={charName} className="flex flex-col items-end gap-1 group/char w-full">
                  <div className="flex items-center gap-2">
                    <button onClick={() => removeCharacterFromScene(charName)} className="opacity-0 group-hover/char:opacity-100 text-red-400 hover:text-red-600 transition-all p-1">
                      <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
                    </button>
                    <span className="text-[9px] font-black text-black/60 uppercase tracking-widest">{charName}</span>
                  </div>
                  {char && (
                    <select 
                      value={selectedOutfitId || char.outfits[0].id}
                      onChange={(e) => handleOutfitChange(charName, e.target.value)}
                      className="appearance-none bg-black/[0.03] border border-black/10 rounded px-2 py-1 text-[8px] font-bold text-blue-600 focus:outline-none"
                    >
                      {char.outfits.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                    </select>
                  )}
                </div>
              );
            })}
          </div>

          <div className="pt-4 mt-2 border-t border-black/5 w-full flex flex-col items-end">
            {availableCharacters.length > 0 ? (
              <select 
                onChange={(e) => { if (e.target.value) { addCharacterToScene(e.target.value); e.target.value = ""; } }}
                className="w-full bg-white border border-black/10 rounded px-2 py-1.5 text-[8px] font-bold text-black/40 hover:text-black appearance-none cursor-pointer"
              >
                <option value="">＋ 人物を画面に追加</option>
                {availableCharacters.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            ) : (
              <span className="text-[8px] text-black/10 font-bold uppercase">全キャラ配置済</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SceneItem;
