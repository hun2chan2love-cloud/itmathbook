// ============================================
// 독서 이해도 진단 시스템 v2 - Frontend
// ============================================

let API_KEY = '';
let currentPage = 'setup';
let currentTestSession = null;
let currentTestQuestions = [];
let testAnswers = {};
let lastResult = null;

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
const AREA_ICONS = {
  factual:'fa-book-open', inferential:'fa-brain', critical:'fa-comments',
  vocabulary:'fa-spell-check', structural:'fa-sitemap', creative:'fa-lightbulb', informational:'fa-info-circle'
};
const GENRE_LABELS = {
  fantasy:'판타지', fiction:'소설', classic:'고전', science:'과학',
  mythology:'신화', history:'역사', biography:'전기', poetry:'시', general:'일반'
};

function getGrade(score) {
  if (score >= 90) return { grade:'A+', label:'탁월', color:'#059669', bg:'#d1fae5', icon:'fa-trophy', desc:'독서 이해력이 매우 뛰어납니다!' };
  if (score >= 80) return { grade:'A', label:'우수', color:'#10b981', bg:'#d1fae5', icon:'fa-star', desc:'높은 수준의 독서 이해력을 보여주고 있습니다.' };
  if (score >= 70) return { grade:'B+', label:'양호', color:'#3b82f6', bg:'#dbeafe', icon:'fa-thumbs-up', desc:'대부분의 영역에서 좋은 이해도를 보입니다.' };
  if (score >= 60) return { grade:'B', label:'보통', color:'#6366f1', bg:'#e0e7ff', icon:'fa-check-circle', desc:'기본적인 이해는 갖추고 있으나 보완이 필요합니다.' };
  if (score >= 50) return { grade:'C', label:'노력 필요', color:'#f59e0b', bg:'#fef3c7', icon:'fa-exclamation-circle', desc:'일부 영역에서 추가 학습이 필요합니다.' };
  if (score >= 40) return { grade:'D', label:'미흡', color:'#f97316', bg:'#ffedd5', icon:'fa-exclamation-triangle', desc:'여러 영역에서 보완이 필요합니다.' };
  return { grade:'F', label:'재학습 필요', color:'#ef4444', bg:'#fee2e2', icon:'fa-times-circle', desc:'책을 다시 읽고 재도전하는 것을 권장합니다.' };
}

function getAreaGrade(score, max) {
  const pct = max > 0 ? Math.round(score / max * 100) : 0;
  if (pct >= 80) return { label:'우수', color:'#059669', bg:'bg-green-100 text-green-700' };
  if (pct >= 60) return { label:'양호', color:'#3b82f6', bg:'bg-blue-100 text-blue-700' };
  if (pct >= 40) return { label:'보통', color:'#f59e0b', bg:'bg-yellow-100 text-yellow-700' };
  return { label:'미흡', color:'#ef4444', bg:'bg-red-100 text-red-700' };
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
    history.map(h => `
      <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg mb-2 cursor-pointer hover:bg-blue-50 transition-colors" onclick="viewResult(${h.id})">
        <div><p class="font-medium text-sm">${h.book_title}</p><p class="text-xs text-gray-500">${h.book_author} | ${new Date(h.started_at).toLocaleDateString('ko-KR')}</p></div>
        <div class="text-right">
          <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${h.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">${h.total_score}점 ${h.passed ? '✅' : '🔄'}</span>
          <p class="text-xs text-gray-400 mt-1">${h.attempt_number}회차</p>
        </div>
      </div>
    `).join('');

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

// ============ 테스트 ============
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
  c.innerHTML = `<div class="text-center py-20"><div class="loading-spinner mx-auto mb-6"></div><p class="text-xl font-bold text-gray-700">AI가 문항을 생성하고 있습니다</p><p class="text-sm text-gray-400 mt-2">책의 내용을 분석하여 10개 문항을 만들고 있어요.<br>약 10~20초 소요됩니다.</p></div>`;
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
        <span class="text-xs px-2.5 py-1 bg-gray-100 text-gray-500 rounded-full font-medium">${q.area_label}</span>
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
  c.innerHTML = `<div class="text-center py-20"><div class="loading-spinner mx-auto mb-6"></div><p class="text-xl font-bold text-gray-700">AI가 채점하고 있습니다</p><p class="text-sm text-gray-400 mt-2">주관식·서술형 문항을 분석하고 있어요.<br>약 15~30초 소요됩니다.</p><div class="mt-6 max-w-xs mx-auto"><div class="flex justify-between text-xs text-gray-400 mb-1"><span>채점 중...</span><span>피드백 생성</span></div><div class="w-full bg-gray-200 rounded-full h-1.5"><div class="bg-blue-500 h-1.5 rounded-full animate-pulse" style="width:60%"></div></div></div></div>`;
  const res = await api('/tests/submit', { method:'POST', body:JSON.stringify({session_id:currentTestSession.session_id,answers:testAnswers,api_key:API_KEY}) });
  if (res.error) { c.innerHTML = `<div class="text-center py-16"><div class="text-5xl mb-4">⚠️</div><p class="text-lg font-semibold text-red-600">${res.error}</p><button onclick="showPage('home')" class="mt-4 btn-secondary">홈으로</button></div>`; return; }
  lastResult = res;
  renderResultPage(res);
}

