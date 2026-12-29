// Server-side RLS remains authoritative. Demo state is never read or written here.
export async function mountSchoolOperations(root, { url, key, token, schoolId, roles = [] }) {
  const node = (tag, label) => {
    const el = document.createElement(tag);
    if (label !== undefined) el.textContent = label;
    return el;
  };
  const admin = roles.some(r => ['owner', 'administrator'].includes(r));
  const publisher = admin || roles.some(r => ['principal', 'vice_principal'].includes(r));
  const aud = ['owner','principal','vice_principal','administrator','receptionist','accountant','hr_manager','teacher','student','parent','librarian','transport_manager','driver','exam_officer','support_staff','nurse'];
  if (!/^[a-f0-9-]{36}$/i.test(schoolId || '') || !token) {
    root.replaceChildren(node('p', 'Select a school and sign in to see its announcements.'));
    return;
  }
  const school = 'school_id=eq.' + encodeURIComponent(schoolId);
  async function api(path, method = 'GET', body) {
    const res = await fetch(new URL('/rest/v1/' + path, url), {
      method, credentials: 'omit', cache: 'no-store',
      headers: { apikey: key, Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json', Prefer: 'return=representation' },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw Object.assign(new Error('The request was not accepted.'), { code: data?.code });
    return data;
  }
  const section = node('section');
  const messages = node('div');
  const status = node('p', 'Loading school announcements…');
  status.setAttribute('role', 'status');
  section.append(node('h2', 'School announcements'), status, messages);
  root.replaceChildren(section);
  const input = (form, caption, tag, props) => {
    const label = node('label', caption + ' ');
    const field = Object.assign(node(tag), props);
    label.append(field); form.append(label); return field;
  };
  const select = (form, caption, choices) => {
    const field = input(form, caption, 'select', {});
    for (const [value, label] of choices) field.add(new Option(label, value));
    return field;
  };
  const submit = (form, label, fn) => {
    const button = node('button', label); button.type = 'submit'; form.append(button);
    form.addEventListener('submit', async ev => {
      ev.preventDefault(); button.disabled = true;
      try { await fn(); } catch { status.textContent = 'Could not save. Check your access and try again.'; }
      finally { button.disabled = false; }
    });
  };
  async function inbox() {
    const [notices, receipts] = await Promise.all([
      api('school_announcements?' + school + '&select=id,title,body,audience,published_at&order=published_at.desc,id.desc&limit=50'),
      api('school_announcement_receipts?' + school + '&select=announcement_id,read_at&order=read_at.desc&limit=1000')
    ]);
    const ids = new Set(receipts.map(r => r.announcement_id));
    messages.replaceChildren();
    for (const row of notices) {
      const article = node('article'), meta = node('p',
        (row.audience || 'Whole school').replaceAll('_',' ') + ' · ' + new Date(row.published_at).toLocaleString());
      article.append(node('h3', row.title), meta, node('p', row.body));
      const action = node('button', ids.has(row.id) ? 'Read' : 'Mark as read');
      action.type = 'button'; action.disabled = ids.has(row.id);
      action.onclick = async () => {
        action.disabled = true;
        try { await api('school_announcement_receipts', 'POST', { school_id: schoolId, announcement_id: row.id }); }
        catch (e) {
          if (e.code !== '23505') { action.disabled = false; status.textContent = 'Could not mark as read.'; return; }
        }
        action.textContent = 'Read'; status.textContent = 'Marked as read.';
      };
      article.append(action); messages.append(article);
    }
    status.textContent = notices.length ? 'Showing up to 50 recent announcements.' : 'No announcements yet.';
  }
  if (publisher) {
    const form = node('form');
    form.append(node('h3','Publish a notice'));
    const title = input(form, 'Title', 'input', { required: true, maxLength: 160 });
    const body = input(form, 'Message', 'textarea', { required: true, maxLength: 4000 });
    const audience = select(form, 'Audience', [['','Whole school'], ...aud.map(r => [r,r.replaceAll('_',' ')])]);
    submit(form, 'Publish', async () => {
      await api('school_announcements','POST',{school_id:schoolId,title:title.value.trim(),body:body.value.trim(),audience:audience.value || null});
      form.reset();
      try { await inbox(); status.textContent = 'Published.'; }
      catch { status.textContent = 'Published, but could not reload the inbox.'; }
    });
    section.prepend(form);
  }
  if (admin) {
    try {
      const [branches, prefs] = await Promise.all([
        api('school_branches?' + school + '&select=id,name&order=name'),
        api('school_branch_preferences?' + school + '&select=branch_id,public_label,contact_email')
      ]);
      if (branches.length) {
        const form = node('form'); form.append(node('h3','Branch contact settings'));
        const b = select(form,'Branch',branches.map(x => [x.id,x.name]));
        const label = input(form,'Display label','input',{required:true,maxLength:120});
        const email = input(form,'Office email','input',{type:'email',maxLength:254});
        const byBranch = new Map(prefs.map(x => [x.branch_id,x]));
        function populate() { const value = byBranch.get(b.value); label.value = value?.public_label || ''; email.value = value?.contact_email || ''; }
        b.onchange = populate; populate();
        submit(form,'Save branch settings',async () => {
          const id = b.value, values = {public_label:label.value.trim(),contact_email:email.value.trim() || null};
          const saved = byBranch.has(id)
            ? await api('school_branch_preferences?' + school + '&branch_id=eq.' + encodeURIComponent(id),'PATCH',values)
            : await api('school_branch_preferences','POST',{school_id:schoolId,branch_id:id,...values});
          if (saved?.length !== 1) throw new Error('Not written');
          byBranch.set(id,saved[0]); status.textContent = 'Branch settings saved.';
        });
        section.append(form);
      }
    } catch { section.append(node('p','Branch settings could not be loaded.')); }
  }
  try { await inbox(); } catch { status.textContent = 'Could not load this school’s announcements.'; }
}
