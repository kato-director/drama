
import React from 'react';
import { Scene, Character } from '../types';

interface EditorDocumentProps {
  scenes: Scene[];
  characters: Character[];
  onClose: () => void;
}

const EditorDocument: React.FC<EditorDocumentProps> = ({ scenes, characters, onClose }) => {
  const handlePrint = () => {
    window.print();
  };

  const downloadProjectJSON = () => {
    const projectData = {
      version: "1.1",
      timestamp: new Date().toISOString(),
      characters,
      scenes
    };
    const blob = new Blob([JSON.stringify(projectData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Manga_Project_Data_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /** セリフ文字列を「」区切りで改行する（名前「セリフ」名前「セリフ」→ 1行1セリフ） */
  const formatDialogueWithNewlines = (dialogue: string): string => {
    if (!dialogue?.trim()) return '';
    return dialogue
      .replace(/」\s+/g, '」\n')
      .trim();
  };

  const downloadPanelsDialogueJSON = () => {
    const escapeForJsonString = (s: string) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
    const parts: string[] = ['[\n'];
    scenes.forEach((scene, i) => {
      const dialogue = formatDialogueWithNewlines(scene.dialogue ?? '');
      const escaped = escapeForJsonString(dialogue);
      const dialogueLines = escaped.split('\n');
      parts.push('  {\n');
      parts.push(`    "panel": ${scene.id},\n`);
      parts.push('    "dialogue": "');
      parts.push(dialogueLines.join('\n'));
      parts.push('"\n  }');
      parts.push(i < scenes.length - 1 ? ',\n' : '\n');
    });
    parts.push(']');
    const blob = new Blob([parts.join('')], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Panels_Dialogue_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[60] bg-white flex flex-col animate-in slide-in-from-bottom-8 duration-500 overflow-hidden">
      {/* Tool Bar */}
      <header className="h-20 glass border-b border-black/10 px-12 flex items-center justify-between shrink-0 print:hidden">
        <div className="flex items-center gap-6">
          <button 
            onClick={onClose}
            className="p-2 hover:bg-black/5 rounded-full transition-all"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
          <h2 className="text-sm font-black uppercase tracking-widest text-black/80">Editor Verification / 編集用指示書</h2>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={downloadPanelsDialogueJSON}
            className="bg-white border border-black/10 text-black px-6 py-2.5 rounded-full text-[9px] font-black uppercase tracking-widest shadow-sm hover:bg-gray-50 transition-all flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
            パネル・セリフJSON
          </button>
          <button 
            onClick={downloadProjectJSON}
            className="bg-white border border-black/10 text-black px-6 py-2.5 rounded-full text-[9px] font-black uppercase tracking-widest shadow-sm hover:bg-gray-50 transition-all flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            プロジェクト保存
          </button>

          <button 
            onClick={handlePrint}
            className="bg-black text-white px-8 py-2.5 rounded-full text-[9px] font-black uppercase tracking-widest shadow-xl hover:bg-gray-800 transition-all flex items-center gap-2"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect width="12" height="8" x="6" y="14"/></svg>
            印刷 / PDF
          </button>
        </div>
      </header>

      {/* Document Area */}
      <div className="flex-1 overflow-y-auto bg-gray-100 p-12 print:p-0 print:bg-white">
        <div className="max-w-5xl mx-auto bg-white shadow-2xl rounded-[2rem] overflow-hidden print:shadow-none print:rounded-none">
          {/* Header Information */}
          <div className="p-12 border-b-4 border-black bg-black text-white">
            <h1 className="text-5xl font-black italic tracking-tighter mb-4 uppercase">Editor's Cue Sheet</h1>
            <div className="flex justify-between items-end opacity-60">
              <div className="text-[10px] font-bold uppercase tracking-[0.3em]">
                Project: MangaFlow AI Generated Production<br/>
                Date: {new Date().toLocaleDateString()}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.3em]">
                Total Panels: {scenes.length}
              </div>
            </div>
          </div>

          {/* List of Scenes */}
          <div className="divide-y-2 divide-black/5">
            {scenes.map((scene) => (
              <div key={scene.id} className="p-12 grid grid-cols-12 gap-10 items-start hover:bg-gray-50/50 transition-colors break-inside-avoid">
                {/* Visual Label */}
                <div className="col-span-2">
                   <div className="text-4xl font-black italic tracking-tighter text-black/10 mb-2">#{scene.id.toString().padStart(3, '0')}</div>
                   <div className="text-[10px] font-black uppercase tracking-widest text-black/40">Scene Panel</div>
                </div>

                {/* Content */}
                <div className="col-span-6 space-y-6">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-[0.2em] text-black/30 mb-2">Script Context</h3>
                    <p className="text-sm font-medium text-black/80 leading-relaxed italic">{scene.description}</p>
                  </div>

                  {scene.dialogue && (
                    <div className="bg-black text-white p-6 rounded-2xl shadow-lg border-l-8 border-blue-500">
                      <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-white/50 mb-3 underline">Dialogue / セリフ</h3>
                      <p className="text-xl font-bold leading-tight">「{scene.dialogue}」</p>
                    </div>
                  )}

                  {scene.directorNote && (
                    <div className="bg-gray-100 p-4 rounded-xl border-2 border-dashed border-black/10">
                      <h3 className="text-[9px] font-black uppercase tracking-widest text-black/40 mb-1">Director's Note</h3>
                      <p className="text-xs text-black/60 italic">{scene.directorNote}</p>
                    </div>
                  )}
                </div>

                {/* Image Reference */}
                <div className="col-span-4">
                  <div className="aspect-[16/9] bg-gray-100 rounded-2xl border-4 border-black overflow-hidden shadow-xl transform rotate-1">
                    {scene.imageUrl ? (
                      <img src={scene.imageUrl} alt={scene.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-black/20 uppercase tracking-widest">
                        Image Not Rendered
                      </div>
                    )}
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5 justify-end">
                    {scene.charactersInScene.map(cName => {
                      const char = characters.find(c => c.name === cName);
                      const outfitId = scene.characterOutfitMapping?.[cName];
                      const outfit = char?.outfits.find(o => o.id === outfitId) || char?.outfits[0];
                      return (
                        <span key={cName} className="text-[8px] font-black border border-black/10 px-2 py-0.5 rounded uppercase tracking-tighter bg-white shadow-sm">
                          {cName} <span className="text-blue-500">[{outfit?.name}]</span>
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="p-12 bg-gray-50 border-t-2 border-black flex justify-between items-center text-[10px] font-black uppercase tracking-[0.2em] text-black/30">
            <div>End of Script Verification Document</div>
            <div>MangaFlow AI - Professional Suite</div>
          </div>
        </div>
      </div>
      
      <style>{`
        @media print {
          body { background: white !important; }
          .shrink-0 { display: none !important; }
          .p-12 { padding: 2rem !important; }
          .break-inside-avoid { break-inside: avoid; }
        }
      `}</style>
    </div>
  );
};

export default EditorDocument;