// ============ 결과 페이지 (전면 재설계) ============
function renderResultPage(result) {
  showPage('result');
  const c = document.getElementById('result-content');
  const g = getGrade(result.total_score);
  const areaScores = result.area_scores || {};
  const studentName = result.student?.name || currentTestSession?.student?.name || '학생';
  const bookTitle = result.book?.title || currentTestSession?.book?.title || '';
  const bookAuthor = result.book?.author || currentTestSession?.book?.author || '';

  // AI 피드백 파싱
  let fb = null;
  try { fb = typeof result.ai_feedback === 'string' ? JSON.parse(result.ai_feedback) : result.ai_feedback; } catch { fb = null; }

  c.innerHTML = `
    <div class="max-w-4xl mx-auto" id="report-area">
      <!-- 헤더 -->
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-6">
        <div class="bg-gradient-to-r ${result.passed?'from-green-500 to-emerald-600':'from-orange-500 to-red-500'} p-6 text-white text-center">
          <p class="text-sm opacity-90 mb-1">📖 「${bookTitle}」 독서 이해도 진단 결과</p>
          <p class="text-xs opacity-75">${bookAuthor} | ${studentName} | ${new Date().toLocaleDateString('ko-KR')}</p>
        </div>
        <div class="p-6">
          <div class="flex flex-col md:flex-row items-center gap-6">
            <!-- 등급 뱃지 -->
            <div class="text-center flex-shrink-0">
              <div class="w-28 h-28 rounded-full flex items-center justify-center mx-auto mb-2 shadow-lg" style="background:${g.bg};border:4px solid ${g.color}">
                <div><p class="text-3xl font-black" style="color:${g.color}">${g.grade}</p><p class="text-xs font-bold" style="color:${g.color}">${g.label}</p></div>
              </div>
              <p class="text-4xl font-black text-gray-800">${result.total_score}<span class="text-base text-gray-400 font-normal">/100</span></p>
            </div>
            <!-- 사실 vs 추론 -->
            <div class="flex-1 w-full">
              <div class="grid grid-cols-2 gap-4 mb-4">
                <div class="bg-blue-50 rounded-xl p-4 text-center"><p class="text-xs text-blue-600 font-semibold mb-1">📘 사실 이해 영역</p>
                  <p class="text-2xl font-black text-blue-700">${result.fact_score}<span class="text-sm font-normal text-blue-400">/50</span></p>
                  <div class="w-full bg-blue-200 rounded-full h-2 mt-2"><div class="bg-blue-600 h-2 rounded-full" style="width:${result.fact_score*2}%"></div></div></div>
                <div class="bg-purple-50 rounded-xl p-4 text-center"><p class="text-xs text-purple-600 font-semibold mb-1">🧠 추론 이해 영역</p>
                  <p class="text-2xl font-black text-purple-700">${result.inference_score}<span class="text-sm font-normal text-purple-400">/50</span></p>
                  <div class="w-full bg-purple-200 rounded-full h-2 mt-2"><div class="bg-purple-600 h-2 rounded-full" style="width:${result.inference_score*2}%"></div></div></div>
              </div>
              <p class="text-sm text-gray-500 text-center" style="color:${g.color}"><i class="fas ${g.icon} mr-1"></i>${g.desc}</p>
            </div>
          </div>
        </div>
      </div>

      <!-- 탭 네비게이션 -->
      <div class="flex border-b border-gray-200 mb-6 bg-white rounded-t-xl px-2 pt-2 overflow-x-auto">
        <button class="result-tab active px-4 py-2.5 text-sm font-semibold border-b-2 border-blue-600 text-blue-600 whitespace-nowrap" onclick="switchTab('analysis',this)"><i class="fas fa-chart-bar mr-1"></i>영역 분석</button>
        <button class="result-tab px-4 py-2.5 text-sm font-medium text-gray-400 border-b-2 border-transparent hover:text-gray-600 whitespace-nowrap" onclick="switchTab('feedback',this)"><i class="fas fa-robot mr-1"></i>AI 코칭</button>
        <button class="result-tab px-4 py-2.5 text-sm font-medium text-gray-400 border-b-2 border-transparent hover:text-gray-600 whitespace-nowrap" onclick="switchTab('answers',this)"><i class="fas fa-list-check mr-1"></i>상세 답안</button>
        ${result.passed?`<button class="result-tab px-4 py-2.5 text-sm font-medium text-gray-400 border-b-2 border-transparent hover:text-gray-600 whitespace-nowrap" onclick="switchTab('recommend',this)"><i class="fas fa-star mr-1"></i>추천 도서</button>`:''}
      </div>

      <!-- 탭 컨텐츠 -->
      <div id="tab-analysis" class="tab-content fade-in">
        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h4 class="font-bold text-gray-700 mb-4 text-center"><i class="fas fa-chart-radar mr-1 text-blue-500"></i>7대 역량 레이더 차트</h4>
            <canvas id="radar-chart" height="320"></canvas>
          </div>
          <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
            <h4 class="font-bold text-gray-700 mb-4"><i class="fas fa-bars-progress mr-1 text-green-500"></i>영역별 상세 점수</h4>
            ${AREA_KEYS.map(key => {
              const score = areaScores[key]||0, max = AREA_MAX[key], pct = Math.round(score/max*100);
              const ag = getAreaGrade(score,max);
              const areaComment = fb?.area_comments?.[key] || '';
              return `<div class="mb-4 last:mb-0">
                <div class="flex items-center justify-between mb-1">
                  <div class="flex items-center gap-2"><i class="fas ${AREA_ICONS[key]} text-sm" style="color:${AREA_COLORS[key]}"></i><span class="text-sm font-semibold text-gray-700">${AREA_LABELS[key]}</span></div>
                  <div class="flex items-center gap-2"><span class="text-xs px-2 py-0.5 rounded-full font-bold ${ag.bg}">${ag.label}</span><span class="text-sm font-bold text-gray-800">${score}/${max}</span></div>
                </div>
                <div class="w-full bg-gray-100 rounded-full h-3"><div class="h-3 rounded-full transition-all" style="width:${pct}%;background:${AREA_COLORS[key]}"></div></div>
                ${areaComment?`<p class="text-xs text-gray-500 mt-1 leading-relaxed">${areaComment}</p>`:''}
              </div>`;
            }).join('')}
          </div>
        </div>
      </div>

      <div id="tab-feedback" class="tab-content hidden fade-in">
        ${fb ? renderFeedbackTab(fb, result, g) : '<div class="bg-white rounded-2xl p-8 text-center text-gray-400">AI 피드백을 생성하지 못했습니다.</div>'}
      </div>

      <div id="tab-answers" class="tab-content hidden fade-in">
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6" id="answers-detail">
          <div class="text-center py-4"><div class="loading-spinner mx-auto"></div><p class="text-sm text-gray-400 mt-2">답안 로딩 중...</p></div>
        </div>
      </div>

      ${result.passed?`<div id="tab-recommend" class="tab-content hidden fade-in">
        ${renderRecommendTab(result.recommendations || [])}
      </div>`:''}

      <!-- 하단 버튼 -->
      <div class="flex flex-wrap justify-center gap-3 mt-8 mb-8">
        <button onclick="downloadPDF()" class="bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 text-white font-semibold py-2.5 px-5 rounded-xl shadow-sm transition-all"><i class="fas fa-file-pdf mr-2"></i>PDF 리포트 다운로드</button>
        ${!result.passed?`<button onclick="showPage('test-select')" class="btn-primary"><i class="fas fa-redo mr-1"></i>재시험 보기</button>`:''}
        <button onclick="showPage('home')" class="btn-secondary"><i class="fas fa-home mr-1"></i>홈으로</button>
      </div>
    </div>`;

  // 레이더 차트 렌더
  setTimeout(() => renderRadarChart(areaScores), 300);
  // 답안 상세 로드
  setTimeout(() => loadAnswerDetail(result.session_id), 100);
}

