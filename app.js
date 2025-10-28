// ====== Utilidades ======
const $ = (sel, ctx=document) => ctx.querySelector(sel);
const $$ = (sel, ctx=document) => Array.from(ctx.querySelectorAll(sel));
const storageKey = 'demo-reviews-v1';
const themeKey = 'theme-preference';

function loadReviews(){
  const raw = localStorage.getItem(storageKey);
  if(!raw){
    const seed = getSeedReviews();
    localStorage.setItem(storageKey, JSON.stringify(seed));
    return seed;
  }
  try{
    return JSON.parse(raw);
  }catch(e){
    console.warn('Fallo al parsear localStorage, reiniciando.');
    const seed = getSeedReviews();
    localStorage.setItem(storageKey, JSON.stringify(seed));
    return seed;
  }
}

function saveReviews(list){
  localStorage.setItem(storageKey, JSON.stringify(list));
}

function getSeedReviews(){
  const now = Date.now();
  const days = d => new Date(now - d*24*60*60*1000).toISOString();
  return [
    {id:crypto.randomUUID(), author:'Ana', title:'Excelente servicio', rating:5, helpful:12, body:'Todo perfecto, atención rápida y amable. ¡Muy recomendado!', date:days(2)},
    {id:crypto.randomUUID(), author:'Luis', title:'Buena experiencia', rating:4, helpful:7, body:'Cumple con lo prometido, aunque el envío tardó un poco.', date:days(10)},
    {id:crypto.randomUUID(), author:'María', title:'Regular', rating:3, helpful:2, body:'Hay cosas por mejorar, pero en general bien por el precio.', date:days(21)},
    {id:crypto.randomUUID(), author:'Carlos', title:'No me encantó', rating:2, helpful:1, body:'El producto llegó con detalles y la respuesta fue lenta.', date:days(40)},
    {id:crypto.randomUUID(), author:'Sofía', title:'Mala calidad', rating:1, helpful:0, body:'No funcionó como esperaba. Pedí devolución.', date:days(60)},
  ];
}

function fmtDate(iso){
  const d = new Date(iso);
  return d.toLocaleDateString('es-MX', { year:'numeric', month:'short', day:'2-digit' });
}

function stars(n){
  const full = '★'.repeat(n);
  const empty = '☆'.repeat(5-n);
  return `<span class="stars" aria-label="${n} de 5">${full}${empty}</span>`;
}

function sanitize(str){
  // Muy básico para demo (evitar inyección simple)
  return String(str).replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[s]));
}

// ====== Estado ======
let state = {
  reviews: loadReviews(),
  page: 1,
  perPage: 10,
  sort: 'recent',
  filter: 'all',
  search: '',
};

// ====== Render ======
function computeSummary(list){
  const total = list.length;
  const sum = list.reduce((a,r)=>a+r.rating,0);
  const avg = total? (sum/total):0;
  const dist = {1:0,2:0,3:0,4:0,5:0};
  list.forEach(r=>dist[r.rating]++);
  return { total, avg, dist };
}

function renderSummary(){
  const { total, avg, dist } = computeSummary(state.reviews);
  $('#avgScore').textContent = avg.toFixed(1);
  $('#avgStars').innerHTML = stars(Math.round(avg));
  $('#totalReviews').textContent = total;
  const max = Math.max(1, ...Object.values(dist));
  const container = $('#ratingDist');
  container.innerHTML = '';
  [5,4,3,2,1].forEach(n=>{
    const row = document.createElement('div');
    row.className = 'dist-row';
    row.innerHTML = `
      <div class="label">${n} estrellas</div>
      <div class="bar"><span style="width:${(dist[n]/max)*100}%"></span></div>
      <div class="count" aria-label="${dist[n]} reseñas">${dist[n]}</div>
    `;
    container.appendChild(row);
  });
}

function applyControls(list){
  let result = list.slice();
  // Filtro rating
  if(state.filter !== 'all'){
    const n = parseInt(state.filter,10);
    result = result.filter(r=>r.rating===n);
  }
  // Búsqueda
  if(state.search.trim()){
    const q = state.search.toLowerCase();
    result = result.filter(r =>
      r.title.toLowerCase().includes(q) ||
      r.body.toLowerCase().includes(q) ||
      r.author.toLowerCase().includes(q)
    );
  }
  // Orden
  switch(state.sort){
    case 'recent': result.sort((a,b)=> new Date(b.date)-new Date(a.date)); break;
    case 'best': result.sort((a,b)=> b.rating - a.rating || new Date(b.date)-new Date(a.date)); break;
    case 'worst': result.sort((a,b)=> a.rating - b.rating || new Date(b.date)-new Date(a.date)); break;
    case 'helpful': result.sort((a,b)=> (b.helpful||0) - (a.helpful||0) || new Date(b.date)-new Date(a.date)); break;
  }
  return result;
}

function paginate(list){
  const totalPages = Math.max(1, Math.ceil(list.length / state.perPage));
  state.page = Math.min(state.page, totalPages);
  const start = (state.page-1)*state.perPage;
  const items = list.slice(start, start+state.perPage);
  return { items, totalPages };
}

