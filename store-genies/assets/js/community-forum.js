(() => {
  // This is a Supabase publishable key. Row-level security keeps private data and
  // pending submissions inaccessible to public visitors. Never put a service key here.
  const SUPABASE_URL = 'https://bgehnhyibyyhyeblidje.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_U7NN49WLPuld222Fd11JQQ_ubq-0-SD';

  const feed = document.getElementById('communityFeed');
  const postForm = document.getElementById('communityPostForm');
  const postStatus = document.getElementById('communityPostStatus');
  const refreshButton = document.getElementById('communityRefresh');
  if (!feed || !postForm) return;

  const esc = encodeURIComponent;
  const localKey = 'sg-community-visitor-id';

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function setStatus(node, message, kind) {
    if (!node) return;
    node.textContent = message;
    node.classList.remove('is-error', 'is-success');
    if (kind) node.classList.add(`is-${kind}`);
  }

  function dateText(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function createUuid() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, ch => {
      const r = Math.random() * 16 | 0;
      return (ch === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }

  function visitorId() {
    try {
      let id = localStorage.getItem(localKey);
      if (!id) {
        id = createUuid();
        localStorage.setItem(localKey, id);
      }
      return id;
    } catch (_) {
      return createUuid();
    }
  }

  async function request(table, options = {}) {
    const url = new URL(`${SUPABASE_URL}/rest/v1/${table}`);
    Object.entries(options.params || {}).forEach(([key, value]) => url.searchParams.set(key, String(value)));
    const headers = {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      Accept: 'application/json'
    };
    const init = { method: options.method || 'GET', headers };
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      headers.Prefer = 'return=minimal';
      init.body = JSON.stringify(options.body);
    }
    const response = await fetch(url.toString(), init);
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const error = new Error(`Community request failed (${response.status})`);
      error.status = response.status;
      error.detail = detail;
      throw error;
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  function emptyState(message) {
    feed.replaceChildren(element('div', 'community-empty', message));
  }

  function createReactionButton(postId, type, emoji, label, count) {
    const button = element('button', 'community-action');
    button.type = 'button';
    button.setAttribute('aria-label', `${label}: ${count}`);
    const icon = element('span', '', emoji);
    icon.setAttribute('aria-hidden', 'true');
    const text = element('span', '', label);
    const number = element('strong', 'community-reaction-count', String(count));
    button.append(icon, text, number);

    const reactedKey = `sg-community-reacted-${postId}-${type}`;
    try {
      if (localStorage.getItem(reactedKey) === '1') {
        button.disabled = true;
        button.title = 'Your reaction is already counted on this device';
      }
    } catch (_) {}

    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        await request('community_reactions', {
          method: 'POST',
          body: { post_id: postId, visitor_id: visitorId(), reaction: type }
        });
        try { localStorage.setItem(reactedKey, '1'); } catch (_) {}
        number.textContent = String((Number(number.textContent) || 0) + 1);
        button.setAttribute('aria-label', `${label}: ${number.textContent}`);
        button.title = 'Thanks for reacting';
      } catch (error) {
        if (error.status === 409) {
          try { localStorage.setItem(reactedKey, '1'); } catch (_) {}
          button.title = 'Your reaction is already counted on this device';
        } else {
          button.disabled = false;
          button.title = 'Could not save reaction. Please try again.';
        }
      }
    });
    return button;
  }

  function makeCommentForm(postId) {
    const form = element('form', 'community-comment-form');
    form.noValidate = true;

    function addField(labelText, name, type, full, maxLength) {
      const wrapper = element('div', full ? 'field-full' : '');
      const id = `comment-${postId}-${name}`;
      const label = element('label', '', labelText);
      label.htmlFor = id;
      const input = type === 'textarea' ? document.createElement('textarea') : document.createElement('input');
      input.id = id;
      input.name = name;
      input.required = true;
      if (type === 'textarea') {
        input.rows = 3;
        input.maxLength = maxLength;
        input.placeholder = 'Write a helpful reply';
      } else {
        input.type = type;
        input.maxLength = maxLength;
        input.autocomplete = name === 'display_name' ? 'nickname' : 'email';
        input.placeholder = name === 'display_name' ? 'Public display name' : 'Private email';
      }
      wrapper.append(label, input);
      form.appendChild(wrapper);
      return input;
    }

    addField('Display name', 'display_name', 'text', false, 40);
    addField('Email (private)', 'author_email', 'email', false, 254);
    addField('Comment', 'body', 'textarea', true, 1200);

    const trap = document.createElement('input');
    trap.type = 'text';
    trap.name = 'website';
    trap.tabIndex = -1;
    trap.autocomplete = 'off';
    trap.setAttribute('aria-hidden', 'true');
    trap.className = 'community-honeypot';
    form.appendChild(trap);

    const submit = element('button', 'btn btn-ink', 'Submit comment for review');
    submit.type = 'submit';
    form.appendChild(submit);
    const status = element('p', 'community-comment-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    form.appendChild(status);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      if (trap.value) {
        form.reset();
        setStatus(status, 'Thanks—your comment was submitted for review.', 'success');
        return;
      }
      const body = form.elements.namedItem('body').value.trim();
      const displayName = form.elements.namedItem('display_name').value.trim();
      const email = form.elements.namedItem('author_email').value.trim();
      if (body.length < 2 || displayName.length < 2 || !email) {
        setStatus(status, 'Please complete each field before submitting.', 'error');
        return;
      }
      submit.disabled = true;
      setStatus(status, 'Submitting for review…');
      try {
        await request('community_comments', {
          method: 'POST',
          body: { post_id: postId, body, display_name: displayName, author_email: email }
        });
        form.reset();
        setStatus(status, 'Thank you. Your comment is waiting for moderation and will appear after approval.', 'success');
      } catch (error) {
        console.error('Community comment submission failed', error.status || error.message);
        setStatus(status, 'We could not submit your comment right now. Please try again later.', 'error');
      } finally {
        submit.disabled = false;
      }
    });
    return form;
  }

  function renderComment(comment) {
    const wrapper = element('div', 'community-comment');
    const meta = element('div', 'community-comment-meta');
    const name = element('strong', '', comment.display_name || 'Seller');
    meta.append(name);
    const date = dateText(comment.created_at);
    if (date) meta.append(document.createTextNode(` · ${date}`));
    wrapper.append(meta, element('p', 'community-comment-body', comment.body || ''));
    return wrapper;
  }

  function renderPost(post, comments, reactionCounts) {
    const card = element('article', 'community-post');
    const meta = element('div', 'community-post-meta');
    meta.append(element('span', 'community-author', post.display_name || 'Seller'));
    const date = dateText(post.created_at);
    if (date) meta.append(document.createTextNode(` · ${date}`));
    const title = element('h4', '', post.title || 'Community question');
    const body = element('p', 'community-post-body', post.body || '');
    const actions = element('div', 'community-actions');
    const counts = reactionCounts[post.id] || {};
    actions.append(
      createReactionButton(post.id, 'love', '❤️', 'Love', counts.love || 0),
      createReactionButton(post.id, 'like', '👍', 'Helpful', counts.like || 0)
    );
    const commentsButton = element('button', 'community-action');
    commentsButton.type = 'button';
    commentsButton.setAttribute('aria-expanded', 'false');
    const commentIcon = element('span', '', '💬');
    commentIcon.setAttribute('aria-hidden', 'true');
    commentsButton.append(commentIcon, element('span', '', 'Comments'), element('strong', '', String(comments.length)));

    const commentPanel = element('div', 'community-comment-panel');
    commentPanel.hidden = true;
    const commentList = element('div', 'community-comment-list');
    if (comments.length) comments.forEach(comment => commentList.appendChild(renderComment(comment)));
    else commentList.appendChild(element('p', 'community-board-note', 'No approved comments yet. You can start the conversation.'));
    commentPanel.append(commentList, makeCommentForm(post.id));

    commentsButton.addEventListener('click', () => {
      const open = commentsButton.getAttribute('aria-expanded') === 'true';
      commentsButton.setAttribute('aria-expanded', String(!open));
      commentPanel.hidden = open;
    });

    actions.appendChild(commentsButton);
    card.append(meta, title, body, actions, commentPanel);
    return card;
  }

  async function loadFeed() {
    if (refreshButton) refreshButton.disabled = true;
    emptyState('Loading community discussions…');
    try {
      const posts = await request('community_posts', {
        params: { select: 'id,title,body,display_name,created_at', order: 'created_at.desc', limit: '40' }
      });
      if (!Array.isArray(posts) || posts.length === 0) {
        emptyState('No approved discussions yet. Be the first to ask a question—your post will appear after moderation.');
        return;
      }
      const ids = posts.map(post => post.id);
      const idFilter = `in.(${ids.join(',')})`;
      const [comments, reactions] = await Promise.all([
        request('community_comments', {
          params: { select: 'id,post_id,body,display_name,created_at', post_id: idFilter, order: 'created_at.asc', limit: '500' }
        }),
        request('community_reaction_counts', {
          params: { select: 'post_id,reaction,reaction_count', post_id: idFilter }
        })
      ]);
      const commentsByPost = {};
      (Array.isArray(comments) ? comments : []).forEach(comment => {
        (commentsByPost[comment.post_id] ||= []).push(comment);
      });
      const reactionsByPost = {};
      (Array.isArray(reactions) ? reactions : []).forEach(row => {
        (reactionsByPost[row.post_id] ||= {})[row.reaction] = Number(row.reaction_count) || 0;
      });
      feed.replaceChildren(...posts.map(post => renderPost(post, commentsByPost[post.id] || [], reactionsByPost)));
    } catch (error) {
      console.error('Community feed could not load', error.status || error.message);
      emptyState('We could not load the discussion feed. Please refresh and try again.');
    } finally {
      if (refreshButton) refreshButton.disabled = false;
    }
  }

  postForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!postForm.reportValidity()) return;
    const title = postForm.elements.namedItem('title').value.trim();
    const body = postForm.elements.namedItem('body').value.trim();
    const displayName = postForm.elements.namedItem('display_name').value.trim();
    const email = postForm.elements.namedItem('author_email').value.trim();
    const trap = postForm.elements.namedItem('website');
    if (trap && trap.value) {
      postForm.reset();
      setStatus(postStatus, 'Thank you. Your question was submitted for review.', 'success');
      return;
    }
    if (title.length < 5 || body.length < 10 || displayName.length < 2 || !email) {
      setStatus(postStatus, 'Please complete each field with the minimum detail shown.', 'error');
      return;
    }
    const submit = postForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    setStatus(postStatus, 'Submitting your question for moderation…');
    try {
      await request('community_posts', {
        method: 'POST',
        body: { title, body, display_name: displayName, author_email: email }
      });
      postForm.reset();
      setStatus(postStatus, 'Thank you. Your question is waiting for moderation and will appear after approval.', 'success');
    } catch (error) {
      console.error('Community post submission failed', error.status || error.message);
      setStatus(postStatus, 'We could not submit your question right now. Please try again later.', 'error');
    } finally {
      submit.disabled = false;
    }
  });

  if (refreshButton) refreshButton.addEventListener('click', loadFeed);
  loadFeed();
})();