function renderFeedbackTab(fb, result, g) {
  return `
    <div class="space-y-4">
      <!-- 종합 평가 -->
      <div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-clipboard-check mr-1" style="color:${g.color}"></i>종합 평가</h4>
        <p class="text-gray-700 leading-relaxed">${fb.overall_comment || ''}</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <!-- 잘한 점 -->
        <div class="bg-green-50 rounded-2xl border border-green-200 p-5">
          <h4 class="font-bold text-green-700 mb-3"><i class="fas fa-star mr-1"></i>잘한 영역</h4>
          ${(fb.strength_areas||[]).length ? fb.strength_areas.map(s=>`<div class="flex items-start gap-2 mb-2 last:mb-0"><span class="text-green-500 mt-0.5">✅</span><p class="text-sm text-green-800 leading-relaxed">${s}</p></div>`).join('') : '<p class="text-sm text-green-600">분석 중입니다.</p>'}
        </div>
        <!-- 부족한 점 -->
        <div class="bg-orange-50 rounded-2xl border border-orange-200 p-5">
          <h4 class="font-bold text-orange-700 mb-3"><i class="fas fa-exclamation-circle mr-1"></i>보완이 필요한 영역</h4>
          ${(fb.weakness_areas||[]).length ? fb.weakness_areas.map(s=>`<div class="flex items-start gap-2 mb-2 last:mb-0"><span class="text-orange-500 mt-0.5">📌</span><p class="text-sm text-orange-800 leading-relaxed">${s}</p></div>`).join('') : '<p class="text-sm text-orange-600">분석 중입니다.</p>'}
        </div>
      </div>

      <!-- 학습 팁 -->
      <div class="bg-blue-50 rounded-2xl border border-blue-200 p-5">
        <h4 class="font-bold text-blue-700 mb-3"><i class="fas fa-lightbulb mr-1"></i>맞춤 학습 가이드</h4>
        <div class="space-y-2">
          ${(fb.study_tips||[]).map((tip,i) => `<div class="flex items-start gap-3"><span class="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">${i+1}</span><p class="text-sm text-blue-800 leading-relaxed">${tip}</p></div>`).join('')}
        </div>
      </div>

      <!-- 다음 단계 -->
      <div class="bg-purple-50 rounded-2xl border border-purple-200 p-5">
        <h4 class="font-bold text-purple-700 mb-2"><i class="fas fa-road mr-1"></i>${result.passed ? '다음 단계' : '재시험 준비'}</h4>
        <p class="text-sm text-purple-800 leading-relaxed">${fb.next_step || ''}</p>
      </div>

      <!-- 격려 -->
      <div class="bg-gradient-to-r from-yellow-50 to-amber-50 rounded-2xl border border-yellow-200 p-5 text-center">
        <p class="text-3xl mb-2">💪</p>
        <p class="text-sm text-amber-800 font-medium leading-relaxed">${fb.encouragement || ''}</p>
      </div>
    </div>`;
}

