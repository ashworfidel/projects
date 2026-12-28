// Connect views after the HTML exists. Public navigation uses native anchors.
let activeView = '';
let viewGeneration = 0;
const isAdminPath = () =>
  location.hash === '#admin' || (!portable && location.pathname.startsWith('/admin') && !location.hash);
function activeNav() {
  if (activeView !== 'visitor') return;
  const anchors = $$('.nav-links a:not([hidden])');
  let hash = '#home';
  for (const a of anchors) if ($(a.hash).getBoundingClientRect().top < innerHeight * 0.37) hash = a.hash;
  for (const a of anchors) {
    if (a.hash === hash) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
}
function activateView(name) {
  activeView = name;
  $('#visitor').hidden = name !== 'visitor';
  $('#owner').hidden = name !== 'owner';
  $('#steward').hidden = name !== 'steward';
  document.documentElement.classList.toggle('steward-page', name === 'steward');
  $('.skip').href = name === 'steward' ? '#steward-main' : name === 'owner' ? '#owner' : '#main';
  $('.skip').onclick = name === 'visitor' ? null : event => {
    event.preventDefault();
    const target = name === 'owner' ? $('#sd-main') || $('#owner-view') || $('#signin') : $('#steward-main');
    if (!target) return;
    target.tabIndex = -1;
    target.focus({preventScroll: true});
    target.scrollIntoView({block: 'start'});
  };
  if (name === 'visitor') {
    $('#owner').innerHTML = '';
    board = null;
  }
}
async function navigate(first = false) {
  const ticket = ++viewGeneration;
  if (
    (!portable && /^\/steward\/?$/.test(location.pathname)) ||
    (portable && location.hash.startsWith('#steward'))
  ) {
    if (modal.open) closeModal();
    if (location.hash.startsWith('#steward-reply/')) {
      activateView('steward');
      $('#owner').innerHTML = '';
      board = null;
      showStewardResponse(location.hash.slice('#steward-reply/'.length));
      return;
    }
    if (activeView !== 'steward' || !$('#steward-brief')) {
      activateView('steward');
      $('#owner').innerHTML = '';
      board = null;
      renderSteward(portable ? readPreview().web?.profile || {} : site.webContact || {});
    }
    if (location.hash === '#steward-brief') $('#steward-brief').scrollIntoView();
    else if (first || location.hash === '#steward') window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }
  if (isAdminPath()) {
    if (modal.open) closeModal();
    activateView('owner');
    window.scrollTo({ top: 0, behavior: 'instant' });
    await enterAdmin(ticket);
    return;
  }
  const returning = activeView === 'owner' || activeView === 'steward';
  activateView('visitor');
  if (first || returning) {
    if (portable || returning) {
      try {
        site = await request('/site');
      } catch (err) {
        toast(err.message);
      }
      if (ticket !== viewGeneration) return;
    }
    renderSiteContent();
    if (!portable) {
      // Let clients browse the calendar while their account loads. Check it before showing the details form.
      initialAccountCheck = syncMember().then(
        () => true,
        () => false,
      );
      initMetrics();
    }
    if (returning) window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const hash = location.hash;
  if (hash.startsWith('#design/')) {
    loadDesign(Object.fromEntries(new URLSearchParams(hash.slice(8))));
    return;
  }
  if (hash === '#account') {
    openAccount();
    return;
  }
  if (!portable && hash.startsWith('#request/')) {
    await openGuestThread(hash.slice(9));
    return;
  }
  if (hash.startsWith('#visit/')) {
    await viewReceipt(hash.slice(7));
    return;
  }
  if (hash.startsWith('#review/')) {
    await reviewForm(hash.slice(8));
    return;
  }
  if (hash.startsWith('#look/')) {
    showLook(hash.slice(6), true);
    return;
  }
  if (!hash && location.pathname.startsWith('/look/')) {
    showLook(location.pathname.split('/')[2], true);
    return;
  }
  if (hash === '#book' || hash === '#book/studio' || hash === '#book/home') {
    startBooking('', '', { kind: hash.split('/')[1] });
    return;
  }
  if (hash && first) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  activeNav();
}
function startApp() {
  $$('[data-icon]').forEach((span) => (span.innerHTML = icon(span.dataset.icon)));
  if (!portable) {
    $('#studio-login').href = '/admin';
    $('#steward-link').href = '/steward';
  }
  document.addEventListener('click', async (event) => {
    const el = event.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const handler = actionMap[el.dataset.act];
    if (!handler) return;
    try {
      await handler(el, event);
    } catch (err) {
      toast(err.message || 'Please try again.');
    }
  });
  modal.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (!$('#finish-setup')) closeModal();
  });
  modal.addEventListener('click', (e) => {
    if (e.target !== modal || $('#finish-setup')) return;
    const r = modal.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal();
  });
  modal.addEventListener('keydown', (event) => {
    if (modalType === 'look-panel' && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      advanceStage(event.key === 'ArrowRight' ? 1 : -1);
    }
  });
  $('#home').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      paintFeature(e.key === 'ArrowRight' ? 1 : -1);
    }
  });
  onSwipe(
    $('#home'),
    (delta) => paintFeature(delta),
    (dx) => {
      const container = $('.hero-pic.current');
      if (container)
        container.style.transform = dx
          ? 'scale(1.065) translateX(' + Math.max(-24, Math.min(24, dx * 0.15)) + 'px)'
          : '';
    },
  );
  for (const select of $$('#gallery-style,#gallery-shape'))
    select.onchange = () => {
      showAllLooks = false;
      renderGallery();
    };
  $('#gallery-query').oninput = () => {
    showAllLooks = false;
    renderGallery();
  };
  window.addEventListener('scroll', activeNav, { passive: true });
  window.addEventListener('resize', () => {
    if (modalType === 'mobile-menu' && !$('.menu-button').getClientRects().length) closeModal();
  });
  window.addEventListener('hashchange', () => navigate().catch((err) => toast(err.message)));
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) {
      if (!portable) {
        location.reload();
        return;
      }
      navigate(true).catch((err) => toast(err.message));
    }
  });
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) return;
    if (modal.open) {
      await refreshReplies();
      return;
    }
    if (activeView === 'steward' && !portable && $('#steward-brief')) {
      try {
        const updated = await request('/website-contact');
        if (activeView === 'steward' && $('#steward-brief')) applyWebContact(updated);
      } catch {}
      return;
    }
    if (activeView === 'visitor') {
      try {
        await syncMember();
        const updated = await request('/site');
        if (activeView !== 'visitor' || modal.open) return;
        const changed = site.revision !== updated.revision;
        site = updated;
        if (changed) renderSiteContent();
        else renderReviews();
      } catch {}
    } else if (board) {
      try {
        const { signedIn } = await request('/session');
        if (!signedIn) {
          board = null;
          renderLogin('Please sign in again.');
        } else await syncSchedule();
      } catch {}
    }
  });
  window.setInterval(syncSchedule, 30000);
  window.setInterval(refreshReplies, 30000);
  navigate(true).catch((err) => toast(err.message));
}
startApp();
