
export interface Outfit {
  id: string;
  name: string;
  description: string;
}

export interface Character {
  id: string;
  name: string;
  description: string;
  visualPrompt: string; // This will now serve as the base/face description
  outfits: Outfit[];
  imageUrl?: string;
  isGenerating?: boolean;
}

export interface Scene {
  id: number;
  title: string;
  description: string;
  dialogue?: string;
  directorNote?: string;
  charactersInScene: string[];
  characterOutfitMapping?: Record<string, string>; // Maps character name to outfit ID
  visualPrompt?: string;
  imageUrl?: string;
  status: 'pending' | 'generating' | 'completed' | 'error';
}

export interface ScriptAnalysisResult {
  characters: Character[];
  scenes: Scene[];
}
