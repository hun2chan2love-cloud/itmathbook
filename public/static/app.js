// ============================================
// 독서 이해도 진단 시스템 v3 - 프리미엄 에디션
// 완전 리뉴얼: 결과화면, PDF 보고서, 차트, UI 전면 개선
// ============================================

let API_KEY = '';
let currentPage = 'setup';
let currentTestSession = null;
let currentTestQuestions = [];
let testAnswers = {};
let lastResult = null;
let lastAnswers = null;

// ============ 상수 ============
const AREA_LABELS = {
  factual:'사실적 이해', inferential:'추론적 이해', critical:'비판적 이해',
  vocabulary:'어휘력', structural:'구조 파악력', creative:'적용/창의력', informational:'정보 활용력'
};
const AREA_KEYS = ['factual','inferential','critical','vocabulary','structural','creative','informational'];
const AREA_MAX = { factual:20, inferential:20, critical:10, vocabulary:20, structural:10, creative:10, informational:10 };
const AREA_COLORS = {
  factual:'#3b82f6', inferential:'#8b5cf6', critical:'#ec4899',
  vocabulary:'#f59e0b', structural:'#10b981', creative:'#ef4444', informational:'#06b6d4'
};
const AREA_BG_COLORS = {
  factual:'rgba(59,130,246,0.12)', inferential:'rgba(139,92,246,0.12)', critical:'rgba(236,72,153,0.12)',
  vocabulary:'rgba(245,158,11,0.12)', structural:'rgba(16,185,129,0.12)', creative:'rgba(239,68,68,0.12)', informational:'rgba(6,182,212,0.12)'
};
const AREA_ICONS = {
  factual:'fa-book-open', inferential:'fa-brain', critical:'fa-comments',
  vocabulary:'fa-spell-check', structural:'fa-sitemap', creative:'fa-lightbulb', informational:'fa-info-circle'
};
const AREA_DESC = {
  factual:'책에 나온 사실과 정보를 정확히 기억하는 능력',
  inferential:'글에 직접 드러나지 않은 내용을 추론하는 능력',
  critical:'글의 내용에 대해 비판적으로 사고하는 능력',
  vocabulary:'글에 사용된 어휘를 정확히 이해하는 능력',
  structural:'글의 전체 구조와 흐름을 파악하는 능력',
  creative:'읽은 내용을 다른 상황에 적용하는 능력',
  informational:'글에서 필요한 정보를 추출·활용하는 능력'
};
const GENRE_LABELS = {
  fantasy:'판타지', fiction:'소설', classic:'고전', science:'과학',
  mythology:'신화', history:'역사', biography:'전기', poetry:'시', general:'일반'
};
const FACT_AREAS = ['factual','vocabulary','structural'];
const INFERENCE_AREAS = ['inferential','critical','creative','informational'];

// ============ 등급 시스템 ============
function getGrade(score) {
  if (score >= 95) return { grade:'A+', label:'탁월', color:'#047857', bg:'#d1fae5', lightBg:'#ecfdf5', icon:'fa-crown', desc:'독서 이해력이 최상위 수준입니다. 심화 독서로 도약할 준비가 되었습니다!', emoji:'👑' };
  if (score >= 85) return { grade:'A', label:'우수', color:'#059669', bg:'#d1fae5', lightBg:'#ecfdf5', icon:'fa-trophy', desc:'높은 수준의 독서 이해력을 갖추고 있습니다.', emoji:'🏆' };
  if (score >= 75) return { grade:'B+', label:'양호', color:'#2563eb', bg:'#dbeafe', lightBg:'#eff6ff', icon:'fa-star', desc:'대부분의 영역에서 좋은 이해도를 보여주고 있습니다.', emoji:'⭐' };
  if (score >= 60) return { grade:'B', label:'보통', color:'#7c3aed', bg:'#ede9fe', lightBg:'#f5f3ff', icon:'fa-check-circle', desc:'기본적인 이해를 갖추었으나 일부 영역에서 보완이 필요합니다.', emoji:'✅' };
  if (score >= 50) return { grade:'C', label:'노력 필요', color:'#d97706', bg:'#fef3c7', lightBg:'#fffbeb', icon:'fa-exclamation-circle', desc:'주요 내용 파악은 가능하나 세부 이해에 어려움이 있습니다.', emoji:'💪' };
  if (score >= 40) return { grade:'D', label:'미흡', color:'#ea580c', bg:'#ffedd5', lightBg:'#fff7ed', icon:'fa-exclamation-triangle', desc:'여러 영역에서 추가 학습이 필요합니다.', emoji:'📖' };
  return { grade:'F', label:'재학습 권장', color:'#dc2626', bg:'#fee2e2', lightBg:'#fef2f2', icon:'fa-times-circle', desc:'책을 다시 읽고 핵심 내용을 정리한 뒤 재도전을 권장합니다.', emoji:'🔄' };
}

function getAreaGrade(score, max) {
  const pct = max > 0 ? Math.round(score / max * 100) : 0;
  if (pct >= 80) return { label:'우수', color:'#059669', bg:'bg-emerald-100 text-emerald-700', barColor:'#10b981' };
  if (pct >= 60) return { label:'양호', color:'#2563eb', bg:'bg-blue-100 text-blue-700', barColor:'#3b82f6' };
  if (pct >= 40) return { label:'보통', color:'#d97706', bg:'bg-amber-100 text-amber-700', barColor:'#f59e0b' };
  return { label:'미흡', color:'#dc2626', bg:'bg-red-100 text-red-700', barColor:'#ef4444' };
}

// ============ 초기화 ============
window.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('reading_api_key');
  if (saved) { API_KEY = saved; document.getElementById('api-key-input').value = saved; enterApp(); }
});

function saveApiKey() {
  const key = document.getElementById('api-key-input').value.trim();
  if (!key || !key.startsWith('sk-')) { alert('올바른 OpenAI API 키를 입력해주세요. (sk-로 시작)'); return; }
  API_KEY = key;
  localStorage.setItem('reading_api_key', key);
  enterApp();
}

function enterApp() {
  document.getElementById('nav-bar').style.display = 'flex';
  showPage('home');
  loadHomeStats();
}

// ============ 네비게이션 ============
function showPage(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const el = document.getElementById('page-' + page);
  if (el) { el.classList.add('active'); el.classList.add('fade-in'); }
  currentPage = page;
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.remove('bg-blue-100', 'text-blue-700');
    if (btn.dataset.page === page) btn.classList.add('bg-blue-100', 'text-blue-700');
  });
  if (page === 'students') loadStudents();
  if (page === 'books') loadBooks();
  if (page === 'test-select') loadTestSelects();
  if (page === 'dashboard') loadDashboardSelects();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============ API ============
async function api(path, options = {}) {
  try {
    const res = await fetch('/api' + path, { headers: { 'Content-Type': 'application/json', ...options.headers }, ...options });
    return await res.json();
  } catch (err) { console.error('API Error:', err); return { error: err.message }; }
}

// ============ 홈 ============
async function loadHomeStats() {
  const [s, b] = await Promise.all([api('/students'), api('/books')]);
  document.getElementById('stat-students').textContent = s.students?.length || 0;
  document.getElementById('stat-books').textContent = b.books?.length || 0;
}

// ============ 학생 관리 ============
async function loadStudents() {
  const data = await api('/students');
  const c = document.getElementById('students-list');
  if (!data.students?.length) {
    c.innerHTML = '<div class="text-center text-gray-400 py-12 col-span-full"><i class="fas fa-users text-4xl mb-3 block"></i><p>등록된 학생이 없습니다.</p><button onclick="showAddStudentModal()" class="mt-3 text-blue-600 hover:underline text-sm">학생 등록하기</button></div>';
    return;
  }
  c.innerHTML = data.students.map(s => `
    <div class="bg-white rounded-xl shadow-sm p-5 card-hover cursor-pointer border border-gray-100" onclick="viewStudent(${s.id})">
      <div class="flex items-center gap-3 mb-2">
        <div class="w-10 h-10 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center text-white font-bold">${s.name[0]}</div>
        <div><p class="font-semibold text-gray-800">${s.name}</p><p class="text-xs text-gray-500">${s.grade}</p></div>
      </div>
      ${s.school ? `<p class="text-xs text-gray-400 mt-1"><i class="fas fa-school mr-1"></i>${s.school}</p>` : ''}
    </div>
  `).join('');
}

