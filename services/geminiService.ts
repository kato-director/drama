
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { Character, Scene, Outfit } from "../types";

/**
 * AIが返したMarkdown形式のJSONブロックをパース可能な文字列に掃除する
 */
const cleanJsonString = (jsonStr: string): string => {
  if (!jsonStr) return "";
  let cleaned = jsonStr.trim();
  if (cleaned.startsWith("```")) {
    const lines = cleaned.split("\n");
    if (lines[0].includes("json")) lines.shift();
    else lines.shift();
    if (lines[lines.length - 1].startsWith("```")) lines.pop();
    cleaned = lines.join("\n").trim();
  }

  const jsonStart = cleaned.indexOf('{');
  const jsonEnd = cleaned.lastIndexOf('}');
  if (jsonStart !== -1 && jsonEnd !== -1) {
    return cleaned.slice(jsonStart, jsonEnd + 1);
  }
  return cleaned;
};

const handleApiError = (error: any, context: string): never => {
  console.error(`[Error Context: ${context}]`, error);
  const msg = error.message || String(error);
  
  let errorCode = "GENERIC_API_ERROR";
  if (msg.includes("429") || msg.includes("quota")) {
    errorCode = "API_QUOTA_EXCEEDED";
  } else if (msg.includes("401") || msg.includes("403")) {
    errorCode = "API_KEY_INVALID";
  } else if (msg.includes("safety") || msg.includes("blocked") || msg.includes("EMPTY")) {
    errorCode = "CONTENT_BLOCKED_BY_SAFETY";
  }
  
  const err = new Error(errorCode);
  (err as any).details = `${context}: ${msg}`;
  throw err;
};

/**
 * 日本語台本用・安全分割ロジック
 */
const splitScriptIntoChunks = (text: string, maxLength: number = 3000): string[] => {
  if (!text || text.trim().length === 0) return [];
  
  const chunks: string[] = [];
  let remainingText = text;

  while (remainingText.length > 0) {
    if (remainingText.length <= maxLength) {
      chunks.push(remainingText.trim());
      break;
    }

    const targetArea = remainingText.slice(0, maxLength);
    let splitIndex = -1;
    const markers = ["\n---\n", "\n【", "。\n", "」\n", "\n\n"];
    
    for (const marker of markers) {
      const pos = targetArea.lastIndexOf(marker);
      if (pos !== -1 && pos > maxLength * 0.4) {
        splitIndex = pos + marker.length;
        break;
      }
    }

    if (splitIndex === -1) {
      const lastNewline = targetArea.lastIndexOf("\n");
      splitIndex = (lastNewline !== -1 && lastNewline > maxLength * 0.2) ? lastNewline + 1 : maxLength;
    }

    const chunk = remainingText.slice(0, splitIndex).trim();
    if (chunk.length > 0) {
      chunks.push(chunk);
    }
    remainingText = remainingText.slice(splitIndex);

    if (splitIndex <= 0) break;
  }
  return chunks;
};

