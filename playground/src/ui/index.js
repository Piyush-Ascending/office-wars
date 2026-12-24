/* PLACEHOLDER (UI agent replaces this). */
export function createUI(root, on) {
  const b = document.createElement('button'); b.textContent = 'Start'; b.style.cssText = 'position:fixed;left:20px;bottom:20px;z-index:9'; b.onclick = () => { b.remove(); on.start(); }; root.append(b);
  const input = { x: 0, y: 0, run: false }; return { input, loading() {}, ready() {}, setMode() {}, prompt() {}, dialog() {}, closeDialog() {}, toast() {}, setCharacter() {}, setPlace() {}, update() {} };
}
