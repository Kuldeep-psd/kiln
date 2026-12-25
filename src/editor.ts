import * as monaco from 'monaco-editor'
import EditorWorker from 'monaco-editor/editor/editor.worker?worker'
import TsWorker from 'monaco-editor/language/typescript/ts.worker?worker'
import JsonWorker from 'monaco-editor/language/json/json.worker?worker'
import apiTypes from './sketch-api.d.ts?raw'

// Explicit workers so the production bundle includes them.
;(self as any).MonacoEnvironment = {
  getWorker: (_: string, label: string) =>
    label === 'typescript' || label === 'javascript' ? new TsWorker() : label === 'json' ? new JsonWorker() : new EditorWorker(),
}

const ts = monaco.typescript
const compilerOptions = {
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.NodeJs,
  allowJs: true,
  allowNonTsExtensions: true,
  strict: false,
  noImplicitAny: false,
  baseUrl: 'file:///',
  paths: { 'three/addons/*': ['node_modules/@types/three/examples/jsm/*'] },
}
ts.javascriptDefaults.setCompilerOptions(compilerOptions)
ts.typescriptDefaults.setCompilerOptions(compilerOptions)
ts.typescriptDefaults.setEagerModelSync(true)
ts.javascriptDefaults.setEagerModelSync(true)
ts.javascriptDefaults.addExtraLib(apiTypes, 'file:///sketch-api.d.ts')
ts.typescriptDefaults.addExtraLib(apiTypes, 'file:///sketch-api.d.ts')

// p5 + three typings for autocomplete, loaded lazily (a few MB of .d.ts).
import('./types').then(({ default: libs }) => {
  for (const [path, src] of Object.entries(libs)) {
    const uri = 'file://' + path
    ts.javascriptDefaults.addExtraLib(src, uri)
    ts.typescriptDefaults.addExtraLib(src, uri)
  }
})

monaco.editor.defineTheme('kiln', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'comment', foreground: '6b6f7a', fontStyle: 'italic' },
    { token: 'keyword', foreground: 'ff8a65' },
    { token: 'number', foreground: 'f6c177' },
    { token: 'string', foreground: '9ccfd8' },
  ],
  colors: {
    'editor.background': '#0e0e10',
    'editor.lineHighlightBackground': '#141417',
    'editor.lineHighlightBorder': '#00000000',
    'editorLineNumber.foreground': '#35353c',
    'editorLineNumber.activeForeground': '#a1a1a9',
    'editorGutter.background': '#0e0e10',
    'editor.selectionBackground': '#ff5c3930',
    'editorCursor.foreground': '#ff5c39',
    'editorIndentGuide.background1': '#1c1c20',
    'editorWidget.background': '#18181b',
    'editorWidget.border': '#2a2a30',
    'editorSuggestWidget.background': '#18181b',
    'editorSuggestWidget.border': '#2a2a30',
    'editorSuggestWidget.selectedBackground': '#26262b',
    'editorHoverWidget.background': '#18181b',
    'editorHoverWidget.border': '#2a2a30',
    'scrollbarSlider.background': '#ffffff12',
    'scrollbarSlider.hoverBackground': '#ffffff20',
  },
})

const lang = (name: string) =>
  /\.ts$/.test(name) ? 'typescript' : /\.m?js$/.test(name) ? 'javascript' : /\.(glsl|frag|vert|wgsl)$/.test(name) ? 'cpp'
    : /\.json$/.test(name) ? 'json' : /\.css$/.test(name) ? 'css' : /\.html?$/.test(name) ? 'html' : /\.md$/.test(name) ? 'markdown' : 'plaintext'

export const isCode = (name: string) => /\.(m?js|ts|glsl|frag|vert|wgsl|json|txt|csv|md|css|html|svg|xml|tsv)$/i.test(name)

export function createEditor(el: HTMLElement) {
  const editor = monaco.editor.create(el, {
    theme: 'kiln',
    automaticLayout: true,
    fontSize: 12.5,
    lineHeight: 20,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8, useShadows: false },
    fontFamily: '"JetBrains Mono", "SF Mono", Menlo, monospace',
    fontLigatures: true,
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    tabSize: 2,
    padding: { top: 10 },
    renderLineHighlight: 'line',
    smoothScrolling: true,
    stickyScroll: { enabled: false },
  })
  document.fonts.ready.then(() => monaco.editor.remeasureFonts()) // web font arrives after first layout
  const viewStates = new Map<string, monaco.editor.ICodeEditorViewState | null>()
  let current = ''

  const uri = (name: string) => monaco.Uri.parse('file:///' + name)
  const model = (name: string) => monaco.editor.getModel(uri(name))

  return {
    editor,
    get current() { return current },
    // Replace all models with a project's files.
    load(files: Record<string, string>, open: string) {
      monaco.editor.getModels().forEach(m => m.dispose())
      viewStates.clear()
      for (const [name, src] of Object.entries(files)) monaco.editor.createModel(src, lang(name), uri(name))
      current = ''
      this.open(open)
    },
    open(name: string) {
      if (current) viewStates.set(current, editor.saveViewState())
      current = name
      editor.setModel(model(name))
      const vs = viewStates.get(name)
      if (vs) editor.restoreViewState(vs)
      editor.focus()
    },
    add(name: string, src: string) {
      const m = model(name)
      if (m) m.setValue(src) // replacing the open file must not blank the editor
      else monaco.editor.createModel(src, lang(name), uri(name))
    },
    remove(name: string) { model(name)?.dispose() },
    rename(from: string, to: string) { const src = model(from)!.getValue(); this.remove(from); this.add(to, src); if (current === from) this.open(to) },
    // Syntax errors only (TS codes < 2000) — type errors shouldn't block live reload.
    hasSyntaxErrors: () => monaco.editor.getModelMarkers({}).some(m => m.severity === monaco.MarkerSeverity.Error && Number(m.code) < 2000),
    async toJS(name: string, src: string) {
      if (!/\.ts$/.test(name)) return src
      const getWorker = await ts.getTypeScriptWorker()
      const worker = await getWorker(uri(name))
      const out = await worker.getEmitOutput(uri(name).toString())
      return out.outputFiles.find(f => f.name.endsWith('.js'))?.text ?? src
    },
    reveal(name: string, line: number) {
      if (!model(name)) return
      this.open(name)
      editor.revealLineInCenter(line)
      editor.setPosition({ lineNumber: line, column: 1 })
    },
    onChange(fn: (name: string, src: string) => void) {
      monaco.editor.onDidCreateModel(m => m.onDidChangeContent(() => fn(m.uri.path.slice(1), m.getValue())))
    },
    command(keys: number, fn: () => void) { editor.addCommand(keys, fn) },
    KeyMod: monaco.KeyMod,
    KeyCode: monaco.KeyCode,
  }
}

export type Editor = ReturnType<typeof createEditor>