function showAddStudentModal() {
  openModal(`<div class="p-6"><h3 class="text-lg font-bold text-gray-800 mb-4"><i class="fas fa-user-plus mr-2 text-blue-600"></i>학생 등록</h3>
    <div class="space-y-3">
      <div><label class="block text-sm font-medium text-gray-700 mb-1">이름 *</label><input type="text" id="m-sn" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="김민준"></div>
      <div><label class="block text-sm font-medium text-gray-700 mb-1">학년 *</label><input type="text" id="m-sg" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="초등학교 4학년"></div>
      <div><label class="block text-sm font-medium text-gray-700 mb-1">학교</label><input type="text" id="m-ss" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="서울초등학교"></div>
    </div>
    <div class="flex gap-3 mt-6"><button onclick="addStudent()" class="flex-1 btn-primary">등록</button><button onclick="closeModal()" class="flex-1 btn-secondary">취소</button></div></div>`);
}

async function addStudent() {
  const n = document.getElementById('m-sn').value.trim(), g = document.getElementById('m-sg').value.trim(), s = document.getElementById('m-ss').value.trim();
  if (!n || !g) { alert('이름과 학년은 필수입니다.'); return; }
  const r = await api('/students', { method:'POST', body:JSON.stringify({name:n,grade:g,school:s}) });
  if (r.error) { alert(r.error); return; }
  closeModal(); loadStudents(); loadHomeStats();
}

async function viewStudent(id) {
  const data = await api('/students/' + id);
  if (data.error) { alert(data.error); return; }
  const s = data.student, history = data.test_history || [];
  let historyHTML = history.length === 0 ? '<p class="text-gray-400 text-center py-4">테스트 이력이 없습니다.</p>' :
    history.map(h => {
      const g = getGrade(h.total_score);
      return `<div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg mb-2 cursor-pointer hover:bg-blue-50 transition-colors" onclick="viewResult(${h.id})">
        <div><p class="font-medium text-sm">${h.book_title}</p><p class="text-xs text-gray-500">${h.book_author} | ${new Date(h.started_at).toLocaleDateString('ko-KR')}</p></div>
        <div class="text-right flex items-center gap-2">
          <span class="text-xs font-bold px-2 py-0.5 rounded-full" style="background:${g.bg};color:${g.color}">${g.grade}</span>
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${h.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">${h.total_score}점</span>
        </div>
      </div>`;
    }).join('');

  document.getElementById('student-detail-content').innerHTML = `
    <button onclick="showPage('students')" class="text-sm text-gray-500 hover:text-gray-700 mb-4 inline-block"><i class="fas fa-arrow-left mr-1"></i>학생 목록</button>
    <div class="bg-white rounded-xl shadow-sm p-6 mb-6"><div class="flex items-center justify-between"><div class="flex items-center gap-4">
      <div class="w-14 h-14 bg-gradient-to-br from-blue-400 to-blue-600 rounded-xl flex items-center justify-center text-white text-2xl font-bold">${s.name[0]}</div>
      <div><h3 class="text-xl font-bold text-gray-800">${s.name}</h3><p class="text-sm text-gray-500">${s.grade} ${s.school ? '| '+s.school : ''}</p></div>
    </div><div class="flex gap-2">
      <button onclick="showPage('test-select')" class="btn-primary text-sm"><i class="fas fa-play mr-1"></i>테스트</button>
      <button onclick="deleteStudent(${s.id})" class="btn-danger text-sm"><i class="fas fa-trash mr-1"></i></button>
    </div></div></div>
    <div class="bg-white rounded-xl shadow-sm p-6"><h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-history mr-1"></i>테스트 이력</h4>${historyHTML}</div>`;
  showPage('student-detail');
}

async function deleteStudent(id) {
  if (!confirm('정말 삭제하시겠습니까?')) return;
  await api('/students/'+id, {method:'DELETE'}); showPage('students');
}

// ============ 책 관리 ============
async function loadBooks() {
  const data = await api('/books');
  const c = document.getElementById('books-list');
  if (!data.books?.length) { c.innerHTML = '<div class="text-center text-gray-400 py-12 col-span-full"><i class="fas fa-book text-4xl mb-3 block"></i><p>등록된 책이 없습니다.</p></div>'; return; }
  c.innerHTML = data.books.map(b => {
    const tags = (() => { try { return JSON.parse(b.tags||'[]'); } catch { return []; } })();
    const diffColors = ['','bg-green-50 text-green-600','bg-blue-50 text-blue-600','bg-yellow-50 text-yellow-600','bg-orange-50 text-orange-600','bg-red-50 text-red-600'];
    return `<div class="bg-white rounded-xl shadow-sm p-5 card-hover border border-gray-100">
      <div class="flex items-start justify-between mb-2"><div class="flex-1"><h4 class="font-semibold text-gray-800">${b.title}</h4><p class="text-sm text-gray-500">${b.author}</p></div>
        <button onclick="event.stopPropagation();deleteBook(${b.id})" class="text-gray-300 hover:text-red-500"><i class="fas fa-trash text-sm"></i></button></div>
      <div class="flex flex-wrap gap-1 mb-2">
        <span class="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full">${GENRE_LABELS[b.genre]||b.genre}</span>
        <span class="text-xs px-2 py-0.5 ${diffColors[b.difficulty_level]} rounded-full">난이도 ${'★'.repeat(b.difficulty_level)}${'☆'.repeat(5-b.difficulty_level)}</span>
        ${b.grade_level?`<span class="text-xs px-2 py-0.5 bg-purple-50 text-purple-600 rounded-full">${b.grade_level}</span>`:''}
      </div>
      ${b.description?`<p class="text-xs text-gray-400 line-clamp-2">${b.description}</p>`:''}
      ${tags.length?`<div class="flex flex-wrap gap-1 mt-2">${tags.map(t=>`<span class="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">#${t}</span>`).join('')}</div>`:''}
    </div>`;
  }).join('');
}

function showAddBookModal() {
  openModal(`<div class="p-6"><h3 class="text-lg font-bold text-gray-800 mb-4"><i class="fas fa-book-medical mr-2 text-green-600"></i>책 등록</h3>
    <div class="space-y-3">
      <div><label class="block text-sm font-medium text-gray-700 mb-1">제목 *</label><input type="text" id="m-bt" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
      <div><label class="block text-sm font-medium text-gray-700 mb-1">저자 *</label><input type="text" id="m-ba" class="w-full border rounded-lg px-3 py-2 text-sm"></div>
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-sm font-medium text-gray-700 mb-1">장르</label><select id="m-bg" class="w-full border rounded-lg px-3 py-2 text-sm">
          <option value="fiction">소설</option><option value="fantasy">판타지</option><option value="classic">고전</option><option value="science">과학</option><option value="mythology">신화</option><option value="history">역사</option><option value="general">일반</option></select></div>
        <div><label class="block text-sm font-medium text-gray-700 mb-1">난이도</label><select id="m-bd" class="w-full border rounded-lg px-3 py-2 text-sm">
          <option value="1">1 - 매우 쉬움</option><option value="2">2 - 쉬움</option><option value="3" selected>3 - 보통</option><option value="4">4 - 어려움</option><option value="5">5 - 매우 어려움</option></select></div>
      </div>
      <div><label class="block text-sm font-medium text-gray-700 mb-1">대상 학년</label><input type="text" id="m-bgl" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="초3-초5"></div>
      <div><label class="block text-sm font-medium text-gray-700 mb-1">설명</label><textarea id="m-bds" class="w-full border rounded-lg px-3 py-2 text-sm" rows="2"></textarea></div>
    </div>
    <div class="flex gap-3 mt-6"><button onclick="addBook()" class="flex-1 btn-primary">등록</button><button onclick="closeModal()" class="flex-1 btn-secondary">취소</button></div></div>`);
}

async function addBook() {
  const t=document.getElementById('m-bt').value.trim(), a=document.getElementById('m-ba').value.trim();
  if (!t||!a) { alert('제목과 저자는 필수입니다.'); return; }
  const r = await api('/books', { method:'POST', body:JSON.stringify({
    title:t, author:a, genre:document.getElementById('m-bg').value,
    difficulty_level:parseInt(document.getElementById('m-bd').value),
    grade_level:document.getElementById('m-bgl').value.trim(),
    description:document.getElementById('m-bds').value.trim()
  })});
  if (r.error) { alert(r.error); return; }
  closeModal(); loadBooks(); loadHomeStats();
}

async function deleteBook(id) {
  if (!confirm('정말 삭제하시겠습니까?')) return;
  await api('/books/'+id, {method:'DELETE'}); loadBooks();
}

// ============ 테스트 실행 ============
async function loadTestSelects() {
  const [sr, br] = await Promise.all([api('/students'), api('/books')]);
  document.getElementById('test-student-select').innerHTML = '<option value="">학생을 선택하세요</option>' +
    (sr.students||[]).map(s=>`<option value="${s.id}">${s.name} (${s.grade})</option>`).join('');
  document.getElementById('test-book-select').innerHTML = '<option value="">책을 선택하세요</option>' +
    (br.books||[]).map(b=>`<option value="${b.id}">${b.title} - ${b.author} [${'★'.repeat(b.difficulty_level)}]</option>`).join('');
}

