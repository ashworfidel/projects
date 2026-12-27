// Customer sessions live in HttpOnly cookies. Only the guest collection is stored on this browser.
let initialAccountCheck = Promise.resolve(true);
let member = null,
  accountPage = 'requests',
  memberRefresh = 0;
const closedRequest = (r) => ['closed', 'booked'].includes(r.status);
function guestSaves() {
  try {
    return new Set(JSON.parse(localStorage.getItem('studio-saved') || '[]'));
  } catch {
    return new Set();
  }
}
function countyInput(value = '', cls = '') {
  return `<label class="field ${cls}"><span>County <span class="optional">(optional)</span></span>
   <select name="county">${options([['', 'Prefer not to say'], ...Object.entries(counties), ['outside', 'Outside Liberia']], value)}</select></label>`;
}
const passwordField = (name, label, newOne = false) =>
  `<label class="field">${label}<input type="password" name="${name}" required maxlength="256" ${newOne ? 'minlength="12" autocomplete="new-password"' : 'autocomplete="current-password"'}>${newOne ? '<small>At least 12 characters</small>' : ''}</label>`;
function putMember(data) {
  member = data?.signedIn ? data : null;
  const button = $('#my-account');
  if (!button) return;
  button.classList.toggle('member', !!member);
  button.classList.toggle(
    'has-reply',
    !!member?.requests.some((r) => ['question', 'quoted'].includes(r.status)),
  );
  button.innerHTML = member ? esc(Array.from(member.profile.name)[0].toUpperCase()) : icon('user', 20);
  button.title = member ? 'My account · ' + member.profile.name : 'Sign in or create an account';
  const next = member ? new Set(member.saved) : guestSaves();
  const changed = next.size !== savedLooks.size || [...next].some((id) => !savedLooks.has(id));
  savedLooks = next;
  if (changed && activeView === 'visitor') {
    renderGallery();
    for (const button of $$('.save[data-id]')) {
      const id = button.dataset.id,
        g = lookFor(id);
      if (!g) continue;
      button.setAttribute('aria-pressed', String(savedLooks.has(id)));
      button.setAttribute('aria-label', (savedLooks.has(id) ? 'Unsave ' : 'Save ') + g.name);
      button.innerHTML = icon('heart', 21, savedLooks.has(id));
    }
  }
}
async function syncMember() {
  if (portable || activeView !== 'visitor') return;
  const n = ++memberRefresh;
  const user = await request('/account/home');
  if (n === memberRefresh && activeView === 'visitor') putMember(user);
}
async function memberAction(data, path = '/account/update') {
  ++memberRefresh;
  const response = await request(path, data);
  putMember(response);
  return response;
}
function serverOnly() {
  openModal(
    'compact prose',
    `${closeButton()}<h2 id="modal-title">Use the <em>studio app</em></h2>
  <p>This HTML preview keeps sample data on this device. Start Studio opens the full website with accounts, private photos, requests and owner verification.</p>
  <a class="btn" href="http://127.0.0.1:4173/#account">Open local studio ${icon('upRight', 16)}</a>`,
  );
}
async function openAccount(page) {
  if (portable) return serverOnly();
  await syncMember();
  if (!member) return signIn('login', () => accountScreen(page || 'requests'));
  accountScreen(page || accountPage);
}
function signIn(kind = 'login', next, noticeMessage = '', options = {}) {
  if (portable) return serverOnly();
  const create = kind === 'register',
    reset = kind === 'reset';
  openModal(
    'compact account-login',
    `${closeButton()}<p class="eyebrow">My account</p>
  <h2 id="modal-title">${reset ? 'Reset your <em>password</em>' : create ? 'Join the <em>studio</em>' : 'Welcome <em>back</em>'}</h2>
  <p>${esc(
    noticeMessage ||
      (reset
        ? 'Enter the recovery key you saved from Profile. An unused backup code from an older account also works. Without either, you can still book as a guest.'
        : create
          ? 'Save your details, designs and future visits in one place. You can book without an account.'
          : 'Sign in for your saved details, designs and visits. You can also book as a guest.'),
  )}</p>
  ${
    !reset
      ? `<div class="mode-switch"><button type="button" data-login="login" ${pressed(!create)}>Sign in</button>
    <button type="button" data-login="register" ${pressed(create)}>Create account</button></div>`
      : ''
  }
  <form class="member-form" id="client-login">
    ${create ? `<label class="field">Your name<input name="name" required maxlength="90" autocomplete="name" value="${esc(options.name)}"></label>` : ''}
    <label class="field">Email address<input type="email" name="email" autocomplete="username" required maxlength="200" value="${esc(options.email)}"></label>
    ${reset ? '<label class="field">Recovery key<input name="recovery" required maxlength="64" autocomplete="off" spellcheck="false" autocapitalize="none"></label>' : ''}
    ${passwordField('password', reset || create ? 'Choose a password' : 'Password', reset || create)}
    ${errorArea}
    <button type="submit" class="btn">${reset ? 'Reset password' : create ? 'Create account' : 'Sign in'} ${icon('right', 17)}</button>
    ${!create ? `<button type="button" class="link" data-login="${reset ? 'login' : 'reset'}">${reset ? 'Back to sign in' : 'Forgot password?'}</button>` : ''}
    ${options.back ? `<button type="button" class="link" id="continue-guest">${icon('left', 16)} Continue as guest</button>` : ''}
  </form>`,
  );
  const form = $('#client-login');
  const switchTo = (mode, message) =>
    signIn(mode, next, message, {
      ...options,
      email: form.elements.email.value,
      name: form.elements.namedItem('name')?.value || options.name,
    });
  for (const button of $$('[data-login]', modal))
    button.onclick = () => {
      if (!form.hasAttribute('aria-busy')) switchTo(button.dataset.login);
    };
  if (options.back)
    $('#continue-guest').onclick = () => {
      if (!form.hasAttribute('aria-busy')) options.back();
    };
  form.onsubmit = (e) =>
    submitTask(e, async (data) => {
      await request('/account/' + kind, data);
      if (reset) {
        if (form.isConnected) switchTo('login', 'Password updated. Sign in with your new password.');
        return;
      }
      await syncMember();
      if (!form.isConnected) return;
      check(member, 'Allow cookies for this site, then sign in again.');
      if (next) await next();
      else accountScreen('requests');
    });
}
// The studio owner is the only account that uses an authenticator.
function verifyScreen(step, done, usingBackup = false) {
  const pairing = step.setup;
  openModal(
    'compact verify',
    `${closeButton()}<p class="eyebrow">Owner · Step 2 of 2</p>
   <h2 id="modal-title">${pairing ? 'Set up <em>two-step sign-in</em>' : usingBackup ? 'Use a <em>backup code</em>' : 'Enter your <em>code</em>'}</h2>
   ${
     pairing
       ? `<div class="enrol-grid">
      <img alt="Scan this code with your authenticator app" class="qr-code" src="${esc(pairing.qr)}">
      <ol><li>Open Google Authenticator or another authenticator app on your phone.</li>
      <li>Tap <strong>+</strong> and scan the QR code. On the same phone, use the setup key below.</li>
      <li>Enter the six digits from the app.</li></ol></div>
      <details class="manual-key"><summary>Set up on this phone ${icon('chevronDown', 16)}</summary>
        <p>Copy this key into your app. Choose a time-based code.</p>
        <code id="setup-secret">${esc(pairing.secret)}</code>
        <button class="link" type="button" data-act="copy" data-value="${esc(pairing.secret)}">${icon('copy', 15)} Copy setup key</button>
      </details>`
       : `<p>${usingBackup ? 'Each backup code works once. Select “Link a new phone” if your authenticator is unavailable.' : 'Open your authenticator app and enter the six digits for ' + esc(site.studio.name) + '. A code can only be used once.'}</p>`
   }
    <form class="member-form" id="verify-form">
      ${pairing ? '' : `<label class="check"><input type="checkbox" name="replace"> Link a new phone after verification</label>`}
      <label class="field">${usingBackup ? 'Backup code' : 'Authenticator code'}
        <input name="code" type="text" autocapitalize="off" spellcheck="false" required autocomplete="one-time-code"
          ${usingBackup ? 'maxlength="28" placeholder="XXXXXX-XXXXXX-XXXXXX"' : 'inputmode="numeric" pattern="[0-9]{6}" title="Enter six digits" placeholder="000 000" aria-describedby="code-hint"'}>
        ${usingBackup ? '' : '<small id="code-hint" aria-hidden="true">Verification starts automatically after six digits.</small>'}
      </label>
      ${errorArea}
      <button class="btn" type="submit">Verify and continue ${icon('check', 17)}</button>
      ${!pairing ? `<button class="link" type="button" id="switch-verification">${usingBackup ? 'Use authenticator instead' : 'Use a backup code'}</button>` : ''}
      <button type="button" id="restart-signin" class="link">Start again</button>
    </form>`,
  );
  if (!pairing) $('#switch-verification').onclick = () => verifyScreen(step, done, !usingBackup);
  $('#restart-signin').onclick = () => {
    closeModal();
    renderLogin();
  };
  const verification = $('#verify-form');
  const field = verification.elements.code;
  if (!usingBackup) {
    const checkDigits = (event) => {
      if (event.isComposing || field.readOnly || !verification.isConnected) return;
      const digits = field.value.replace(/[\s-]/g, '');
      if (digits !== field.value) field.value = digits;
      if (/^[0-9]{6}$/.test(digits)) verification.requestSubmit();
    };
    field.addEventListener('input', checkDigits);
    field.addEventListener('compositionend', checkDigits);
  }
  verification.onsubmit = (e) =>
    submitTask(e, async (data, form) => {
      const submit = $('button[type="submit"]', form);
      const label = submit.innerHTML;
      submit.textContent = 'Verifying…';
      field.readOnly = true;
      let result;
      try {
        result = await request('/auth/verify', {
          challenge: step.challenge,
          code: data.code,
          replace: !!data.replace,
        });
      } catch (error) {
        if (error.status === 401) field.value = '';
        if (form.isConnected) field.focus();
        throw error;
      } finally {
        field.readOnly = false;
        submit.innerHTML = label;
      }
      if (!form.isConnected) return;
      if (result.challenge) return verifyScreen(result, done);
      if (result.backup) return backupScreen(result.backup, done);
      await done();
      if (result.remaining < 3)
        toast(
          'You have ' +
            result.remaining +
            (result.remaining === 1 ? ' backup code left. ' : ' backup codes left. ') +
            'Link your device again to refresh them.',
        );
    });
}
function backupScreen(codes, done) {
  openModal(
    'compact verify',
    `<p class="eyebrow">${icon('lock', 16)} Two-step sign-in is on</p>
   <h2 id="modal-title">Save your <em>backup codes</em></h2>
   <p>Keep these somewhere private, separate from your phone. Each code lets you sign in once with your password if you lose access to the app. They won’t be shown again.</p>
   <div class="recovery-list">${codes.map((code) => `<code>${esc(code)}</code>`).join('')}</div>
   <div class="buttons"><button type="button" class="link" id="download-recovery">${icon('download', 16)} Save file</button>
   <button type="button" class="link" data-act="copy" data-value="${esc(codes.join('\n'))}">${icon('copy', 16)} Copy codes</button></div>
   <button class="btn" type="button" id="finish-setup">I’ve saved my codes ${icon('right', 17)}</button>`,
  );
  $('#download-recovery').onclick = () => {
    const blob = new Blob(
      [
        site.studio.name +
          ' · Private backup codes\nKeep these separate from your password. Each works once.\n\n' +
          codes.join('\n'),
      ],
      { type: 'text/plain' },
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'studio-backup-codes.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  };
  $('#finish-setup').onclick = async () => {
    try {
      await done();
    } catch (error) {
      toast(error.message);
    }
  };
}
function rewardCard() {
  const reward = member.loyalty;
  if (!reward.enabled) return '';
  return `<div class="reward-card"><div>${icon('gift', 21)}<strong>${reward.available ? 'Your reward is ready' : reward.stamps + ' of ' + reward.goal + (reward.goal === 1 ? ' visit' : ' visits')}</strong></div>
   <p>${reward.available ? 'Choose ' + reward.percent + '% off at booking.' : 'Complete ' + (reward.goal - reward.stamps) + ' more ' + (reward.goal - reward.stamps === 1 ? 'visit' : 'visits') + ' for ' + reward.percent + '% off a priced booking.'}</p>
   <progress value="${Math.min(reward.stamps, reward.goal)}" max="${reward.goal}" aria-label="Reward progress"></progress>
   </div>`;
}
function accountScreen(page = 'requests') {
  if (!member) return signIn();
  accountPage = page;
  openModal(
    'compact member-panel',
    `${closeButton()}<p class="eyebrow">My account</p>
   <h2 id="modal-title">Hi, <em>${esc(member.profile.name.split(' ')[0])}</em></h2>
   <div class="member-tabs">${[
     ['requests', 'Requests'],
     ['visits', 'Bookings'],
     ['saved', 'Saved'],
     ['profile', 'Profile'],
   ]
     .map(
       ([id, name]) =>
         `<button type="button" data-act="account-tab" data-id="${id}" ${pressed(id === page)}>${name}</button>`,
     )
     .join('')}</div>
   ${page === 'visits' || page === 'requests' ? rewardCard() : ''}
   <div id="member-space"></div>
   <div class="member-bottom"><button type="button" data-act="client-logout" class="link">${icon('logOut', 15)} Sign out</button>
      <button type="button" class="link" data-act="refresh-account">${icon('refresh', 14)} Refresh</button></div>`,
  );
  ({ requests: memberRequests, visits: memberVisits, saved: memberSaves, profile: memberProfile })[page]();
}

function memberVisits() {
  const visits = [...member.visits].sort((a, b) =>
    a.status === 'confirmed' && b.status === 'confirmed'
      ? a.startUtc - b.startUtc
      : a.status === b.status
        ? b.startUtc - a.startUtc
        : a.status === 'confirmed'
          ? -1
          : b.status === 'confirmed'
            ? 1
            : b.startUtc - a.startUtc,
  );
  $('#member-space').innerHTML =
    `<div class="account-row"><h3>Appointments</h3><button class="btn small" type="button" data-act="book">${icon('plus', 16)} Book</button></div>
    ${
      visits
        .map(
          (v) => `<article class="account-card">
        <div class="account-row"><strong>${esc(v.service)}</strong>${statusOf(v)}</div>
        <p>${dayLabel(v.day)} · ${timeLabel(v.time)} · ${visitKind(v.kind)}</p>
        <p>${price(v.price, v.currency)}${v.reward ? ' · ' + v.reward.percent + '% off' : ''} · Ref ${refCode(v)}</p>
        ${ideaSummary(v)}
        <div class="buttons">
         ${v.reviewed ? `<span class="review-done">${icon('check', 16)} Review submitted</span>` : ''}
         ${v.reviewKey ? `<button type="button" class="btn small" data-act="my-review" data-id="${v.id}">${icon('star', 15)} Rate visit</button>` : ''}
         ${v.status === 'confirmed' ? `<button type="button" class="link" data-act="client-calendar" data-id="${v.id}">${icon('calendar', 15)} Add to calendar</button>` : ''}
         ${v.status !== 'confirmed' && serviceFor(v.serviceId) ? `<button type="button" class="link" data-act="rebook" data-id="${v.id}">${icon('refresh', 15)} Book again</button>` : ''}
         ${site.studio.phone ? external(whatsLink(site.studio.phone, 'Hello, could you help with my appointment ' + refCode(v) + '?'), icon('whatsapp', 16) + ' Contact studio', 'link') : ''}
        </div>
    </article>`,
        )
        .join('') || '<div class="empty"><p>Appointments booked while signed in will appear here.</p></div>'
    }`;
}
function memberSaves() {
  const list = member.saved.map(lookFor).filter(Boolean);
  const unsynced = [...guestSaves()].filter((id) => lookFor(id) && !member.saved.includes(id));
  $('#member-space').innerHTML =
    `<div class="account-row"><h3>My collection</h3><button type="button" class="btn small" data-act="my-design">${icon('spark', 16)} Design</button></div>
    ${unsynced.length ? `<button type="button" class="link" data-act="import-saves">Add ${unsynced.length} saved on this device</button>` : ''}
    ${member.designs
      .map(
        (item) => `<article class="account-card saved-row">${drawnHand(item.design, true)}
       <div><strong>${esc(item.name)}</strong><div class="buttons">
         <button type="button" class="link" data-act="my-design" data-id="${item.id}">${icon('edit', 15)} Open set</button>
         <button type="button" class="link remove" data-act="forget-set" data-id="${item.id}">${icon('trash', 15)} Remove</button>
       </div></div></article>`,
      )
      .join('')}
    ${list
      .map(
        (
          g,
        ) => `<article class="account-card saved-row"><span class="crop">${pic(g.image, g.name, g.position)}</span>
       <div><strong>${esc(g.name)}</strong><div class="buttons">
         <button type="button" class="link" data-act="look" data-id="${g.id}">${icon('eye', 15)} View</button>
         <button type="button" class="link remove" data-act="forget-look" data-id="${g.id}">${icon('trash', 15)} Remove</button>
       </div></div></article>`,
      )
      .join('')}
    ${list.length + member.designs.length ? '' : '<div class="empty"><p>Tap a heart in the gallery or create your own set to keep it here.</p><button type="button" data-act="browse-looks" class="btn ghost small">Open gallery</button></div>'}`;
}
function memberProfile() {
  const p = member.profile;
  $('#member-space').innerHTML = `<h3>My details</h3>
   <p class="hint">${esc(p.email)} · Used to sign in</p>
   <form class="member-form" id="save-profile">
    <label class="field">Full name<input name="name" value="${esc(p.name)}" required maxlength="90" autocomplete="name"></label>
    <label class="field">WhatsApp number (optional)<input name="phone" value="${esc(p.phone)}" placeholder="+231" maxlength="28" autocomplete="tel" type="tel"></label>
    ${countyInput(p.county)}
    ${errorArea}<button type="submit" class="btn">Save my details ${icon('check', 17)}</button>
   </form>
   <div class="account-card"><strong>${icon('lock', 17)} Password &amp; recovery</strong>
     <p>${member.hasRecovery ? 'Keep your recovery key somewhere private. Creating a new one replaces any previous key.' : 'Create an optional recovery key so you can reset a forgotten password.'}</p>
     <div class="buttons">
       <button type="button" class="link" data-act="change-client-password">Change password</button>
       <button type="button" class="link" data-act="client-recovery">${member.hasRecovery ? 'Replace recovery key' : 'Create recovery key'}</button>
     </div>
   </div>`;
  $('#save-profile').onsubmit = (e) =>
    submitTask(e, async (data) => {
      await memberAction({ ...data, action: 'profile' });
      accountScreen('profile');
      toast('Your details are saved');
    });
}
function createRecoveryKey() {
  openModal(
    'compact',
    `${closeButton()}<h2 id="modal-title">Recovery key</h2>
    <p>Use this only if you forget your password. A new key replaces any previous key.</p>
    <form class="member-form" id="create-recovery">
      ${passwordField('current', 'Current password')}${errorArea}
      <button type="submit" class="btn">Create a key</button>
      <button type="button" class="link" data-act="account-tab" data-id="profile">Back to profile</button>
    </form>`,
  );
  $('#create-recovery').onsubmit = (event) =>
    submitTask(event, async (data, form) => {
      const { key } = await request('/account/recovery', data);
      if (!form.isConnected || !member) return;
      member.hasRecovery = true;
      openModal(
        'compact',
        `${closeButton()}<h2 id="modal-title">Save your recovery key</h2>
      <p>Keep this key somewhere private. We’ll only show it once. Use it with your email to reset your password.</p>
      <div class="manual-key"><code>${esc(key)}</code></div>
      <div class="buttons">
        <button type="button" class="link" data-act="copy" data-value="${esc(key)}">${icon('copy', 16)} Copy key</button>
        <button type="button" class="btn small" data-act="account-tab" data-id="profile">Done</button>
      </div>`,
      );
    });
}
function editCustomerPassword() {
  openModal(
    'compact',
    `${closeButton()}<h2 id="modal-title">Change password</h2><p>Other signed-in devices will be signed out.</p>
  <form class="member-form" id="client-password">
    ${passwordField('current', 'Current password')}${passwordField('password', 'New password', true)}
    ${passwordField('repeat', 'Repeat new password', true)}${errorArea}
    <button type="submit" class="btn">Update password</button>
    <button type="button" class="link" data-act="account-tab" data-id="profile">Back to profile</button>
  </form>`,
  );
  $('#client-password').onsubmit = (e) =>
    submitTask(e, async (data) => {
      check(data.repeat === data.password, 'The passwords do not match.');
      await request('/account/password', { current: data.current, password: data.password });
      await openAccount('profile');
      toast('Password updated');
    });
}
async function saveManicure(design) {
  if (!member)
    return signIn(
      'login',
      () => saveManicure(design),
      'Sign in to keep this design in your collection. Your choices will stay here while you sign in.',
    );
  await memberAction({ action: 'save', design });
  eventCount('custom-save', { colour: design.colour, shape: design.shape });
  if (modal.open) accountScreen('saved');
  toast('Design saved in My account');
}
const myVisit = (id) => member.visits.find((v) => v.id === id);
Object.assign(actionMap, {
  account: () => openAccount(),
  'account-tab': (el) => accountScreen(el.dataset.id),
  'refresh-account': () => openAccount(accountPage),
  'client-recovery': createRecoveryKey,
  'change-client-password': editCustomerPassword,
  'client-logout': async () => {
    await request('/account/logout', {});
    ++memberRefresh;
    putMember(null);
    accountPage = 'requests';
    closeModal();
    toast('You’re signed out');
  },
  'my-design': (el) => {
    const design = member.designs.find((row) => row.id === el.dataset.id)?.design;
    loadDesign(design);
    if (design && Object.keys(design).some((k) => design[k] !== manicure[k]))
      toast('Some options changed. Please check your set.');
  },
  'forget-set': async (el) => {
    if (
      !(await ask(
        'Remove this set?',
        'It will leave your saved collection. Existing requests stay in your account.',
        'Remove',
        true,
      ))
    )
      return;
    await memberAction({ action: 'remove', id: el.dataset.id });
    memberSaves();
  },
  'forget-look': async (el) => {
    await memberAction({ action: 'heart', id: el.dataset.id, save: false });
    memberSaves();
  },
  'import-saves': async () => {
    const ids = [...guestSaves()];
    await memberAction({ action: 'import', ids });
    memberSaves();
    toast('Added to your collection');
  },
  'browse-looks': () => {
    closeModal();
    $('#gallery').scrollIntoView();
  },
  'my-review': (el) => reviewForm(myVisit(el.dataset.id).reviewKey),
  'client-calendar': (el) => {
    receiptData = myVisit(el.dataset.id);
    saveCalendar();
  },
  rebook: (el) => {
    const v = myVisit(el.dataset.id);
    if (v.design) {
      loadDesign(v.design);
      toast('Review today’s options and price before booking');
      return;
    }
    startBooking(v.serviceId, lookFor(v.lookId)?.id || '');
    toast('Current menu prices apply');
  },
});
