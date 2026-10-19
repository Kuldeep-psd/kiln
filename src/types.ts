// Type definitions fed to Monaco for autocomplete. Keys are /node_modules/... paths.
export default import.meta.glob(
  ['/node_modules/@types/p5/**/*.d.ts', '/node_modules/@types/three/**/*.d.ts', '/node_modules/@types/webxr/*.d.ts'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>