async function startTest() {
  const sid = document.getElementById('test-student-select').value, bid = document.getElementById('test-book-select').value;
  if (!sid||!bid) { alert('학생과 책을 선택해주세요.'); return; }
  const c = document.getElementById('test-content');
  c.innerHTML = `<div class="text-center py-20"><div class="loading-spinner mx-auto mb-6"></div>
    <p class="text-xl font-bold text-gray-700">AI가 문항을 생성하고 있습니다</p>
    <p class="text-sm text-gray-400 mt-2">책의 내용을 분석하여 10개 문항을 만들고 있어요.<br>약 10~20초 소요됩니다.</p>
    <div class="mt-8 max-w-xs mx-auto">
      <div class="flex items-center gap-3 text-xs text-gray-400">
        <div class="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden"><div class="h-full bg-gradient-to-r from-blue-400 to-blue-600 rounded-full animate-pulse" style="width:65%"></div></div>
        <span>분석 중</span>
      </div>
    </div></div>`;
  showPage('test');
  const res = await api('/tests/start', { method:'POST', body:JSON.stringify({student_id:Number(sid),book_id:Number(bid),api_key:API_KEY}) });
  if (res.error) { c.innerHTML = `<div class="text-center py-16"><div class="text-5xl mb-4">⚠️</div><p class="text-lg font-semibold text-red-600">${res.error}</p><button onclick="showPage('test-select')" class="mt-4 btn-secondary">돌아가기</button></div>`; return; }
  currentTestSession = res; currentTestQuestions = res.questions; testAnswers = {};
  renderTestQuestion(0);
}

function renderTestQuestion(index) {
  const c = document.getElementById('test-content');
  const q = currentTestQuestions[index], total = currentTestQuestions.length;
  const pct = ((index)/total*100).toFixed(0);
  const typeLabel = q.question_type==='multiple_choice'?'객관식':q.question_type==='short_answer'?'주관식':'서술형';
  const typeIcon = q.question_type==='multiple_choice'?'fa-list-ul':q.question_type==='short_answer'?'fa-pen':'fa-edit';

  let answerHTML = '';
  if (q.question_type === 'multiple_choice' && q.options) {
    answerHTML = q.options.map((opt,i) => `
      <button class="option-btn w-full text-left p-4 border-2 rounded-xl mb-2 text-sm flex items-center gap-3 ${testAnswers[q.id]===opt?'selected':'border-gray-200'}"
        onclick="selectOption(${q.id}, this, ${i})">
        <span class="w-8 h-8 rounded-full border-2 flex items-center justify-center font-bold text-sm flex-shrink-0 ${testAnswers[q.id]===opt?'bg-blue-600 text-white border-blue-600':'border-gray-300 text-gray-500'}">${['A','B','C','D'][i]}</span>
        <span>${opt}</span>
      </button>
    `).join('');
  } else if (q.question_type === 'short_answer') {
    answerHTML = `<input type="text" id="ans-${q.id}" class="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" placeholder="답을 입력하세요" value="${testAnswers[q.id]||''}" oninput="testAnswers[${q.id}]=this.value">`;
  } else {
    answerHTML = `<textarea id="ans-${q.id}" class="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none" rows="5" placeholder="자유롭게 서술하세요. 자신의 생각을 충분히 펼쳐보세요." oninput="testAnswers[${q.id}]=this.value">${testAnswers[q.id]||''}</textarea>`;
  }

  c.innerHTML = `<div class="max-w-2xl mx-auto">
    <div class="mb-6"><div class="flex items-center justify-between mb-2">
      <div class="flex items-center gap-2"><span class="text-sm font-medium text-gray-700">📖 ${currentTestSession.book.title}</span></div>
      <span class="text-sm font-bold text-blue-600">${index+1} / ${total}</span>
    </div><div class="w-full bg-gray-200 rounded-full h-2.5"><div class="bg-gradient-to-r from-blue-500 to-blue-600 h-2.5 rounded-full progress-bar" style="width:${pct}%"></div></div></div>
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 mb-4">
      <div class="flex items-center gap-2 mb-4">
        <span class="inline-flex items-center gap-1 text-xs px-2.5 py-1 bg-blue-50 text-blue-600 rounded-full font-medium"><i class="fas ${typeIcon}"></i>${typeLabel}</span>
        <span class="text-xs px-2.5 py-1 rounded-full font-medium" style="background:${AREA_BG_COLORS[q.area]};color:${AREA_COLORS[q.area]}">${q.area_label}</span>
        <span class="text-xs px-2.5 py-1 bg-orange-50 text-orange-600 rounded-full font-medium">${q.points}점</span>
      </div>
      <h3 class="text-lg font-bold text-gray-800 mb-5 leading-relaxed">Q${index+1}. ${q.question_text}</h3>
      <div class="mt-4">${answerHTML}</div>
    </div>
    <div class="flex justify-between items-center">
      ${index>0?`<button onclick="renderTestQuestion(${index-1})" class="btn-secondary"><i class="fas fa-arrow-left mr-1"></i>이전</button>`:'<div></div>'}
      ${index<total-1
        ?`<button onclick="renderTestQuestion(${index+1})" class="btn-primary px-6">다음<i class="fas fa-arrow-right ml-1"></i></button>`
        :`<button onclick="submitTest()" class="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-semibold py-2.5 px-6 rounded-xl transition-all shadow-sm"><i class="fas fa-paper-plane mr-1"></i>제출하기</button>`}
    </div></div>`;
}

function selectOption(qid, btnEl, idx) {
  const opt = currentTestQuestions.find(q=>q.id===qid).options[idx];
  testAnswers[qid] = opt;
  btnEl.parentElement.querySelectorAll('.option-btn').forEach(b => { b.classList.remove('selected'); b.querySelector('span:first-child').classList.remove('bg-blue-600','text-white','border-blue-600'); b.querySelector('span:first-child').classList.add('border-gray-300','text-gray-500'); });
  btnEl.classList.add('selected');
  btnEl.querySelector('span:first-child').classList.add('bg-blue-600','text-white','border-blue-600');
  btnEl.querySelector('span:first-child').classList.remove('border-gray-300','text-gray-500');
}

async function submitTest() {
  const unanswered = currentTestQuestions.filter(q=>!testAnswers[q.id]);
  if (unanswered.length>0 && !confirm(`${unanswered.length}개 문항이 미답변입니다. 제출하시겠습니까?`)) return;
  const c = document.getElementById('test-content');
  c.innerHTML = `<div class="text-center py-20"><div class="loading-spinner mx-auto mb-6"></div>
    <p class="text-xl font-bold text-gray-700">AI가 채점 및 분석 중입니다</p>
    <p class="text-sm text-gray-400 mt-2">주관식·서술형 채점 → 영역별 분석 → 맞춤 피드백 생성</p>
    <div class="mt-8 max-w-sm mx-auto space-y-3">
      <div class="flex items-center gap-3"><div class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center"><i class="fas fa-check-double text-blue-500 text-xs"></i></div><div class="flex-1"><p class="text-xs text-gray-600 font-medium">객관식 자동 채점</p><div class="h-1 bg-blue-500 rounded-full mt-1"></div></div></div>
      <div class="flex items-center gap-3"><div class="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center"><i class="fas fa-brain text-purple-500 text-xs"></i></div><div class="flex-1"><p class="text-xs text-gray-600 font-medium">AI 서술형 평가</p><div class="h-1 bg-purple-400 rounded-full mt-1 animate-pulse" style="width:70%"></div></div></div>
      <div class="flex items-center gap-3"><div class="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center"><i class="fas fa-chart-pie text-green-500 text-xs"></i></div><div class="flex-1"><p class="text-xs text-gray-600 font-medium">맞춤 코칭 리포트 생성</p><div class="h-1 bg-gray-200 rounded-full mt-1"></div></div></div>
    </div></div>`;
  const res = await api('/tests/submit', { method:'POST', body:JSON.stringify({session_id:currentTestSession.session_id,answers:testAnswers,api_key:API_KEY}) });
  if (res.error) { c.innerHTML = `<div class="text-center py-16"><div class="text-5xl mb-4">⚠️</div><p class="text-lg font-semibold text-red-600">${res.error}</p><button onclick="showPage('home')" class="mt-4 btn-secondary">홈으로</button></div>`; return; }
  lastResult = res;
  lastAnswers = null; // 나중에 로드
  renderResultPage(res);
}

