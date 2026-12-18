import { useEffect, useRef } from 'react';

export const BILL_NUMBER = /^ORD-\d{4}-\d{6}$/i;
const SCANNER_GAP_MS = 80;

export const findScannedBill = (query, orders) => {
  const number = String(query).trim().toUpperCase();
  return BILL_NUMBER.test(number) ? orders.find(o => o.order_number.toUpperCase() === number) : undefined;
};

// Swallows a scanned bill number so it cannot reach the cart or stay in a focused field.
export function createBillScanReader(onScan, now = () => performance.now()) {
  let buffer = '', last = 0, target = null, before = '';
  function restore() {
    if (!target || target.value === before) return;
    // The prototype setter bypasses React's value tracking so onChange sees the restore.
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(target), 'value').set.call(target, before);
    target.dispatchEvent(new Event('input', { bubbles: true }));
  }
  return function read(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'Enter') {
      if (BILL_NUMBER.test(buffer) && now() - last < SCANNER_GAP_MS * 3) {
        e.preventDefault(); e.stopImmediatePropagation(); restore(); onScan(buffer.toUpperCase());
      }
      buffer = '';
      return;
    }
    if (e.key.length !== 1) return;
    const time = now();
    if (time - last > SCANNER_GAP_MS) {
      buffer = '';
      target = ['INPUT', 'TEXTAREA'].includes(e.target?.tagName) ? e.target : null;
      before = target ? target.value : '';
    }
    buffer += e.key;
    last = time;
    // A letter typed over a selected number clears the field, which would drop a cart line.
    const letterInNumberBox = e.target?.type === 'number' && /[a-z]/i.test(e.key);
    // From the dash onward nothing is typed, so digits never reach a quantity or price box.
    if (letterInNumberBox || /^ORD-/i.test(buffer)) e.preventDefault();
  };
}

export function useBillScanGuard(active, onScan) {
  const callback = useRef(onScan);
  callback.current = onScan;
  useEffect(() => {
    if (!active) return undefined;
    const read = createBillScanReader(number => callback.current(number));
    window.addEventListener('keydown', read, true);
    return () => window.removeEventListener('keydown', read, true);
  }, [active]);
}
