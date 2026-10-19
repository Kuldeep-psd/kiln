import {
  Play, Pause, SkipBack, CodeXml, Dices, Download, Plus, X, Star, Copy, FileCode, FileText, Image, Film, Music,
  Type, Box, Sun, Database, File, Sparkles, Library, Diamond, Terminal, Zap, Upload, Layers, SlidersHorizontal, Folder,
  PanelLeft, PanelBottom, PanelRight, Fullscreen, ChevronRight, ArrowLeftRight,
} from 'lucide-static'

const ICONS = {
  play: Play, pause: Pause, start: SkipBack, code: CodeXml, dice: Dices, download: Download, plus: Plus, x: X,
  star: Star, copy: Copy, js: FileCode, text: FileText, image: Image, video: Film, audio: Music, font: Type,
  model: Box, hdr: Sun, data: Database, other: File, examples: Sparkles, library: Library, key: Diamond,
  console: Terminal, live: Zap, upload: Upload, timeline: Layers, params: SlidersHorizontal, project: Folder,
  sidebar: PanelLeft, bottom: PanelBottom, inspector: PanelRight, focus: Fullscreen, chevron: ChevronRight, swap: ArrowLeftRight,
}
export type IconName = keyof typeof ICONS

export function icon(name: IconName) {
  const s = document.createElement('span')
  s.className = 'i'
  s.innerHTML = ICONS[name] ?? ICONS.other
  return s
}

// <i data-icon="play"></i> placeholders in index.html
export const hydrateIcons = (root: ParentNode = document) =>
  root.querySelectorAll<HTMLElement>('[data-icon]').forEach(el => { el.classList.add('i'); el.innerHTML = ICONS[el.dataset.icon as IconName] })