function renderRecommendTab(recs) {
  if (!recs?.length) return '<div class="bg-white rounded-2xl p-8 text-center text-gray-400"><i class="fas fa-book text-3xl mb-3 block"></i><p>추천할 책이 없습니다. 더 많은 책을 등록해주세요.</p></div>';
  const typeIcons = {level_up:'fa-arrow-up text-green-500', weakness_focus:'fa-bullseye text-orange-500', same_level:'fa-arrows-alt-h text-blue-500', interest_based:'fa-heart text-pink-500', general:'fa-book text-gray-500'};
  const typeLabels = {level_up:'난이도 상향', weakness_focus:'약점 보강', same_level:'같은 수준', interest_based:'관심 장르', general:'일반 추천'};
  return `<div class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
    <h4 class="font-bold text-gray-700 mb-4"><i class="fas fa-star mr-1 text-yellow-500"></i>AI가 추천하는 다음 책</h4>
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
      ${recs.map((r,i) => `
        <div class="border-2 border-gray-100 rounded-xl p-5 hover:border-blue-300 hover:shadow-md transition-all">
          <div class="flex items-center gap-2 mb-3"><span class="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-sm">${i+1}</span>
            <span class="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full"><i class="fas ${typeIcons[r.reason_type]||typeIcons.general} mr-1"></i>${typeLabels[r.reason_type]||'추천'}</span></div>
          <h5 class="font-bold text-gray-800 mb-1">${r.book.title}</h5>
          <p class="text-xs text-gray-500 mb-2">${r.book.author}</p>
          <div class="flex gap-1 mb-3"><span class="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full">${GENRE_LABELS[r.book.genre]||r.book.genre}</span>
            <span class="text-xs px-2 py-0.5 bg-orange-50 text-orange-600 rounded-full">${'★'.repeat(r.book.difficulty_level)}</span></div>
          <p class="text-xs text-gray-400 italic leading-relaxed">${r.reason}</p>
        </div>`).join('')}
    </div></div>`;
}