// ============================================================
// 결과 페이지 (전면 재설계 v3)
// ============================================================
function renderResultPage(result) {
  showPage('result');
  const c = document.getElementById('result-content');
  const g = getGrade(result.total_score);
  const areaScores = result.area_scores || {};
  const studentName = result.student?.name || currentTestSession?.student?.name || '학생';
  const bookTitle = result.book?.title || currentTestSession?.book?.title || '';
  const bookAuthor = result.book?.author || currentTestSession?.book?.author || '';
  const attemptNum = result.attempt_number || 1;
  const dateStr = new Date().toLocaleDateString('ko-KR', {year:'numeric',month:'long',day:'numeric'});

  // AI 피드백 파싱
  let fb = null;
  try { fb = typeof result.ai_feedback === 'string' ? JSON.parse(result.ai_feedback) : result.ai_feedback; } catch { fb = null; }

  // 사실/추론 영역별 집계
  const factTotal = FACT_AREAS.reduce((s,k) => s + AREA_MAX[k], 0);
  const inferTotal = INFERENCE_AREAS.reduce((s,k) => s + AREA_MAX[k], 0);
  const factPct = Math.round(result.fact_score / factTotal * 100);
  const inferPct = Math.round(result.inference_score / inferTotal * 100);

  // 강점/약점 영역 분석
  const sortedAreas = AREA_KEYS.map(k => ({
    key: k, score: areaScores[k]||0, max: AREA_MAX[k],
    pct: Math.round((areaScores[k]||0) / AREA_MAX[k] * 100)
  })).sort((a,b) => b.pct - a.pct);
  const strongAreas = sortedAreas.filter(a => a.pct >= 60);
  const weakAreas = sortedAreas.filter(a => a.pct < 60);

  c.innerHTML = `
    <div class="max-w-5xl mx-auto" id="report-area">

      <!-- ===== 보고서 헤더 ===== -->
      <div class="bg-white rounded-2xl shadow-md border border-gray-100 overflow-hidden mb-6" id="report-header">
        <div class="bg-gradient-to-r ${result.passed?'from-blue-600 via-blue-700 to-indigo-700':'from-orange-500 via-red-500 to-pink-600'} px-8 py-6 text-white relative overflow-hidden">
          <div class="absolute top-0 right-0 w-40 h-40 bg-white/5 rounded-full -mr-16 -mt-16"></div>
          <div class="absolute bottom-0 left-0 w-24 h-24 bg-white/5 rounded-full -ml-8 -mb-8"></div>
          <div class="relative">
            <div class="flex items-center gap-2 text-xs text-white/70 mb-2"><i class="fas fa-file-alt"></i><span>독서 이해도 진단 리포트</span><span class="mx-1">|</span><span>${dateStr}</span><span class="mx-1">|</span><span>${attemptNum}회차</span></div>
            <h2 class="text-2xl font-black mb-1">📖 「${bookTitle}」</h2>
            <p class="text-sm text-white/80">${bookAuthor} · 응시자: <strong>${studentName}</strong></p>
          </div>
        </div>

        <!-- 종합 점수 카드 -->
        <div class="p-6 md:p-8">
          <div class="flex flex-col lg:flex-row items-center gap-8">
            <!-- 등급 원형 -->
            <div class="text-center flex-shrink-0">
              <div class="relative w-36 h-36 mx-auto">
                <svg viewBox="0 0 120 120" class="w-full h-full -rotate-90">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="#f3f4f6" stroke-width="8"/>
                  <circle cx="60" cy="60" r="52" fill="none" stroke="${g.color}" stroke-width="8" stroke-linecap="round"
                    stroke-dasharray="${Math.round(result.total_score * 3.267)} 326.7"
                    style="transition:stroke-dasharray 1.2s ease"/>
                </svg>
                <div class="absolute inset-0 flex flex-col items-center justify-center">
                  <span class="text-3xl font-black" style="color:${g.color}">${g.grade}</span>
                  <span class="text-sm font-bold text-gray-800">${result.total_score}<span class="text-xs text-gray-400">/100</span></span>
                </div>
              </div>
              <div class="mt-3">
                <span class="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-bold" style="background:${g.bg};color:${g.color}">
                  <i class="fas ${g.icon}"></i>${g.label}
                </span>
              </div>
              <p class="text-xs text-gray-500 mt-2 max-w-[200px] leading-relaxed">${g.desc}</p>
            </div>

            <!-- 사실 vs 추론 비교 -->
            <div class="flex-1 w-full">
              <h4 class="text-sm font-bold text-gray-700 mb-4"><i class="fas fa-balance-scale mr-1 text-indigo-500"></i>사실 이해 vs 추론 이해 분석</h4>
              <div class="grid grid-cols-2 gap-4 mb-5">
                <div class="relative bg-gradient-to-br from-blue-50 to-blue-100/50 rounded-2xl p-5 border border-blue-200/60">
                  <div class="text-center">
                    <p class="text-xs font-bold text-blue-600 mb-2">📘 사실 이해 영역</p>
                    <div class="relative w-20 h-20 mx-auto mb-2">
                      <svg viewBox="0 0 80 80" class="w-full h-full -rotate-90">
                        <circle cx="40" cy="40" r="32" fill="none" stroke="#dbeafe" stroke-width="6"/>
                        <circle cx="40" cy="40" r="32" fill="none" stroke="#3b82f6" stroke-width="6" stroke-linecap="round"
                          stroke-dasharray="${Math.round(factPct * 2.01)} 201" style="transition:stroke-dasharray 1s ease"/>
                      </svg>
                      <div class="absolute inset-0 flex items-center justify-center"><span class="text-lg font-black text-blue-700">${factPct}%</span></div>
                    </div>
                    <p class="text-xl font-black text-blue-800">${result.fact_score}<span class="text-xs text-blue-400">/${factTotal}</span></p>
                    <div class="mt-2 space-y-1">
                      ${FACT_AREAS.map(k => `<p class="text-xs text-blue-500"><i class="fas ${AREA_ICONS[k]} mr-1"></i>${AREA_LABELS[k]}: ${areaScores[k]||0}/${AREA_MAX[k]}</p>`).join('')}
                    </div>
                  </div>
                </div>
                <div class="relative bg-gradient-to-br from-purple-50 to-purple-100/50 rounded-2xl p-5 border border-purple-200/60">
                  <div class="text-center">
                    <p class="text-xs font-bold text-purple-600 mb-2">🧠 추론 이해 영역</p>
                    <div class="relative w-20 h-20 mx-auto mb-2">
                      <svg viewBox="0 0 80 80" class="w-full h-full -rotate-90">
                        <circle cx="40" cy="40" r="32" fill="none" stroke="#ede9fe" stroke-width="6"/>
                        <circle cx="40" cy="40" r="32" fill="none" stroke="#8b5cf6" stroke-width="6" stroke-linecap="round"
                          stroke-dasharray="${Math.round(inferPct * 2.01)} 201" style="transition:stroke-dasharray 1s ease"/>
                      </svg>
                      <div class="absolute inset-0 flex items-center justify-center"><span class="text-lg font-black text-purple-700">${inferPct}%</span></div>
                    </div>
                    <p class="text-xl font-black text-purple-800">${result.inference_score}<span class="text-xs text-purple-400">/${inferTotal}</span></p>
                    <div class="mt-2 space-y-1">
                      ${INFERENCE_AREAS.map(k => `<p class="text-xs text-purple-500"><i class="fas ${AREA_ICONS[k]} mr-1"></i>${AREA_LABELS[k]}: ${areaScores[k]||0}/${AREA_MAX[k]}</p>`).join('')}
                    </div>
                  </div>
                </div>
              </div>

              <!-- 합격 여부 -->
              <div class="flex items-center gap-3 p-3 rounded-xl ${result.passed ? 'bg-emerald-50 border border-emerald-200' : 'bg-red-50 border border-red-200'}">
                <div class="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${result.passed ? 'bg-emerald-100' : 'bg-red-100'}">
                  <i class="fas ${result.passed ? 'fa-check text-emerald-600' : 'fa-redo text-red-600'} text-lg"></i>
                </div>
                <div>
                  <p class="text-sm font-bold ${result.passed ? 'text-emerald-700' : 'text-red-700'}">${result.passed ? '🎉 테스트 통과! 다음 도서에 도전해보세요.' : '📚 60점 미만 - 재시험이 필요합니다.'}</p>
                  <p class="text-xs ${result.passed ? 'text-emerald-500' : 'text-red-500'}">${result.passed ? '훌륭합니다! 아래 추천 도서를 확인해보세요.' : '틀린 문항을 복습한 뒤 다시 도전해주세요.'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===== 탭 네비게이션 ===== -->
      <div class="bg-white rounded-xl shadow-sm border border-gray-100 mb-6">
        <div class="flex border-b border-gray-200 px-4 pt-3 overflow-x-auto gap-1" id="result-tabs">
          <button class="result-tab active px-4 py-2.5 text-sm font-bold border-b-2 border-blue-600 text-blue-600 rounded-t-lg transition-all whitespace-nowrap" onclick="switchTab('analysis',this)"><i class="fas fa-chart-pie mr-1.5"></i>영역별 분석</button>
          <button class="result-tab px-4 py-2.5 text-sm font-medium text-gray-400 border-b-2 border-transparent hover:text-gray-600 rounded-t-lg transition-all whitespace-nowrap" onclick="switchTab('feedback',this)"><i class="fas fa-robot mr-1.5"></i>AI 코칭 리포트</button>
          <button class="result-tab px-4 py-2.5 text-sm font-medium text-gray-400 border-b-2 border-transparent hover:text-gray-600 rounded-t-lg transition-all whitespace-nowrap" onclick="switchTab('answers',this)"><i class="fas fa-clipboard-list mr-1.5"></i>문항별 상세 답안</button>
          ${result.passed?`<button class="result-tab px-4 py-2.5 text-sm font-medium text-gray-400 border-b-2 border-transparent hover:text-gray-600 rounded-t-lg transition-all whitespace-nowrap" onclick="switchTab('recommend',this)"><i class="fas fa-book-reader mr-1.5"></i>다음 도서 추천</button>`:''}
        </div>

        <!-- 탭: 영역별 분석 -->
        <div id="tab-analysis" class="tab-content p-6 fade-in">
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- 레이더 차트 -->
            <div class="bg-gray-50 rounded-2xl p-6 border border-gray-200">
              <h4 class="font-bold text-gray-700 mb-1 text-center"><i class="fas fa-spider mr-1 text-indigo-500"></i>7대 독서 역량 프로필</h4>
              <p class="text-xs text-gray-400 text-center mb-4">득점률(%) 기준</p>
              <div style="max-width:380px;margin:0 auto"><canvas id="radar-chart" height="380"></canvas></div>
            </div>
            <!-- 영역별 바 -->
            <div>
              <h4 class="font-bold text-gray-700 mb-4"><i class="fas fa-bars-progress mr-1 text-green-500"></i>영역별 점수 분석</h4>
              <div class="space-y-4">
                ${AREA_KEYS.map(key => {
                  const score = areaScores[key]||0, max = AREA_MAX[key], pct = Math.round(score/max*100);
                  const ag = getAreaGrade(score,max);
                  const areaComment = fb?.area_comments?.[key] || '';
                  return `<div class="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
                    <div class="flex items-center justify-between mb-2">
                      <div class="flex items-center gap-2">
                        <div class="w-8 h-8 rounded-lg flex items-center justify-center" style="background:${AREA_BG_COLORS[key]}"><i class="fas ${AREA_ICONS[key]} text-sm" style="color:${AREA_COLORS[key]}"></i></div>
                        <div><span class="text-sm font-bold text-gray-700">${AREA_LABELS[key]}</span><p class="text-[10px] text-gray-400 leading-tight">${AREA_DESC[key]}</p></div>
                      </div>
                      <div class="flex items-center gap-2">
                        <span class="text-xs px-2 py-0.5 rounded-full font-bold ${ag.bg}">${ag.label}</span>
                        <span class="text-base font-black text-gray-800">${pct}<span class="text-xs text-gray-400 font-normal">%</span></span>
                      </div>
                    </div>
                    <div class="w-full bg-gray-100 rounded-full h-3 mb-1"><div class="h-3 rounded-full transition-all duration-700" style="width:${pct}%;background:${AREA_COLORS[key]}"></div></div>
                    <div class="flex justify-between items-center">
                      <span class="text-[10px] text-gray-400">${score}점 / ${max}점</span>
                      ${areaComment ? '' : ''}
                    </div>
                    ${areaComment?`<p class="text-xs text-gray-500 mt-2 leading-relaxed bg-gray-50 rounded-lg p-2.5 border-l-2" style="border-color:${AREA_COLORS[key]}">${areaComment}</p>`:''}
                  </div>`;
                }).join('')}
              </div>
            </div>
          </div>

          <!-- 강점/약점 요약 -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <div class="bg-emerald-50/70 rounded-xl p-5 border border-emerald-200">
              <h5 class="font-bold text-emerald-700 mb-3 text-sm"><i class="fas fa-arrow-up mr-1"></i>강점 영역 (상위 ${strongAreas.length}개)</h5>
              ${strongAreas.length ? strongAreas.map(a => `
                <div class="flex items-center gap-2 mb-2">
                  <div class="w-6 h-6 rounded-full flex items-center justify-center" style="background:${AREA_BG_COLORS[a.key]}"><i class="fas ${AREA_ICONS[a.key]} text-[10px]" style="color:${AREA_COLORS[a.key]}"></i></div>
                  <span class="text-sm text-emerald-800 font-medium flex-1">${AREA_LABELS[a.key]}</span>
                  <span class="text-sm font-bold text-emerald-700">${a.pct}%</span>
                </div>
              `).join('') : '<p class="text-sm text-emerald-500">아직 강점 영역이 없습니다. 복습 후 재도전하세요!</p>'}
            </div>
            <div class="bg-amber-50/70 rounded-xl p-5 border border-amber-200">
              <h5 class="font-bold text-amber-700 mb-3 text-sm"><i class="fas fa-arrow-down mr-1"></i>보완 영역 (하위 ${weakAreas.length}개)</h5>
              ${weakAreas.length ? weakAreas.map(a => `
                <div class="flex items-center gap-2 mb-2">
                  <div class="w-6 h-6 rounded-full flex items-center justify-center" style="background:${AREA_BG_COLORS[a.key]}"><i class="fas ${AREA_ICONS[a.key]} text-[10px]" style="color:${AREA_COLORS[a.key]}"></i></div>
                  <span class="text-sm text-amber-800 font-medium flex-1">${AREA_LABELS[a.key]}</span>
                  <span class="text-sm font-bold text-amber-700">${a.pct}%</span>
                </div>
              `).join('') : '<p class="text-sm text-amber-500">모든 영역이 양호합니다! 🎉</p>'}
            </div>
          </div>
        </div>

        <!-- 탭: AI 코칭 -->
        <div id="tab-feedback" class="tab-content hidden p-6 fade-in">
          ${fb ? renderFeedbackTab(fb, result, g, studentName) : '<div class="text-center py-12 text-gray-400"><i class="fas fa-robot text-4xl mb-3 block"></i><p>AI 피드백을 생성하지 못했습니다.</p></div>'}
        </div>

        <!-- 탭: 문항별 상세 답안 -->
        <div id="tab-answers" class="tab-content hidden p-6 fade-in">
          <div id="answers-detail">
            <div class="text-center py-8"><div class="loading-spinner mx-auto"></div><p class="text-sm text-gray-400 mt-3">답안 데이터를 불러오고 있습니다...</p></div>
          </div>
        </div>

        <!-- 탭: 추천 도서 -->
        ${result.passed?`<div id="tab-recommend" class="tab-content hidden p-6 fade-in">
          ${renderRecommendTab(result.recommendations || [])}
        </div>`:''}
      </div>

      <!-- ===== 하단 액션 버튼 ===== -->
      <div class="flex flex-wrap justify-center gap-3 mt-4 mb-10 no-print">
        <button onclick="downloadPDF()" class="flex items-center gap-2 bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white font-bold py-3 px-6 rounded-xl shadow-md hover:shadow-lg transition-all">
          <i class="fas fa-file-pdf text-lg"></i><span>PDF 리포트 다운로드</span>
        </button>
        ${!result.passed?`<button onclick="showPage('test-select')" class="btn-primary py-3 px-6"><i class="fas fa-redo mr-2"></i>재시험 보기</button>`:''}
        <button onclick="showPage('home')" class="btn-secondary py-3 px-6"><i class="fas fa-home mr-2"></i>홈으로</button>
      </div>
    </div>`;

  // 차트 렌더
  setTimeout(() => renderRadarChart(areaScores), 400);
  // 답안 상세 로드
  setTimeout(() => loadAnswerDetail(result.session_id), 200);
}

