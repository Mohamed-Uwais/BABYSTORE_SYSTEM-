// Prints an HTML document through the browser dialog. Only window.print() is used; nothing drives a cash drawer.
export function printDocument(html, { widthMm, heightMm, check }) {
  const frame = document.createElement('iframe');
  frame.title = 'Print job';
  frame.style.cssText = `position:fixed;left:-10000px;top:0;border:0;width:${widthMm}mm;height:10mm`;
  document.body.append(frame);
  const win = frame.contentWindow;
  win.document.open();
  win.document.write(html);
  win.document.close();
  return Promise.all(Array.from(win.document.images, img => img.decode().catch(() => {}))).then(() => {
    const problem = check?.(win.document);
    if (problem) { frame.remove(); throw Error(problem); }
    // Continuous roll: size the page to the rendered content.
    const height = heightMm ?? Math.ceil(win.document.body.scrollHeight * 25.4 / 96) + 1;
    if (!heightMm) {
      const style = win.document.createElement('style');
      style.textContent = `@page{size:${widthMm}mm ${height}mm;margin:0}`;
      win.document.head.append(style);
    }
    win.addEventListener('afterprint', () => frame.remove(), { once: true });
    win.focus();
    win.print();
  });
}
