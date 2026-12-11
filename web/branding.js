// Keep branding in the rendering layer, not the serialized node or category name.
export const RDH_NAMES = Object.freeze({
  RDHPrompt:'RDH Prompt',
  RDHResolutionCalculator:'RDH Resolution Calculator',
  RDHPerformanceMonitor:'RDH Performance Monitor',
});
export function normalizeDefaultTitle(title, kind, version) {
  const base=RDH_NAMES[kind], raw=String(title??'');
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
  '[data-testid="properties-panel"] > section h3 .editable-text',
].join(',');
export function syncHostBranding(root, selectedNode=null) {
  const labels=[...(root.matches?.(labelSelectors)?[root]:[]),...root.querySelectorAll(labelSelectors)];
  for(const label of labels){
    const text=label.textContent.trim();
    const inspector=label.matches('[data-testid="properties-panel"] > section h3 .editable-text');
    const editing=Boolean(label.querySelector('input, textarea, [contenteditable="true"]'));
    const kind=selectedNode?.comfyClass??selectedNode?.type;
    const matchesSelection=Boolean(inspector&&RDH_NAMES[kind]&&text===String(selectedNode.title??'').trim());
    // Avoid branding a group/non-RDH selection whose editable title happens to match.
    const exact=inspector&&selectedNode ? Boolean(RDH_NAMES[kind]&&isRDHLabel(text)) : isRDHLabel(text);
    const mark=!editing&&(exact||matchesSelection)&&!labels.some(other=>other!==label&&label.contains(other)&&isRDHLabel(other.textContent));
    label.toggleAttribute('data-rdh-host-mark',mark);
  }
}