// ============ AI 코칭 탭 ============
function renderFeedbackTab(fb, result, g, studentName) {
  return `
    <div class="space-y-5">
      <!-- 종합 평가 -->
      <div class="bg-gradient-to-r from-gray-50 to-gray-100/50 rounded-2xl p-6 border border-gray-200">
        <div class="flex items-start gap-4">
          <div class="w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm" style="background:${g.bg}">
            <i class="fas ${g.icon} text-xl" style="color:${g.color}"></i>
          </div>
          <div>
            <h4 class="font-bold text-gray-800 mb-2 text-base">📋 종합 평가</h4>
            <p class="text-gray-700 leading-relaxed text-sm">${fb.overall_comment || ''}</p>
          </div>
        </div>
      </div>

      <!-- 잘한 점 / 부족한 점 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="bg-emerald-50/80 rounded-2xl border border-emerald-200 p-5">
          <h4 class="font-bold text-emerald-700 mb-3 flex items-center gap-2"><i class="fas fa-thumbs-up"></i>강점 분석</h4>
          ${(fb.strength_areas||[]).length ? fb.strength_areas.map(s=>`
            <div class="flex items-start gap-2 mb-3 last:mb-0">
              <span class="w-5 h-5 rounded-full bg-emerald-200 flex items-center justify-center flex-shrink-0 mt-0.5"><i class="fas fa-check text-[9px] text-emerald-700"></i></span>
              <p class="text-sm text-emerald-800 leading-relaxed">${s}</p>
            </div>`).join('') : '<p class="text-sm text-emerald-500">분석 데이터 부족</p>'}
        </div>
        <div class="bg-orange-50/80 rounded-2xl border border-orange-200 p-5">
          <h4 class="font-bold text-orange-700 mb-3 flex items-center gap-2"><i class="fas fa-exclamation-circle"></i>보완 필요 사항</h4>
          ${(fb.weakness_areas||[]).length ? fb.weakness_areas.map(s=>`
            <div class="flex items-start gap-2 mb-3 last:mb-0">
              <span class="w-5 h-5 rounded-full bg-orange-200 flex items-center justify-center flex-shrink-0 mt-0.5"><i class="fas fa-arrow-right text-[9px] text-orange-700"></i></span>
              <p class="text-sm text-orange-800 leading-relaxed">${s}</p>
            </div>`).join('') : '<p class="text-sm text-orange-500">분석 데이터 부족</p>'}
        </div>
      </div>

      <!-- 학습 가이드 -->
      <div class="bg-blue-50/80 rounded-2xl border border-blue-200 p-5">
        <h4 class="font-bold text-blue-700 mb-4 flex items-center gap-2"><i class="fas fa-route"></i>맞춤 학습 로드맵</h4>
        <div class="space-y-3">
          ${(fb.study_tips||[]).map((tip,i) => `
            <div class="flex items-start gap-3 bg-white/60 rounded-xl p-3">
              <span class="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">${i+1}</span>
              <p class="text-sm text-blue-800 leading-relaxed">${tip}</p>
            </div>`).join('')}
        </div>
      </div>

      <!-- 다음 단계 -->
      <div class="bg-violet-50/80 rounded-2xl border border-violet-200 p-5">
        <h4 class="font-bold text-violet-700 mb-2 flex items-center gap-2"><i class="fas fa-road"></i>${result.passed ? '다음 단계 가이드' : '재시험 준비 전략'}</h4>
        <p class="text-sm text-violet-800 leading-relaxed">${fb.next_step || ''}</p>
      </div>

      <!-- 격려 메시지 -->
      <div class="bg-gradient-to-br from-amber-50 via-yellow-50 to-orange-50 rounded-2xl border border-amber-200 p-6 text-center">
        <p class="text-4xl mb-3">${g.emoji}</p>
        <p class="text-sm text-amber-800 font-medium leading-relaxed max-w-lg mx-auto">${fb.encouragement || ''}</p>
        <p class="text-xs text-amber-500 mt-3">— AI 독서 코칭 엔진 —</p>
      </div>
    </div>`;
}

