type Attrs = Record<string, string | boolean | EventListener | undefined>;
type Child = Node | string | null | undefined;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (typeof value === 'function') {
      node.addEventListener(key.replace(/^on/, ''), value);
    } else if (value === true) {
      node.setAttribute(key, '');
    } else if (key === 'value' && 'value' in node) {
      (node as HTMLInputElement).value = value;
    } else {
      node.setAttribute(key, value);
    }
  }
  for (const child of children) {
    if (child == null) continue;
    node.append(child);
  }
  return node;
}

export function setChildren(root: HTMLElement, ...children: Child[]): void {
  root.replaceChildren(...children.filter((child): child is Node | string => child != null));
}

// Skip re-rendering a panel while the user is typing inside it — the change
// came from its own inputs and replacing them would drop focus. Only text
// entry counts: a clicked button also keeps focus, but re-rendering over it
// is harmless (and skipping would swallow legitimate refreshes).
export function shouldSkipRender(root: HTMLElement): boolean {
  const active = document.activeElement;
  if (!active || !root.contains(active)) return false;
  if (active instanceof HTMLTextAreaElement) return true;
  return active instanceof HTMLInputElement && !['checkbox', 'radio', 'button'].includes(active.type);
}
