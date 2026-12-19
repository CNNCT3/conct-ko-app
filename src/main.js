import { createClient } from '@supabase/supabase-js';
{
/* ---------- helpers ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const iso = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
const today = () => iso(new Date());
const pd = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y, (m||1)-1, d||1); };
const addD = (s,n) => { const d = pd(s); d.setDate(d.getDate()+n); return iso(d); };
const diff = (a,b) => Math.round((pd(b)-pd(a))/864e5);
const fd = s => s ? pd(s).toLocaleDateString('en-GB',{day:'numeric',month:'short'}) : '—';
const fdy = s => s ? pd(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : '—';
const fdl = s => pd(s).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
const money = n => { const v = Math.abs(+n||0), d = Number.isInteger(Math.round(v*100)/100) ? 0 : 2; return (n<0?'−':'') + '£' + v.toLocaleString('en-GB',{minimumFractionDigits:d, maximumFractionDigits:d}); };
const ym = () => today().slice(0,7);
const monthName = m => pd(m+'-01').toLocaleDateString('en-GB',{month:'long',year:'numeric'});
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const tag = (t,k='') => t ? `<span class="tag ${k}">${esc(t)}</span>` : '';
const op = (c,id) => `role="button" tabindex="0" data-open="1" data-c="${c}" data-id="${esc(id)}"`;
const row = (c,id,main,sub,right='',cls='') => `<div class="row ${cls}" ${op(c,id)}><span class="rm"><b>${esc(main)}</b>${sub?`<span class="sub">${esc(sub)}</span>`:''}</span>${right?`<span class="rr">${right}</span>`:''}</div>`;
const join = (...a) => a.filter(x => x && x !== '—').join(' · ');
let tt;
function toast(m){ const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2800); }

/* ---------- schema ---------- */
const CT = ['Private landlord','Developer / investor','Commercial owner','Council / housing association'];
const AREA = ['East London','South London','North London','West London','Central London','Outside London'];
const SERV = ['Full management','Vacant property','Short-let'];
const TRADES = ['Gas engineer','Plumber','Electrician','Cleaner','Handyman','Locksmith','Builder','Roofer','Gardener','Security','Other'];
const JOBCAT = ['Plumbing','Electrical','Gas / heating','Cleaning','General repair','Security','Garden','Pest control','Other'];
const TXCAT = ['Short-let booking','Management fee','Vacant property fee','Landlord payout','Maintenance','Cleaning & linen','Contractor payment','Supplies','Other'];
const S = {
  properties:{one:'property', many:'properties', t:d=>d.address||'Untitled property', f:[
    {k:'address',l:'Address',req:1},
    {k:'postcode',l:'Postcode'},
    {k:'area',l:'Area',t:'select',o:AREA},
    {k:'landlordId',l:'Landlord',t:'ref',c:'landlords'},
    {k:'service',l:'Service',t:'select',o:SERV,req:1},
    {k:'status',l:'Status',t:'select',o:['Onboarding','Active','Paused','Ended'],def:'Onboarding'},
    {k:'kind',l:'Property type',t:'select',o:['Flat','House','HMO','Commercial unit','Block','Land','Other']},
    {k:'beds',l:'Bedrooms',t:'number'},
    {k:'nightly',l:'Nightly rate (£)',t:'number',w:['service',['Short-let']]},
    {k:'monthlyFee',l:'Monthly fee (£)',t:'number',w:['service',['Full management','Vacant property']]},
    {k:'visitEvery',l:'Visit every (days)',t:'number',w:['service',['Vacant property']],def:7},
    {k:'gas',l:'Gas safety expires',t:'date'},
    {k:'eicr',l:'EICR expires',t:'date'},
    {k:'epc',l:'EPC expires',t:'date'},
    {k:'insurance',l:'Insurance renews',t:'date'},
    {k:'access',l:'Keys & access',t:'textarea'},
    {k:'notes',l:'Notes',t:'textarea'}]},
  landlords:{one:'landlord', many:'landlords', t:d=>d.name||'Unnamed landlord', f:[
    {k:'name',l:'Name',req:1},
    {k:'type',l:'Client type',t:'select',o:CT},
    {k:'company',l:'Company'},
    {k:'email',l:'Email',t:'email'},
    {k:'phone',l:'Phone',t:'tel'},
    {k:'address',l:'Correspondence address'},
    {k:'fee',l:'Management fee (%)',t:'number'},
    {k:'notes',l:'Notes',t:'textarea'}]},
  bookings:{one:'booking', many:'bookings', t:d=>(eff() === 'landlord' ? 'Stay' : d.guest||'Guest') + ' · ' + fd(d.checkIn), f:[
    {k:'propertyId',l:'Property',t:'ref',c:'properties',req:1},
    {k:'guest',l:'Guest name',req:1},
    {k:'channel',l:'Booked via',t:'select',o:['Airbnb','Booking.com','Vrbo','Direct','Other'],def:'Airbnb'},
    {k:'checkIn',l:'Check-in',t:'date',req:1},
    {k:'checkOut',l:'Check-out',t:'date',req:1},
    {k:'guests',l:'Guests',t:'number'},
    {k:'total',l:'Booking total (£)',t:'number'},
    {k:'status',l:'Status',t:'select',o:['Enquiry','Confirmed','Checked in','Completed','Cancelled'],def:'Confirmed'},
    {k:'notes',l:'Notes',t:'textarea'}]},
  jobs:{one:'job', many:'jobs', t:d=>d.title||'Maintenance job', f:[
    {k:'title',l:'What needs doing',req:1},
    {k:'propertyId',l:'Property',t:'ref',c:'properties',req:1},
    {k:'contractorId',l:'Contractor',t:'ref',c:'contractors'},
    {k:'category',l:'Category',t:'select',o:JOBCAT},
    {k:'priority',l:'Priority',t:'select',o:['Urgent','High','Normal','Low'],def:'Normal'},
    {k:'status',l:'Status',t:'select',o:['Reported','Quoted','Booked','In progress','Done','Invoiced'],def:'Reported'},
    {k:'reported',l:'Reported',t:'date',def:'TODAY'},
    {k:'due',l:'Due by',t:'date'},
    {k:'cost',l:'Cost (£)',t:'number'},
    {k:'billing',l:'Who pays',t:'select',o:['Recharge to landlord','Our cost','Guest damage claim']},
    {k:'notes',l:'Notes',t:'textarea'}]},
  inspections:{one:'inspection', many:'inspections', t:d=>(d.kind||'Inspection') + ' · ' + fd(d.date), f:[
    {k:'propertyId',l:'Property',t:'ref',c:'properties',req:1},
    {k:'kind',l:'Type',t:'select',o:['Vacant property visit','Routine inspection','Turnover check','Check-in report','Check-out report','Inventory'],def:'Vacant property visit'},
    {k:'date',l:'Date',t:'date',req:1,def:'TODAY'},
    {k:'inspector',l:'Inspector'},
    {k:'status',l:'Status',t:'select',o:['Scheduled','Done','Missed'],def:'Scheduled'},
    {k:'outcome',l:'Outcome',t:'select',o:['All good','Minor issues','Action needed']},
    {k:'notes',l:'Notes & findings',t:'textarea'}]},
  contractors:{one:'contractor', many:'contractors', t:d=>d.name||'Unnamed contractor', f:[
    {k:'name',l:'Name',req:1},
    {k:'trade',l:'Trade',t:'select',o:TRADES},
    {k:'company',l:'Company'},
    {k:'phone',l:'Phone',t:'tel'},
    {k:'email',l:'Email',t:'email'},
    {k:'vetted',l:'Vetting',t:'select',o:['Vetted','Pending checks','Not vetted'],def:'Pending checks'},
    {k:'insurance',l:'Insurance expires',t:'date'},
    {k:'rate',l:'Rate'},
    {k:'rating',l:'Rating (out of 5)',t:'select',o:['5','4','3','2','1']},
    {k:'areas',l:'Areas covered'},
    {k:'notes',l:'Notes',t:'textarea'}]},
  leads:{one:'lead', many:'leads', t:d=>d.name||'Unnamed lead', f:[
    {k:'name',l:'Name',req:1},
    {k:'company',l:'Company'},
    {k:'type',l:'Client type',t:'select',o:CT},
    {k:'area',l:'Area',t:'select',o:AREA},
    {k:'service',l:'Interested in',t:'select',o:[...SERV,'Not sure yet']},
    {k:'source',l:'Source',t:'select',o:['Outreach email','Referral','Website','Phone','Networking','Other'],def:'Outreach email'},
    {k:'stage',l:'Stage',t:'select',o:['New','Contacted','Replied','Meeting','Proposal','Won','Lost'],def:'New'},
    {k:'email',l:'Email',t:'email'},
    {k:'phone',l:'Phone',t:'tel'},
    {k:'followUp',l:'Next follow-up',t:'date'},
    {k:'value',l:'Est. monthly value (£)',t:'number'},
    {k:'notes',l:'Notes',t:'textarea'}]},
  transactions:{one:'transaction', many:'transactions', t:d=>d.description||d.category||'Transaction', f:[
    {k:'date',l:'Date',t:'date',req:1,def:'TODAY'},
    {k:'kind',l:'Type',t:'select',o:['Income','Expense','Landlord payout'],req:1,def:'Income'},
    {k:'category',l:'Category',t:'select',o:TXCAT},
    {k:'amount',l:'Amount (£)',t:'number',req:1},
    {k:'propertyId',l:'Property',t:'ref',c:'properties'},
    {k:'landlordId',l:'Landlord',t:'ref',c:'landlords'},
    {k:'description',l:'Description'},
    {k:'status',l:'Status',t:'select',o:['Paid','Pending'],def:'Paid'}]}
};
const C = Object.keys(S);
const FLOW = {jobs:['Reported','Quoted','Booked','In progress','Done','Invoiced'], leads:['New','Contacted','Replied','Meeting','Proposal','Won'], bookings:['Enquiry','Confirmed','Checked in','Completed'], inspections:['Scheduled','Done']};
const SK = {jobs:'status', leads:'stage', bookings:'status', inspections:'status'};
const TURN = [['tClean','Clean'],['tLinen','Linen'],['tRestock','Restock'],['tCheck','Check']];
const COMP = [['gas','Gas safety'],['eicr','EICR'],['epc','EPC'],['insurance','Insurance']];

/* ---------- data (Supabase) ---------- */
const SB_URL = import.meta.env.VITE_SUPABASE_URL, SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const sb = SB_URL && SB_KEY ? createClient(SB_URL, SB_KEY, {auth:{persistSession:true, autoRefreshToken:true, detectSessionInUrl:true}}) : null;

/* Roles: what each person can open. The database enforces the same limits (see supabase/schema.sql). */
const OPS = ['properties','bookings','jobs','inspections','contractors'];
const ROLES = {
  ceo:{label:'CEO', cols:C, views:['dashboard','properties','landlords','shortlets','maintenance','inspections','contractors','leads','accounts','team'], add:C},
  employee:{label:'Employee', cols:OPS, views:['dashboard','properties','shortlets','maintenance','inspections','contractors'], add:OPS},
  landlord:{label:'Landlord', cols:['properties','bookings','jobs','inspections','transactions','landlords','contractors'], views:['home','statements'], add:['jobs']}
};
const NAVL = {dashboard:'Dashboard', properties:'Properties', landlords:'Landlords', shortlets:'Short-lets', maintenance:'Maintenance', inspections:'Inspections', contractors:'Contractors', leads:'Leads', accounts:'Accounts', team:'Team', home:'Overview', statements:'Statements'};
const MONEY = {properties:{t:'property_money', key:'property_id', f:['nightly','monthlyFee']}, bookings:{t:'booking_money', key:'booking_id', f:['total']}};
const EXTRA = {bookings:['tClean','tLinen','tRestock','tCheck'], leads:['landlordId']};
// Fields each role doesn't see on screen.
const HIDE = {employee:{properties:['landlordId','monthlyFee','nightly'], bookings:['total']}, landlord:{bookings:['guest','notes','guests'], properties:['notes']}};
const LFORM = {jobs:['title','propertyId','category','priority','notes']};

let session = null, me = null, role = 'loading', preview = null;
const eff = () => preview ? preview.r : role;
const isCeo = () => eff() === 'ceo';
const canAdd = c => (ROLES[eff()]?.add || []).includes(c);
const vis = c => { const r = eff(); if (r === 'landlord' && LFORM[c]) return S[c].f.filter(f => LFORM[c].includes(f.k)); const h = HIDE[r]?.[c] || []; return S[c].f.filter(f => !h.includes(f.k)); };

const data = {}; C.forEach(c => data[c] = new Map());
let people = new Map();
const raw = c => [...data[c].values()];
function all(c){
  const r = eff();
  if (!(ROLES[r]?.cols || []).includes(c)) return [];
  let L = raw(c);
  if (preview?.r === 'employee' && HIDE.employee[c]){ const h = HIDE.employee[c]; L = L.map(d => { const o = {...d}; h.forEach(k => delete o[k]); return o; }); }
  if (preview?.r === 'landlord'){
    const l = preview.l, P = new Set(raw('properties').filter(p => p.landlordId === l).map(p => p.id));
    if (c === 'properties') L = L.filter(p => P.has(p.id));
    else if (c === 'landlords') L = L.filter(x => x.id === l);
    else if (c === 'transactions') L = L.filter(x => x.landlordId === l || P.has(x.propertyId));
    else if (c === 'contractors'){ const K = new Set(raw('jobs').filter(j => P.has(j.propertyId)).map(j => j.contractorId)); L = L.filter(k => K.has(k.id)); }
    else L = L.filter(x => P.has(x.propertyId));
  }
  return L;
}
const get = (c,id) => id ? all(c).find(d => d.id === id) : undefined;
const pN = id => get('properties',id)?.address || '—';
const lN = id => get('landlords',id)?.name || '—';
const cN = id => get('contractors',id)?.name || 'No contractor yet';
const openJob = j => !['Done','Invoiced'].includes(j.status);
const liveLead = l => !['Won','Lost'].includes(l.stage);
const liveBk = b => b.status !== 'Cancelled';
const nights = b => b.checkIn && b.checkOut ? Math.max(0, diff(b.checkIn, b.checkOut)) : 0;
const tDone = b => TURN.every(([k]) => b[k]);
const tLeft = b => TURN.filter(([k]) => !b[k]).map(([,l]) => l.toLowerCase()).join(', ');
const nextOf = (c,d) => { const f = FLOW[c]; if (!f) return null; const i = f.indexOf(d[SK[c]]); return i >= 0 && i < f.length-1 ? f[i+1] : null; };
let mode = 'loading', slow = false, lost = false;
const got = new Set();

const snake = k => k.replace(/[A-Z]/g, c => '_' + c.toLowerCase());
const camel = k => k.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
function fromRow(r){ const o = {}; for (const [k, v] of Object.entries(r)) if (v !== null) o[camel(k)] = v; o.updated = Date.parse(o.updatedAt || '') || 0; return o; }
function toRow(c, obj){ const keys = new Set([...S[c].f.map(f => f.k), ...(EXTRA[c] || [])]), money = MONEY[c]?.f || [], row = {};
  for (const [k, v] of Object.entries(obj)) if (keys.has(k) && !money.includes(k)) row[snake(k)] = v === '' || v === undefined ? null : v;
  if (obj.demo === true) row.demo = true; return row; }
function moneyRow(c, obj){ const m = MONEY[c]; if (!m || role !== 'ceo') return null; const row = {}; let any = false;
  m.f.forEach(k => { if (k in obj){ any = true; row[snake(k)] = obj[k] === '' || obj[k] === undefined ? null : obj[k]; } }); return any ? row : null; }

async function fetchAll(t){ const out = []; for (let from = 0; ; from += 1000){ const {data:rows, error} = await sb.from(t).select('*').range(from, from + 999); if (error) throw error; out.push(...rows); if (rows.length < 1000) break; } return out; }
async function load(c){
  const rows = await fetchAll(c), m = new Map(); rows.forEach(r => { const o = fromRow(r); m.set(o.id, o); });
  const mt = MONEY[c]; if (mt && role !== 'employee'){ try { (await fetchAll(mt.t)).forEach(r => { const d = m.get(r[mt.key]); if (d) mt.f.forEach(k => { const v = r[snake(k)]; if (v !== null) d[k] = v; }); }); } catch (e) {} }
  data[c] = m; got.add(c);
}
async function loadPeople(){ if (role !== 'ceo') return; const {data:rows} = await sb.from('profiles').select('*').order('created_at'); people = new Map((rows || []).map(r => [r.id, fromRow(r)])); }
const timers = {};
function reload(c){ clearTimeout(timers[c]); timers[c] = setTimeout(async () => { try { if (c === 'profiles'){ await loadMe(); await loadPeople(); } else await load(c); } catch (e) {} paint(); }, 250); }
const RT = {property_money:'properties', booking_money:'bookings'};
let channel = null;
function listen(){
  if (channel) sb.removeChannel(channel);
  channel = sb.channel('db').on('postgres_changes', {event:'*', schema:'public'}, p => reload(RT[p.table] || p.table))
    .subscribe(s => { if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT'){ lost = true; paint(); } else if (s === 'SUBSCRIBED' && lost){ lost = false; startData(); } });
}
async function startData(){
  got.clear(); C.forEach(c => data[c] = new Map());
  const cols = ROLES[role]?.cols || [];
  const timer = setTimeout(() => { if (got.size < cols.length){ slow = true; paint(); } }, 10000);
  await Promise.all([...cols.map(c => load(c).catch(() => got.add(c))), loadPeople().catch(() => {})]);
  clearTimeout(timer); slow = false; paint();
}
const loaded = () => mode === 'local' || (ROLES[role]?.cols || []).every(c => got.has(c));

function ready(){ if (mode !== 'live' || !ROLES[role]){ toast('Still connecting. Try again in a moment.'); const e = new Error('loading'); e.quiet = 1; throw e; } }
const chk = r => { if (r.error) throw r.error; return r; };
async function put(c, id, obj){
  ready();
  const row = toRow(c, obj), mrow = moneyRow(c, obj);
  if (id) chk(await sb.from(c).update(row).eq('id', id));
  else id = chk(await sb.from(c).insert(row).select('id').single()).data.id;
  if (mrow) chk(await sb.from(MONEY[c].t).upsert({[MONEY[c].key]: id, ...mrow}));
  await load(c); paint(); return id;
}
async function patch(c, id, obj){
  ready();
  const row = toRow(c, obj), mrow = moneyRow(c, obj);
  if (Object.keys(row).length) chk(await sb.from(c).update(row).eq('id', id));
  if (mrow) chk(await sb.from(MONEY[c].t).upsert({[MONEY[c].key]: id, ...mrow}));
  await load(c); paint();
}
async function remove(c, id){
  ready();
  const r = chk(await sb.from(c).delete().eq('id', id).select('id'));
  if (!r.data?.length){ const e = new Error('denied'); e.code = '42501'; throw e; }
  await load(c); paint();
}
function fail(e){
  if (e?.quiet) return;
  const m = String(e?.message || '');
  toast(e?.code === '42501' || /row-level security|permission/i.test(m) ? "You don't have permission to do that." : /Only the CEO|at least one CEO/.test(m) ? m : /check_out/.test(m) ? 'Check-out has to be after check-in.' : "Couldn't save. Check your connection and try again.");
}

/* ---------- sign-in and roles ---------- */
async function loadMe(){
  if (!session){ me = null; return; }
  const {data:row, error} = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
  if (error) throw error;
  me = row ? fromRow(row) : null;
  const r = me?.role && ROLES[me.role] ? me.role : 'none';
  if (r !== role){ role = r; preview = null; if (ROLES[role]) startData(); route(); }
  else drawWho();
}
async function boot(){
  if (!sb){ role = 'setup'; route(); return; }
  mode = 'live';
  const {data:{session:s}} = await sb.auth.getSession();
  session = s;
  sb.auth.onAuthStateChange((ev, s) => { const was = session?.user?.id; session = s; if ((s?.user?.id || null) !== (was || null)){ role = 'loading'; me = null; preview = null; C.forEach(c => data[c] = new Map()); got.clear(); if (s) loadMe().then(listen).catch(() => {}); else { role = 'signedout'; route(); } } });
  if (!session){ role = 'signedout'; route(); return; }
  try { await loadMe(); } catch (e){ role = 'error'; route(); return; }
  listen();
  if (!ROLES[role]) route();
}
let otpEmail = '';
async function signInPw(email, password){ const {error} = await sb.auth.signInWithPassword({email, password}); if (error) throw error; }
async function setPw(password){ const {error} = await sb.auth.updateUser({password}); if (error) throw error; }
async function sendCode(email){
  const {error} = await sb.auth.signInWithOtp({email, options:{emailRedirectTo: location.origin + location.pathname, shouldCreateUser:true}});
  if (error) throw error; otpEmail = email;
}
async function verifyCode(token){ const {error} = await sb.auth.verifyOtp({email:otpEmail, token, type:'email'}); if (error) throw error; }
async function signOut(){ await sb.auth.signOut(); }
const genPw = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint32Array(10)); return [...r].map(x => a[x % a.length]).join(''); };
async function teamAdmin(body){
  const {data, error} = await sb.functions.invoke('team-admin', {body});
  if (error){ let m = ''; try { m = (await error.context.json()).error; } catch (e) {} throw new Error(m || "Couldn't reach the server. Try again."); }
  if (data?.error) throw new Error(data.error); return data;
}
const shareText = (name, email, pw) => `Hi${name ? ' ' + name.split(' ')[0] : ''}, here's your login for the CNNCT & KO app.\n\nApp: ${location.origin}\nEmail: ${email}\nPassword: ${pw}\n\nOn iPhone, open it in Safari and tap Share, then Add to Home Screen. You can change your password under Password once you're in.`;
async function setAccess(id, fields){
  const row = {}; if ('role' in fields) row.role = fields.role || null; if ('landlordId' in fields) row.landlord_id = fields.landlordId || null; if ('fullName' in fields) row.full_name = fields.fullName;
  try { chk(await sb.from('profiles').update(row).eq('id', id)); await loadPeople(); paint(); toast('Access updated'); } catch (e){ fail(e); paint(); }
}

/* ---------- derived ---------- */
function compState(p){ let worst = 0; const notes = []; const t = today();
  COMP.forEach(([k,l]) => { if (!p[k]) return; const d = diff(t, p[k]); if (d < 0){ worst = 2; notes.push(l + ' expired ' + fd(p[k])); } else if (d <= 30){ worst = Math.max(worst,1); notes.push(l + ' due ' + fd(p[k])); } });
  return {worst, notes}; }
function visit(p){ const t = today(), every = +p.visitEvery || 7;
  const I = all('inspections').filter(i => i.propertyId === p.id && i.date);
  const last = I.filter(i => i.status === 'Done').map(i => i.date).sort().at(-1) || null;
  const sched = I.filter(i => i.status === 'Scheduled' && i.date >= t).map(i => i.date).sort()[0] || null;
  const due = last ? addD(last, every) : t;
  return {last, sched, due, late: diff(t, due), every}; }
function attention(){
  const t = today(), out = [];
  all('properties').filter(p => p.status !== 'Ended').forEach(p => {
    COMP.forEach(([k,l]) => { if (!p[k]) return; const d = diff(t, p[k]);
      if (d < 0) out.push({lvl:2, text:l + ' expired', sub:p.address, when:fd(p[k]), c:'properties', id:p.id, s:d});
      else if (d <= 30) out.push({lvl:1, text:`${l} due in ${d} day${d===1?'':'s'}`, sub:p.address, when:fd(p[k]), c:'properties', id:p.id, s:d}); });
    if (p.service === 'Vacant property' && p.status === 'Active'){ const v = visit(p);
      if (v.late < 0) out.push({lvl:v.sched?1:2, text:v.sched ? 'Visit overdue, booked for ' + fd(v.sched) : `Vacant visit overdue by ${-v.late} day${v.late===-1?'':'s'}`, sub:p.address, when:v.last ? 'Last ' + fd(v.last) : 'Never visited', c:'properties', id:p.id, s:v.late});
      else if (v.late <= 1 && !v.sched) out.push({lvl:1, text:'Vacant visit due ' + (v.late === 0 ? 'today' : 'tomorrow'), sub:p.address, when:'Last ' + fd(v.last), c:'properties', id:p.id, s:v.late}); }
  });
  all('jobs').filter(openJob).forEach(j => {
    if (j.priority === 'Urgent') out.push({lvl:2, text:'Urgent: ' + j.title, sub:join(pN(j.propertyId), cN(j.contractorId)), when:j.status, c:'jobs', id:j.id, s:-99});
    else if (j.due && j.due < t) out.push({lvl:1, text:'Overdue job: ' + j.title, sub:pN(j.propertyId), when:'Due ' + fd(j.due), c:'jobs', id:j.id, s:diff(t, j.due)});
    else if (!j.contractorId && j.priority === 'High') out.push({lvl:1, text:'Needs a contractor: ' + j.title, sub:pN(j.propertyId), when:j.status, c:'jobs', id:j.id, s:0});
  });
  all('bookings').filter(liveBk).forEach(b => {
    if (b.status === 'Enquiry') out.push({lvl:1, text:'Booking enquiry to confirm', sub:join(b.guest, pN(b.propertyId)), when:fd(b.checkIn), c:'bookings', id:b.id, s:diff(t, b.checkIn)});
    else if (b.checkOut && b.checkOut <= addD(t,1) && b.checkOut >= addD(t,-3) && !tDone(b)) out.push({lvl:b.checkOut <= t ? 2 : 1, text:'Turnover ' + (b.checkOut === t ? 'today' : b.checkOut < t ? 'not finished' : 'tomorrow') + ': ' + tLeft(b) + ' to do', sub:join(pN(b.propertyId), b.guest + ' checks out'), when:fd(b.checkOut), c:'bookings', id:b.id, s:diff(t, b.checkOut)});
  });
  all('leads').filter(liveLead).forEach(l => { if (l.followUp && l.followUp <= t) out.push({lvl:l.followUp < t ? 2 : 1, text:'Follow up with ' + l.name, sub:join(l.company || l.type, l.stage), when:l.followUp === t ? 'Today' : fd(l.followUp), c:'leads', id:l.id, s:diff(t, l.followUp)}); });
  all('contractors').forEach(k => { if (!k.insurance) return; const d = diff(t, k.insurance); if (d <= 30) out.push({lvl:d < 0 ? 2 : 1, text:k.name + "'s insurance " + (d < 0 ? 'has expired' : 'renews in ' + d + ' days'), sub:k.trade || '', when:fd(k.insurance), c:'contractors', id:k.id, s:d}); });
  return out.sort((a,b) => b.lvl - a.lvl || a.s - b.s);
}
const accTx = (m, l) => all('transactions').filter(x => (x.date || '').startsWith(m) && (!l || x.landlordId === l || get('properties', x.propertyId)?.landlordId === l)).sort((a,b) => (b.date||'').localeCompare(a.date||''));
function net(T){ const s = k => T.filter(x => x.kind === k).reduce((a,x) => a + (+x.amount||0), 0); const inc = s('Income'), exp = s('Expense'), pay = s('Landlord payout'); return {inc, exp, pay, net: inc - exp - pay}; }
const sign = x => x.kind === 'Income' ? '+' : '−';
function nightsIn(b, from, to){ if (!b.checkIn || !b.checkOut) return 0; const a = b.checkIn > from ? b.checkIn : from, z = b.checkOut < to ? b.checkOut : to; return Math.max(0, diff(a, z)); }

/* ---------- views ---------- */
let view = 'dashboard', q = '';
const flt = {properties:'All', shortlets:'Upcoming', maintenance:'Open', inspections:'Scheduled', contractors:'All', leads:'All'};
const acc = {m: ym(), l: ''};
const hit = (...v) => !q || v.some(x => String(x ?? '').toLowerCase().includes(q.toLowerCase()));
const newBtn = c => !canAdd(c) ? '' : `<button class="btn" data-act="new" data-c="${c}">+ New ${S[c].one}</button>`;
const empty = c => q || (flt[view] && !['All'].includes(flt[view])) ? '<p class="empty">Nothing matches.</p>' : `<div class="empty"><p style="margin:0">No ${S[c].many} yet.</p>${canAdd(c) ? `<button class="btn" data-act="new" data-c="${c}">+ Add a ${S[c].one}</button>` : ''}</div>`;
const nxt = (c,d) => { const n = canAdd(c) && eff() !== 'landlord' && nextOf(c,d); return n ? `<button class="btn ghost sm" data-act="next" data-c="${c}" data-id="${esc(d.id)}">${esc(n)} ›</button>` : ''; };
const prTag = p => tag(p, p === 'Urgent' ? 'red' : p === 'High' ? 'amb' : '');
const byAddr = (a,b) => (a.address||'').localeCompare(b.address||'');
const svcShort = {'Full management':'fully managed','Vacant property':'vacant','Short-let':'short-let'};

const V = {
  dashboard:{title:'Dashboard',
    hero(){ const t = today(), P = all('properties').filter(p => p.status !== 'Ended');
      const B = all('bookings').filter(liveBk), J = all('jobs').filter(openJob), urg = J.filter(j => j.priority === 'Urgent').length;
      const A = attention(), n = net(accTx(ym()));
      return {title: pd(t).toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}),
        sub: P.length ? `${P.length} propert${P.length===1?'y':'ies'} on the books: ` + SERV.map(s => P.filter(p => p.service === s).length + ' ' + svcShort[s]).join(', ') : 'Add your first property to get started',
        act: `<button class="btn ai" data-act="ask" data-p="Plan my day. What should I do first, and what can wait?">Plan my day with AI</button>`,
        figs: [[A.length, 'things need attention', A.some(a => a.lvl === 2)], [B.filter(b => b.checkIn >= t && b.checkIn <= addD(t,6)).length, 'check-ins this week'], [J.length, urg ? `open jobs, ${urg} urgent` : 'open jobs', urg > 0], ...(isCeo() ? [[all('leads').filter(liveLead).length, 'live leads'], [money(n.net), 'net this month', n.net < 0]] : [])]}; },
    body(){ const A = attention();
      const quick = `<div class="quick">${[['bookings','New booking'],['jobs','Log a job'],['inspections','Book a visit'],['leads','Add a lead'],['transactions','Add a transaction']].filter(([c]) => canAdd(c)).map(([c,l]) => `<button class="btn ghost sm" data-act="new" data-c="${c}">+ ${l}</button>`).join('')}</div>`;
      return quick + `<div class="cols"><section class="sec"><h2>Needs attention <span class="cnt">${A.length}</span></h2>${A.length ? `<div class="rows">${A.map(a => `<div class="row" ${op(a.c,a.id)}><span class="dot ${a.lvl===2?'red':''}"></span><span class="rm"><b>${esc(a.text)}</b><span class="sub">${esc(a.sub)}</span></span><span class="sub">${esc(a.when)}</span></div>`).join('')}</div>` : '<p class="empty">Nothing needs attention right now.</p>'}</section><section class="sec"><h2>Next 7 days</h2>${agenda()}</section></div>`; }},

  properties:{title:'Properties', col:'properties', search:1, chips:['All',...SERV],
    hero(){ const P = all('properties'); return {title:'Properties', sub:`${P.length} on the books`, act:newBtn('properties'),
      figs:[[P.filter(p => p.status === 'Active').length,'active'],[P.filter(p => p.status === 'Onboarding').length,'onboarding'],[P.filter(p => p.service === 'Vacant property' && p.status === 'Active' && visit(p).late < 0).length,'vacant visits overdue'],[P.filter(p => compState(p).worst === 2).length,'with expired certificates',P.some(p => compState(p).worst === 2)]]}; },
    body(){ let P = all('properties'); const f = flt.properties; if (f !== 'All') P = P.filter(p => p.service === f);
      P = P.filter(p => hit(p.address, p.postcode, p.area, lN(p.landlordId), p.service, p.status)).sort(byAddr);
      return P.length ? `<div class="rows">${P.map(p => { const cs = compState(p); return row('properties', p.id, p.address, join(p.postcode, p.area, lN(p.landlordId)), tag(p.service,'dark') + tag(p.status, p.status === 'Onboarding' ? 'amb' : '') + (cs.worst ? tag(cs.worst === 2 ? 'Certificate expired' : 'Certificate due', cs.worst === 2 ? 'red' : 'amb') : '')); }).join('')}</div>` : empty('properties'); }},

  landlords:{title:'Landlords', col:'landlords', search:1,
    hero(){ const L = all('landlords'), P = all('properties').filter(p => p.status !== 'Ended'); return {title:'Landlords', sub:'Owners and clients you manage for', act:newBtn('landlords'),
      figs:CT.map(t => [L.filter(l => l.type === t).length, t.toLowerCase()])}; },
    body(){ const L = all('landlords').filter(l => hit(l.name, l.company, l.type, l.email, l.phone)).sort((a,b) => (a.name||'').localeCompare(b.name||''));
      return L.length ? `<div class="rows">${L.map(l => { const n = all('properties').filter(p => p.landlordId === l.id && p.status !== 'Ended').length; return row('landlords', l.id, l.name, join(l.type, l.company, l.phone), tag(n + ' propert' + (n===1?'y':'ies'),'dark') + (l.fee ? tag(l.fee + '% fee') : '')); }).join('')}</div>` : empty('landlords'); }},

  shortlets:{title:'Short-lets', col:'bookings', search:1, chips:['Upcoming','Staying now','Past','All'],
    hero(){ const t = today(), m0 = ym() + '-01', m1 = iso(new Date(pd(m0).getFullYear(), pd(m0).getMonth()+1, 1));
      const SP = all('properties').filter(p => p.service === 'Short-let' && p.status !== 'Ended');
      const B = all('bookings').filter(b => liveBk(b) && b.status !== 'Enquiry');
      const nm = B.reduce((a,b) => a + nightsIn(b, m0, m1), 0), n30 = B.reduce((a,b) => a + nightsIn(b, t, addD(t,30)), 0);
      const occ = SP.length ? Math.round(100 * n30 / (SP.length * 30)) : 0;
      const rev = B.filter(b => (b.checkIn||'').startsWith(ym())).reduce((a,b) => a + (+b.total||0), 0);
      return {title:'Short-lets', sub:`${SP.length} short-let propert${SP.length===1?'y':'ies'}`, act:newBtn('bookings'),
        figs:[[nm,'nights booked this month'],[occ + '%','occupancy, next 30 days'],...(isCeo() ? [[money(rev),'bookings this month']] : []),[B.filter(b => b.checkOut >= t && b.checkOut <= addD(t,6)).length,'turnovers this week']]}; },
    body(){ return `<section class="sec"><h2>Next 14 days</h2>${occGrid()}</section><section class="sec"><h2>Turnovers</h2>${turnovers()}</section><section class="sec"><h2>Bookings</h2>${bookingList()}</section>`; }},

  maintenance:{title:'Maintenance', col:'jobs', search:1, chips:['Open','Urgent','Done','All'],
    hero(){ const J = all('jobs').filter(openJob); return {title:'Maintenance', sub:'Jobs handled by your vetted contractors', act:newBtn('jobs'),
      figs:[[J.length,'open jobs'],[J.filter(j => j.priority === 'Urgent').length,'urgent',J.some(j => j.priority === 'Urgent')],[J.filter(j => !j.contractorId).length,'need a contractor'],[money(J.reduce((a,j) => a + (+j.cost||0), 0)),'quoted on open jobs']]}; },
    body(){ const f = flt.maintenance, R = {Urgent:0,High:1,Normal:2,Low:3};
      let J = all('jobs'); if (f === 'Open') J = J.filter(openJob); if (f === 'Urgent') J = J.filter(j => openJob(j) && j.priority === 'Urgent'); if (f === 'Done') J = J.filter(j => !openJob(j));
      J = J.filter(j => hit(j.title, pN(j.propertyId), cN(j.contractorId), j.category, j.status)).sort((a,b) => (R[a.priority]??2) - (R[b.priority]??2) || (a.due||'9').localeCompare(b.due||'9'));
      return J.length ? `<div class="rows">${J.map(j => row('jobs', j.id, j.title, join(pN(j.propertyId), cN(j.contractorId), j.due ? 'due ' + fd(j.due) : ''), prTag(j.priority) + tag(j.status,'dark') + nxt('jobs', j))).join('')}</div>` : empty('jobs'); }},

  inspections:{title:'Inspections', col:'inspections', search:1, chips:['Scheduled','Done','All'],
    hero(){ const t = today(), I = all('inspections'), VP = all('properties').filter(p => p.service === 'Vacant property' && p.status === 'Active');
      return {title:'Inspections', sub:'Vacant property visits, routine checks and reports', act:newBtn('inspections'),
        figs:[[I.filter(i => i.status === 'Scheduled' && i.date >= t && i.date <= addD(t,6)).length,'booked this week'],[VP.filter(p => visit(p).late < 0).length,'vacant visits overdue',VP.some(p => visit(p).late < 0 && !visit(p).sched)],[I.filter(i => i.status === 'Done' && (i.date||'').startsWith(ym())).length,'done this month'],[I.filter(i => i.outcome === 'Action needed').length,'flagged for action']]}; },
    body(){ const VP = all('properties').filter(p => p.service === 'Vacant property' && p.status !== 'Ended').sort(byAddr);
      const vis = VP.length ? `<div class="rows">${VP.map(p => { const v = visit(p); const st = v.late < 0 ? (v.sched ? tag('Booked ' + fd(v.sched),'amb') : tag('Overdue','red')) : v.sched ? tag('Booked ' + fd(v.sched)) : tag('Due ' + fd(v.due));
        return row('properties', p.id, p.address, `Every ${v.every} days · last visit ${v.last ? fd(v.last) : 'never'}`, st + `<button class="btn ghost sm" data-act="new" data-c="inspections" data-pre="${esc(JSON.stringify({propertyId:p.id, kind:'Vacant property visit', status:'Done', date:today()}))}">Log visit</button>`); }).join('')}</div>` : '<p class="empty">No vacant properties yet.</p>';
      const f = flt.inspections; let I = all('inspections'); if (f !== 'All') I = I.filter(i => i.status === f);
      I = I.filter(i => hit(i.kind, pN(i.propertyId), i.inspector, i.outcome, i.notes)).sort((a,b) => f === 'Scheduled' ? (a.date||'').localeCompare(b.date||'') : (b.date||'').localeCompare(a.date||''));
      return `<section class="sec"><h2>Vacant property visits</h2>${vis}</section><section class="sec"><h2>${f === 'All' ? 'All inspections' : f}</h2>${I.length ? `<div class="rows">${I.map(i => row('inspections', i.id, join(i.kind, fd(i.date)), join(pN(i.propertyId), i.inspector), (i.outcome ? tag(i.outcome, i.outcome === 'Action needed' ? 'red' : i.outcome === 'Minor issues' ? 'amb' : '') : '') + tag(i.status, i.status === 'Missed' ? 'red' : 'dark') + nxt('inspections', i))).join('')}</div>` : empty('inspections')}</section>`; }},

  contractors:{title:'Contractors', col:'contractors', search:1, chips:['All','Vetted','Pending checks'],
    hero(){ const K = all('contractors'), t = today(); return {title:'Contractors', sub:'Your vetted engineers and trades', act:newBtn('contractors'),
      figs:[[K.filter(k => k.vetted === 'Vetted').length,'vetted'],[K.filter(k => k.vetted !== 'Vetted').length,'awaiting checks'],[K.filter(k => k.insurance && diff(t,k.insurance) <= 30).length,'insurance due or expired',K.some(k => k.insurance && diff(t,k.insurance) < 0)],[all('jobs').filter(j => openJob(j) && j.contractorId).length,'jobs with contractors']]}; },
    body(){ const f = flt.contractors, t = today(); let K = all('contractors'); if (f !== 'All') K = K.filter(k => (k.vetted || 'Not vetted') === f);
      K = K.filter(k => hit(k.name, k.trade, k.company, k.areas, k.phone)).sort((a,b) => (a.name||'').localeCompare(b.name||''));
      return K.length ? `<div class="rows">${K.map(k => { const oj = all('jobs').filter(j => openJob(j) && j.contractorId === k.id).length; const d = k.insurance ? diff(t, k.insurance) : null;
        return row('contractors', k.id, k.name, join(k.trade, k.company, k.phone, oj ? oj + ' open job' + (oj===1?'':'s') : ''), tag(k.vetted || 'Not vetted', k.vetted === 'Vetted' ? 'dark' : 'amb') + (d !== null && d <= 30 ? tag(d < 0 ? 'Insurance expired' : 'Insurance due', d < 0 ? 'red' : 'amb') : '') + (k.rating ? tag(k.rating + '/5') : '')); }).join('')}</div>` : empty('contractors'); }},

  leads:{title:'Leads', col:'leads', search:1, chips:['All','East London','South London','Elsewhere'],
    hero(){ const L = all('leads').filter(liveLead), t = today(); return {title:'Leads', sub:'Your outreach pipeline', act:newBtn('leads'),
      figs:[[L.length,'live leads'],[L.filter(l => l.followUp && l.followUp <= t).length,'follow-ups due',L.some(l => l.followUp && l.followUp < t)],[money(L.reduce((a,l) => a + (+l.value||0), 0)),'a month in the pipeline'],[all('leads').filter(l => l.stage === 'Won').length,'won']]}; },
    body(){ const f = flt.leads, t = today(); let L = all('leads');
      if (f === 'Elsewhere') L = L.filter(l => !['East London','South London'].includes(l.area)); else if (f !== 'All') L = L.filter(l => l.area === f);
      L = L.filter(l => hit(l.name, l.company, l.type, l.area, l.service, l.notes));
      const stages = S.leads.f.find(x => x.k === 'stage').o;
      return `<div class="board">${stages.map(s => { const X = L.filter(l => (l.stage || 'New') === s).sort((a,b) => (a.followUp||'9').localeCompare(b.followUp||'9'));
        return `<div class="col"><h3>${esc(s)} <span class="cnt">${X.length}</span></h3>${X.map(l => `<div class="card" ${op('leads', l.id)}><b>${esc(l.name)}</b><span class="sub">${esc(join(l.company || l.type, l.area, l.service))}</span><span class="rr">${l.followUp && liveLead(l) ? tag((l.followUp <= t ? 'Follow up ' : 'Next ') + (l.followUp === t ? 'today' : fd(l.followUp)), l.followUp < t ? 'red' : l.followUp === t ? 'amb' : '') : ''}${l.value ? tag(money(l.value) + '/mo') : ''}${l.landlordId ? tag('Client','dark') : ''}</span>${nxt('leads', l) || (l.stage === 'Won' && !l.landlordId ? `<button class="btn ghost sm" data-act="convert" data-id="${esc(l.id)}">Make client</button>` : '')}</div>`).join('') || '<p class="sub nil">None</p>'}</div>`; }).join('')}</div>`; }},


  /* ----- landlord views ----- */
  home:{title:'Overview',
    hero(){ const L = all('landlords')[0], P = all('properties').filter(p => p.status !== 'Ended'), t = today();
      const SP = P.filter(p => p.service === 'Short-let'), B = all('bookings').filter(b => liveBk(b) && b.status !== 'Enquiry');
      const n30 = B.reduce((a,b) => a + nightsIn(b, t, addD(t,30)), 0), n = net(accTx(ym()));
      const figs = [[P.length, P.length === 1 ? 'property' : 'properties']];
      if (SP.length) figs.push([Math.round(100 * n30 / (SP.length * 30)) + '%', 'short-let occupancy, next 30 days']);
      figs.push([all('jobs').filter(openJob).length, 'open maintenance jobs'], [money(n.pay), 'paid to you this month']);
      return {title: L ? 'Hello, ' + String(L.name || '').split(' ')[0] : 'Your portfolio', sub:'Your properties, managed by CNNCT & KO',
        act: P.length && canAdd('jobs') ? `<button class="btn" data-act="new" data-c="jobs">Report an issue</button>` : '', figs}; },
    body(){ const t = today(), P = all('properties').filter(p => p.status !== 'Ended').sort(byAddr);
      if (!all('landlords').length && !P.length) return '<p class="empty">Your account isn\'t linked to your properties yet. CNNCT & KO will set this up for you.</p>';
      const props = P.length ? `<div class="rows">${P.map(p => { const cs = compState(p); let right = tag(p.service, 'dark') + (p.status !== 'Active' ? tag(p.status, 'amb') : '');
          if (cs.worst) right += tag(cs.worst === 2 ? 'Certificate expired' : 'Certificate due', cs.worst === 2 ? 'red' : 'amb');
          if (p.service === 'Vacant property'){ const v = visit(p); right += tag(v.sched ? 'Next visit ' + fd(v.sched) : 'Last visit ' + (v.last ? fd(v.last) : 'not yet')); }
          return row('properties', p.id, p.address, join(p.postcode, p.area, p.kind), right); }).join('')}</div>` : '<p class="empty">No properties yet.</p>';
      const B = all('bookings').filter(b => liveBk(b) && b.status !== 'Enquiry' && b.checkOut > t && b.checkIn <= addD(t,30)).sort((a,b) => a.checkIn.localeCompare(b.checkIn));
      const bk = B.length ? `<div class="rows">${B.map(b => row('bookings', b.id, fd(b.checkIn) + ' to ' + fd(b.checkOut) + (b.checkIn <= t ? ' · staying now' : ''), join(pN(b.propertyId), nights(b) + ' night' + (nights(b) === 1 ? '' : 's'), b.channel), b.total ? `<b>${esc(money(b.total))}</b>` : '')).join('')}</div>` : '<p class="empty">No stays booked in the next 30 days.</p>';
      const J = all('jobs').filter(j => openJob(j) || (j.reported || '') >= addD(t,-60)).sort((a,b) => openJob(b) - openJob(a) || (b.reported||'').localeCompare(a.reported||''));
      const jb = J.length ? `<div class="rows">${J.map(j => row('jobs', j.id, j.title, join(pN(j.propertyId), j.reported ? 'reported ' + fd(j.reported) : ''), prTag(openJob(j) ? j.priority : '') + tag(j.status, openJob(j) ? 'dark' : ''))).join('')}</div>` : '<p class="empty">No maintenance in the last two months.</p>';
      const I = all('inspections').filter(i => i.status === 'Done' || (i.status === 'Scheduled' && i.date >= t)).sort((a,b) => (b.date||'').localeCompare(a.date||'')).slice(0, 8);
      const ins = I.length ? `<div class="rows">${I.map(i => row('inspections', i.id, join(i.kind, fd(i.date)), join(pN(i.propertyId), i.notes ? String(i.notes).slice(0, 120) : ''), (i.outcome ? tag(i.outcome, i.outcome === 'Action needed' ? 'red' : i.outcome === 'Minor issues' ? 'amb' : '') : '') + tag(i.status, 'dark'))).join('')}</div>` : '<p class="empty">No inspections yet.</p>';
      return `<div class="cols"><section class="sec"><h2>Your properties <span class="cnt">${P.length}</span></h2>${props}</section><section class="sec"><h2>Coming up</h2>${bk}</section></div><div class="cols"><section class="sec"><h2>Maintenance</h2>${jb}</section><section class="sec"><h2>Inspections and visits</h2>${ins}</section></div><p class="note"><span>Questions, or something urgent? Call us on <b>07947 349008</b>.</span></p>`; }},

  statements:{title:'Statements',
    tools(){ return `<input type="month" id="am" class="search" value="${esc(acc.m)}" aria-label="Month">`; },
    hero(){ const n = net(accTx(acc.m));
      return {title:'Statement', sub: monthName(acc.m) + ' · income, costs and payouts for your properties', act:`<button class="btn ghost" data-act="copy">Copy statement</button>`,
        figs:[[money(n.inc),'income'],[money(n.exp),'costs'],[money(n.pay),'paid to you']]}; },
    body(){ return V.accounts.body(); }},

  /* ----- CEO: team and access ----- */
  team:{title:'Team',
    hero(){ const P = [...people.values()];
      return {title:'Team & access', sub:'Who can sign in, and what each person sees', act:`<button class="btn" data-act="addp">+ Add a person</button>`,
        figs:[[P.filter(p => p.role === 'employee').length,'employees'],[P.filter(p => p.role === 'landlord').length,'landlords with access'],[P.filter(p => !p.role).length,'waiting for access',P.some(p => !p.role)]]}; },
    body(){ const P = [...people.values()], pend = P.filter(p => !p.role), mem = P.filter(p => p.role);
      const L = raw('landlords').sort((a,b) => (a.name||'').localeCompare(b.name||''));
      const RO = [['','No access'],['employee','Employee'],['landlord','Landlord'],['ceo','CEO']];
      const line = p => { const self = p.id === session?.user?.id;
        return `<div class="row static"><span class="rm"><b>${esc(p.fullName || p.email || 'New person')}</b><span class="sub">${esc(join(p.fullName ? p.email : '', self ? 'you' : '', p.createdAt ? 'joined ' + fdy(String(p.createdAt).slice(0,10)) : ''))}</span></span><span class="rr"><select class="search sel" data-acc="role" data-id="${esc(p.id)}"${self ? ' disabled' : ''} aria-label="Access for ${esc(p.fullName || p.email)}">${RO.map(([v,l]) => `<option value="${v}"${(p.role || '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select>${p.role === 'landlord' ? `<select class="search sel" data-acc="landlord" data-id="${esc(p.id)}" aria-label="Their landlord record"><option value="">Link to a landlord…</option>${L.map(l => `<option value="${esc(l.id)}"${p.landlordId === l.id ? ' selected' : ''}>${esc(l.name)}</option>`).join('')}</select>` : ''}${p.role === 'landlord' && !p.landlordId ? tag('Not linked yet','amb') : ''}${self ? '' : `<button class="btn ghost sm" data-act="resetpw" data-id="${esc(p.id)}">New password</button><button class="btn ghost sm" data-act="rmuser" data-id="${esc(p.id)}" data-confirm="Tap again to remove">Remove</button>`}</span></div>`; };
      const pv = `<div class="quick"><button class="btn ghost" data-act="preview" data-r="employee">Preview the employee view</button>${L.length ? `<select class="search" id="pvl" aria-label="Landlord to preview"><option value="">Pick a landlord…</option>${L.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select><button class="btn ghost" data-act="preview" data-r="landlord">Preview their view</button>` : ''}</div>`;
      const roles = [['CEO','Everything, including landlords, leads, accounts and this Team page.'],['Employee','Properties, short-lets, maintenance, inspections and contractors. Can add and update, but not delete. Doesn\'t see landlords, leads, accounts, fees, nightly rates or booking totals.'],['Landlord','Read-only view of their own properties, stays, maintenance, inspections and monthly statements. Can report a maintenance issue.']];
      return `${pend.length ? `<section class="sec"><h2>Waiting for access <span class="cnt">${pend.length}</span></h2><div class="rows">${pend.map(line).join('')}</div></section>` : ''}
        <section class="sec"><h2>People with access <span class="cnt">${mem.length}</span></h2><div class="rows">${mem.map(line).join('')}</div></section>
        <section class="sec"><h2>Adding someone</h2><p class="hint" style="margin:0 0 10px">Tap <b>Add a person</b>, choose Employee or Landlord, and the app makes their login with a password. Send them the app address, their email and that password; they can change it under Password once they're in. People who sign up by themselves appear above under "Waiting for access".</p></section>
        <section class="sec"><h2>See what they see</h2>${pv}</section>
        <section class="sec"><h2>What each role can see</h2><div class="rows">${roles.map(([a,b]) => `<div class="row static"><span class="rm"><b>${a}</b><span class="sub">${b}</span></span></div>`).join('')}</div></section>`; }},

  accounts:{title:'Accounts', col:'transactions',
    tools(){ return `<input type="month" id="am" class="search" value="${esc(acc.m)}" aria-label="Month"><select id="al" class="search" aria-label="Landlord"></select>`; },
    hero(){ const T = accTx(acc.m, acc.l), n = net(T);
      return {title: acc.l ? 'Statement: ' + lN(acc.l) : 'Accounts', sub: monthName(acc.m) + (acc.l ? ' · income, costs and payouts for their properties' : ' · all properties'),
        act: newBtn('transactions') + `<button class="btn ghost" data-act="copy">Copy ${acc.l ? 'statement' : 'summary'}</button>`,
        figs:[[money(n.inc),'income'],[money(n.exp),'expenses'],[money(n.pay),'paid to landlords'],[money(n.net),'net',n.net < 0]]}; },
    body(){ const sel = $('#al');
      if (sel && document.activeElement !== sel){ const L = all('landlords').sort((a,b) => (a.name||'').localeCompare(b.name||'')); sel.innerHTML = '<option value="">All landlords</option>' + L.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join(''); sel.value = acc.l; if (sel.value !== acc.l){ acc.l = ''; } }
      const T = accTx(acc.m, acc.l);
      if (!T.length) return `<div class="empty"><p style="margin:0">No transactions in ${esc(monthName(acc.m))}.</p><button class="btn" data-act="new" data-c="transactions">+ Add a transaction</button></div>`;
      const cats = {}; T.forEach(x => { const k = x.category || 'Other'; cats[k] = (cats[k] || 0) + (x.kind === 'Income' ? 1 : -1) * (+x.amount || 0); });
      const mx = Math.max(1, ...Object.values(cats).map(Math.abs));
      const bars = Object.entries(cats).sort((a,b) => b[1] - a[1]).map(([k,v]) => `<div class="br"><span>${esc(k)}</span><span class="bt"><i class="${v > 0 ? 'inc' : ''}" style="width:${(100*Math.abs(v)/mx).toFixed(1)}%"></i></span><b>${v > 0 ? '+' : '−'}${money(Math.abs(v))}</b></div>`).join('');
      return `<section class="sec"><h2>Money in and out by category</h2><div class="bars">${bars}</div></section><section class="sec"><h2>Transactions <span class="cnt">${T.length}</span></h2><div class="rows">${T.map(x => row('transactions', x.id, x.description || x.category || x.kind, join(fd(x.date), x.category, x.propertyId ? pN(x.propertyId) : lN(x.landlordId)), `<b>${sign(x)}${esc(money(x.amount))}</b>` + tag(x.kind === 'Income' ? 'In' : x.kind === 'Expense' ? 'Cost' : 'Payout', x.kind === 'Income' ? 'dark' : '') + (x.status === 'Pending' ? tag('Pending','amb') : ''))).join('')}</div></section>`; }}
};

function agenda(){
  const t = today(); let h = '';
  for (let i = 0; i < 7; i++){
    const d = addD(t,i), ev = [];
    all('bookings').filter(liveBk).forEach(b => { if (b.checkIn === d) ev.push(['Check-in: ' + b.guest, pN(b.propertyId), 'bookings', b.id]); if (b.checkOut === d) ev.push(['Check-out and turnover', join(pN(b.propertyId), b.guest), 'bookings', b.id]); });
    all('inspections').forEach(x => { if (x.date === d && x.status === 'Scheduled') ev.push([x.kind || 'Inspection', pN(x.propertyId), 'inspections', x.id]); });
    all('jobs').forEach(j => { if (j.due === d && openJob(j)) ev.push(['Job due: ' + j.title, join(pN(j.propertyId), cN(j.contractorId)), 'jobs', j.id]); });
    all('leads').forEach(l => { if (l.followUp === d && liveLead(l)) ev.push(['Follow up: ' + l.name, join(l.company || l.type, l.stage), 'leads', l.id]); });
    h += `<div class="day"><h3>${i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : esc(fdl(d))}</h3>${ev.length ? `<div class="rows">${ev.map(([a,b,c,id]) => row(c, id, a, b, '', 'sm')).join('')}</div>` : '<p class="sub nil">Nothing booked</p>'}</div>`;
  }
  return h;
}
function occGrid(){
  const t = today(), P = all('properties').filter(p => p.service === 'Short-let' && p.status !== 'Ended').sort(byAddr);
  if (!P.length) return '<p class="empty">Add a property with the short-let service to see its calendar here.</p>';
  const days = [...Array(14)].map((_,i) => addD(t,i)), B = all('bookings').filter(b => liveBk(b) && b.checkIn && b.checkOut);
  let h = '<span></span>' + days.map((d,i) => `<span class="h${i===0?' t':''}">${esc(pd(d).toLocaleDateString('en-GB',{weekday:'short'}).slice(0,2))}<br>${pd(d).getDate()}</span>`).join('');
  P.forEach(p => { h += `<span class="pl" title="${esc(p.address)}">${esc(p.address)}</span>` + days.map(d => { const b = B.find(b => b.propertyId === p.id && b.checkIn <= d && d < b.checkOut);
    return b ? `<span class="c ${b.checkIn === d ? 'in' : 'b'}${b.status === 'Enquiry' ? ' enq' : ''}" ${op('bookings', b.id)} title="${esc(b.guest + ', ' + fd(b.checkIn) + ' to ' + fd(b.checkOut))}" aria-label="${esc(b.guest + ', ' + fd(b.checkIn) + ' to ' + fd(b.checkOut))}"></span>` : '<span class="c"></span>'; }).join(''); });
  return `<div class="occw"><div class="occ">${h}</div></div><p class="cap">Red is an arrival day, black a booked night, faded an unconfirmed enquiry. Tap a block to open the booking.</p>`;
}
function turnovers(){
  const t = today();
  const B = all('bookings').filter(b => liveBk(b) && b.status !== 'Enquiry' && b.checkOut && b.checkOut <= addD(t,13) && (b.checkOut >= t || !tDone(b)) && b.checkOut >= addD(t,-14)).sort((a,b) => a.checkOut.localeCompare(b.checkOut));
  if (!B.length) return '<p class="empty">No check-outs in the next two weeks.</p>';
  return `<div class="rows">${B.map(b => { const nb = all('bookings').filter(x => liveBk(x) && x.id !== b.id && x.propertyId === b.propertyId && x.checkIn >= b.checkOut).sort((x,y) => x.checkIn.localeCompare(y.checkIn))[0];
    const gap = nb ? diff(b.checkOut, nb.checkIn) : null;
    return `<div class="row" ${op('bookings', b.id)}><span class="rm"><b>${esc((b.checkOut === t ? 'Today' : b.checkOut < t ? 'Overdue, ' + fd(b.checkOut) : fdl(b.checkOut)) + ' · ' + pN(b.propertyId))}</b><span class="sub">${esc(b.guest + ' checks out' + (nb ? (gap === 0 ? ' · next guest arrives the same day' : ' · next guest ' + fd(nb.checkIn)) : ''))}</span></span><span class="rr">${gap === 0 && !tDone(b) ? tag('Same-day','red') : ''}<span class="tgs">${TURN.map(([k,l]) => `<button class="tg ${b[k] ? 'on' : ''}" data-act="turn" data-c="bookings" data-id="${esc(b.id)}" data-k="${k}" aria-pressed="${b[k] ? 'true' : 'false'}">${l}</button>`).join('')}</span></span></div>`; }).join('')}</div>`;
}
function bookingList(){
  const t = today(), f = flt.shortlets; let B = all('bookings');
  if (f === 'Upcoming') B = B.filter(b => liveBk(b) && b.checkIn > t);
  if (f === 'Staying now') B = B.filter(b => liveBk(b) && b.checkIn <= t && b.checkOut > t);
  if (f === 'Past') B = B.filter(b => b.checkOut <= t || b.status === 'Cancelled');
  B = B.filter(b => hit(b.guest, pN(b.propertyId), b.channel, b.status)).sort((a,b) => f === 'Past' || f === 'All' ? (b.checkIn||'').localeCompare(a.checkIn||'') : (a.checkIn||'').localeCompare(b.checkIn||''));
  return B.length ? `<div class="rows">${B.map(b => row('bookings', b.id, b.guest, join(pN(b.propertyId), fd(b.checkIn) + ' to ' + fd(b.checkOut), nights(b) + ' night' + (nights(b)===1?'':'s'), b.channel), (b.total ? `<b>${esc(money(b.total))}</b>` : '') + tag(b.status, b.status === 'Enquiry' ? 'amb' : b.status === 'Cancelled' ? '' : 'dark') + nxt('bookings', b))).join('')}</div>` : empty('bookings');
}

/* ---------- drawing ---------- */
function drawView(){
  $('#nav').innerHTML = ROLES[eff()].views.map(v => `<a href="#${v}"${v === view ? ' class="on" aria-current="page"' : ''}>${NAVL[v]}</a>`).join('');
  document.documentElement.dataset.role = eff(); drawWho();
  const v = V[view]; let tools = '';
  if (v.search) tools += `<input class="search" id="q" type="search" placeholder="Search ${esc(v.title.toLowerCase())}" value="${esc(q)}" aria-label="Search ${esc(v.title.toLowerCase())}">`;
  if (v.chips) tools += `<div class="chips" id="chips">${v.chips.map(c => `<button class="chip ${flt[view] === c ? 'on' : ''}" data-act="chip" data-v="${esc(c)}" aria-pressed="${flt[view] === c}">${esc(c)}</button>`).join('')}</div>`;
  if (v.tools) tools += v.tools();
  $('#main').innerHTML = (tools ? `<div class="tools">${tools}</div>` : '') + '<div id="body"></div>';
  drawHero(); drawBody(); drawNote();
}
function drawHero(){
  const h = V[view].hero();
  $('#hero').innerHTML = `<div class="hrow"><div><h1>${esc(h.title)}</h1>${h.sub ? `<p class="hsub">${esc(h.sub)}</p>` : ''}</div><div class="hact">${h.act || ''}</div></div>${h.figs ? `<div class="figs">${h.figs.map(([v,l,a]) => `<div class="fig${a ? ' alert' : ''}"><b>${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}</div>` : ''}`;
}
function drawBody(){ const b = $('#body'); if (!b) return; b.innerHTML = loaded() ? V[view].body() : '<p class="empty">Loading your data…</p>'; }
function drawNote(){
  const n = [];
  if (preview) n.push(`<div class="note"><span><b>Preview.</b> This is what ${preview.r === 'employee' ? 'an employee' : esc(lN(preview.l)) + ' (landlord)'} sees. Changes you make here are still saved as you.</span><button class="btn sm" data-act="endpreview">Back to CEO view</button></div>`);
  if (slow) n.push(`<div class="note"><span>Can't reach your saved data yet. What's shown may be out of date.</span></div>`);
  if (lost) n.push(`<div class="note"><span>Lost the connection to your data. Reload the page to reconnect.</span></div>`);
  if (isCeo() && C.some(c => all(c).some(d => d.demo))) n.push(`<div class="note"><span><b>Sample data.</b> These records are made up so you can try everything out.</span><button class="btn sm" data-act="demo" data-confirm="Tap again to remove">Remove sample data</button></div>`);
  $('#note').innerHTML = n.join('');
}
let raf = 0;
function paint(){ if (raf) return; raf = requestAnimationFrame(() => { raf = 0; if (!ROLES[eff()]) return; drawHero(); drawBody(); drawNote(); drawWho(); if (modal && modal.mode === 'detail') drawModal(); }); }
function route(){
  const vs = ROLES[eff()]?.views;
  if (!vs){ drawGate(); return; }
  const h = location.hash.slice(1); view = vs.includes(h) ? h : vs[0]; q = ''; drawView(); window.scrollTo(0,0);
}
function drawWho(){
  const w = $('#who'); if (!w) return;
  if (!session){ w.innerHTML = ''; return; }
  const nm = me?.fullName || session.user.email || '';
  w.innerHTML = `<span class="whon"><b>${esc(nm)}</b><small>${esc(ROLES[role]?.label || 'Waiting for access')}</small></span><button class="btn ghost sm" data-act="setpw">Password</button><button class="btn ghost sm" data-act="signout">Sign out</button>`;
}
let loginStep = 'email', loginMsg = '';
function loginHtml(){
  const err = `<p class="err" id="lerr"${loginMsg ? '' : ' hidden'}>${esc(loginMsg)}</p>`;
  return loginStep === 'email'
    ? `<form class="gate" id="loginf" novalidate><label class="fld"><span>Email</span><input id="lemail" type="email" autocomplete="username" value="${esc(otpEmail)}"></label><label class="fld"><span>Password</span><input id="lpw" type="password" autocomplete="current-password"></label><div class="quick"><button class="btn" type="submit" id="lgo">Sign in</button><button class="btn ghost" type="button" data-act="sendcode" id="lcodebtn">No password? Email me a code</button></div>${err}</form>`
    : `<form class="gate" id="codef" novalidate><p>We've emailed a code to <b>${esc(otpEmail)}</b>. Type it in below, or tap the link in the email.</p><label class="fld"><span>Code</span><input id="lcode" inputmode="numeric" autocomplete="one-time-code" maxlength="10"></label><div class="quick"><button class="btn" type="submit" id="lgo">Sign in</button><button class="btn ghost" type="button" data-act="lback">Use a different email</button></div>${err}</form>`;
}
function drawGate(){
  document.documentElement.dataset.role = role;
  $('#nav').innerHTML = ''; $('#note').innerHTML = ''; drawWho();
  const H = (t, s) => { $('#hero').innerHTML = `<h1>${esc(t)}</h1>${s ? `<p class="hsub">${esc(s)}</p>` : ''}`; };
  const M = h => { $('#main').innerHTML = h; };
  if (role === 'loading'){ H('CNNCT & KO', 'Opening…'); M('<p class="empty">Loading…</p>'); }
  else if (role === 'setup'){ H('Almost there', "This copy of the app isn't connected to its database yet."); M('<p class="empty">Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your hosting settings, then deploy again. The setup guide shows where.</p>'); }
  else if (role === 'error'){ H("Can't connect", 'Check your internet connection and try again.'); M('<div class="empty"><button class="btn" data-act="reload">Try again</button></div>'); }
  else if (role === 'signedout'){ H('Sign in', 'CNNCT & KO Property Management'); M(loginHtml()); }
  else if (role === 'none'){ H('Waiting for access', 'Signed in as ' + (session?.user?.email || '')); M(`<div class="gate"><p>You're signed in, but your access hasn't been set up yet. CNNCT & KO will do this for you, and this page updates by itself once it's done.</p><label class="fld"><span>Your name, so we know who you are</span><input id="myname" value="${esc(me?.fullName || '')}" autocomplete="name"></label><div class="quick"><button class="btn" data-act="savename">Save my name</button><button class="btn ghost" data-act="recheck">Check again</button></div></div>`); }
}


/* ---------- modal: detail, form, AI ---------- */
let modal = null, stack = [], aiCtl = null;
function openModal(m){ if (modal) stack.push(modal); modal = m; drawModal(); }
function closeModal(){ aiCtl?.abort(); aiCtl = null; modal = stack.pop() || null; drawModal(); }
function closeAll(){ aiCtl?.abort(); aiCtl = null; stack = []; modal = null; drawModal(); }
const show = (f,v) => f.t === 'ref' ? (f.c === 'properties' ? pN(v) : f.c === 'landlords' ? lN(v) : cN(v)) : f.t === 'date' ? fdy(v) : /£/.test(f.l) ? money(v) : /%/.test(f.l) ? v + '%' : String(v);
const sheetHead = (kick, title) => `<div class="sh"><div><span class="kick">${esc(kick)}</span><h2>${esc(title)}</h2></div><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>`;
const relRows = (c, list, main, sub, right) => list.length ? `<div class="rows">${list.map(d => row(c, d.id, main(d), sub(d), right ? right(d) : '', 'sm')).join('')}</div>` : '<p class="sub nil">None yet</p>';
const addBtn = (c, pre, l) => !canAdd(c) ? '' : `<button class="btn ghost sm" data-act="new" data-c="${c}" data-pre="${esc(JSON.stringify(pre))}">+ ${esc(l)}</button>`;

function extra(c, d){
  if (c === 'bookings') return eff() === 'landlord' ? '' : `<div class="box"><b>${nights(d)} night${nights(d)===1?'':'s'} · turnover after check-out</b><span class="tgs">${TURN.map(([k,l]) => `<button class="tg ${d[k] ? 'on' : ''}" data-act="turn" data-c="bookings" data-id="${esc(d.id)}" data-k="${k}" aria-pressed="${d[k] ? 'true' : 'false'}">${l}</button>`).join('')}</span></div>`;
  if (c === 'properties'){ const cs = compState(d), bits = [];
    if (cs.notes.length) bits.push(`<span>${cs.notes.map(n => tag(n, /expired/.test(n) ? 'red' : 'amb')).join(' ')}</span>`);
    if (d.service === 'Vacant property'){ const v = visit(d); bits.push(`<span>Visits every ${v.every} days · last ${v.last ? fd(v.last) : 'never'} · ${v.sched ? 'next booked ' + fd(v.sched) : v.late < 0 ? '<b style="color:var(--red)">overdue</b>' : 'next due ' + fd(v.due)}</span>`); }
    return bits.length ? `<div class="box">${bits.join('')}</div>` : ''; }
  return '';
}
function related(c, d){
  const t = today();
  if (c === 'properties'){
    const B = all('bookings').filter(b => b.propertyId === d.id).sort((a,b) => (b.checkIn||'').localeCompare(a.checkIn||'')).slice(0,8);
    const J = all('jobs').filter(j => j.propertyId === d.id).sort((a,b) => openJob(b) - openJob(a) || (b.reported||'').localeCompare(a.reported||'')).slice(0,8);
    const I = all('inspections').filter(i => i.propertyId === d.id).sort((a,b) => (b.date||'').localeCompare(a.date||'')).slice(0,8);
    const T = all('transactions').filter(x => x.propertyId === d.id).sort((a,b) => (b.date||'').localeCompare(a.date||'')).slice(0,8);
    return (d.service === 'Short-let' ? `<div class="rel"><h3>Bookings ${addBtn('bookings', {propertyId:d.id}, 'Booking')}</h3>${relRows('bookings', B, b => b.guest, b => fd(b.checkIn) + ' to ' + fd(b.checkOut) + ' · ' + b.status)}</div>` : '')
      + `<div class="rel"><h3>Maintenance ${addBtn('jobs', {propertyId:d.id}, 'Job')}</h3>${relRows('jobs', J, j => j.title, j => join(j.status, cN(j.contractorId)), j => prTag(j.priority))}</div>`
      + `<div class="rel"><h3>Inspections ${addBtn('inspections', {propertyId:d.id}, 'Inspection')}</h3>${relRows('inspections', I, i => join(i.kind, fd(i.date)), i => join(i.status, i.outcome))}</div>`
      + (isCeo() ? `<div class="rel"><h3>Money ${addBtn('transactions', {propertyId:d.id, landlordId:d.landlordId || ''}, 'Transaction')}</h3>${relRows('transactions', T, x => x.description || x.category, x => fd(x.date) + ' · ' + x.kind, x => `<b>${sign(x)}${esc(money(x.amount))}</b>`)}</div>` : '');
  }
  if (c === 'landlords'){
    const P = all('properties').filter(p => p.landlordId === d.id).sort(byAddr);
    return `<div class="rel"><h3>Properties ${addBtn('properties', {landlordId:d.id}, 'Property')}</h3>${relRows('properties', P, p => p.address, p => join(p.service, p.status))}</div>`;
  }
  if (c === 'contractors'){
    const J = all('jobs').filter(j => j.contractorId === d.id).sort((a,b) => openJob(b) - openJob(a) || (b.reported||'').localeCompare(a.reported||'')).slice(0,10);
    return `<div class="rel"><h3>Jobs ${addBtn('jobs', {contractorId:d.id}, 'Job')}</h3>${relRows('jobs', J, j => j.title, j => join(pN(j.propertyId), j.status))}</div>`;
  }
  return '';
}
function actions(c, d){
  let h = canAdd(c) && eff() !== 'landlord' && nextOf(c, d) ? `<button class="btn ghost" data-act="next" data-c="${c}" data-id="${esc(d.id)}">Move to ${esc(nextOf(c, d))}</button>` : '';
  const aib = (k, l) => `<button class="btn ghost ai" data-act="ai" data-k="${k}" data-id="${esc(d.id)}">${esc(l)}</button>`;
  if (c === 'leads'){ if (d.stage === 'Won' && !d.landlordId) h += `<button class="btn ghost" data-act="convert" data-id="${esc(d.id)}">Make client</button>`; if (liveLead(d)) h += aib('leadEmail', 'Draft email with AI'); }
  if (c === 'properties' && d.service === 'Short-let') h += aib('listing', 'Write listing with AI');
  if (c === 'landlords') h += aib('landlordUpdate', 'Write monthly update with AI') + `<button class="btn ghost" data-act="go" data-v="accounts" data-l="${esc(d.id)}">Statement</button>`;
  if (c === 'bookings' && liveBk(d)) h += aib('guestMsg', 'Write guest message with AI');
  if (c === 'inspections' && d.notes) h += aib('inspJobs', 'Find jobs in notes with AI');
  if (c === 'jobs') h += aib('jobBrief', 'Write contractor brief with AI');
  return h;
}
function fieldHtml(f, v){
  const id = 'f_' + f.k; let input;
  if (f.t === 'select') input = `<select id="${id}" name="${f.k}"><option value="">—</option>${f.o.map(o => `<option ${String(o) === String(v ?? '') ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  else if (f.t === 'ref'){ const opts = all(f.c).sort((a,b) => S[f.c].t(a).localeCompare(S[f.c].t(b))); input = `<select id="${id}" name="${f.k}"><option value="">—</option>${opts.map(o => `<option value="${esc(o.id)}" ${o.id === v ? 'selected' : ''}>${esc(S[f.c].t(o))}</option>`).join('')}</select>`; }
  else if (f.t === 'textarea') input = `<textarea id="${id}" name="${f.k}" rows="3">${esc(v)}</textarea>`;
  else input = `<input id="${id}" name="${f.k}" type="${f.t === 'number' ? 'number' : f.t || 'text'}" value="${esc(v)}"${f.t === 'number' ? ' inputmode="decimal" step="any"' : ''}${f.t === 'email' ? ' autocomplete="off"' : ''}>`;
  return `<label class="fld${f.t === 'textarea' ? ' wide' : ''}"${f.w ? ` data-w="${f.w[0]}" data-wv="${esc(f.w[1].join('|'))}"` : ''}><span>${esc(f.l)}${f.req ? ' *' : ''}</span>${input}</label>`;
}
function applyWhen(form){ form.querySelectorAll('[data-w]').forEach(l => { const v = form.elements[l.dataset.w]?.value; l.hidden = !l.dataset.wv.split('|').includes(v); }); }
function readForm(){ const f = $('#frm'); if (!f || !modal || modal.mode !== 'form') return modal?.values || {}; const o = {};
  S[modal.c].f.forEach(x => { const el = f.elements[x.k]; if (!el) return; let v = el.value.trim(); if (x.t === 'number') v = v === '' ? '' : Number(v); o[x.k] = v; }); return o; }
function defaults(c){ const o = {}; S[c].f.forEach(f => { if (f.def !== undefined) o[f.k] = f.def === 'TODAY' ? today() : f.def; }); return o; }

function drawModal(){
  const ov = $('#ov');
  if (!modal){ ov.hidden = true; ov.innerHTML = ''; document.body.style.overflow = ''; return; }
  ov.hidden = false; document.body.style.overflow = 'hidden';
  const m = modal, sp = S[m.c];
  if (m.mode === 'detail'){
    const d = get(m.c, m.id); if (!d){ closeModal(); return; }
    const dl = vis(m.c).filter(f => d[f.k] !== undefined && d[f.k] !== '' && d[f.k] !== null).map(f => `<dt>${esc(f.l)}</dt><dd>${esc(show(f, d[f.k]))}</dd>`).join('');
    ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(sp.t(d))}">${sheetHead(cap(sp.one), sp.t(d))}<div class="sb">${extra(m.c, d)}<dl class="dl">${dl}</dl>${related(m.c, d)}</div><div class="sf">${canAdd(m.c) && eff() !== 'landlord' ? `<button class="btn" data-act="edit" data-c="${m.c}" data-id="${esc(d.id)}">Edit</button>` : ''}${actions(m.c, d)}${isCeo() ? `<button class="btn ghost" data-act="del" data-c="${m.c}" data-id="${esc(d.id)}" data-confirm="Tap again to delete">Delete</button>` : ''}${eff() === 'landlord' ? '<button class="btn ghost" data-act="close">Close</button>' : ''}</div></div>`;
  } else if (m.mode === 'form'){
    ov.innerHTML = `<form class="sheet" id="frm" novalidate role="dialog" aria-modal="true" aria-label="${m.id ? 'Edit' : 'New'} ${esc(sp.one)}">${sheetHead(m.id ? 'Edit ' + sp.one : eff() === 'landlord' && m.c === 'jobs' ? 'Maintenance' : 'New ' + sp.one, m.id ? sp.t(get(m.c, m.id) || m.values) : eff() === 'landlord' && m.c === 'jobs' ? 'Report an issue' : 'New ' + sp.one)}<div class="sb"><div class="form">${vis(m.c).map(f => fieldHtml(f, m.values[f.k])).join('')}</div><p class="err" id="ferr" hidden></p></div><div class="sf"><button class="btn" type="submit" id="fsave">Save</button><button class="btn ghost" type="button" data-act="close">Cancel</button></div></form>`;
    applyWhen($('#frm'));
  } else if (m.mode === 'ai'){
    ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(m.title)}">${sheetHead('AI draft', m.title)}<div class="sb"><p class="hint">${esc(m.hint || 'Check it over before you send it.')}</p><div class="aiout" id="aiout"></div><div id="aiextra"></div></div><div class="sf"><button class="btn" data-act="aicopy" id="aicopy">Copy</button><button class="btn ghost" data-act="airedo" id="airedo">Try again</button><button class="btn ghost" data-act="aistop" id="aistop" hidden>Stop</button><button class="btn ghost" data-act="close">Close</button></div></div>`;
    drawAiResult();
  } else if (m.mode === 'addp'){
    if (m.done){ ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Login ready">${sheetHead('Login ready', m.done.name || m.done.email)}<div class="sb"><p class="hint">Send them this. The password is only shown now.</p><div class="aiout" id="sharetxt">${esc(m.done.text)}</div></div><div class="sf"><button class="btn" data-act="copyshare">Copy message</button><button class="btn ghost" data-act="close">Done</button></div></div>`; return; }
    const L = raw('landlords').sort((a,b) => (a.name||'').localeCompare(b.name||''));
    ov.innerHTML = `<form class="sheet" id="addpf" novalidate role="dialog" aria-modal="true" aria-label="Add a person">${sheetHead('Team', 'Add a person')}<div class="sb"><div class="form"><label class="fld"><span>Name *</span><input id="apn" autocomplete="off"></label><label class="fld"><span>Email *</span><input id="ape" type="email" autocomplete="off"></label><label class="fld"><span>Role *</span><select id="apr"><option value="employee">Employee</option><option value="landlord">Landlord</option><option value="ceo">CEO</option></select></label><label class="fld" id="aplw" hidden><span>Their landlord record *</span><select id="apl"><option value="">Pick…</option>${L.map(l => `<option value="${esc(l.id)}">${esc(l.name)}</option>`).join('')}</select></label><label class="fld"><span>Password (made for you)</span><input id="app" value="${esc(m.pw)}" autocomplete="off"></label></div><p class="err" id="aperr" hidden></p></div><div class="sf"><button class="btn" type="submit" id="apgo">Create login</button><button class="btn ghost" type="button" data-act="close">Cancel</button></div></form>`;
  } else if (m.mode === 'pw'){
    ov.innerHTML = `<form class="sheet" id="pwf" novalidate role="dialog" aria-modal="true" aria-label="Set your password">${sheetHead('Your account', 'Set a password')}<div class="sb"><p class="hint">Use it to sign in on any device without waiting for an email code.</p><div class="form"><label class="fld wide"><span>New password (at least 8 characters)</span><input id="npw" type="password" autocomplete="new-password" minlength="8"></label><label class="fld wide"><span>Type it again</span><input id="npw2" type="password" autocomplete="new-password"></label></div><p class="err" id="pwerr" hidden></p></div><div class="sf"><button class="btn" type="submit" id="pwgo">Save password</button><button class="btn ghost" type="button" data-act="close">Cancel</button></div></form>`;
  } else if (m.mode === 'chat'){
    ov.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="AI assistant">${sheetHead('AI assistant', 'Ask CNNCT AI')}<div class="sb"><p class="hint">Ask about your properties, bookings, jobs, leads or money, or tell it what to log. It can add and update records for you.</p><div class="chatlog" id="chatlog"></div></div><form class="sf chatf" id="chatf"><div class="qp" id="qp"></div><textarea id="chatin" rows="2" placeholder="e.g. Log an urgent leak at Roman Road for Kwame" aria-label="Message"></textarea><button class="btn" type="submit" id="chatgo">Send</button><button class="btn ghost" type="button" data-act="aistop" id="aistop" hidden>Stop</button></form></div>`;
    $('#chatin').value = m.draft || '';
    drawChat();
  }
}
function openDetail(c, id){ if (!get(c, id)) return; openModal({mode:'detail', c, id}); }
function openForm(c, id, pre){ openModal({mode:'form', c, id, values: id ? {...get(c, id)} : {...defaults(c), ...(pre || {})}}); }

/* ---------- actions ---------- */
async function next(c, id){ const d = get(c, id), n = d && nextOf(c, d); if (!n) return; try { await patch(c, id, {[SK[c]]: n}); toast(`${S[c].t(d)}: ${n}`); } catch (e) { fail(e); } }
async function turn(c, id, k){ const d = get(c, id); if (!d) return; try { await patch(c, id, {[k]: !d[k]}); } catch (e) { fail(e); } }
async function convert(id){ const l = get('leads', id); if (!l) return;
  try { const nid = await put('landlords', null, {name:l.name, company:l.company || '', type:l.type || '', email:l.email || '', phone:l.phone || '', notes:[l.area, l.service && 'Interested in ' + l.service, l.notes].filter(Boolean).join('\n'), created:Date.now(), ...(l.demo ? {demo:true} : {})});
    await patch('leads', id, {stage:'Won', landlordId:nid}); toast(l.name + ' added to landlords'); } catch (e) { fail(e); } }
async function clearDemo(){ let n = 0; for (const c of C) for (const d of all(c).filter(x => x.demo)){ try { await remove(c, d.id); n++; } catch (e) { fail(e); return; } } toast(n + ' sample records removed'); }
async function copyText(text, ok){ try { await navigator.clipboard.writeText(text); toast(ok); } catch (e) { toast("Couldn't copy here. Select the text and copy it instead."); } }
function statementText(){ const T = accTx(acc.m, acc.l), n = net(T);
  return ['CNNCT & KO Property Management', (eff() === 'landlord' ? 'Statement for ' + (all('landlords')[0]?.name || 'your properties') : acc.l ? 'Statement for ' + lN(acc.l) : 'Accounts summary') + ' · ' + monthName(acc.m), '', ...T.slice().reverse().map(x => `${fd(x.date)}  ${x.kind}  ${x.category || ''}  ${x.description || ''}  ${x.propertyId ? '(' + pN(x.propertyId) + ')' : ''}  ${sign(x)}${money(x.amount)}${x.status === 'Pending' ? ' pending' : ''}`.replace(/ {3,}/g, '  ')), '', `Income: ${money(n.inc)}`, `Expenses: ${money(n.exp)}`, `Paid to ${eff() === 'landlord' ? 'you' : 'landlord'}: ${money(n.pay)}`, `Net: ${money(n.net)}`].join('\n'); }

function act(a){
  const {act:x, c, id} = a.dataset;
  switch (x){
    case 'new': openForm(c, null, a.dataset.pre ? JSON.parse(a.dataset.pre) : {}); break;
    case 'edit': openForm(c, id); break;
    case 'del': remove(c, id).then(() => { closeModal(); toast('Deleted'); }, fail); break;
    case 'close': closeModal(); break;
    case 'next': next(c, id); break;
    case 'turn': turn(c, id, a.dataset.k); break;
    case 'convert': convert(id); break;
    case 'demo': clearDemo(); break;
    case 'chip': flt[view] = a.dataset.v; document.querySelectorAll('#chips .chip').forEach(b => { b.classList.toggle('on', b === a); b.setAttribute('aria-pressed', b === a); }); drawBody(); break;
    case 'copy': copyText(statementText(), (acc.l ? 'Statement' : 'Summary') + ' copied'); break;
    case 'go': closeAll(); if (a.dataset.l !== undefined) acc.l = a.dataset.l; if (location.hash === '#' + a.dataset.v) route(); else location.hash = a.dataset.v; break;
    case 'chat': openChat(); break;
    case 'ask': openChat(a.dataset.p); break;
    case 'qp': sendChat(a.dataset.p); break;
    case 'ai': aiDraft(a.dataset.k, id); break;
    case 'aistop': aiCtl?.abort(); break;
    case 'airedo': runAi(true); break;
    case 'aicopy': copyText(modal?.result || '', 'Copied'); break;
    case 'gmsave': gmSave(); break;
    case 'signout': signOut(); break;
    case 'reload': location.reload(); break;
    case 'lback': loginStep = 'email'; loginMsg = ''; drawGate(); break;
    case 'sendcode': { const f = $('#loginf'); if (f){ f.id = 'loginf-code'; f.requestSubmit(); } break; }
    case 'addp': openModal({mode:'addp', pw:genPw()}); setTimeout(() => $('#apn')?.focus(), 50); break;
    case 'copyshare': copyText(modal?.done?.text || '', 'Copied. Paste it into a text or WhatsApp.'); break;
    case 'resetpw': { const p = people.get(a.dataset.id); if (!p) break; const pw = genPw(); a.disabled = true; a.textContent = 'Setting…';
      teamAdmin({action:'reset', userId:p.id, password:pw}).then(() => openModal({mode:'addp', done:{name:p.fullName, email:p.email, text:shareText(p.fullName, p.email, pw)}}), er => { toast(er.message); paint(); }); break; }
    case 'rmuser': teamAdmin({action:'remove', userId:a.dataset.id}).then(() => { toast('Removed'); loadPeople().then(paint); }, er => toast(er.message)); break;
    case 'setpw': openModal({mode:'pw'}); setTimeout(() => $('#npw')?.focus(), 50); break;
    case 'recheck': loadMe().then(() => toast(ROLES[role] ? 'You have access now' : 'Not set up yet'), () => toast("Couldn't check. Try again.")); break;
    case 'savename': { const v = ($('#myname')?.value || '').trim(); if (!v) break; sb.from('profiles').update({full_name:v}).eq('id', session.user.id).then(r => { if (r.error) fail(r.error); else { if (me) me.fullName = v; drawWho(); toast('Thanks, ' + v.split(' ')[0]); } }); break; }
    case 'preview': { if (a.dataset.r === 'landlord'){ const l = $('#pvl')?.value; if (!l){ toast('Pick a landlord first'); break; } preview = {r:'landlord', l}; } else preview = {r:'employee'}; history.replaceState(null, '', location.pathname); route(); break; }
    case 'endpreview': preview = null; location.hash = 'team'; route(); break;
  }
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-act]');
  if (a){
    if (a.dataset.confirm && !a.dataset.armed){ a.dataset.armed = '1'; a.dataset.label = a.textContent; a.textContent = a.dataset.confirm; setTimeout(() => { if (a.isConnected){ delete a.dataset.armed; a.textContent = a.dataset.label; } }, 4000); return; }
    act(a); return;
  }
  const o = e.target.closest('[data-open]'); if (o){ openDetail(o.dataset.c, o.dataset.id); return; }
  if (e.target.id === 'ov' && modal && modal.mode !== 'form' && modal.mode !== 'pw' && modal.mode !== 'addp') closeModal();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modal){ closeModal(); return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-open]')){ e.preventDefault(); e.target.click(); }
  if (e.key === 'Enter' && !e.shiftKey && e.target.id === 'chatin'){ e.preventDefault(); $('#chatf').requestSubmit(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q'){ q = e.target.value; drawBody(); }
  if (e.target.closest?.('#frm')) applyWhen($('#frm'));
  if (e.target.id === 'aito' && modal){ modal.to = e.target.value; if (modal.gmSaved){ modal.gmSaved = false; const g = $('#gmsave'); if (g){ g.disabled = false; g.textContent = 'Save to Gmail drafts'; } } }
});
document.addEventListener('change', e => {
  if (e.target.id === 'am'){ acc.m = e.target.value || ym(); drawHero(); drawBody(); }
  if (e.target.id === 'al'){ acc.l = e.target.value; drawHero(); drawBody(); }
  if (e.target.dataset?.acc){ const id = e.target.dataset.id; setAccess(id, e.target.dataset.acc === 'role' ? {role:e.target.value} : {landlordId:e.target.value}); }
  if (e.target.closest?.('#frm')) applyWhen($('#frm'));
  if (e.target.id === 'apr'){ const w = $('#aplw'); if (w) w.hidden = e.target.value !== 'landlord'; }
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'loginf'){ e.preventDefault(); const em = $('#lemail').value.trim(), pw = $('#lpw').value;
    if (!EMAIL.test(em)){ loginMsg = 'Enter a valid email address.'; drawGate(); return; }
    if (!pw){ loginMsg = 'Enter your password, or tap "Email me a code".'; otpEmail = em; drawGate(); $('#lpw')?.focus(); return; }
    const b = $('#lgo'); b.disabled = true; b.textContent = 'Signing in…';
    try { await signInPw(em, pw); loginMsg = ''; } catch (er){ otpEmail = em; loginMsg = /confirm/i.test(er?.message || '') ? 'Check your email to confirm your account first.' : "That email and password don't match. If you've never set a password, tap \"Email me a code\"."; drawGate(); }
    return; }
  if (e.target.id === 'loginf-code'){ e.preventDefault(); const em = $('#lemail').value.trim();
    if (!EMAIL.test(em)){ loginMsg = 'Enter a valid email address.'; drawGate(); return; }
    const b = $('#lgo'); b.disabled = true; b.textContent = 'Sending…';
    try { await sendCode(em); loginStep = 'code'; loginMsg = ''; } catch (er){ loginMsg = /rate|second|limit/i.test(er?.message || '') ? "Too many sign-in emails have been sent in the last hour. Sign in with your password instead, or try again later." : "Couldn't send the code. Try again."; otpEmail = em; }
    drawGate(); $('#lcode')?.focus(); return; }
  if (e.target.id === 'codef'){ e.preventDefault(); const t = $('#lcode').value.replace(/\s/g, ''); if (!t) return;
    const b = $('#lgo'); b.disabled = true; b.textContent = 'Signing in…';
    try { await verifyCode(t); loginStep = 'email'; loginMsg = ''; } catch (er){ loginMsg = "That code didn't work. Check it, or go back and ask for a new one."; drawGate(); }
    return; }
  if (e.target.id === 'addpf'){ e.preventDefault(); const er = $('#aperr'), bad = m => { er.textContent = m; er.hidden = false; };
    const name = $('#apn').value.trim(), email = $('#ape').value.trim(), role = $('#apr').value, landlordId = $('#apl').value, pw = $('#app').value.trim();
    if (!name) return bad('Add their name.'); if (!EMAIL.test(email)) return bad('Enter a valid email address.');
    if (role === 'landlord' && !landlordId) return bad('Pick which landlord record is theirs. Add the landlord on the Landlords page first if needed.');
    if (pw.length < 8) return bad('The password needs at least 8 characters.');
    const b = $('#apgo'); b.disabled = true; b.textContent = 'Creating…';
    try { await teamAdmin({action:'create', email, password:pw, fullName:name, role, landlordId}); modal.done = {name, email, text:shareText(name, email, pw)}; drawModal(); loadPeople().then(paint); }
    catch (x){ b.disabled = false; b.textContent = 'Create login'; bad(x.message); }
    return; }
  if (e.target.id === 'pwf'){ e.preventDefault(); const a = $('#npw').value, b2 = $('#npw2').value, er = $('#pwerr'), bad = m => { er.textContent = m; er.hidden = false; };
    if (a.length < 8) return bad('Use at least 8 characters.'); if (a !== b2) return bad("The two passwords don't match.");
    const b = $('#pwgo'); b.disabled = true; b.textContent = 'Saving…';
    try { await setPw(a); closeModal(); toast('Password saved'); } catch (x){ b.disabled = false; b.textContent = 'Save password'; bad(/weak|short|leak/i.test(x?.message || '') ? 'Pick a stronger password.' : /same/i.test(x?.message||'') ? "That's already your password." : "Couldn't save it. Try again."); }
    return; }
  if (e.target.id === 'chatf'){ e.preventDefault(); const v = $('#chatin').value.trim(); if (v) sendChat(v); return; }
  if (e.target.id !== 'frm') return;
  e.preventDefault();
  const {c, id} = modal, sp = S[c], vals = readForm(), err = $('#ferr');
  const miss = vis(c).filter(f => f.req && (vals[f.k] === '' || vals[f.k] == null) && !(f.w && !f.w[1].includes(vals[f.w[0]]))).map(f => f.l);
  const bad = m => { err.textContent = m; err.hidden = false; };
  if (miss.length) return bad('Please fill in: ' + miss.join(', '));
  if (c === 'bookings' && vals.checkOut <= vals.checkIn) return bad('Check-out has to be after check-in.');
  const btn = $('#fsave'); btn.disabled = true; btn.textContent = 'Saving…';
  try { await put(c, id, {...(id ? get(c, id) : {created: Date.now()}), ...vals}); closeModal(); toast(eff() === 'landlord' && c === 'jobs' ? 'Thanks. We\'ve logged it and will be in touch.' : cap(sp.one) + ' saved'); }
  catch (er){ btn.disabled = false; btn.textContent = 'Save'; fail(er); }
});

/* ---------- AI ---------- */
let ai = null, aiTools = false;
const chat = [];
const BIZ = () => `You are working inside the internal management system of CNNCT & KO Property Management, a London property management company (phone 07947 349008). Its three services: short-term rentals (short-lets, including advertising them), full property management, and vacant property management. Maintenance comes with all three services, done by fully vetted contractors and engineers; never present maintenance as a separate headline service. The company does not do long-let tenant finding. Target clients: private landlords, developers and investors, commercial owners, councils and housing associations. Focus areas: East London and South London. Today is ${fdl(today())} ${today().slice(0,4)} (${today()}). Use British English and £. Write plain text with no Markdown: no asterisks, no # headings, no tables.`;
const MAYA = `Write as Maya from CNNCT & KO Property Management. Maya's emails bring a sense of joy: warm, upbeat and human, so people are glad to see an email from her whether or not they know her. Never pushy, no clichés, short paragraphs. Sign off exactly:\nMaya\nCNNCT & KO Property Management\n07947 349008`;
const strip = d => { const o = {...d}; ['created','updated','demo'].forEach(k => delete o[k]); return o; };
function aiErr(e){
  if (['not_granted','sampling_disabled','not_declared','capability_disabled','capability_removed'].includes(e?.code)){ ai = null; document.documentElement.dataset.ai = 'off'; }
  return ({not_granted:'AI is switched off for this page. Reload the page to be asked again.', sampling_disabled:"AI isn't available on this account.", not_declared:'AI is not set up on this page.', rate_limited: e?.reason === 'usage_limit' ? "You've reached your Claude usage limit. Try again later." : 'Too many AI requests at once. Try again in a moment.', session_expired:'Sign in to claude.ai again to use AI.', refused:"Claude couldn't help with that. Try wording it differently.", empty_completion:'No answer came back. Try asking for less.', invalid_json:'The answer came back in the wrong shape. Try again.', prompt_too_large:'There is too much data to send at once.', tools_unavailable:"This app can't change records from AI here, but it can still answer questions."})[e?.code] || 'Something went wrong. Try again.';
}
function dataFor(){ const o = {}; C.forEach(c => { o[c] = all(c).sort((a,b) => (b.updated||0) - (a.updated||0)).slice(0, 150).map(d => { const s = strip(d); if (s.notes) s.notes = String(s.notes).slice(0, 300); return s; }); });
  let j = JSON.stringify(o); if (j.length > 150000) j = j.slice(0, 150000); return j; }
const schemaText = () => C.map(c => `${c}: ` + S[c].f.map(f => f.k + (f.t === 'select' ? ' (one of: ' + f.o.join(' | ') + ')' : f.t === 'ref' ? ` (id of a ${S[f.c].one})` : f.t === 'date' ? ' (YYYY-MM-DD)' : f.t === 'number' ? ' (number)' : '') + (f.req ? ' required' : '')).join(', ') + (c === 'bookings' ? ', tClean, tLinen, tRestock, tCheck (true/false turnover checklist)' : '')).join('\n');

const AIP = {
  leadEmail: l => ({title:'Email to ' + l.name, hint:'Drafted as Maya. Check it over, then save it to your Gmail drafts or copy it.', prompt:`${BIZ()}\n\n${MAYA}\n\nWrite the next email to this lead. Their stage says where things stand: New = first introduction; Contacted = a light follow-up after no reply; Replied = a warm reply that moves towards a quick call; Meeting = confirm or follow up the meeting; Proposal = follow up the proposal and offer to answer questions. Make it fit their client type, area and the service they're interested in, and use anything useful in the notes. Start with "Subject: ..." on its own line, then the email. Under 170 words.\n\nLEAD:\n${JSON.stringify(strip(l))}`}),
  listing: p => ({title:'Listing for ' + p.address, hint:'Anything in [square brackets] is a detail for you to fill in.', prompt:`${BIZ()}\n\nWrite a holiday-let listing (for Airbnb or Booking.com) for this short-let property. Give: a title under 50 characters; a 120 to 180 word description; then 6 short highlights, each on its own line starting with "- ". Use only the facts given, plus what is generally true of the area around ${p.postcode || p.area || 'the address'}. Don't invent amenities, views or sizes: where a detail would help but isn't given, put a short placeholder in [square brackets]. Never mention keys, key safes or access codes.\n\nPROPERTY:\n${JSON.stringify((({access, notes, ...r}) => strip(r))(p))}\nNOTES: ${String(p.notes || '').slice(0,500)}`}),
  landlordUpdate: l => { const m = ym(), P = all('properties').filter(p => p.landlordId === l.id), ids = new Set(P.map(p => p.id));
    const D = {landlord:strip(l), month:monthName(m), properties:P.map(strip), bookings:all('bookings').filter(b => ids.has(b.propertyId) && ((b.checkIn||'') <= m + '-31' && (b.checkOut||'') >= m + '-01')).map(strip), jobs:all('jobs').filter(j => ids.has(j.propertyId) && (openJob(j) || (j.reported||'').startsWith(m))).map(strip), inspections:all('inspections').filter(i => ids.has(i.propertyId) && (i.date||'').slice(0,7) >= m).map(strip), money:accTx(m, l.id).map(strip)};
    return {title:'Update for ' + l.name, hint:'A monthly update from the team. Check the figures against Accounts, then save it to your Gmail drafts or copy it.', prompt:`${BIZ()}\n\nWrite a friendly monthly update email to this landlord for ${monthName(m)}, property by property: bookings and nights for short-lets, maintenance jobs and where they stand, inspections or visits and what was found, and the money (income, costs, what was paid to them). Use only the data given; don't invent figures. Be clear and reassuring, and list anything that needs their decision at the end. Start with "Subject: ..." on its own line. Sign off as:\nThe team at CNNCT & KO Property Management\n07947 349008\n\nDATA (property ids link records to properties):\n${JSON.stringify(D)}`}; },
  guestMsg: b => { const p = get('properties', b.propertyId) || {};
    return {title:'Message to ' + b.guest, hint:'Check access details before you send them to a guest.', prompt:`${BIZ()}\n\nWrite a short, warm welcome message to a short-let guest, ready to paste into ${b.channel || 'the booking platform'}'s messages. Include: a welcome, the address, check-in from 3pm and check-out by 11am unless the notes say otherwise, how to get in (use the access notes; if there are none, say we'll send entry details on the morning of arrival), and that they can message any time. Under 130 words. Sign off as the CNNCT & KO team.\n\nBOOKING: ${JSON.stringify(strip(b))}\nPROPERTY: ${p.address || ''} ${p.postcode || ''}\nACCESS NOTES: ${String(p.access || 'none').slice(0,400)}`}; },
  jobBrief: j => { const p = get('properties', j.propertyId) || {}, k = get('contractors', j.contractorId);
    return {title:'Brief: ' + j.title, hint:'A message for the contractor, ready to send by text or WhatsApp.', prompt:`${BIZ()}\n\nWrite a clear, friendly job brief to send to a contractor by text or WhatsApp. Include: what needs doing, the address and postcode, priority and the date it's needed by, how to get in (from the access notes, or "call us to arrange access" if none), and ask them to confirm a time and send a quote or invoice with photos when done. Under 110 words. Sign off as the CNNCT & KO team, 07947 349008.\n\nJOB: ${JSON.stringify(strip(j))}\nCONTRACTOR: ${k ? k.name + ' (' + (k.trade || '') + ')' : 'not assigned'}\nPROPERTY: ${p.address || ''} ${p.postcode || ''}\nACCESS NOTES: ${String(p.access || 'none').slice(0,400)}`}; },
  inspJobs: i => ({title:'Jobs from ' + (i.kind || 'inspection').toLowerCase(), hint:'Suggested from the notes. Add the ones you want as jobs.', json:true, prompt:`${BIZ()}\n\nRead these inspection notes and list the maintenance jobs that should be raised. Reply with only a JSON array of objects like {"title": "Fix dripping kitchen tap", "category": "Plumbing", "priority": "Normal", "why": "one short sentence"}. category is one of: ${JOBCAT.join(', ')}. priority is one of: Urgent, High, Normal, Low. Use Urgent only for safety, security or water/gas/electrical risk. Reply [] if nothing needs doing.\n\nPROPERTY: ${pN(i.propertyId)}\nINSPECTION: ${i.kind || ''} on ${i.date || ''}, outcome ${i.outcome || 'not set'}\nNOTES:\n${String(i.notes || '').slice(0,3000)}`})
};
const AIC = {leadEmail:'leads', listing:'properties', landlordUpdate:'landlords', guestMsg:'bookings', jobBrief:'jobs', inspJobs:'inspections'};
function aiDraft(k, id){ const d = get(AIC[k], id); if (!d || !ai) return; const spec = AIP[k](d); openModal({mode:'ai', k, id, ...spec, result:'', items:null, to: GMK.includes(k) ? (d.email || '') : ''}); runAi(false); }
function drawAiResult(){
  const m = modal, out = $('#aiout'); if (!out || !m) return;
  out.classList.toggle('aiwait', !m.result); out.textContent = m.result || m.status || 'Thinking…';
  $('#aicopy').hidden = !!m.json || !m.result;
  const ex = $('#aiextra');
  if (m.json && m.items){ out.hidden = true;
    ex.innerHTML = m.items.length ? `<div class="rows">${m.items.map((s,i) => `<div class="row"><span class="rm"><b>${esc(s.title)}</b><span class="sub">${esc(join(s.category, s.why))}</span></span><span class="rr">${prTag(s.priority)}${addBtn('jobs', {propertyId:get('inspections', m.id)?.propertyId || '', title:String(s.title || ''), category:JOBCAT.includes(s.category) ? s.category : 'Other', priority:['Urgent','High','Normal','Low'].includes(s.priority) ? s.priority : 'Normal', notes:String(s.why || ''), reported:today(), status:'Reported'}, 'Add job')}</span></div>`).join('')}</div>` : '<p class="empty">Nothing in the notes needs a job.</p>'; }
  else { out.hidden = false; ex.innerHTML = gmBox(m); }
}
async function runAi(again){
  const m = modal; if (!m || m.mode !== 'ai' || !ai) return;
  aiCtl?.abort(); const ctl = aiCtl = new AbortController();
  m.result = ''; m.items = null; m.status = 'Thinking…'; m.running = true; m.gmMsg = ''; m.gmUrl = ''; m.gmSaved = false; drawAiResult();
  $('#aistop').hidden = false; $('#airedo').disabled = true;
  const opts = {signal: ctl.signal, cache: again ? {gcTime:300000, refresh:true} : {gcTime:300000}};
  try {
    if (m.json){ const v = await ai.json(m.prompt, opts); m.items = Array.isArray(v) ? v.filter(x => x && x.title).slice(0, 12) : []; }
    else { const r = await ai(m.prompt, {...opts, onText: ({text}) => { if (modal === m){ m.result = text; drawAiResult(); } }}); m.result = r.text; if (r.truncated) m.result += '\n\n(Cut short. Try again for a shorter version.)'; }
    m.status = '';
  } catch (e){ m.result = e?.text || ''; m.status = e?.code === 'cancelled' ? 'Stopped.' : aiErr(e); if (e?.code !== 'cancelled' && m.result) toast(aiErr(e)); }
  finally { m.running = false; if (aiCtl === ctl) aiCtl = null; if (modal === m){ drawAiResult(); const s = $('#aistop'), r = $('#airedo'); if (s) s.hidden = true; if (r) r.disabled = false; } }
}

const QPG = "Draft Maya's emails for today's lead follow-ups and save them to my Gmail drafts";
const QP = ['Plan my day', 'Who should I follow up with this week?', 'How is money looking this month?', 'Which properties need a visit or certificate soon?'];
function openChat(prompt){ if (!ai){ toast('AI is not available on this page right now.'); return; } closeAll(); openModal({mode:'chat'}); if (prompt) sendChat(prompt); else $('#chatin')?.focus(); }
function drawChat(){
  const log = $('#chatlog'); if (!log) return;
  log.replaceChildren(...chat.map(t => { const el = document.createElement('div'); el.className = 'msg ' + (t.role === 'user' ? 'u' : 'a'); el.textContent = t.content || (t.role === 'assistant' ? (t.status || 'Thinking…') : '');
    if (t.acts?.length){ const a = document.createElement('div'); a.className = 'acts'; a.innerHTML = t.acts.map(x => x.c ? `<button class="btn ghost sm" data-open="1" data-c="${x.c}" data-id="${esc(x.id)}">${esc(x.label)}</button>` : x.url ? `<a class="btn ghost sm" href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.label)}</a>` : tag(x.label)).join(''); el.append(a); }
    return el; }));
  const qp = $('#qp'); if (qp) qp.innerHTML = chat.length ? '' : [...QP, ...(mcp ? [QPG] : [])].map(p => `<button type="button" class="chip" data-act="qp" data-p="${esc(p)}">${esc(p)}</button>`).join('');
  const sb = log.closest('.sb'); if (sb) sb.scrollTop = sb.scrollHeight;
}
function cleanFields(c, f){
  const sp = S[c]; if (!sp) throw new Error('Unknown collection ' + c);
  const out = {}, keys = new Set(sp.f.map(x => x.k));
  Object.entries(f || {}).forEach(([k, v]) => {
    if (c === 'bookings' && /^t(Clean|Linen|Restock|Check)$/.test(k)){ out[k] = v === true || v === 'true'; return; }
    if (!keys.has(k)) throw new Error(`Unknown field "${k}" for ${c}. Allowed: ${[...keys].join(', ')}`);
    const fd_ = sp.f.find(x => x.k === k);
    if (fd_.t === 'number') v = v === '' || v == null ? '' : Number(v);
    else v = v == null ? '' : String(v);
    if (fd_.t === 'select' && v !== '' && !fd_.o.includes(v)) throw new Error(`${k} must be one of: ${fd_.o.join(', ')}`);
    if (fd_.t === 'ref' && v !== '' && !get(fd_.c, v)) throw new Error(`No ${S[fd_.c].one} with id ${v}`);
    if (fd_.t === 'date' && v !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error(`${k} must be a date as YYYY-MM-DD`);
    out[k] = v;
  });
  return out;
}
function chatTools(turn){
  return [
    {name:'add_record', description:'Create a new record in the system. Returns the new record id. Use field keys from SCHEMA, link records with existing ids, and dates as YYYY-MM-DD.',
      inputSchema:{type:'object', properties:{collection:{type:'string', enum:C}, fields:{type:'object', description:'Field values keyed by field key'}}, required:['collection','fields']},
      async execute(i){ const c = String(i.collection), f = cleanFields(c, i.fields); const miss = S[c].f.filter(x => x.req && (f[x.k] === undefined || f[x.k] === '')).map(x => x.k);
        if (miss.length) throw new Error('Missing required fields: ' + miss.join(', '));
        const id = await put(c, null, {...defaults(c), ...f, created:Date.now()}); (turn.acts ||= []).push({c, id, label:'Added ' + S[c].one + ': ' + S[c].t({...defaults(c), ...f})}); drawChat(); return {id}; }},
    {name:'update_record', description:'Change some fields on an existing record, for example move a lead to the next stage, mark a job Done, reschedule a visit or tick a turnover task. Only the given fields change. Returns ok.',
      inputSchema:{type:'object', properties:{collection:{type:'string', enum:C}, id:{type:'string'}, fields:{type:'object'}}, required:['collection','id','fields']},
      async execute(i){ const c = String(i.collection), id = String(i.id); if (!S[c] || !get(c, id)) throw new Error('No such record'); const f = cleanFields(c, i.fields);
        await patch(c, id, f); (turn.acts ||= []).push({c, id, label:'Updated ' + S[c].one + ': ' + S[c].t({...get(c, id), ...f})}); drawChat(); return 'ok'; }},
    ...(mcp ? [{name:'save_gmail_draft', description:"Save an email as a draft in the owner's Gmail. It is NOT sent: the owner reviews and sends it. Use for emails to leads (written as Maya), landlords or contractors. Returns saved: true.",
      inputSchema:{type:'object', properties:{to:{type:'string', description:'Recipient email address'}, subject:{type:'string'}, body:{type:'string', description:'Plain text body with the sign-off, no Markdown'}}, required:['to','subject','body']},
      async execute(i){ const to = String(i.to || '').trim(); if (!EMAIL.test(to)) throw new Error('Needs a valid recipient email address');
        try { const r = await gmailDraft({to, subject:String(i.subject || ''), body:String(i.body || '')}); (turn.acts ||= []).push({url:r.url, label:'Gmail draft to ' + to}); drawChat(); return {saved:true}; }
        catch (e){ throw new Error(gmErr(e)); } }}] : [])
  ];
}
async function sendChat(text){
  if (!ai || aiCtl) return;
  const inp = $('#chatin'); if (inp) inp.value = '';
  chat.push({role:'user', content:text}); const turn = {role:'assistant', content:'', status:'Thinking…'}; chat.push(turn); drawChat();
  const ctl = aiCtl = new AbortController(); const go = $('#chatgo'), stop = $('#aistop'); if (go) go.disabled = true; if (stop) stop.hidden = false;
  const rules = `${BIZ()}\n\nYou are the assistant built into this system, helping the owner run the business. Answer from DATA only and say so when something isn't recorded. Keep answers short and practical: short lines, and "- " for lists. Refer to properties by address and people by name, never by id. When the owner asks you to log, add, book, schedule, move, mark or change something, do it with the tools, then say in one line what you did. Ask a short question instead if a required detail is missing or a match is ambiguous. Never delete anything.${mcp ? ' To put an email in Gmail, use save_gmail_draft: it only saves a draft, which the owner reviews and sends. Save one draft per recipient, using the email address in DATA; if a record has no email, skip it and say so. Never put an email in Gmail unless asked.' : ''} When asked to draft an email to a lead or prospect, write it as Maya:\n${MAYA}\n\nSCHEMA (collections and field keys):\n${schemaText()}\n\nNEEDS ATTENTION NOW:\n${attention().slice(0,25).map(a => '- ' + a.text + ' (' + a.sub + ')').join('\n') || 'nothing'}\n\nDATA (JSON, newest first, "id" fields are record ids):\n${dataFor()}`;
  const hist = chat.slice(0, -1).filter(t => t.content).slice(-12).map(t => ({role:t.role, content:t.content}));
  while (hist.length && hist[0].role !== 'user') hist.shift();
  const input = [{role:'user', content:rules}, ...hist];
  try {
    const r = await ai(input, {signal:ctl.signal, cache:false, ...(aiTools && mode !== 'loading' ? {tools:chatTools(turn)} : {}), onText:({text}) => { turn.content = text; turn.status = ''; drawChat(); }});
    turn.content = r.text; turn.status = '';
  } catch (e){ turn.content = e?.text || ''; turn.status = e?.code === 'cancelled' ? 'Stopped.' : aiErr(e); if (turn.content && e?.code !== 'cancelled') turn.content += '\n\n(' + aiErr(e) + ')'; }
  finally { if (aiCtl === ctl) aiCtl = null; const g = $('#chatgo'), s = $('#aistop'); if (g) g.disabled = false; if (s) s.hidden = true; drawChat(); }
}
/* ---------- Gmail (not in this version) ---------- */
let mcp = null; const GMK = [], EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const gmBox = () => '', gmSave = () => {};

/* ---------- boot ---------- */
addEventListener('hashchange', () => { closeAll(); route(); });
document.documentElement.dataset.ai = 'off';
route(); boot();
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
