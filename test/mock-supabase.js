// In-memory stand-in for Supabase, for screenshot tests only. Mimics the role rules in schema.sql.
const as = new URLSearchParams(location.search).get('as') || 'ceo';
const U = {ceo:'u-ceo', employee:'u-emp', landlord:'u-ll', none:'u-new', out:'u-ceo'};
const t = new Date(), d = n => { const x = new Date(t); x.setDate(x.getDate() + n); return x.toISOString().slice(0,10); };
const now = new Date().toISOString();
const db = {
  profiles:[{id:'u-ceo',email:'kosi@example.com',full_name:'Kosi',role:'ceo',created_at:now},{id:'u-emp',email:'sam@example.com',full_name:'Sam Okafor',role:'employee',created_at:now},{id:'u-ll',email:'ada@example.com',full_name:'Ada Mensah',role:'landlord',landlord_id:'l1',created_at:now},{id:'u-new',email:'new@example.com',full_name:'',role:null,created_at:now}],
  landlords:[{id:'l1',name:'Ada Mensah',type:'Private landlord',fee:12,email:'ada@example.com'},{id:'l2',name:'Peckham Estates Ltd',type:'Developer / investor',fee:10}],
  properties:[{id:'p1',address:'Flat 4, 21 Roman Road',postcode:'E3 5ES',area:'East London',landlord_id:'l1',service:'Short-let',status:'Active',kind:'Flat',beds:2,gas:d(9),eicr:'2029-05-01'},{id:'p2',address:'8 Peckham Rye Mews',postcode:'SE15 4JR',area:'South London',landlord_id:'l2',service:'Short-let',status:'Active',kind:'House',beds:3},{id:'p3',address:'33 Chrisp Street',postcode:'E14 6BQ',area:'East London',landlord_id:'l1',service:'Vacant property',status:'Active',kind:'House',visit_every:7}],
  property_money:[{property_id:'p1',nightly:145},{property_id:'p3',monthly_fee:350}],
  bookings:[{id:'b1',property_id:'p1',guest:'Lena Fischer',channel:'Airbnb',check_in:d(1),check_out:d(4),status:'Confirmed'},{id:'b2',property_id:'p2',guest:'Tom Reyes',channel:'Booking.com',check_in:d(-2),check_out:d(0),status:'Checked in'}],
  booking_money:[{booking_id:'b1',total:520},{booking_id:'b2',total:610}],
  jobs:[{id:'j1',title:'Boiler pressure dropping',property_id:'p1',priority:'Urgent',status:'Reported',reported:d(-1)},{id:'j2',title:'Replace hallway bulb',property_id:'p2',priority:'Low',status:'Booked',reported:d(-3),contractor_id:'k1'}],
  inspections:[{id:'i1',property_id:'p3',kind:'Vacant property visit',date:d(-5),status:'Done',outcome:'All good',notes:'Post cleared, heating on frost setting.'}],
  contractors:[{id:'k1',name:'Kwame Boateng',trade:'Electrician',vetted:'Vetted'}],
  leads:[{id:'le1',name:'Grace Lee',stage:'Contacted',area:'East London',follow_up:d(0)}],
  transactions:[{id:'x1',date:d(-3),kind:'Income',category:'Short-let booking',amount:610,property_id:'p2',landlord_id:'l2'},{id:'x2',date:d(-2),kind:'Landlord payout',category:'Landlord payout',amount:900,landlord_id:'l1'},{id:'x3',date:d(-1),kind:'Expense',category:'Cleaning & linen',amount:60,property_id:'p1',landlord_id:'l1'}]
};
const role = db.profiles.find(p => p.id === U[as]).role, myL = db.profiles.find(p => p.id === U[as]).landlord_id;
const own = pid => db.properties.some(p => p.id === pid && p.landlord_id === myL);
const OPS = ['properties','bookings','jobs','inspections','contractors'];
function canRead(tb, r){
  if (role === 'ceo') return true;
  if (tb === 'profiles') return r.id === U[as];
  if (role === 'employee') return OPS.includes(tb);
  if (role === 'landlord'){
    if (tb === 'landlords') return r.id === myL; if (tb === 'properties') return r.landlord_id === myL;
    if (tb === 'property_money') return own(r.property_id); if (tb === 'booking_money') return own(db.bookings.find(b => b.id === r.booking_id)?.property_id);
    if (tb === 'transactions') return r.landlord_id === myL || own(r.property_id);
    if (tb === 'contractors') return db.jobs.some(j => j.contractor_id === r.id && own(j.property_id));
    return ['bookings','jobs','inspections'].includes(tb) && own(r.property_id);
  }
  return false;
}
function q(tb){
  let op = 'select', payload = null, filt = [], single = false, sel = false;
  const api = {
    select(){ sel = true; return api; }, range(){ return api; }, order(){ return api; },
    eq(k, v){ filt.push([k, v]); return api; }, maybeSingle(){ single = true; return api; }, single(){ single = true; return api; },
    insert(r){ op = 'insert'; payload = r; return api; }, update(r){ op = 'update'; payload = r; return api; }, upsert(r){ op = 'upsert'; payload = r; return api; }, delete(){ op = 'delete'; return api; },
    then(res, rej){ return Promise.resolve(run()).then(res, rej); }
  };
  function run(){
    const T = db[tb] ||= [];
    const match = r => filt.every(([k, v]) => r[k] === v) && canRead(tb, r);
    if (op === 'select'){ const rows = T.filter(match).map(r => ({...r})); return {data: single ? rows[0] || null : rows, error:null}; }
    if (role !== 'ceo' && !(role === 'employee' && OPS.includes(tb) && op !== 'delete') && !(role === 'landlord' && tb === 'jobs' && op === 'insert' && own(payload.property_id)) && !(tb === 'profiles' && op === 'update' && filt[0]?.[1] === U[as] && !('role' in payload)))
      return {data:null, error:{code:'42501', message:'new row violates row-level security policy'}};
    if (op === 'insert'){ const r = {id:'n' + Math.random().toString(36).slice(2,8), ...payload}; T.push(r); return {data: single ? {id:r.id} : [r], error:null}; }
    if (op === 'upsert'){ const k = Object.keys(payload)[0], r = T.find(x => x[k] === payload[k]); if (r) Object.assign(r, payload); else T.push({...payload}); return {data:null, error:null}; }
    if (op === 'update'){ T.filter(match).forEach(r => Object.assign(r, payload)); return {data:null, error:null}; }
    if (op === 'delete'){ const gone = T.filter(match); db[tb] = T.filter(r => !gone.includes(r)); return {data:gone, error:null}; }
  }
  return api;
}
export function createClient(){
  const session = as === 'out' ? null : {user:{id:U[as], email:db.profiles.find(p => p.id === U[as])?.email}};
  const ch = {on(){ return ch; }, subscribe(){ return ch; }};
  return {from:q, channel:() => ch, removeChannel(){}, functions:{invoke: async (n, {body}) => { if (body.action === 'create'){ db.profiles.push({id:'u'+Date.now(), email:body.email, full_name:body.fullName, role:body.role, landlord_id:body.landlordId||null, created_at:now}); } return {data:{ok:true}, error:null}; }},
    auth:{getSession: async () => ({data:{session}}), onAuthStateChange(){ return {data:{subscription:{unsubscribe(){}}}}; }, signInWithOtp: async () => ({error:{message:'email rate limit exceeded'}}), signInWithPassword: async () => ({error:{message:'Invalid login credentials'}}), updateUser: async () => ({error:null}), verifyOtp: async () => ({error:{message:'bad'}}), signOut: async () => ({error:null})}};
}