function switchTab(tabName, btn) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
  document.querySelectorAll('.result-tab').forEach(t => { t.classList.remove('active','border-blue-600','text-blue-600','font-semibold'); t.classList.add('text-gray-400','border-transparent','font-medium'); });
  const tab = document.getElementById('tab-'+tabName);
  if (tab) { tab.classList.remove('hidden'); tab.classList.add('fade-in'); }
  btn.classList.add('active','border-blue-600','text-blue-600','font-semibold');
  btn.classList.remove('text-gray-400','border-transparent','font-medium');
}

function renderRadarChart(areaScores) {
  const ctx = document.getElementById('radar-chart');
  if (!ctx) return;
  new Chart(ctx, {
    type:'radar',
    data:{
      labels:AREA_KEYS.map(k=>AREA_LABELS[k]),
      datasets:[{
        label:'득점률 (%)',
        data:AREA_KEYS.map(k=>Math.round((areaScores[k]||0)/AREA_MAX[k]*100)),
        backgroundColor:'rgba(59,130,246,0.15)',
        borderColor:'#3b82f6',
        pointBackgroundColor:AREA_KEYS.map(k=>AREA_COLORS[k]),
        pointBorderColor:'#fff',
        pointBorderWidth:2,
        pointRadius:6,
        borderWidth:2.5,
      }]
    },
    options:{
      responsive:true,
      scales:{r:{beginAtZero:true,max:100,ticks:{stepSize:20,font:{size:10}},pointLabels:{font:{size:12,weight:'bold'},color:'#374151'},grid:{color:'rgba(0,0,0,0.08)'}}},
      plugins:{legend:{display:false},tooltip:{callbacks:{label:function(ctx){return ctx.label+': '+ctx.raw+'%';}}}}
    }
  });
}

async function loadAnswerDetail(sessionId) {
  const data = await api('/tests/result/' + sessionId);
  const area = document.getElementById('answers-detail');
  if (data.error || !data.answers) { area.innerHTML = `<p class="text-red-500">${data.error||'로딩 실패'}</p>`; return; }
  const answers = data.answers;
  const wrongFirst = [...answers].sort((a,b) => a.is_correct - b.is_correct);

  area.innerHTML = `
    <div class="flex items-center justify-between mb-4">
      <h4 class="font-bold text-gray-700"><i class="fas fa-list-check mr-1 text-blue-500"></i>문항별 상세 답안</h4>
      <div class="flex items-center gap-3 text-xs">
        <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded-full bg-red-100 border border-red-300 inline-block"></span>오답 ${answers.filter(a=>!a.is_correct).length}개</span>
        <span class="inline-flex items-center gap-1"><span class="w-3 h-3 rounded-full bg-green-100 border border-green-300 inline-block"></span>정답 ${answers.filter(a=>a.is_correct).length}개</span>
      </div>
    </div>
    ${wrongFirst.map((a,i) => {
      const isWrong = !a.is_correct;
      const typeLabel = a.question_type==='multiple_choice'?'객관식':a.question_type==='short_answer'?'주관식':'서술형';
      return `<div class="border ${isWrong?'border-red-200 bg-red-50/50':'border-green-200 bg-green-50/30'} rounded-xl p-4 mb-3">
        <div class="flex items-start justify-between cursor-pointer" onclick="this.parentElement.querySelector('.answer-detail').classList.toggle('hidden')">
          <div class="flex-1">
            <div class="flex items-center gap-2 mb-1">
              <span class="text-lg">${isWrong?'❌':'✅'}</span>
              <span class="text-sm font-bold text-gray-800">Q${a.question_order||i+1}. ${a.question_text?.substring(0,50)}${(a.question_text?.length||0)>50?'...':''}</span>
            </div>
            <div class="flex gap-1"><span class="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full">${a.area_label}</span><span class="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full">${typeLabel}</span></div>
          </div>
          <div class="flex items-center gap-2 flex-shrink-0">
            <span class="text-sm font-bold ${isWrong?'text-red-600':'text-green-600'}">${a.score}/${a.max_points}</span>
            <i class="fas fa-chevron-down text-gray-400 text-xs"></i>
          </div>
        </div>
        <div class="answer-detail ${isWrong?'':'hidden'} mt-3 pt-3 border-t ${isWrong?'border-red-200':'border-green-200'}">
          <p class="text-sm text-gray-700 mb-2 font-medium">${a.question_text}</p>
          <div class="space-y-1 text-xs">
            <p><span class="font-semibold text-gray-500">내 답변:</span> <span class="${isWrong?'text-red-600':'text-green-600'} font-medium">${a.student_answer||'(미답변)'}</span></p>
            ${isWrong?`<p><span class="font-semibold text-gray-500">정답:</span> <span class="text-green-600 font-medium">${a.correct_answer}</span></p>`:''}
            ${a.ai_comment?`<div class="mt-2 p-2 bg-blue-50 rounded-lg"><p class="text-blue-700"><i class="fas fa-robot mr-1"></i>${a.ai_comment}</p></div>`:''}
          </div>
        </div>
      </div>`;
    }).join('')}`;
}

