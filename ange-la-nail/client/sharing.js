// Create a portrait Story for the chosen design using the current studio branding.
// Generating the graphic is local. The owner chooses if and where to share it.
function drawCover(ctx, image, x, y, width, height, position = 50) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const sw = width / scale,
    sh = height / scale;
  ctx.drawImage(
    image,
    ((image.naturalWidth - sw) * position) / 100,
    (image.naturalHeight - sh) * 0.5,
    sw,
    sh,
    x,
    y,
    width,
    height,
  );
}
function storyType(
  ctx,
  copy,
  {
    x,
    y,
    max = 906,
    size,
    weight = 500,
    style = 'normal',
    family = 'Studio Serif',
    color = '#fff6e9',
    spacing = 0,
    align = 'left',
  },
) {
  ctx.save();
  const choose = (n) => (ctx.font = style + ' ' + weight + ' ' + n + 'px "' + family + '"');
  ctx.letterSpacing = spacing + 'px';
  choose(size);
  while (ctx.measureText(copy).width > max && size > 25) choose(--size);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(copy, x, y, max);
  ctx.restore();
}
function storyMark(ctx, x, y, size) {
  ctx.save();
  ctx.strokeStyle = '#f6cec7';
  ctx.lineWidth = 2.7;
  for (let n = 0; n < 4; n++) {
    ctx.beginPath();
    ctx.ellipse(x, y, size * 0.35, size, (n * Math.PI) / 4, 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}
async function paintStory(canvas, look) {
  const s = site.studio;
  const photo = new Image();
  photo.src = photoSrc(look.image);
  await Promise.all([
    photo.decode(),
    document.fonts.load('500 80px "Studio Serif"'),
    document.fonts.load('italic 500 84px "Studio Serif"'),
    document.fonts.load('500 26px "Studio Sans"'),
  ]);
  if (!canvas.isConnected) return;
  const ctx = canvas.getContext('2d');
  const wine = '#420e1a',
    paper = '#fff8ef',
    blush = '#f5c9bf';
  ctx.fillStyle = wine;
  ctx.fillRect(0, 0, 1080, 1920);
  drawCover(ctx, photo, 0, 0, 1080, 1270, look.position);
  const top = ctx.createLinearGradient(0, 0, 0, 440);
  top.addColorStop(0, 'rgba(35,5,12,.8)');
  top.addColorStop(0.48, 'rgba(35,5,12,.49)');
  top.addColorStop(1, 'rgba(35,5,12,0)');
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, 1080, 440);
  const fade = ctx.createLinearGradient(0, 1030, 0, 1270);
  fade.addColorStop(0, 'rgba(66,14,26,0)');
  fade.addColorStop(1, wine);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 1030, 1080, 241);
  storyType(ctx, s.name, { x: 76, y: 233, size: 89, weight: 550, spacing: -3.2, max: 778 });
  storyMark(ctx, 962, 203, 46);
  const category = look.studioCover
    ? 'Certified nail technician'
    : serviceFor(look.service)?.category || 'Nail studio';
  const caption = [category, look.style, look.shape].filter(Boolean).join('  /  ').toUpperCase();
  storyType(ctx, caption, { x: 78, y: 1323, size: 26, spacing: 4.5, family: 'Studio Sans', color: blush });
  storyType(ctx, look.name, {
    x: 68,
    y: 1466,
    size: 136,
    style: 'italic',
    spacing: -4,
    color: paper,
    max: 937,
  });
  ctx.strokeStyle = '#f2b5ac80';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(78, 1530);
  ctx.lineTo(1002, 1530);
  ctx.stroke();
  const web = siteBase().startsWith('https://') ? new URL(siteBase()).host : '';
  const contact =
    web ||
    (s.phone
      ? 'WhatsApp ' + s.phone
      : s.instagram
        ? '@' + new URL(s.instagram).pathname.split('/').filter(Boolean)[0]
        : '');
  storyType(ctx, 'Book your appointment', {
    x: 78,
    y: 1610,
    size: 42,
    family: 'Studio Sans',
    spacing: -1.2,
    color: paper,
  });
  const visits = [s.studio ? 'In studio' : '', s.home ? 'At home' : ''].filter(Boolean).join('  ·  ');
  storyType(ctx, contact || visits, {
    x: 78,
    y: 1673,
    size: 32,
    family: 'Studio Sans',
    weight: 400,
    color: blush,
  });
  ctx.strokeStyle = paper;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(952, 1618);
  ctx.lineTo(999, 1571);
  ctx.moveTo(954, 1571);
  ctx.lineTo(999, 1571);
  ctx.lineTo(999, 1616);
  ctx.stroke();
  if (look.sample)
    storyType(ctx, look.studioCover ? 'AI-GENERATED IMAGE' : 'AI-GENERATED DESIGN INSPIRATION', {
      x: 78,
      y: 1766,
      size: 21,
      spacing: 3,
      family: 'Studio Sans',
      color: blush,
    });
}
function shareStudio(id) {
  const url = lookURL(id);
  const title = (id ? lookFor(id)?.name + ' · ' : '') + site.studio.name;
  const local = !url.startsWith('https://');
  const encoded = encodeURIComponent(url);
  const story = lookFor(id) || featured()[0] || studioCover(site);
  openModal(
    'compact share-panel',
    `${closeButton()}<p class="eyebrow">${esc(site.studio.name)}</p>
    <h2 id="modal-title">Share ${id ? 'this <em>look</em>' : 'the <em>studio</em>'}</h2>
    <div class="share-layout">
      <canvas id="story" width="1080" height="1920" aria-label="${esc(story.name)} social Story preview" role="img"></canvas>
      <div class="share-options">
        <button type="button" data-act="story-download" disabled>${icon('download')} Download Story</button>
        <button type="button" data-act="copy" data-value="${esc(url)}">${icon('copy')} Copy link</button>
        ${!local ? external('https://wa.me/?text=' + encodeURIComponent(title + ' ' + url), icon('whatsapp') + ' WhatsApp') + external('https://www.facebook.com/sharer/sharer.php?u=' + encoded, icon('facebook') + ' Facebook') : ''}
        ${navigator.share && !local ? '<button type="button" data-act="native-share" data-value="' + esc(url) + '">' + icon('share') + ' Share to apps</button>' : ''}
        ${site.studio.instagram ? external(site.studio.instagram, icon('instagram') + ' Instagram') : ''}
      </div>
    </div>
    <p class="hint">Download the image for Instagram or WhatsApp Status. On Instagram, add the booking link using a link sticker.</p>
    ${local ? '<p class="hint local-hint">This address only works on this device. Use your live domain for public links.</p>' : ''}
    ${id && activeView === 'visitor' ? `<button class="underlink" type="button" data-act="look" data-id="${id}">Return to look</button>` : ''}`,
  );
  const canvas = $('#story'),
    button = $('[data-act="story-download"]');
  paintStory(canvas, story)
    .then(() => {
      button.disabled = false;
      button.dataset.filename = textMatch(story.name).replaceAll(' ', '-') || 'studio';
    })
    .catch(() => {
      button.textContent = 'Image unavailable';
    });
}
actionMap['story-download'] = (button) => {
  const canvas = $('#story');
  canvas.toBlob(
    (blob) => {
      if (!blob) return toast('Could not generate this Story.');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = button.dataset.filename + '-story.jpg';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    },
    'image/jpeg',
    0.94,
  );
};
