/* Email-only waitlist. Posts one field to a Google Form that writes to a private Sheet.
 * ONE PLACE TO EDIT: CONFIG. Until both values are real the form stays closed.
 * The email goes to Google only. It is never sent to PostHog or kept in the page. */
(function () {
  'use strict';
  var CONFIG = {
    formAction: 'https://docs.google.com/forms/d/e/1FAIpQLScAXczepNr3uX5aKObhv--wR50kMUtT0Cq1eVRKcU6XJNdOtQ/formResponse',
    emailField: 'entry.1899062043'
  };
  var live = CONFIG.formAction.indexOf('PLACEHOLDER') === -1 && /^entry\.\d{6,}$/.test(CONFIG.emailField);
  var form = document.getElementById('wl'), email = document.getElementById('email'),
      btn = document.getElementById('go'), msg = document.getElementById('msg'), trap = document.getElementById('site');
  if (!form) return;
  var done = false;
  function say(t, err) { msg.textContent = t; msg.className = 'msg' + (err ? ' err' : ''); }
  if (!live) { btn.disabled = true; say('The list is not open yet.', true); }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!live || done) return;
    var v = (email.value || '').trim();
    if (trap.value) { done = true; say('You are on the list.'); return; }          // bots: pretend, send nothing
    if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(v) || v.length > 254) { say('That email does not look right.', true); email.focus(); return; }
    btn.disabled = true; say('Sending…');
    var body = new URLSearchParams(); body.set(CONFIG.emailField, v);
    fetch(CONFIG.formAction, { method: 'POST', mode: 'no-cors', credentials: 'omit',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body.toString() })
      .then(function () {
        done = true; email.value = '';
        say('You are on the list. That is all that happens now. I will write only if I decide to build it.');
        if (window.siteAnalytics) window.siteAnalytics.track('waitlist_submit');   // no email, no field
      })
      .catch(function () { btn.disabled = false; say('Could not send. Try again in a moment.', true); });
  });
})();
