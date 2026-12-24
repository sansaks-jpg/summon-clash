// Ukuran panggung logis: potret selebar 450 dengan tinggi mengikuti layar HP, lanskap setinggi 720 untuk PC.
import { createContext, useContext } from "react";

export interface Stage { w: number; h: number; wide: boolean; zoom: number }

export function measureStage(): Stage {
  const vw = window.innerWidth || 450;
  const vh = window.innerHeight || 800;
  const aspect = vw / vh;
  const wide = aspect > 1.15;
  const h = wide ? 720 : Math.round(Math.max(760, Math.min(1000, (450 * vh) / vw)));
  const w = wide ? Math.round(Math.max(1060, Math.min(1600, h * aspect))) : 450;
  return { w, h, wide, zoom: Math.min(vw / w, vh / h) };
}

export const StageContext = createContext<Stage>({ w: 450, h: 800, wide: false, zoom: 1 });
export const useStage = () => useContext(StageContext);
