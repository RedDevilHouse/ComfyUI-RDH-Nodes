// Keep branding in the rendering layer, not the serialized node or category name.
export const RDH_NAMES = Object.freeze({
  RDHPrompt:'RDH Prompt',
  RDHResolutionCalculator:'RDH Resolution Calculator',
  RDHPerformanceMonitor:'RDH Performance Monitor',
});
export function normalizeDefaultTitle(title, kind, version) {
  const base=Object.hasOwn(RDH_NAMES,kind)?RDH_NAMES[kind]:null, raw=String(title??'');
  if(!base)return raw;
  const old=raw.replace(/^🔴\s*/u,'');
  if(!old||old===base||(old.startsWith(base+' · ')&&/^v\d+\.\d+\.\d+$/.test(old.slice(base.length+3))))return base+' · v'+version;
  return raw; // Preserve author-defined titles, including intentional emoji.
}
export function isRDHLabel(value) {
  const text=String(value??'').trim().replace(/\s*[>›▸]\s*$/u,'');
  return text==='Red Devil House'||Object.values(RDH_NAMES).some(base=>
    text===base||(text.startsWith(base+' · ')&&/^v\d+\.\d+\.\d+$/.test(text.slice(base.length+3))));
}
// Scoped host UI surfaces. Do not scan or change arbitrary prompt text, groups or titles.
const labelSelectors=[
  '.litemenu-entry', '.p-contextmenu .p-menuitem-text', '.p-contextmenu-item-label',
  '[role="treeitem"] span.truncate', '.option-container span.truncate',
  '.option-container .option-display-name > div > span', '.option-container .option-category',
  '[data-testid="node-preview-card"] h3', '[data-testid="node-preview-card"] p.truncate',
  '[data-testid="properties-panel"] span.truncate',
  // ErrorNodeCard (frontend 1.59.15): title only, not the error message.
  '[data-testid="properties-panel"] .flex.min-h-8.flex-wrap.items-center.gap-2 > span > button.truncate',
  '[data-testid="properties-panel"] .flex.min-h-8.flex-wrap.items-center.gap-2 > span > span.truncate',
  '[data-testid="properties-panel"] button[aria-controls] > span.truncate.text-sm',
  '[data-testid="node-library-bookmark-tree"] .node-label .editable-text',
  '[data-testid^="node-library-"] .node-label .editable-text',
  '[data-testid="properties-panel"] > section h3 .editable-text',
].join(',');
export function syncHostBranding(root, selectedNode=null) {
  const selector=labelSelectors+', [data-rdh-host-mark]';
  const labels=[...(root.matches?.(selector)?[root]:[]),...root.querySelectorAll(selector)];
  for(const label of labels){
    if(!label.matches(labelSelectors)){label.removeAttribute('data-rdh-host-mark');continue;}
    const text=label.textContent.trim();
    const inspector=label.matches('[data-testid="properties-panel"] > section h3 .editable-text');
    const editing=Boolean(label.querySelector('input, textarea, [contenteditable="true"]'));
    const kind=selectedNode?.comfyClass??selectedNode?.type;
    const matchesSelection=Boolean(inspector&&Object.hasOwn(RDH_NAMES,kind)&&text===String(selectedNode.title??'').trim());
    // Avoid branding a group/non-RDH selection whose editable title happens to match.
    const exact=inspector&&selectedNode ? Boolean(Object.hasOwn(RDH_NAMES,kind)&&isRDHLabel(text)) : isRDHLabel(text);
    const mark=!editing&&(exact||matchesSelection)&&!Array.from(label.querySelectorAll(labelSelectors)).some(other=>isRDHLabel(other.textContent));
    label.toggleAttribute('data-rdh-host-mark',mark);
  }
}
