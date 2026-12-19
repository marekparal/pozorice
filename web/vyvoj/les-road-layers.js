'use strict';

const ForestRoadLayers = (() => {
  const layers = {
    mapped:   { label: 'Dnešní cesty ČÚZK', km: '47,2', mark: '━', color: '#006771' },
    historic: { label: 'Historicky doložené cesty', km: '9,0', mark: '┅', color: '#74329b' },
    clear:    { label: 'Zřetelné terénní stopy', km: '4,4', mark: '━', color: '#b23600' },
    possible: { label: 'Možné terénní stopy', km: '1,9', mark: '┄', color: '#955000' }
  };
  function checkboxes(group, initial, onChange) {
    const inputs = new Map();
    for (const [key,layer] of Object.entries(layers)) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = key;
      input.checked = initial.includes(key);
      label.append(input, ' '+layer.label+' · '+layer.km+' km');
      group.append(label);
      inputs.set(key,input);
    }
    function selected() {
      return [...inputs].filter(([,input])=>input.checked).map(([key])=>key);
    }
    group.addEventListener('change',()=>onChange(selected()));
    return {selected, set(keys) {
      for (const [key,input] of inputs) input.checked = keys.includes(key);
    }};
  }
  function legend(node,keys) {
    node.replaceChildren();
    for (const key of keys) {
      const layer = layers[key];
      const item = document.createElement('b');
      item.style.color = layer.color;
      item.style.display = 'inline-block';
      item.style.marginRight = '.6em';
      item.textContent = layer.mark+' '+layer.label+' · '+layer.km+' km';
      node.append(item);
    }
  }
  return {layers, checkboxes, legend};
})();