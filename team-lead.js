// Data is kept in localStorage for now. Replace load/save with API calls once the backend is ready.
const KEY = 'teamLeadData';
const PROGRESS = { 'Pending': 0, 'In Progress': 50, 'Completed': 100 };

const sample = {
  users: [
    { id: 'u1', name: 'Asha', email: 'asha@example.com', role: 'Developer' },
    { id: 'u2', name: 'Ravi', email: 'ravi@example.com', role: 'Tester' }
  ],
  teams: [{ id: 't1', name: 'Frontend Team', members: ['u1', 'u2'] }],
  tasks: [
    { id: 'k1', title: 'Login page', desc: 'Build login UI', priority: 'High', due: '2026-12-20', status: 'Pending', teamId: '', userId: '' }
  ],
  activity: []
};

let db = load();

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || structuredClone(sample);
  } catch {
    return structuredClone(sample);
  }
}

function save(message) {
  if (message) {
    db.activity.unshift(`${new Date().toLocaleString()} - ${message}`);
    db.activity = db.activity.slice(0, 10);
  }
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {}
  render();
}

const $ = id => document.getElementById(id);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const userName = id => db.users.find(u => u.id === id)?.name || 'Unassigned';
const teamName = id => db.teams.find(t => t.id === id)?.name || '-';
const options = (list, label, placeholder) =>
  `<option value="">${placeholder}</option>` +
  list.map(x => `<option value="${x.id}">${esc(x[label])}</option>`).join('');
const actions = (type, id) =>
  `<button data-action="edit-${type}" data-id="${id}">Edit</button>
   <button class="danger" data-action="delete-${type}" data-id="${id}">Delete</button>`;
const empty = cols => `<tr><td colspan="${cols}">No records yet</td></tr>`;

// ---------- Sidebar navigation ----------
document.querySelectorAll('.sidebar button').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.sidebar button, .view').forEach(el => el.classList.remove('active'));
    btn.classList.add('active');
    $(btn.dataset.view).classList.add('active');
  };
});

// ---------- Forms ----------
$('userForm').onsubmit = e => {
  e.preventDefault();
  const id = $('userId').value;
  const data = { name: $('userName').value.trim(), email: $('userEmail').value.trim(), role: $('userRole').value };
  if (db.users.some(u => u.email === data.email && u.id !== id)) return alert('Email already exists');
  if (id) Object.assign(db.users.find(u => u.id === id), data);
  else db.users.push({ id: uid(), ...data });
  e.target.reset();
  save(`${id ? 'Updated' : 'Added'} user ${data.name}`);
};

$('teamForm').onsubmit = e => {
  e.preventDefault();
  const id = $('teamId').value;
  const members = [...document.querySelectorAll('#memberChecks input:checked')].map(c => c.value);
  const data = { name: $('teamName').value.trim(), members };
  if (id) {
    Object.assign(db.teams.find(t => t.id === id), data);
    // Unassign tasks from people removed from this team
    db.tasks.forEach(k => {
      if (k.teamId === id && !members.includes(k.userId)) unassign(k);
    });
  } else db.teams.push({ id: uid(), ...data });
  e.target.reset();
  save(`${id ? 'Updated' : 'Created'} team ${data.name}`);
};

$('taskForm').onsubmit = e => {
  e.preventDefault();
  const id = $('taskId').value;
  const data = {
    title: $('taskTitle').value.trim(), desc: $('taskDesc').value.trim(),
    priority: $('taskPriority').value, due: $('taskDue').value
  };
  if (id) Object.assign(db.tasks.find(k => k.id === id), data);
  else db.tasks.push({ id: uid(), ...data, status: 'Pending', teamId: '', userId: '' });
  e.target.reset();
  save(`${id ? 'Updated' : 'Created'} task ${data.title}`);
};

// A reset button does not clear hidden inputs, so clear them here
['user', 'team', 'task'].forEach(type => {
  $(`${type}Form`).onreset = () => { $(`${type}Id`).value = ''; };
});

// Show only the selected team's members
$('assignTeam').onchange = () => {
  const team = db.teams.find(t => t.id === $('assignTeam').value);
  const members = db.users.filter(u => team?.members.includes(u.id));
  $('assignUser').innerHTML = options(members, 'name', 'Select member');
};

$('assignForm').onsubmit = e => {
  e.preventDefault();
  const task = db.tasks.find(k => k.id === $('assignTask').value);
  task.teamId = $('assignTeam').value;
  task.userId = $('assignUser').value;
  e.target.reset();
  save(`Assigned "${task.title}" to ${userName(task.userId)}`);
};

$('statusFilter').onchange = render;

function unassign(task) {
  task.teamId = '';
  task.userId = '';
}

