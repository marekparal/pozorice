(() => {
  const fits = {"p1826": [0.53065621, 0.04308408, -0.0520124, 0.43694066, 1370.7954317, 1218.41794192], "p1873": [0.47604347, 0.07763539, -0.07957115, 0.48004656, 1401.29690614, 1070.24200707], "p1896": [0.43088632, 0.05978249, -0.12993545, 0.43622855, 1462.90271592, 1133.27673435], "j1826": [0.39288849, 0.04348298, -0.03721165, 0.38138956, 1874.09563302, 599.23053728], "j1873": [0.43251159, 0.04899637, -0.0460005, 0.44072392, 1871.15247011, 583.39671676]};
  const select = document.getElementById('sketch-layer');
  const opacity = document.getElementById('sketch-opacity');
  const status = document.getElementById('sketch-status');
  let image = null;
  let revision = 0;
  select.onchange = async () => {
    const request = ++revision;
    const key = select.value;
    image = null;
    status.textContent = '';
    opacity.disabled = !key;
    draw();
    if (!key) return;
    const next = new Image();
    next.src = 'maps/overlay-' + key + '.webp';
    try {
      await next.decode();
      if (request !== revision) return;
      image = next;
      const [a,b,c,e,x,y] = fits[key];
      const centerX = x + (a * image.width + c * image.height) / 2;
      const centerY = y + (b * image.width + e * image.height) / 2;
      zoom = 4;
      const d = dimensions();
      panX = d.iw * (.5 - centerX / 3300);
      panY = d.ih * (.5 - centerY / 2550);
      draw();
    } catch {
      if (request === revision) status.textContent = 'Skicu se nepodaĹ™ilo naÄŤĂ­st.';
    }
  };
  opacity.oninput = () => {
    document.getElementById('sketch-percent').textContent = opacity.value + ' %';
    draw();
  };
  window.paintArchiveSketch = (ctx,d) => {
    if (!image) return;
    const [a,b,c,e,x,y] = fits[select.value];
    ctx.save();
    ctx.translate(d.x,d.y);
    ctx.scale(d.iw / 3300,d.ih / 2550);
    ctx.transform(a,b,c,e,x,y);
    ctx.globalAlpha = Number(opacity.value) / 100;
    ctx.drawImage(image,0,0);
    ctx.restore();
  };
})();