export const extractCharacters = async (
  script: string, 
  existingCharacters: Character[]
): Promise<Character[]> => {
  try {
    if (!script || script.trim().length === 0) throw new Error("台本が入力されていません。");
    
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const charNames = existingCharacters.map(c => c.name).join(", ");
    
    const charResponse = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `マンガ制作のためのキャラクター設定抽出です。
      既存キャラ [${charNames}] 以外に新しく登場する人物のみを抽出してください。
      
      台本内容:
      ${script.slice(0, 8000)}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            newCharacters: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  description: { type: Type.STRING },
                  visualPrompt: { type: Type.STRING },
                  initialOutfits: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        description: { type: Type.STRING }
                      },
                      required: ["name", "description"]
                    }
                  }
                },
                required: ["name", "description", "visualPrompt", "initialOutfits"]
              }
            }
          },
          required: ["newCharacters"]
        }
      }
    });

    const responseText = charResponse.text;
    if (!responseText) throw new Error("AIからの応答がありません。");
    
    const charResult = JSON.parse(cleanJsonString(responseText));
    let allCharacters = [...existingCharacters];
    
    if (charResult.newCharacters && charResult.newCharacters.length > 0) {
      const nextChars = charResult.newCharacters.map((c: any, idx: number) => ({
        ...c,
        id: `char-new-${Date.now()}-${idx}`,
        outfits: c.initialOutfits.map((o: any, oIdx: number) => ({
          ...o,
          id: `outfit-${Date.now()}-${oIdx}`
        }))
      }));
      allCharacters = [...allCharacters, ...nextChars];
    }
    return allCharacters;
  } catch (e) {
    return handleApiError(e, "キャラクター解析段階");
  }
};

export const extractScenes = async (
  script: string,
  characters: Character[],
  onProgress?: (current: number, total: number) => void
): Promise<Scene[]> => {
  const chunks = splitScriptIntoChunks(script, 3000);
  if (chunks.length === 0) throw new Error("台本を解析可能な単位に分割できませんでした。");

  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  let allScenes: Scene[] = [];
  
  const charContext = characters.map(c => ({
    name: c.name,
    traits: c.description
  }));

  for (let i = 0; i < chunks.length; i++) {
    if (onProgress) onProgress(i + 1, chunks.length);
    
    try {
      const sceneResponse = await ai.models.generateContent({
        model: "gemini-3.1-pro-preview",
        contents: `あなたは台本を極めて忠実にマンガのコマへと変換する構成作家です。
        提供された台本の「全てのセリフ」と「全ての主要なアクション」を、一つも漏らさずにコマに割り当ててください。

        【絶対遵守ルール】
        1. 内容の省略禁止: 台本にあるセリフやト書きを勝手に「テンポのため」と称して削ったり、スキップしたりすることを厳禁します。
        2. 全セリフの反映: 台本に書かれている全てのセリフを、必ず適切なコマの "dialogue" フィールドに記述してください。
        3. 順序の維持: 台本の時系列に沿って、一歩ずつ丁寧にコマを構成してください。
        4. 演出の正確性: 各コマの "description" には、その瞬間に何が起きているか、誰がどのような表情をしているかを具体的に記述してください。
        
        キャラクター情報: 
        ${JSON.stringify(charContext)}

        台本:
        ${chunks[i]}`,
        config: {
          thinkingConfig: { thinkingBudget: 4000 },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING, description: "台本の内容を詳細に再現した視覚描写（アングル、表情、動作、背景）" },
                    dialogue: { type: Type.STRING, description: "台本から抽出したセリフ。一字一句変えないこと。" },
                    charactersInScene: { type: Type.ARRAY, items: { type: Type.STRING } },
                    characterOutfitMapping: { 
                      type: Type.ARRAY, 
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          characterName: { type: Type.STRING },
                          outfitId: { type: Type.STRING }
                        },
                        required: ["characterName", "outfitId"]
                      }
                    }
                  },
                  required: ["title", "description", "charactersInScene", "characterOutfitMapping"]
                }
              }
            },
            required: ["scenes"]
          }
        }
      });

      const responseText = sceneResponse.text;
      const chunkResult = JSON.parse(cleanJsonString(responseText));
      
      if (chunkResult.scenes && Array.isArray(chunkResult.scenes)) {
        const processedScenes = chunkResult.scenes.map((s: any, idx: number) => {
          const mapping: Record<string, string> = {};
          if (Array.isArray(s.characterOutfitMapping)) {
            s.characterOutfitMapping.forEach((item: any) => {
              mapping[item.characterName] = item.outfitId;
            });
          }
          return {
            ...s,
            id: allScenes.length + idx + 1,
            characterOutfitMapping: mapping,
            status: 'pending',
            dialogue: s.dialogue || "",
            directorNote: ''
          };
        });
        allScenes = [...allScenes, ...processedScenes];
      }
    } catch (e) {
      return handleApiError(e, `コマ解析段階（セクション ${i+1}/${chunks.length}）`);
    }
  }
  return allScenes;
};

export const refineCharacterPrompt = async (currentPrompt: string, refinementRequest: string): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `Update character prompt. Current: ${currentPrompt}. Request: ${refinementRequest}. Output ONLY updated description in English.`,
    });
    return response.text?.trim() || currentPrompt;
  } catch (e) {
    return handleApiError(e, "キャラクター調整");
  }
};

export const refineArtStyleDescription = async (currentStyle: string, refinementRequest: string): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const response = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `Refine art style. Current: ${currentStyle}. Request: ${refinementRequest}. Output ONLY updated English style prompt.`,
    });
    return response.text?.trim() || currentStyle;
  } catch (e) {
    return handleApiError(e, "画風調整");
  }
};

export const inferArtStyle = async (base64Images: string[]): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const parts: any[] = base64Images.map(img => ({
      inlineData: { data: img.split(',')[1], mimeType: img.split(';')[0].split(':')[1] }
    }));
    parts.push({ text: "Analyze the art style of these manga images and describe it in English for image generation prompts." });
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-pro-preview',
      contents: { parts }
    });
    return response.text || "";
  } catch (e) {
    return handleApiError(e, "画風解析");
  }
};

export const generateImage = async (
  prompt: string, 
  aspectRatio: "1:1" | "16:9" | "9:16" = "1:1",
  references?: string[]
): Promise<string | null> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const parts: any[] = [];
    if (references && references.length > 0) {
      references.slice(0, 5).forEach(ref => {
        const [meta, data] = ref.split(',');
        const mime = meta.split(':')[1].split(';')[0];
        parts.push({ inlineData: { data, mimeType: mime } });
      });
    }
    parts.push({ text: prompt });

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image-preview',
      contents: { parts },
      config: { imageConfig: { aspectRatio, imageSize: "1K" } }
    });

    const candidate = response.candidates?.[0];
    if (candidate) {
      for (const part of candidate.content.parts) {
        if (part.inlineData) return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    return null;
  } catch (e) {
    return handleApiError(e, "画像生成");
  }
};

export const createScenePrompt = async (
  scene: Scene, 
  characters: Character[], 
  artStyle: string
): Promise<string> => {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    const charDetails = characters
      .filter(c => scene.charactersInScene.includes(c.name))
      .map(c => {
        const outfitId = scene.characterOutfitMapping?.[c.name];
        const outfit = c.outfits.find(o => o.id === outfitId) || c.outfits[0];
        return `${c.name}: (face/hair traits: ${c.visualPrompt}), wearing ${outfit?.description}`;
      }).join("\n");

    const promptResponse = await ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `あなたは映画監督兼マンガ家です。以下の設定から、最高にドラマチックな画像生成プロンプトを作成してください。

      【シーン要約】: ${scene.description}
      【演出家ノート】: ${scene.directorNote || "特になし"}
      【画風設定】: ${artStyle}
      【登場人物】: 
      ${charDetails}

      【プロンプト構築ガイドライン】:
      1. Cinematic Composition: 被写界深度(Depth of field)、焦点(Focal length)、三分割法(Rule of thirds)などを用いて構図を定義。
      2. Lighting: 逆光(Rim lighting)、ボリューメトリックライト、柔らかい夕日など、感情に合わせた照明。
      3. Focus: 全員を均等に描かず、現在のシーンで最も重要な感情や動作にフォーカスすること。
      4. Texture: マンガ的でありながら、肌の質感や衣服のディテールを高品質に。
      5. Output: 英語のプロンプト文字列のみを出力。`,
    });
    return promptResponse.text?.trim() || scene.description;
  } catch (e) {
    return handleApiError(e, "シーンプロンプト作成");
  }
};