// ---------- Edit / Delete buttons ----------
document.addEventListener('click', e => {
  const { action, id } = e.target.dataset;
  if (!action) return;
  const [verb, type] = action.split('-');

  if (verb === 'edit') {
    if (type === 'user') {
      const u = db.users.find(x => x.id === id);
      $('userId').value = u.id; $('userName').value = u.name;
      $('userEmail').value = u.email; $('userRole').value = u.role;
    } else if (type === 'team') {
      const t = db.teams.find(x => x.id === id);
      $('teamId').value = t.id; $('teamName').value = t.name;
      document.querySelectorAll('#memberChecks input').forEach(c => c.checked = t.members.includes(c.value));
    } else {
      const k = db.tasks.find(x => x.id === id);
      $('taskId').value = k.id; $('taskTitle').value = k.title; $('taskDesc').value = k.desc;
      $('taskPriority').value = k.priority; $('taskDue').value = k.due;
    }
    return;
  }

  if (!confirm('Are you sure?')) return;
  if (type === 'user') {
    db.users = db.users.filter(u => u.id !== id);
    db.teams.forEach(t => t.members = t.members.filter(m => m !== id));
    db.tasks.filter(k => k.userId === id).forEach(unassign);
  } else if (type === 'team') {
    db.teams = db.teams.filter(t => t.id !== id);
    db.tasks.filter(k => k.teamId === id).forEach(unassign);
  } else if (type === 'task') {
    db.tasks = db.tasks.filter(k => k.id !== id);
  } else {
    unassign(db.tasks.find(k => k.id === id));
  }
  // Clear forms so a deleted record cannot be saved again
  ['userForm', 'teamForm', 'taskForm'].forEach(f => $(f).reset());
  save(verb === 'delete' ? `Deleted a ${type}` : 'Removed an assignment');
});

// ---------- Status change ----------
$('statusRows').onchange = e => {
  const task = db.tasks.find(k => k.id === e.target.dataset.id);
  task.status = e.target.value;
  save(`"${task.title}" marked ${task.status}`);
};

// ---------- Render ----------
function render() {
  $('userRows').innerHTML = db.users.map(u =>
    `<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${u.role}</td><td>${actions('user', u.id)}</td></tr>`
  ).join('') || empty(4);

  $('memberChecks').innerHTML = db.users.map(u =>
    `<label><input type="checkbox" value="${u.id}"> ${esc(u.name)}</label>`
  ).join('') || 'Add users first';

  $('teamCards').innerHTML = db.teams.map(t =>
    `<div class="card"><h3>${esc(t.name)}</h3>
     <p>${t.members.map(m => esc(userName(m))).join(', ') || 'No members'}</p><br>
     ${actions('team', t.id)}</div>`
  ).join('');

  $('taskRows').innerHTML = db.tasks.map(k =>
    `<tr><td>${esc(k.title)}</td><td>${esc(k.desc)}</td><td>${k.priority}</td><td>${k.due}</td><td>${actions('task', k.id)}</td></tr>`
  ).join('') || empty(5);

  $('assignTask').innerHTML = options(db.tasks.filter(k => !k.userId), 'title', 'Select task');
  $('assignTeam').innerHTML = options(db.teams, 'name', 'Select team');
  $('assignUser').innerHTML = options([], 'name', 'Select member');

  const assigned = db.tasks.filter(k => k.userId);
  $('assignRows').innerHTML = assigned.map(k =>
    `<tr><td>${esc(k.title)}</td><td>${esc(teamName(k.teamId))}</td><td>${esc(userName(k.userId))}</td>
     <td><button class="danger" data-action="remove-assignment" data-id="${k.id}">Unassign</button></td></tr>`
  ).join('') || empty(4);

  const count = s => db.tasks.filter(k => k.status === s).length;
  $('statusSummary').innerHTML = Object.keys(PROGRESS).map(s =>
    `<div class="card"><p>${s}</p><p class="stat">${count(s)}</p></div>`
  ).join('');

  const filter = $('statusFilter').value;
  $('statusRows').innerHTML = db.tasks.filter(k => filter === 'All' || k.status === filter).map(k =>
    `<tr><td>${esc(k.title)}</td><td>${esc(userName(k.userId))}</td><td>${k.due}</td>
     <td><select data-id="${k.id}">${Object.keys(PROGRESS).map(s =>
       `<option ${s === k.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td></tr>`
  ).join('') || empty(4);

  const overall = db.tasks.length
    ? Math.round(db.tasks.reduce((sum, k) => sum + PROGRESS[k.status], 0) / db.tasks.length) : 0;
  $('overall').innerHTML = `<b>Overall progress: ${overall}%</b><div class="bar"><div style="width:${overall}%"></div></div>`;

  const today = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD
  $('trackList').innerHTML = db.tasks.map(k => {
    const late = k.due < today && k.status !== 'Completed' ? ' - <b style="color:#dc2626">Overdue</b>' : '';
    return `<div class="card">${esc(k.title)} (${esc(userName(k.userId))}) - ${k.status}${late}
      <div class="bar"><div style="width:${PROGRESS[k.status]}%"></div></div></div>`;
  }).join('') || '<p>No tasks yet</p>';

  $('activity').innerHTML = db.activity.map(a => `<li>${esc(a)}</li>`).join('') || '<li>No activity yet</li>';
}

render();