// ============ 추천 도서 탭 ============
function renderRecommendTab(recs) {
  if (!recs?.length) return '<div class="text-center py-12 text-gray-400"><i class="fas fa-book text-4xl mb-3 block"></i><p>추천할 책이 없습니다. 더 많은 책을 등록해주세요.</p></div>';
  const typeIcons = {level_up:'fa-arrow-circle-up text-green-500', weakness_focus:'fa-bullseye text-orange-500', same_level:'fa-arrows-alt-h text-blue-500', interest_based:'fa-heart text-pink-500', general:'fa-book text-gray-500'};
  const typeLabels = {level_up:'🔺 난이도 상향', weakness_focus:'🎯 약점 보강', same_level:'↔️ 같은 수준', interest_based:'❤️ 관심 장르', general:'📚 일반 추천'};
  const typeBg = {level_up:'from-green-50 to-emerald-50 border-green-200', weakness_focus:'from-orange-50 to-amber-50 border-orange-200', same_level:'from-blue-50 to-indigo-50 border-blue-200', interest_based:'from-pink-50 to-rose-50 border-pink-200', general:'from-gray-50 to-slate-50 border-gray-200'};

  return `
    <div>
      <div class="flex items-center gap-3 mb-5">
        <div class="w-10 h-10 bg-gradient-to-br from-yellow-400 to-orange-500 rounded-xl flex items-center justify-center shadow-sm"><i class="fas fa-star text-white"></i></div>
        <div><h4 class="font-bold text-gray-800">AI 추천 도서</h4><p class="text-xs text-gray-400">테스트 결과를 기반으로 선별된 도서입니다</p></div>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-${Math.min(recs.length, 3)} gap-4">
        ${recs.map((r,i) => `
          <div class="bg-gradient-to-br ${typeBg[r.reason_type]||typeBg.general} rounded-2xl p-5 border hover:shadow-md transition-all">
            <div class="flex items-center gap-2 mb-3">
              <span class="w-8 h-8 rounded-full bg-white shadow-sm flex items-center justify-center text-sm font-bold text-gray-700">${i+1}</span>
              <span class="text-xs font-medium text-gray-500">${typeLabels[r.reason_type]||'📚 추천'}</span>
            </div>
            <h5 class="font-bold text-gray-800 text-base mb-1">${r.book.title}</h5>
            <p class="text-sm text-gray-500 mb-3">${r.book.author}</p>
            <div class="flex flex-wrap gap-1.5 mb-3">
              <span class="text-xs px-2 py-0.5 bg-white/70 text-blue-600 rounded-full border border-blue-200">${GENRE_LABELS[r.book.genre]||r.book.genre}</span>
              <span class="text-xs px-2 py-0.5 bg-white/70 text-amber-600 rounded-full border border-amber-200">난이도 ${'★'.repeat(r.book.difficulty_level||1)}</span>
              ${r.book.grade_level?`<span class="text-xs px-2 py-0.5 bg-white/70 text-purple-600 rounded-full border border-purple-200">${r.book.grade_level}</span>`:''}
            </div>
            <p class="text-xs text-gray-500 italic leading-relaxed bg-white/40 rounded-lg p-2">"${r.reason}"</p>
          </div>`).join('')}
      </div>
    </div>`;
}

// ============ 탭 전환 ============
function switchTab(tabName, btn) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
  document.querySelectorAll('.result-tab').forEach(t => {
    t.classList.remove('active','border-blue-600','text-blue-600','font-bold');
    t.classList.add('text-gray-400','border-transparent','font-medium');
  });
  const tab = document.getElementById('tab-'+tabName);
  if (tab) { tab.classList.remove('hidden'); tab.classList.add('fade-in'); }
  btn.classList.add('active','border-blue-600','text-blue-600','font-bold');
  btn.classList.remove('text-gray-400','border-transparent','font-medium');
}