// ============ PDF 다운로드 ============
async function downloadPDF() {
  const btn = event.target.closest('button');
  const originalText = btn.innerHTML;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>PDF 생성 중...';
  btn.disabled = true;

  try {
    // html2canvas + jsPDF 동적 로드
    if (!window.html2canvas) {
      await loadScript('https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js');
    }
    if (!window.jspdf) {
      await loadScript('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
    }

    // 탭을 모두 펼쳐서 캡처
    document.querySelectorAll('.tab-content').forEach(t => { t.classList.remove('hidden'); t.style.marginBottom = '20px'; });

    const el = document.getElementById('report-area');
    const canvas = await html2canvas(el, { scale: 2, useCORS: true, backgroundColor: '#f9fafb', logging: false, windowWidth: 900 });

    const imgData = canvas.toDataURL('image/png');
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pdfW = pdf.internal.pageSize.getWidth();
    const pdfH = pdf.internal.pageSize.getHeight();
    const imgW = pdfW - 16;
    const imgH = (canvas.height * imgW) / canvas.width;

    let y = 8;
    let remainH = imgH;
    let srcY = 0;

    while (remainH > 0) {
      const pageH = pdfH - 16;
      const sliceH = Math.min(remainH, pageH);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = Math.round((sliceH / imgH) * canvas.height);
      const ctx2 = sliceCanvas.getContext('2d');
      ctx2.drawImage(canvas, 0, srcY, canvas.width, sliceCanvas.height, 0, 0, sliceCanvas.width, sliceCanvas.height);

      const sliceImg = sliceCanvas.toDataURL('image/png');
      if (srcY > 0) pdf.addPage();
      pdf.addImage(sliceImg, 'PNG', 8, 8, imgW, sliceH);

      srcY += sliceCanvas.height;
      remainH -= sliceH;
    }

    const studentName = lastResult?.student?.name || '학생';
    const bookTitle = lastResult?.book?.title || '도서';
    const dateStr = new Date().toISOString().split('T')[0];
    pdf.save(`독서진단_${studentName}_${bookTitle}_${dateStr}.pdf`);

    // 탭 원복
    document.querySelectorAll('.tab-content').forEach((t,i) => { if(i>0) t.classList.add('hidden'); t.style.marginBottom=''; });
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

  c.innerHTML = `
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="bg-white rounded-xl shadow-sm p-4 text-center border border-gray-100"><p class="text-xs text-gray-500 mb-1">총 테스트</p><p class="text-2xl font-black text-gray-800">${growth.length}<span class="text-sm font-normal text-gray-400">회</span></p></div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center border border-gray-100"><p class="text-xs text-gray-500 mb-1">평균 점수</p><p class="text-2xl font-black text-blue-600">${avg}<span class="text-sm font-normal text-gray-400">점</span></p></div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center border border-gray-100"><p class="text-xs text-gray-500 mb-1">통과율</p><p class="text-2xl font-black text-green-600">${passRate}<span class="text-sm font-normal text-gray-400">%</span></p></div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center border border-gray-100"><p class="text-xs text-gray-500 mb-1">최근 등급</p><p class="text-2xl font-black" style="color:${latestGrade.color}">${latestGrade.grade}</p></div>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
      <div class="bg-white rounded-xl shadow-sm p-6 border border-gray-100"><h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-chart-line mr-1 text-blue-500"></i>점수 추이</h4><canvas id="dash-growth" height="220"></canvas></div>
      <div class="bg-white rounded-xl shadow-sm p-6 border border-gray-100"><h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-chart-radar mr-1 text-purple-500"></i>최근 역량</h4><canvas id="dash-radar" height="220"></canvas></div>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div class="bg-white rounded-xl shadow-sm p-6 border border-gray-100"><h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-history mr-1"></i>테스트 이력</h4>
        ${[...growth].reverse().map(g => { const gg = getGrade(g.total_score); return `
          <div class="flex items-center justify-between py-2.5 border-b last:border-0 cursor-pointer hover:bg-gray-50 rounded px-2 -mx-2" onclick="viewResult(${g.session_id})">
            <div><p class="text-sm font-semibold">${g.book_title}</p><p class="text-xs text-gray-400">${new Date(g.date).toLocaleDateString('ko-KR')}</p></div>
            <div class="flex items-center gap-2"><span class="text-xs font-bold px-2 py-0.5 rounded-full" style="background:${gg.bg};color:${gg.color}">${gg.grade}</span><span class="text-sm font-bold ${g.passed?'text-green-600':'text-red-500'}">${g.total_score}점</span></div>
          </div>`; }).join('')}
      </div>
      <div class="bg-white rounded-xl shadow-sm p-6 border border-gray-100"><h4 class="font-bold text-gray-700 mb-3"><i class="fas fa-star mr-1 text-yellow-500"></i>추천 이력</h4>
        ${!recs.length?'<p class="text-sm text-gray-400">추천 이력이 없습니다.</p>':recs.map(r=>`<div class="py-2 border-b last:border-0"><p class="text-sm font-semibold">${r.title}</p><p class="text-xs text-gray-500">${r.author} | ${'★'.repeat(r.difficulty_level)}</p><p class="text-xs text-blue-500 italic">${r.reason}</p></div>`).join('')}
      </div>
    </div>`;

  setTimeout(() => {
    const gCtx = document.getElementById('dash-growth');
    if (gCtx) new Chart(gCtx, { type:'line', data:{ labels:growth.map((_,i)=>`${i+1}회`), datasets:[
      {label:'총점',data:growth.map(g=>g.total_score),borderColor:'#3b82f6',backgroundColor:'rgba(59,130,246,0.1)',fill:true,tension:0.3,pointRadius:4},
      {label:'사실',data:growth.map(g=>g.fact_score),borderColor:'#10b981',tension:0.3,pointRadius:3},
      {label:'추론',data:growth.map(g=>g.inference_score),borderColor:'#8b5cf6',tension:0.3,pointRadius:3}
    ]}, options:{responsive:true,scales:{y:{beginAtZero:true,max:100}},plugins:{legend:{position:'bottom'}}} });

    const rCtx = document.getElementById('dash-radar');
    if (rCtx) new Chart(rCtx, { type:'radar', data:{ labels:AREA_KEYS.map(k=>AREA_LABELS[k]), datasets:[{
      data:AREA_KEYS.map(k=>Math.round((latest.area_scores[k]||0)/AREA_MAX[k]*100)),
      backgroundColor:'rgba(59,130,246,0.15)',borderColor:'#3b82f6',pointBackgroundColor:AREA_KEYS.map(k=>AREA_COLORS[k]),pointBorderColor:'#fff',pointBorderWidth:2,pointRadius:5,borderWidth:2
    }]}, options:{responsive:true,scales:{r:{beginAtZero:true,max:100,ticks:{stepSize:20,font:{size:9}},pointLabels:{font:{size:11,weight:'bold'}}}},plugins:{legend:{display:false}}} });
  }, 200);
}

// ============ 모달 ============
function openModal(html) { document.getElementById('modal-content').innerHTML=html; document.getElementById('modal-overlay').classList.remove('hidden'); }
function closeModal() { document.getElementById('modal-overlay').classList.add('hidden'); }
document.getElementById('modal-overlay')?.addEventListener('click', e => { if(e.target.id==='modal-overlay') closeModal(); });
