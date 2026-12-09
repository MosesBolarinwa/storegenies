(() => {
  'use strict';
  const SUPABASE_URL = 'https://bgehnhyibyyhyeblidje.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_U7NN49WLPuld222Fd11JQQ_ubq-0-SD';

  function safeUrl(value, kind) {
    const raw = String(value || '').trim();
    if (!raw || raw.startsWith('//') || /^\s*javascript:/i.test(raw) || /^\s*data:/i.test(raw)) return null;
    if (raw.startsWith('/') || raw.startsWith('#') || raw.startsWith('./')) return raw;
    try {
      const parsed = new URL(raw, window.location.origin);
      const allowed = kind === 'href' ? ['https:', 'http:', 'mailto:', 'tel:'] : ['https:', 'http:'];
      return allowed.includes(parsed.protocol) ? raw : null;
    } catch (_) { return null; }
  }

  async function loadFields(slug) {
    const url = new URL(`${SUPABASE_URL}/rest/v1/site_content_fields`);
    url.searchParams.set('select', 'field_key,page_slug,field_type,value');
    url.searchParams.set('page_slug', `in.(${slug},global)`);
    const response = await fetch(url, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, Accept: 'application/json' }
    });
    if (!response.ok) return;
    const fields = await response.json();
    const values = new Map(fields.map(field => [field.field_key, field]));

    document.querySelectorAll('[data-cms-text-key]').forEach(node => {
      const field = values.get(node.getAttribute('data-cms-text-key'));
      if (field) node.textContent = field.value;
    });
    document.querySelectorAll('[data-cms-href-key]').forEach(node => {
      const field = values.get(node.getAttribute('data-cms-href-key'));
      const value = field && safeUrl(field.value, 'href');
      if (value) node.setAttribute('href', value);
    });
    document.querySelectorAll('[data-cms-src-key]').forEach(node => {
      const field = values.get(node.getAttribute('data-cms-src-key'));
      const value = field && safeUrl(field.value, 'image');
      if (value) node.setAttribute('src', value);
    });
    document.querySelectorAll('[data-cms-alt-key]').forEach(node => {
      const field = values.get(node.getAttribute('data-cms-alt-key'));
      if (field) node.setAttribute('alt', field.value);
    });
    document.querySelectorAll('[data-cms-placeholder-key]').forEach(node => {
      const field = values.get(node.getAttribute('data-cms-placeholder-key'));
      if (field) node.setAttribute('placeholder', field.value);
    });
    const title = document.querySelector('[data-cms-title-key]');
    if (title) {
      const field = values.get(title.getAttribute('data-cms-title-key'));
      if (field) document.title = field.value;
    }
    const description = document.querySelector('[data-cms-meta-key]');
    if (description) {
      const field = values.get(description.getAttribute('data-cms-meta-key'));
      if (field) description.setAttribute('content', field.value);
    }
  }

  function makeElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderTestimonials(container, rows) {
    const isHome = container.dataset.cmsTestimonials === 'home';
    const selected = rows.filter(row => row.is_published && (!isHome || row.homepage_featured))
      .sort((a, b) => a.sort_order - b.sort_order)
      .slice(0, isHome ? 3 : rows.length);
    if (!selected.length) return; // Existing static cards remain as a safe fallback.
    const fragment = document.createDocumentFragment();
    selected.forEach(row => {
      const card = makeElement('article', 'rev-card reveal');
      const rating = Math.max(1, Math.min(5, Number(row.rating) || 5));
      const stars = makeElement('div', 'stars');
      stars.setAttribute('aria-label', `${rating} out of 5 stars`);
      stars.append(document.createTextNode('★'.repeat(rating) + ' '));
      stars.appendChild(makeElement('span', '', `${rating}.0`));
      const quote = makeElement('blockquote', '', `“${row.quote}”`);
      const meta = makeElement('div', 'rev-meta');
      const avatar = makeElement('span', 'rev-avatar', row.initials || 'SG');
      avatar.setAttribute('aria-hidden', 'true');
      const who = makeElement('div', 'who');
      who.append(makeElement('b', '', row.display_name), makeElement('small', '', [row.platform, row.category].filter(Boolean).join(' · ')));
      meta.append(avatar, who);
      card.append(stars, quote, meta, makeElement('span', 'rev-service', row.service || 'Client review'));
      fragment.appendChild(card);
    });
    container.replaceChildren(fragment);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver(entries => entries.forEach(entry => {
        if (entry.isIntersecting) { entry.target.classList.add('visible'); observer.unobserve(entry.target); }
      }), { threshold: 0.12 });
      container.querySelectorAll('.reveal').forEach(node => observer.observe(node));
    } else container.querySelectorAll('.reveal').forEach(node => node.classList.add('visible'));
  }

  async function loadTestimonials() {
    const containers = [...document.querySelectorAll('[data-cms-testimonials]')];
    if (!containers.length) return;
    const url = new URL(`${SUPABASE_URL}/rest/v1/site_testimonials`);
    url.searchParams.set('select', 'display_name,initials,platform,category,service,quote,rating,is_published,homepage_featured,sort_order');
    url.searchParams.set('is_published', 'eq.true');
    url.searchParams.set('order', 'sort_order.asc');
    try {
      const [response, configuredResponse] = await Promise.all([
        fetch(url, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, Accept: 'application/json' } }),
        fetch(`${SUPABASE_URL}/rest/v1/rpc/site_testimonials_configured`, {
          method: 'POST',
          headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`, 'Content-Type': 'application/json', Accept: 'application/json' },
          body: '{}'
        }).catch(() => null)
      ]);
      if (!response.ok) return;
      const rows = await response.json();
      const configured = configuredResponse && configuredResponse.ok ? await configuredResponse.json().catch(() => false) : false;
      containers.forEach(container => {
        if (rows.length) renderTestimonials(container, rows);
        else if (configured) {
          const empty = makeElement('p', 'rev-empty-state', 'No testimonials are currently selected for publication.');
          empty.style.gridColumn = '1 / -1'; empty.style.textAlign = 'center'; empty.style.color = 'var(--soft)'; empty.style.padding = '24px';
          container.replaceChildren(empty);
        }
      });
    } catch (_) { /* Keep the current approved testimonials as fallback. */ }
  }

  function wireContactForm() {
    const form = document.getElementById('consultForm');
    if (!form || !form.action.includes('formsubmit.co')) return;
    form.addEventListener('submit', async event => {
      if (form.dataset.cmsSubmitting === '1' || !form.reportValidity()) return;
      const trap = form.elements.namedItem('_honey');
      if (trap && trap.value) return; // Keep FormSubmit's spam-trap handling.
      event.preventDefault();
      form.dataset.cmsSubmitting = '1';
      const submit = form.querySelector('[type="submit"]');
      const note = form.querySelector('.form-note');
      if (submit) submit.disabled = true;
      if (note) note.textContent = 'Saving your request in the private admin inbox and sending the email notification…';
      const data = new FormData(form);
      const body = {
        name: String(data.get('name') || '').trim(),
        email: String(data.get('email') || '').trim(),
        platform: String(data.get('platform') || '').trim(),
        goal: String(data.get('goal') || '').trim(),
        message: String(data.get('message') || '').trim()
      };
      try {
        const response = await fetch(`${SUPABASE_URL}/rest/v1/contact_enquiries`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
            'Content-Type': 'application/json',
            Prefer: 'return=minimal'
          },
          body: JSON.stringify(body)
        });
        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          throw new Error(detail || 'The dashboard inbox could not save this request.');
        }
        // Only navigate to FormSubmit once the enquiry is safely stored.
        HTMLFormElement.prototype.submit.call(form);
      } catch (_) {
        form.dataset.cmsSubmitting = '0';
        if (submit) submit.disabled = false;
        if (note) note.textContent = 'We could not save this request to the admin inbox, so it was not sent. Please email storegenies.official@gmail.com directly or try again later.';
      }
    });
  }

  function start() {
    const path = window.location.pathname.replace(/\/+$/, '').replace(/\.html$/i, '');
    const slug = (path.split('/').pop() || 'index').toLowerCase();
    loadFields(slug).catch(() => {});
    loadTestimonials().catch(() => {});
    wireContactForm();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