// ============ 레이더 차트 ============
function renderRadarChart(areaScores) {
  const ctx = document.getElementById('radar-chart');
  if (!ctx) return;
  const data = AREA_KEYS.map(k => Math.round((areaScores[k]||0) / AREA_MAX[k] * 100));

  new Chart(ctx, {
    type: 'radar',
    data: {
      labels: AREA_KEYS.map(k => AREA_LABELS[k]),
      datasets: [{
        label: '득점률 (%)',
        data: data,
        backgroundColor: 'rgba(99,102,241,0.15)',
        borderColor: '#6366f1',
        pointBackgroundColor: AREA_KEYS.map(k => AREA_COLORS[k]),
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 7,
        pointHoverRadius: 10,
        borderWidth: 3,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: true,
      scales: {
        r: {
          beginAtZero: true,
          max: 100,
          ticks: { stepSize: 20, font: { size: 10, weight: 'bold' }, backdropColor: 'transparent', color: '#9ca3af' },
          pointLabels: { font: { size: 13, weight: '700' }, color: '#374151', padding: 12 },
          grid: { color: 'rgba(0,0,0,0.06)', lineWidth: 1 },
          angleLines: { color: 'rgba(0,0,0,0.06)' },
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#1f2937',
          titleFont: { size: 13, weight: 'bold' },
          bodyFont: { size: 12 },
          padding: 10,
          cornerRadius: 8,
          callbacks: {
            label: function(ctx) {
              const key = AREA_KEYS[ctx.dataIndex];
              const score = areaScores[key] || 0;
              return `${ctx.raw}% (${score}/${AREA_MAX[key]}점)`;
            }
          }
        }
      }
    }
  });
}

// ============ 문항별 상세 답안 ============
async function loadAnswerDetail(sessionId) {
  const data = await api('/tests/result/' + sessionId);
  const area = document.getElementById('answers-detail');
  if (data.error || !data.answers) { area.innerHTML = `<p class="text-red-500 text-center py-8">${data.error||'데이터 로딩 실패'}</p>`; return; }
  const answers = data.answers;
  lastAnswers = answers;
  const wrongAnswers = answers.filter(a => !a.is_correct);
  const correctAnswers = answers.filter(a => a.is_correct);
  const correctRate = Math.round(correctAnswers.length / answers.length * 100);

  area.innerHTML = `
    <!-- 요약 -->
    <div class="flex items-center justify-between mb-5">
      <h4 class="font-bold text-gray-700"><i class="fas fa-clipboard-list mr-1.5 text-indigo-500"></i>문항별 상세 답안 (${answers.length}문항)</h4>
      <div class="flex items-center gap-4 text-xs">
        <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-red-400"></span>오답 ${wrongAnswers.length}개</span>
        <span class="flex items-center gap-1.5"><span class="w-3 h-3 rounded-full bg-emerald-400"></span>정답 ${correctAnswers.length}개</span>
        <span class="font-bold text-gray-700">정답률 ${correctRate}%</span>
      </div>
    </div>

    <!-- 오답 먼저 -->
    ${wrongAnswers.length ? `
      <div class="mb-4">
        <h5 class="text-xs font-bold text-red-600 mb-2 flex items-center gap-1"><i class="fas fa-times-circle"></i>오답 문항 (${wrongAnswers.length}개) — 반드시 복습하세요</h5>
        ${wrongAnswers.map(a => renderAnswerCard(a, true)).join('')}
      </div>` : ''}

    ${correctAnswers.length ? `
      <div>
        <h5 class="text-xs font-bold text-emerald-600 mb-2 flex items-center gap-1 mt-4"><i class="fas fa-check-circle"></i>정답 문항 (${correctAnswers.length}개)</h5>
        ${correctAnswers.map(a => renderAnswerCard(a, false)).join('')}
      </div>` : ''}
  `;
}

function renderAnswerCard(a, isWrong) {
  const typeLabel = a.question_type==='multiple_choice'?'객관식':a.question_type==='short_answer'?'주관식':'서술형';
  const typeIcon = a.question_type==='multiple_choice'?'fa-list-ul':a.question_type==='short_answer'?'fa-pen':'fa-edit';
  const collapsed = !isWrong; // 오답은 펼쳐진 상태, 정답은 접힌 상태

  return `<div class="border rounded-xl mb-3 overflow-hidden transition-all ${isWrong?'border-red-200 bg-red-50/30':'border-emerald-200 bg-emerald-50/20'}">
    <div class="flex items-center justify-between p-4 cursor-pointer select-none" onclick="this.parentElement.querySelector('.answer-body').classList.toggle('hidden');this.querySelector('.chev').classList.toggle('rotate-180')">
      <div class="flex items-center gap-3 flex-1 min-w-0">
        <div class="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${isWrong?'bg-red-100':'bg-emerald-100'}">
          <span class="text-sm">${isWrong?'❌':'✅'}</span>
        </div>
        <div class="min-w-0 flex-1">
          <p class="text-sm font-bold text-gray-800 truncate">Q${a.question_order}. ${a.question_text}</p>
          <div class="flex items-center gap-2 mt-0.5">
            <span class="text-[10px] px-1.5 py-0.5 rounded-full font-medium" style="background:${AREA_BG_COLORS[a.area]};color:${AREA_COLORS[a.area]}">${a.area_label}</span>
            <span class="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded-full"><i class="fas ${typeIcon} mr-0.5"></i>${typeLabel}</span>
          </div>
        </div>
      </div>
      <div class="flex items-center gap-2 flex-shrink-0 ml-3">
        <span class="text-sm font-black ${isWrong?'text-red-600':'text-emerald-600'}">${a.score}/${a.max_points}</span>
        <i class="fas fa-chevron-down text-gray-300 text-xs transition-transform chev ${collapsed?'':'rotate-180'}"></i>
      </div>
    </div>
    <div class="answer-body ${collapsed?'hidden':''} px-4 pb-4 border-t ${isWrong?'border-red-100':'border-emerald-100'}">
      <div class="mt-3 space-y-2">
        <p class="text-sm text-gray-700 font-medium leading-relaxed">${a.question_text}</p>
        ${a.options ? `<div class="mt-2 space-y-1">${JSON.parse(a.options).map(opt => {
          const isCorrectOpt = opt === a.correct_answer;
          const isStudentOpt = opt === a.student_answer;
          let cls = 'bg-gray-50 text-gray-600 border-gray-200';
          if (isCorrectOpt) cls = 'bg-emerald-50 text-emerald-700 border-emerald-300 font-medium';
          if (isStudentOpt && !isCorrectOpt) cls = 'bg-red-50 text-red-700 border-red-300 font-medium';
          return `<div class="flex items-center gap-2 text-xs px-3 py-2 rounded-lg border ${cls}">
            ${isCorrectOpt?'<i class="fas fa-check-circle text-emerald-500"></i>':''}${isStudentOpt && !isCorrectOpt?'<i class="fas fa-times-circle text-red-500"></i>':''}
            ${!isCorrectOpt && !isStudentOpt?'<span class="w-4"></span>':''}
            <span>${opt}</span>
            ${isStudentOpt?'<span class="ml-auto text-[10px] opacity-60">(내 답변)</span>':''}
            ${isCorrectOpt && !isStudentOpt?'<span class="ml-auto text-[10px] opacity-60">(정답)</span>':''}
          </div>`;
        }).join('')}</div>` : `
        <div class="mt-2 space-y-2">
          <div class="text-xs"><span class="font-bold text-gray-500">내 답변:</span>
            <div class="mt-1 p-2.5 rounded-lg text-sm ${isWrong?'bg-red-50 border border-red-200 text-red-800':'bg-emerald-50 border border-emerald-200 text-emerald-800'}">${a.student_answer||'<span class="text-gray-400 italic">(미답변)</span>'}</div>
          </div>
          <div class="text-xs"><span class="font-bold text-gray-500">모범 답안:</span>
            <div class="mt-1 p-2.5 rounded-lg bg-blue-50 border border-blue-200 text-sm text-blue-800">${a.correct_answer}</div>
          </div>
        </div>`}
        ${a.ai_comment?`<div class="mt-3 p-3 bg-indigo-50 rounded-xl border border-indigo-200"><p class="text-xs text-indigo-700"><i class="fas fa-robot mr-1.5 text-indigo-500"></i><strong>AI 채점 코멘트:</strong> ${a.ai_comment}</p></div>`:''}
      </div>
    </div>
  </div>`;
}

// ============ PDF 다운로드 ============
async function downloadPDF() {
  const btn = event.target.closest('button');
  const originalText = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>PDF 생성 중... (15~30초)';
  btn.disabled = true;

  try {
    if (!window.html2canvas) {
      await loadScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js');
    }
    if (!window.jspdf) {
      await loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
    }

    // 모든 탭 열기
    const tabs = document.querySelectorAll('.tab-content');
    tabs.forEach(t => { t.classList.remove('hidden'); t.style.marginBottom = '24px'; });

    // 접힌 답안 열기
    document.querySelectorAll('.answer-body.hidden').forEach(el => el.classList.remove('hidden'));

    // 버튼 숨기기
    document.querySelectorAll('.no-print').forEach(el => el.style.display = 'none');

    await new Promise(r => setTimeout(r, 500)); // 렌더링 대기

    const el = document.getElementById('report-area');
    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: 1000,
      onclone: (doc) => {
        doc.getElementById('report-area').style.background = '#ffffff';
        doc.getElementById('report-area').style.padding = '16px';
      }
    });

    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const imgW = pdfW - margin * 2;
    const imgH = (canvas.height * imgW) / canvas.width;

    let srcY = 0;
    const pageContentH = pdfH - margin * 2;
    const srcPageH = Math.round((pageContentH / imgH) * canvas.height);
    let pageNum = 0;

    while (srcY < canvas.height) {
      const sliceH = Math.min(srcPageH, canvas.height - srcY);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceH;
      const ctx2 = sliceCanvas.getContext('2d');
      ctx2.fillStyle = '#ffffff';
      ctx2.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
      ctx2.drawImage(canvas, 0, srcY, canvas.width, sliceH, 0, 0, sliceCanvas.width, sliceH);

      const sliceImg = sliceCanvas.toDataURL('image/png');
      if (pageNum > 0) pdf.addPage();
      const renderH = (sliceH / canvas.height) * imgH;
      pdf.addImage(sliceImg, 'PNG', margin, margin, imgW, renderH);

      // 페이지 번호
      pdf.setFontSize(8);
      pdf.setTextColor(180);
      pdf.text(`독서 이해도 진단 리포트 | ${pageNum + 1}`, pdfW / 2, pdfH - 4, { align: 'center' });

      srcY += sliceH;
      pageNum++;
    }

    const studentName = lastResult?.student?.name || '학생';
    const bookTitle = lastResult?.book?.title || '도서';
    const dateStr = new Date().toISOString().split('T')[0];
    pdf.save(`독서진단리포트_${studentName}_${bookTitle}_${dateStr}.pdf`);

    // 원복
    tabs.forEach((t, i) => { if (i > 0) t.classList.add('hidden'); t.style.marginBottom = ''; });
    document.querySelectorAll('.no-print').forEach(el => el.style.display = '');
    // 정답 카드 다시 접기
    document.querySelectorAll('.answer-body').forEach((el, i) => {
      // 로직: 정답은 접기
      const card = el.closest('.border');
      if (card && card.classList.contains('border-emerald-200')) {
        el.classList.add('hidden');
      }
    });

  } catch (err) {
    console.error('PDF 생성 오류:', err);
    alert('PDF 생성에 실패했습니다: ' + err.message);
  }

  btn.innerHTML = originalText;
  btn.disabled = false;
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = reject;
    document.head.appendChild(s);
  });
}