function renderList(){
  const processed = applyControls(state.reviews);
  const { items, totalPages } = paginate(processed);
  const ul = $('#reviewsList');
  ul.innerHTML = '';
  if(items.length===0){
    ul.innerHTML = `<li class="review" role="status">No hay reseñas que coincidan con los filtros.</li>`;
  } else {
    items.forEach(r=>{
      const li = document.createElement('li');
      li.className = 'review';
      li.innerHTML = `
        <div class="avatar" aria-hidden="true">${sanitize(r.author[0]||'?')}</div>
        <div>
          <div class="meta">
            <strong>${sanitize(r.author)}</strong>
            <span>•</span>
            <time datetime="${r.date}">${fmtDate(r.date)}</time>
            <span class="badge">${r.rating >=4 ? 'Recomendado' : (r.rating<=2? 'Crítico':'Neutral')}</span>
          </div>
          <h3 class="title">${sanitize(r.title)}</h3>
          ${stars(r.rating)}
          <p class="body">${sanitize(r.body)}</p>
          ${r.photo? `<img src="${sanitize(r.photo)}" alt="Foto de la reseña" loading="lazy"/>`:''}
          <div class="actions">
            <button class="btn" data-action="helpful" data-id="${r.id}">Útil (${r.helpful||0})</button>
            <button class="btn" data-action="report" data-id="${r.id}">Reportar</button>
          </div>
        </div>
      `;
      ul.appendChild(li);
    });
  }
  // Paginación
  $('#pageInfo').textContent = `Página ${state.page} / ${totalPages}`;
  $('#prevPage').disabled = state.page<=1;
  $('#nextPage').disabled = state.page>=totalPages;
}

function render(){
  renderSummary();
  renderList();
}

// ====== Eventos UI ======
function bindControls(){
  $('#sortSelect').addEventListener('change', e=>{ state.sort = e.target.value; state.page=1; render(); });
  $('#ratingFilter').addEventListener('change', e=>{ state.filter = e.target.value; state.page=1; render(); });
  $('#searchInput').addEventListener('input', e=>{ state.search = e.target.value; state.page=1; render(); });
  $('#perPage').addEventListener('change', e=>{ state.perPage = parseInt(e.target.value,10); state.page=1; render(); });
  $('#prevPage').addEventListener('click', ()=>{ state.page=Math.max(1, state.page-1); render(); });
  $('#nextPage').addEventListener('click', ()=>{ state.page=state.page+1; render(); });

  $('#reviewsList').addEventListener('click', (e)=>{
    const btn = e.target.closest('button[data-action]');
    if(!btn) return;
    const id = btn.getAttribute('data-id');
    const action = btn.getAttribute('data-action');
    if(action==='helpful'){
      const idx = state.reviews.findIndex(r=>r.id===id);
      if(idx>-1){
        state.reviews[idx].helpful = (state.reviews[idx].helpful||0)+1;
        saveReviews(state.reviews);
        render();
      }
    }
    if(action==='report'){
      alert('¡Gracias! Hemos recibido tu reporte (demo).');
    }
  });
}

// ====== Tema (oscuro/claro) ======
function applyTheme(pref){
  document.documentElement.dataset.theme = pref;
}
function initTheme(){
  const saved = localStorage.getItem(themeKey);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const initial = saved || (prefersDark? 'dark':'light');
  applyTheme(initial);
  const btn = $('#themeToggle');
  const setIcon = () => {
    const t = document.documentElement.dataset.theme;
    btn.querySelector('.icon-sun').style.display = t==='dark'? 'none':'block';
    btn.querySelector('.icon-moon').style.display = t==='dark'? 'block':'none';
  };
  setIcon();
  btn.addEventListener('click', ()=>{
    const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(t);
    localStorage.setItem(themeKey, t);
    setIcon();
  });
}

// ====== Dialogo Nueva Reseña ======
function initDialog(){
  const dialog = $('#reviewDialog');
  const openBtn = $('#newReviewBtn');
  const closeBtn = $('#closeDialog');
  const cancelBtn = $('#cancelDialog');
  const form = $('#reviewForm');

  const open = ()=> dialog.showModal();
  const close = ()=> dialog.close();

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  cancelBtn.addEventListener('click', close);
  dialog.addEventListener('click', (e)=>{ if(e.target === dialog) close(); });

  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    // Validación simple
    const author = $('#author').value.trim();
    const title = $('#title').value.trim();
    const body = $('#body').value.trim();
    const photo = $('#photo').value.trim();
    const rating = $$('input[name="rating"]').find(r=>r.checked)?.value;

    const setErr = (name,msg)=>{ $(`.error[data-for="${name}"]`).textContent = msg||'' };
    setErr('author'); setErr('title'); setErr('body'); setErr('rating');
    let ok=true;
    if(!author){ setErr('author','Requerido'); ok=false; }
    if(!title){ setErr('title','Requerido'); ok=false; }
    if(!body){ setErr('body','Requerido'); ok=false; }
    if(!rating){ setErr('rating','Selecciona una calificación'); ok=false; }

    if(!ok) return;

    state.reviews.unshift({
      id: crypto.randomUUID(),
      author, title, body,
      rating: parseInt(rating,10),
      helpful: 0,
      photo: photo||null,
      date: new Date().toISOString(),
    });
    saveReviews(state.reviews);
    close();
    form.reset();
    // Reset stars UI
    $$('input[name="rating"]').forEach(r=> r.checked=false);
    state.page = 1;
    state.sort = 'recent';
    $('#sortSelect').value = 'recent';
    render();
  });
}

// ====== Inicio ======
document.addEventListener('DOMContentLoaded', ()=>{
  initTheme();
  bindControls();
  initDialog();
  render();
});