// ============ 기존 결과 조회 ============
async function viewResult(sessionId) {
  const data = await api('/tests/result/' + sessionId);
  if (data.error) { alert(data.error); return; }
  const s = data.session;
  lastResult = {
    session_id: s.id,
    total_score: s.total_score,
    fact_score: s.fact_score,
    inference_score: s.inference_score,
    area_scores: JSON.parse(s.area_scores || '{}'),
    passed: !!s.passed,
    ai_feedback: s.ai_feedback,
    student: { name: s.student_name, grade: s.student_grade },
    book: { title: s.book_title, author: s.book_author },
    attempt_number: s.attempt_number,
    recommendations: data.recommendations || [],
  };
  renderResultPage(lastResult);
}

// ============ 대시보드 ============
async function loadDashboardSelects() {
  const data = await api('/students');
  document.getElementById('dashboard-student-select').innerHTML = '<option value="">학생을 선택하세요</option>' +
    (data.students||[]).map(s=>`<option value="${s.id}">${s.name} (${s.grade})</option>`).join('');
}

async function loadDashboard() {
  const sid = document.getElementById('dashboard-student-select').value;
  const c = document.getElementById('dashboard-content');
  if (!sid) { c.innerHTML=''; return; }
  c.innerHTML = '<div class="text-center py-8"><div class="loading-spinner mx-auto"></div></div>';
  const [gd, rd] = await Promise.all([api('/tests/growth/'+sid), api('/recommend/history/'+sid)]);
  const growth = gd.growth||[], recs = rd.recommendations||[];
  if (!growth.length) { c.innerHTML='<div class="bg-white rounded-xl shadow-sm p-8 text-center text-gray-400"><i class="fas fa-chart-bar text-4xl mb-3 block"></i><p>테스트 기록이 없습니다.</p></div>'; return; }
  const avg = Math.round(growth.reduce((s,g)=>s+g.total_score,0)/growth.length);
  const passRate = Math.round(growth.filter(g=>g.passed).length/growth.length*100);
  const latest = growth[growth.length-1];
  const latestGrade = getGrade(latest.total_score);
  const bestScore = Math.max(...growth.map(g=>g.total_score));

  c.innerHTML = `
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="bg-white rounded-xl shadow-sm p-4 text-center border border-gray-100"><p class="text-xs text-gray-500 mb-1">총 테스트</p><p class="text-2xl font-black text-gray-800">${growth.length}<span class="text-sm font-normal text-gray-400">회</span></p></div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center border border-gray-100"><p class="text-xs text-gray-500 mb-1">평균 점수</p><p class="text-2xl font-black text-blue-600">${avg}<span class="text-sm font-normal text-gray-400">점</span></p></div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center border border-gray-100"><p class="text-xs text-gray-500 mb-1">통과율</p><p class="text-2xl font-black text-green-600">${passRate}<span class="text-sm font-normal text-gray-400">%</span></p></div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center border border-gray-100"><p class="text-xs text-gray-500 mb-1">최고 점수</p><p class="text-2xl font-black text-purple-600">${bestScore}<span class="text-sm font-normal text-gray-400">점</span></p></div>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
      <div class="bg-white rounded-xl shadow-sm p-6 border border-gray-100"><h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-chart-line mr-1 text-blue-500"></i>점수 추이</h4><canvas id="dash-growth" height="220"></canvas></div>
      <div class="bg-white rounded-xl shadow-sm p-6 border border-gray-100"><h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-spider mr-1 text-purple-500"></i>최근 역량 분석</h4><canvas id="dash-radar" height="220"></canvas></div>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div class="bg-white rounded-xl shadow-sm p-6 border border-gray-100"><h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-history mr-1"></i>테스트 이력</h4>
        ${[...growth].reverse().map(g => { const gg = getGrade(g.total_score); return `
          <div class="flex items-center justify-between py-2.5 border-b last:border-0 cursor-pointer hover:bg-gray-50 rounded px-2 -mx-2" onclick="viewResult(${g.session_id})">
            <div><p class="text-sm font-semibold">${g.book_title}</p><p class="text-xs text-gray-400">${new Date(g.date).toLocaleDateString('ko-KR')}</p></div>
            <div class="flex items-center gap-2"><span class="text-xs font-bold px-2 py-0.5 rounded-full" style="background:${gg.bg};color:${gg.color}">${gg.grade}</span><span class="text-sm font-bold ${g.passed?'text-green-600':'text-red-500'}">${g.total_score}점</span></div>
          </div>`; }).join('')}
      </div>
      <div class="bg-white rounded-xl shadow-sm p-6 border border-gray-100"><h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-star mr-1 text-yellow-500"></i>추천 도서 이력</h4>
        ${!recs.length?'<p class="text-sm text-gray-400">추천 이력이 없습니다.</p>':recs.map(r=>`<div class="py-2 border-b last:border-0"><p class="text-sm font-semibold">${r.title}</p><p class="text-xs text-gray-500">${r.author} | ${'★'.repeat(r.difficulty_level)}</p><p class="text-xs text-blue-500 italic">${r.reason}</p></div>`).join('')}
      </div>
    </div>`;

  setTimeout(() => {
    const gCtx = document.getElementById('dash-growth');
    if (gCtx) new Chart(gCtx, { type:'line', data:{ labels:growth.map((_,i)=>`${i+1}회`), datasets:[
      {label:'총점',data:growth.map(g=>g.total_score),borderColor:'#6366f1',backgroundColor:'rgba(99,102,241,0.1)',fill:true,tension:0.4,pointRadius:5,pointBackgroundColor:'#6366f1',pointBorderColor:'#fff',pointBorderWidth:2,borderWidth:3},
      {label:'사실',data:growth.map(g=>g.fact_score),borderColor:'#3b82f6',tension:0.4,pointRadius:3,borderWidth:2,borderDash:[5,3]},
      {label:'추론',data:growth.map(g=>g.inference_score),borderColor:'#8b5cf6',tension:0.4,pointRadius:3,borderWidth:2,borderDash:[5,3]}
    ]}, options:{responsive:true,scales:{y:{beginAtZero:true,max:100,grid:{color:'rgba(0,0,0,0.04)'}}},plugins:{legend:{position:'bottom',labels:{usePointStyle:true,padding:15}}}} });

    const rCtx = document.getElementById('dash-radar');
    if (rCtx) new Chart(rCtx, { type:'radar', data:{ labels:AREA_KEYS.map(k=>AREA_LABELS[k]), datasets:[{
      data:AREA_KEYS.map(k=>Math.round((latest.area_scores[k]||0)/AREA_MAX[k]*100)),
      backgroundColor:'rgba(99,102,241,0.15)',borderColor:'#6366f1',pointBackgroundColor:AREA_KEYS.map(k=>AREA_COLORS[k]),pointBorderColor:'#fff',pointBorderWidth:2,pointRadius:6,borderWidth:2.5
    }]}, options:{responsive:true,scales:{r:{beginAtZero:true,max:100,ticks:{stepSize:20,font:{size:9}},pointLabels:{font:{size:11,weight:'bold'}},grid:{color:'rgba(0,0,0,0.06)'}}},plugins:{legend:{display:false}}} });
  }, 200);
}

// ============ 모달 ============
function openModal(html) { document.getElementById('modal-content').innerHTML=html; document.getElementById('modal-overlay').classList.remove('hidden'); }
function closeModal() { document.getElementById('modal-overlay').classList.add('hidden'); }
document.getElementById('modal-overlay')?.addEventListener('click', e => { if(e.target.id==='modal-overlay') closeModal(); });
