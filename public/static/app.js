// ============================================
// 독서 이해도 진단 시스템 - Frontend JavaScript
// ============================================

// 상태 관리
let API_KEY = '';
let currentPage = 'setup';
let currentTestSession = null;
let currentTestQuestions = [];
let testAnswers = {};

const AREA_LABELS = {
  factual: '사실적 이해', inferential: '추론적 이해', critical: '비판적 이해',
  vocabulary: '어휘력', structural: '구조 파악력', creative: '적용/창의력', informational: '정보 활용력'
};
const AREA_COLORS = {
  factual: '#3b82f6', inferential: '#8b5cf6', critical: '#ec4899',
  vocabulary: '#f59e0b', structural: '#10b981', creative: '#ef4444', informational: '#06b6d4'
};
const DIFFICULTY_LABELS = { 1:'매우 쉬움', 2:'쉬움', 3:'보통', 4:'어려움', 5:'매우 어려움' };
const GENRE_LABELS = {
  fantasy:'판타지', fiction:'소설', classic:'고전', science:'과학',
  mythology:'신화', history:'역사', biography:'전기', poetry:'시', general:'일반'
};

// ============ 초기화 ============
window.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('reading_api_key');
  if (saved) {
    API_KEY = saved;
    document.getElementById('api-key-input').value = saved;
    enterApp();
  }
});

function saveApiKey() {
  const key = document.getElementById('api-key-input').value.trim();
  if (!key || !key.startsWith('sk-')) {
    alert('올바른 OpenAI API 키를 입력해주세요. (sk-로 시작)');
    return;
  }
  API_KEY = key;
  localStorage.setItem('reading_api_key', key);
  enterApp();
}

function enterApp() {
  document.getElementById('nav-bar').style.display = 'flex';
  showPage('home');
  loadHomeStats();
}

// ============ 페이지 네비게이션 ============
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

// ============ API 호출 ============
async function api(path, options = {}) {
  try {
    const res = await fetch('/api' + path, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options,
    });
    return await res.json();
  } catch (err) {
    console.error('API Error:', err);
    return { error: err.message };
  }
}

// ============ 홈 통계 ============
async function loadHomeStats() {
  const [studentsRes, booksRes] = await Promise.all([
    api('/students'), api('/books')
  ]);
  document.getElementById('stat-students').textContent = studentsRes.students?.length || 0;
  document.getElementById('stat-books').textContent = booksRes.books?.length || 0;
  document.getElementById('stat-tests').textContent = '-';
}

// ============ 학생 관리 ============
async function loadStudents() {
  const data = await api('/students');
  const container = document.getElementById('students-list');
  if (!data.students || data.students.length === 0) {
    container.innerHTML = '<div class="text-center text-gray-400 py-12 col-span-full"><i class="fas fa-users text-4xl mb-3 block"></i><p>등록된 학생이 없습니다.</p><button onclick="showAddStudentModal()" class="mt-3 text-blue-600 hover:underline text-sm">학생 등록하기</button></div>';
    return;
  }
  container.innerHTML = data.students.map(s => `
    <div class="bg-white rounded-xl shadow-sm p-5 card-hover cursor-pointer" onclick="viewStudent(${s.id})">
      <div class="flex items-center gap-3 mb-3">
        <div class="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
          <i class="fas fa-user text-blue-600"></i>
        </div>
        <div>
          <p class="font-semibold text-gray-800">${s.name}</p>
          <p class="text-xs text-gray-500">${s.grade}</p>
        </div>
      </div>
      ${s.school ? `<p class="text-xs text-gray-400"><i class="fas fa-school mr-1"></i>${s.school}</p>` : ''}
    </div>
  `).join('');
}

function showAddStudentModal() {
  openModal(`
    <div class="p-6">
      <h3 class="text-lg font-bold text-gray-800 mb-4"><i class="fas fa-user-plus mr-2 text-blue-600"></i>학생 등록</h3>
      <div class="space-y-3">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">이름 *</label>
          <input type="text" id="modal-student-name" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="김민준">
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">학년 *</label>
          <input type="text" id="modal-student-grade" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="초등학교 4학년">
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">학교</label>
          <input type="text" id="modal-student-school" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="서울초등학교">
        </div>
      </div>
      <div class="flex gap-3 mt-6">
        <button onclick="addStudent()" class="flex-1 btn-primary">등록</button>
        <button onclick="closeModal()" class="flex-1 btn-secondary">취소</button>
      </div>
    </div>
  `);
}

async function addStudent() {
  const name = document.getElementById('modal-student-name').value.trim();
  const grade = document.getElementById('modal-student-grade').value.trim();
  const school = document.getElementById('modal-student-school').value.trim();
  if (!name || !grade) { alert('이름과 학년은 필수입니다.'); return; }

  const res = await api('/students', { method: 'POST', body: JSON.stringify({ name, grade, school }) });
  if (res.error) { alert(res.error); return; }
  closeModal();
  loadStudents();
  loadHomeStats();
}

async function viewStudent(id) {
  const data = await api('/students/' + id);
  if (data.error) { alert(data.error); return; }

  const s = data.student;
  const history = data.test_history || [];

  let historyHTML = '';
  if (history.length === 0) {
    historyHTML = '<p class="text-gray-400 text-center py-4">테스트 이력이 없습니다.</p>';
  } else {
    historyHTML = history.map(h => `
      <div class="flex items-center justify-between p-3 bg-gray-50 rounded-lg mb-2 cursor-pointer hover:bg-gray-100" onclick="viewResult(${h.id})">
        <div>
          <p class="font-medium text-sm">${h.book_title}</p>
          <p class="text-xs text-gray-500">${h.book_author} | ${new Date(h.started_at).toLocaleDateString('ko-KR')}</p>
        </div>
        <div class="text-right">
          <span class="score-badge ${h.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
            ${h.total_score}점 ${h.passed ? '✅' : '🔄'}
          </span>
          <p class="text-xs text-gray-400 mt-1">${h.attempt_number}회차</p>
        </div>
      </div>
    `).join('');
  }

  document.getElementById('student-detail-content').innerHTML = `
    <button onclick="showPage('students')" class="text-sm text-gray-500 hover:text-gray-700 mb-4 inline-block">
      <i class="fas fa-arrow-left mr-1"></i>학생 목록
    </button>
    <div class="bg-white rounded-xl shadow-sm p-6 mb-6">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-4">
          <div class="w-14 h-14 bg-blue-100 rounded-xl flex items-center justify-center">
            <i class="fas fa-user text-blue-600 text-2xl"></i>
          </div>
          <div>
            <h3 class="text-xl font-bold text-gray-800">${s.name}</h3>
            <p class="text-sm text-gray-500">${s.grade} ${s.school ? '| ' + s.school : ''}</p>
          </div>
        </div>
        <div class="flex gap-2">
          <button onclick="showPage('test-select')" class="btn-primary text-sm"><i class="fas fa-play mr-1"></i>테스트</button>
          <button onclick="deleteStudent(${s.id})" class="btn-danger text-sm"><i class="fas fa-trash mr-1"></i></button>
        </div>
      </div>
    </div>
    <div class="bg-white rounded-xl shadow-sm p-6 mb-6">
      <h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-history mr-1"></i>테스트 이력</h4>
      ${historyHTML}
    </div>
    <div class="bg-white rounded-xl shadow-sm p-6">
      <h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-chart-line mr-1"></i>성장 추적</h4>
      <canvas id="growth-chart" height="200"></canvas>
    </div>
  `;

  showPage('student-detail');

  // 성장 차트
  if (history.length > 0) {
    setTimeout(() => renderGrowthChart(history), 100);
  }
}

function renderGrowthChart(history) {
  const ctx = document.getElementById('growth-chart');
  if (!ctx) return;
  const completed = history.filter(h => h.status === 'completed').reverse();
  if (completed.length === 0) return;

  new Chart(ctx, {
    type: 'line',
    data: {
      labels: completed.map(h => h.book_title?.substring(0,6) + '...'),
      datasets: [
        { label: '총점', data: completed.map(h => h.total_score), borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.1)', fill: true, tension: 0.3 },
        { label: '사실 이해', data: completed.map(h => h.fact_score), borderColor: '#10b981', tension: 0.3 },
        { label: '추론 이해', data: completed.map(h => h.inference_score), borderColor: '#8b5cf6', tension: 0.3 },
      ]
    },
    options: {
      responsive: true,
      scales: { y: { beginAtZero: true, max: 100 } },
      plugins: { legend: { position: 'bottom' } }
    }
  });
}

async function deleteStudent(id) {
  if (!confirm('정말 이 학생을 삭제하시겠습니까? 관련 테스트 기록도 모두 삭제됩니다.')) return;
  await api('/students/' + id, { method: 'DELETE' });
  showPage('students');
}

// ============ 책 관리 ============
async function loadBooks() {
  const data = await api('/books');
  const container = document.getElementById('books-list');
  if (!data.books || data.books.length === 0) {
    container.innerHTML = '<div class="text-center text-gray-400 py-12 col-span-full"><i class="fas fa-book text-4xl mb-3 block"></i><p>등록된 책이 없습니다.</p></div>';
    return;
  }
  container.innerHTML = data.books.map(b => {
    const tags = (() => { try { return JSON.parse(b.tags || '[]'); } catch { return []; } })();
    return `
    <div class="bg-white rounded-xl shadow-sm p-5 card-hover">
      <div class="flex items-start justify-between mb-3">
        <div class="flex-1">
          <h4 class="font-semibold text-gray-800">${b.title}</h4>
          <p class="text-sm text-gray-500">${b.author}</p>
        </div>
        <button onclick="event.stopPropagation(); deleteBook(${b.id})" class="text-gray-300 hover:text-red-500 transition-colors">
          <i class="fas fa-trash text-sm"></i>
        </button>
      </div>
      <div class="flex flex-wrap gap-1 mb-3">
        <span class="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full">${GENRE_LABELS[b.genre] || b.genre}</span>
        <span class="text-xs px-2 py-0.5 bg-orange-50 text-orange-600 rounded-full">난이도 ${b.difficulty_level}</span>
        ${b.grade_level ? `<span class="text-xs px-2 py-0.5 bg-green-50 text-green-600 rounded-full">${b.grade_level}</span>` : ''}
      </div>
      ${b.description ? `<p class="text-xs text-gray-400 line-clamp-2">${b.description}</p>` : ''}
      ${tags.length > 0 ? `<div class="flex flex-wrap gap-1 mt-2">${tags.map(t => `<span class="text-xs px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded">#${t}</span>`).join('')}</div>` : ''}
    </div>`;
  }).join('');
}

function showAddBookModal() {
  openModal(`
    <div class="p-6">
      <h3 class="text-lg font-bold text-gray-800 mb-4"><i class="fas fa-book-medical mr-2 text-green-600"></i>책 등록</h3>
      <div class="space-y-3">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">제목 *</label>
          <input type="text" id="modal-book-title" class="w-full border rounded-lg px-3 py-2 text-sm">
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">저자 *</label>
          <input type="text" id="modal-book-author" class="w-full border rounded-lg px-3 py-2 text-sm">
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">장르</label>
            <select id="modal-book-genre" class="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="fiction">소설</option>
              <option value="fantasy">판타지</option>
              <option value="classic">고전</option>
              <option value="science">과학</option>
              <option value="mythology">신화</option>
              <option value="history">역사</option>
              <option value="biography">전기</option>
              <option value="general">일반</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">난이도 (1~5)</label>
            <select id="modal-book-difficulty" class="w-full border rounded-lg px-3 py-2 text-sm">
              <option value="1">1 - 매우 쉬움</option>
              <option value="2">2 - 쉬움</option>
              <option value="3" selected>3 - 보통</option>
              <option value="4">4 - 어려움</option>
              <option value="5">5 - 매우 어려움</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">대상 학년</label>
          <input type="text" id="modal-book-grade" class="w-full border rounded-lg px-3 py-2 text-sm" placeholder="초3-초5">
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">설명</label>
          <textarea id="modal-book-desc" class="w-full border rounded-lg px-3 py-2 text-sm" rows="2"></textarea>
        </div>
      </div>
      <div class="flex gap-3 mt-6">
        <button onclick="addBook()" class="flex-1 btn-primary">등록</button>
        <button onclick="closeModal()" class="flex-1 btn-secondary">취소</button>
      </div>
    </div>
  `);
}

async function addBook() {
  const title = document.getElementById('modal-book-title').value.trim();
  const author = document.getElementById('modal-book-author').value.trim();
  const genre = document.getElementById('modal-book-genre').value;
  const difficulty_level = parseInt(document.getElementById('modal-book-difficulty').value);
  const grade_level = document.getElementById('modal-book-grade').value.trim();
  const description = document.getElementById('modal-book-desc').value.trim();

  if (!title || !author) { alert('제목과 저자는 필수입니다.'); return; }

  const res = await api('/books', {
    method: 'POST',
    body: JSON.stringify({ title, author, genre, difficulty_level, grade_level, description })
  });
  if (res.error) { alert(res.error); return; }
  closeModal();
  loadBooks();
  loadHomeStats();
}

async function deleteBook(id) {
  if (!confirm('정말 이 책을 삭제하시겠습니까?')) return;
  await api('/books/' + id, { method: 'DELETE' });
  loadBooks();
}

// ============ 테스트 ============
async function loadTestSelects() {
  const [studentsRes, booksRes] = await Promise.all([api('/students'), api('/books')]);

  const studentSelect = document.getElementById('test-student-select');
  studentSelect.innerHTML = '<option value="">학생을 선택하세요</option>' +
    (studentsRes.students || []).map(s => `<option value="${s.id}">${s.name} (${s.grade})</option>`).join('');

  const bookSelect = document.getElementById('test-book-select');
  bookSelect.innerHTML = '<option value="">책을 선택하세요</option>' +
    (booksRes.books || []).map(b => `<option value="${b.id}">${b.title} - ${b.author} [난이도${b.difficulty_level}]</option>`).join('');
}

async function startTest() {
  const studentId = document.getElementById('test-student-select').value;
  const bookId = document.getElementById('test-book-select').value;
  if (!studentId || !bookId) { alert('학생과 책을 선택해주세요.'); return; }

  const container = document.getElementById('test-content');
  container.innerHTML = `
    <div class="text-center py-16">
      <div class="loading-spinner mx-auto mb-4"></div>
      <p class="text-lg font-semibold text-gray-700">AI가 문항을 생성하고 있습니다...</p>
      <p class="text-sm text-gray-400 mt-2">책의 내용을 분석하여 10개 문항을 만들고 있어요. 잠시만 기다려주세요.</p>
    </div>
  `;
  showPage('test');

  const res = await api('/tests/start', {
    method: 'POST',
    body: JSON.stringify({ student_id: Number(studentId), book_id: Number(bookId), api_key: API_KEY })
  });

  if (res.error) {
    container.innerHTML = `
      <div class="text-center py-16">
        <div class="text-4xl mb-4">⚠️</div>
        <p class="text-lg font-semibold text-red-600">${res.error}</p>
        <button onclick="showPage('test-select')" class="mt-4 btn-secondary">돌아가기</button>
      </div>
    `;
    return;
  }

  currentTestSession = res;
  currentTestQuestions = res.questions;
  testAnswers = {};
  renderTestQuestion(0);
}

function renderTestQuestion(index) {
  const container = document.getElementById('test-content');
  const q = currentTestQuestions[index];
  const total = currentTestQuestions.length;

  const progressPercent = ((index) / total * 100).toFixed(0);

  let answerHTML = '';
  if (q.question_type === 'multiple_choice' && q.options) {
    answerHTML = q.options.map((opt, i) => `
      <button class="option-btn w-full text-left p-3 border-2 rounded-lg mb-2 text-sm ${testAnswers[q.id] === opt ? 'selected' : 'border-gray-200'}"
        onclick="selectOption(${q.id}, '${opt.replace(/'/g, "\\'")}', this)">
        <span class="font-semibold mr-2">${['A','B','C','D'][i]}.</span>${opt}
      </button>
    `).join('');
  } else if (q.question_type === 'short_answer') {
    answerHTML = `<input type="text" id="answer-${q.id}" class="w-full border-2 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
      placeholder="답을 입력하세요" value="${testAnswers[q.id] || ''}" oninput="testAnswers[${q.id}]=this.value">`;
  } else {
    answerHTML = `<textarea id="answer-${q.id}" class="w-full border-2 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
      rows="4" placeholder="자유롭게 서술하세요" oninput="testAnswers[${q.id}]=this.value">${testAnswers[q.id] || ''}</textarea>`;
  }

  const typeLabel = q.question_type === 'multiple_choice' ? '객관식' : q.question_type === 'short_answer' ? '주관식' : '서술형';
  const typeColor = q.question_type === 'multiple_choice' ? 'blue' : q.question_type === 'short_answer' ? 'green' : 'purple';

  container.innerHTML = `
    <div class="max-w-2xl mx-auto">
      <div class="mb-6">
        <div class="flex items-center justify-between mb-2">
          <span class="text-sm text-gray-500">${currentTestSession.book.title}</span>
          <span class="text-sm font-medium text-gray-700">${index + 1} / ${total}</span>
        </div>
        <div class="w-full bg-gray-200 rounded-full h-2">
          <div class="bg-blue-600 h-2 rounded-full progress-bar" style="width: ${progressPercent}%"></div>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6 mb-4">
        <div class="flex items-center gap-2 mb-4">
          <span class="text-xs px-2 py-0.5 bg-${typeColor}-50 text-${typeColor}-600 rounded-full">${typeLabel}</span>
          <span class="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full">${q.area_label}</span>
          <span class="text-xs px-2 py-0.5 bg-orange-50 text-orange-600 rounded-full">${q.points}점</span>
        </div>
        <h3 class="text-lg font-semibold text-gray-800 mb-4">Q${index + 1}. ${q.question_text}</h3>
        <div class="mt-4">${answerHTML}</div>
      </div>

      <div class="flex justify-between">
        ${index > 0 ? `<button onclick="renderTestQuestion(${index - 1})" class="btn-secondary"><i class="fas fa-arrow-left mr-1"></i>이전</button>` : '<div></div>'}
        ${index < total - 1
          ? `<button onclick="renderTestQuestion(${index + 1})" class="btn-primary">다음<i class="fas fa-arrow-right ml-1"></i></button>`
          : `<button onclick="submitTest()" class="btn-success"><i class="fas fa-check mr-1"></i>제출하기</button>`
        }
      </div>
    </div>
  `;
}

function selectOption(questionId, option, btnEl) {
  testAnswers[questionId] = option;
  btnEl.parentElement.querySelectorAll('.option-btn').forEach(b => {
    b.classList.remove('selected');
    b.classList.add('border-gray-200');
  });
  btnEl.classList.add('selected');
  btnEl.classList.remove('border-gray-200');
}

async function submitTest() {
  // 미답변 확인
  const unanswered = currentTestQuestions.filter(q => !testAnswers[q.id]);
  if (unanswered.length > 0) {
    if (!confirm(`${unanswered.length}개 문항이 미답변입니다. 그래도 제출하시겠습니까?`)) return;
  }

  const container = document.getElementById('test-content');
  container.innerHTML = `
    <div class="text-center py-16">
      <div class="loading-spinner mx-auto mb-4"></div>
      <p class="text-lg font-semibold text-gray-700">AI가 채점하고 있습니다...</p>
      <p class="text-sm text-gray-400 mt-2">주관식/서술형 문항을 분석 중입니다. 잠시만 기다려주세요.</p>
    </div>
  `;

  const res = await api('/tests/submit', {
    method: 'POST',
    body: JSON.stringify({
      session_id: currentTestSession.session_id,
      answers: testAnswers,
      api_key: API_KEY
    })
  });

  if (res.error) {
    container.innerHTML = `
      <div class="text-center py-16">
        <div class="text-4xl mb-4">⚠️</div>
        <p class="text-lg font-semibold text-red-600">${res.error}</p>
        <button onclick="showPage('home')" class="mt-4 btn-secondary">홈으로</button>
      </div>
    `;
    return;
  }

  renderResult(res);
}

function renderResult(result) {
  showPage('result');
  const container = document.getElementById('result-content');

  const areaScores = result.area_scores || {};
  const areaHTML = Object.keys(AREA_LABELS).map(key => {
    const maxPts = { factual:20, inferential:20, critical:10, vocabulary:20, structural:10, creative:10, informational:10 }[key];
    const score = areaScores[key] || 0;
    const pct = Math.round(score / maxPts * 100);
    const color = pct >= 70 ? 'green' : pct >= 40 ? 'yellow' : 'red';
    return `
      <div class="flex items-center justify-between py-2">
        <span class="text-sm font-medium" style="color:${AREA_COLORS[key]}">${AREA_LABELS[key]}</span>
        <div class="flex items-center gap-2">
          <div class="w-32 bg-gray-200 rounded-full h-2">
            <div class="h-2 rounded-full" style="width:${pct}%;background-color:${AREA_COLORS[key]}"></div>
          </div>
          <span class="text-sm font-semibold w-16 text-right">${score}/${maxPts}</span>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="max-w-3xl mx-auto">
      <div class="text-center mb-8">
        <div class="text-6xl mb-4">${result.passed ? '🎉' : '📚'}</div>
        <h2 class="text-2xl font-bold ${result.passed ? 'text-green-600' : 'text-orange-600'} mb-2">
          ${result.passed ? '테스트 통과!' : '재도전이 필요합니다'}
        </h2>
        <p class="text-5xl font-bold text-gray-800 mb-2">${result.total_score}<span class="text-lg text-gray-400">/100점</span></p>
        <p class="text-sm text-gray-500">${result.passed ? '60점 이상으로 통과했습니다' : '60점 미만입니다. 재시험이 가능합니다'}</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <div class="bg-white rounded-xl shadow-sm p-6">
          <h4 class="font-semibold text-gray-700 mb-4"><i class="fas fa-chart-pie mr-1"></i>사실 vs 추론</h4>
          <div class="grid grid-cols-2 gap-4 text-center">
            <div class="p-4 bg-blue-50 rounded-lg">
              <p class="text-xs text-blue-600 font-medium">사실 이해</p>
              <p class="text-2xl font-bold text-blue-700">${result.fact_score}<span class="text-sm">/50</span></p>
            </div>
            <div class="p-4 bg-purple-50 rounded-lg">
              <p class="text-xs text-purple-600 font-medium">추론 이해</p>
              <p class="text-2xl font-bold text-purple-700">${result.inference_score}<span class="text-sm">/50</span></p>
            </div>
          </div>
        </div>
        <div class="bg-white rounded-xl shadow-sm p-6">
          <h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-chart-bar mr-1"></i>7대 영역 분석</h4>
          ${areaHTML}
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6 mb-6">
        <h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-chart-radar mr-1"></i>역량 레이더 차트</h4>
        <div class="max-w-md mx-auto">
          <canvas id="radar-chart" height="300"></canvas>
        </div>
      </div>

      ${result.ai_feedback ? `
        <div class="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-6">
          <h4 class="font-semibold text-blue-800 mb-2"><i class="fas fa-robot mr-1"></i>AI 코칭 피드백</h4>
          <p class="text-sm text-blue-700 leading-relaxed">${result.ai_feedback}</p>
        </div>
      ` : ''}

      <div class="flex justify-center gap-4 mb-6">
        <button onclick="viewResultDetail(${result.session_id})" class="btn-secondary"><i class="fas fa-list mr-1"></i>상세 답안 보기</button>
        ${result.passed
          ? `<button onclick="getRecommendations(${result.session_id})" class="btn-primary"><i class="fas fa-book mr-1"></i>다음 책 추천받기</button>`
          : `<button onclick="retakeTest()" class="btn-primary"><i class="fas fa-redo mr-1"></i>재시험 보기</button>`
        }
        <button onclick="showPage('home')" class="btn-secondary"><i class="fas fa-home mr-1"></i>홈으로</button>
      </div>

      <div id="recommendations-area"></div>
      <div id="result-detail-area"></div>
    </div>
  `;

  // 레이더 차트
  setTimeout(() => {
    const ctx = document.getElementById('radar-chart');
    if (!ctx) return;
    const maxPtsMap = { factual:20, inferential:20, critical:10, vocabulary:20, structural:10, creative:10, informational:10 };
    new Chart(ctx, {
      type: 'radar',
      data: {
        labels: Object.values(AREA_LABELS),
        datasets: [{
          label: '득점률 (%)',
          data: Object.keys(AREA_LABELS).map(k => Math.round((areaScores[k]||0) / maxPtsMap[k] * 100)),
          backgroundColor: 'rgba(59, 130, 246, 0.2)',
          borderColor: '#3b82f6',
          pointBackgroundColor: Object.values(AREA_COLORS),
          pointBorderColor: '#fff',
          pointBorderWidth: 2,
          borderWidth: 2,
        }]
      },
      options: {
        responsive: true,
        scales: { r: { beginAtZero: true, max: 100, ticks: { stepSize: 20 } } },
        plugins: { legend: { display: false } }
      }
    });
  }, 200);
}

async function viewResultDetail(sessionId) {
  const area = document.getElementById('result-detail-area');
  area.innerHTML = '<div class="text-center py-4"><div class="loading-spinner mx-auto"></div></div>';

  const data = await api('/tests/result/' + sessionId);
  if (data.error) { area.innerHTML = `<p class="text-red-500">${data.error}</p>`; return; }

  const answers = data.answers || [];
  area.innerHTML = `
    <div class="bg-white rounded-xl shadow-sm p-6 mt-6">
      <h4 class="font-semibold text-gray-700 mb-4"><i class="fas fa-list-check mr-1"></i>상세 답안 (${answers.length}문항)</h4>
      ${answers.map((a, i) => {
        const icon = a.is_correct ? '✅' : '❌';
        return `
          <div class="border-b last:border-0 py-3">
            <div class="flex items-start justify-between">
              <div class="flex-1">
                <p class="text-sm font-medium text-gray-700">${icon} Q${i+1}. ${a.question_text}</p>
                <div class="mt-1 flex gap-2 flex-wrap">
                  <span class="text-xs px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full">${a.area_label}</span>
                  <span class="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full">${a.question_type === 'multiple_choice' ? '객관식' : a.question_type === 'short_answer' ? '주관식' : '서술형'}</span>
                </div>
                <p class="text-xs text-gray-500 mt-1">내 답: <span class="font-medium">${a.student_answer || '(미답변)'}</span></p>
                ${!a.is_correct ? `<p class="text-xs text-green-600 mt-0.5">정답: ${a.correct_answer}</p>` : ''}
                ${a.ai_comment ? `<p class="text-xs text-blue-500 mt-0.5 italic">${a.ai_comment}</p>` : ''}
              </div>
              <span class="score-badge ${a.is_correct ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">${a.score}/${a.max_points}</span>
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function retakeTest() {
  if (currentTestSession) {
    document.getElementById('test-student-select').value = '';
    document.getElementById('test-book-select').value = '';
  }
  showPage('test-select');
}

async function getRecommendations(sessionId) {
  const area = document.getElementById('recommendations-area');
  area.innerHTML = '<div class="text-center py-4"><div class="loading-spinner mx-auto"></div><p class="text-sm text-gray-400 mt-2">추천 도서를 분석하고 있습니다...</p></div>';

  const studentId = document.getElementById('test-student-select')?.value || currentTestSession?.student_id;
  const res = await api('/recommend/generate', {
    method: 'POST',
    body: JSON.stringify({ student_id: Number(studentId), session_id: sessionId })
  });

  if (res.error || !res.recommendations || res.recommendations.length === 0) {
    area.innerHTML = '<div class="bg-yellow-50 rounded-xl p-4 mt-4"><p class="text-sm text-yellow-700">추천할 책이 없습니다. 더 많은 책을 등록해주세요.</p></div>';
    return;
  }

  area.innerHTML = `
    <div class="bg-white rounded-xl shadow-sm p-6 mt-6">
      <h4 class="font-semibold text-gray-700 mb-4"><i class="fas fa-star mr-1 text-yellow-500"></i>추천 도서</h4>
      ${res.weak_area ? `<p class="text-sm text-orange-600 mb-3"><i class="fas fa-exclamation-triangle mr-1"></i>약점 영역: ${res.weak_area}</p>` : ''}
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        ${res.recommendations.map(r => `
          <div class="border rounded-lg p-4 hover:shadow-md transition-shadow">
            <h5 class="font-semibold text-gray-800">${r.book.title}</h5>
            <p class="text-sm text-gray-500">${r.book.author}</p>
            <div class="flex gap-1 mt-2">
              <span class="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full">${GENRE_LABELS[r.book.genre] || r.book.genre}</span>
              <span class="text-xs px-2 py-0.5 bg-orange-50 text-orange-600 rounded-full">난이도 ${r.book.difficulty_level}</span>
            </div>
            <p class="text-xs text-gray-400 mt-2 italic">${r.reason}</p>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

async function viewResult(sessionId) {
  const data = await api('/tests/result/' + sessionId);
  if (data.error) { alert(data.error); return; }

  const s = data.session;
  const areaScores = JSON.parse(s.area_scores || '{}');

  renderResult({
    session_id: s.id,
    total_score: s.total_score,
    fact_score: s.fact_score,
    inference_score: s.inference_score,
    area_scores: areaScores,
    passed: !!s.passed,
    ai_feedback: s.ai_feedback,
  });
}

// ============ 대시보드 ============
async function loadDashboardSelects() {
  const data = await api('/students');
  const select = document.getElementById('dashboard-student-select');
  select.innerHTML = '<option value="">학생을 선택하세요</option>' +
    (data.students || []).map(s => `<option value="${s.id}">${s.name} (${s.grade})</option>`).join('');
}

async function loadDashboard() {
  const studentId = document.getElementById('dashboard-student-select').value;
  const container = document.getElementById('dashboard-content');
  if (!studentId) { container.innerHTML = ''; return; }

  container.innerHTML = '<div class="text-center py-8"><div class="loading-spinner mx-auto"></div></div>';

  const [growthData, recsData] = await Promise.all([
    api('/tests/growth/' + studentId),
    api('/recommend/history/' + studentId)
  ]);

  const growth = growthData.growth || [];
  const recs = recsData.recommendations || [];

  if (growth.length === 0) {
    container.innerHTML = '<div class="bg-white rounded-xl shadow-sm p-8 text-center text-gray-400"><i class="fas fa-chart-bar text-4xl mb-3 block"></i><p>테스트 기록이 없습니다.</p></div>';
    return;
  }

  // 평균 점수 계산
  const avgTotal = Math.round(growth.reduce((s, g) => s + g.total_score, 0) / growth.length);
  const passRate = Math.round(growth.filter(g => g.passed).length / growth.length * 100);
  const latestScores = growth[growth.length - 1].area_scores;

  container.innerHTML = `
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="bg-white rounded-xl shadow-sm p-4 text-center">
        <p class="text-xs text-gray-500">총 테스트</p>
        <p class="text-2xl font-bold text-gray-800">${growth.length}회</p>
      </div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center">
        <p class="text-xs text-gray-500">평균 점수</p>
        <p class="text-2xl font-bold text-blue-600">${avgTotal}점</p>
      </div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center">
        <p class="text-xs text-gray-500">통과율</p>
        <p class="text-2xl font-bold text-green-600">${passRate}%</p>
      </div>
      <div class="bg-white rounded-xl shadow-sm p-4 text-center">
        <p class="text-xs text-gray-500">최근 점수</p>
        <p class="text-2xl font-bold text-purple-600">${growth[growth.length-1].total_score}점</p>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
      <div class="bg-white rounded-xl shadow-sm p-6">
        <h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-chart-line mr-1"></i>점수 추이</h4>
        <canvas id="dashboard-growth-chart" height="200"></canvas>
      </div>
      <div class="bg-white rounded-xl shadow-sm p-6">
        <h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-chart-radar mr-1"></i>최근 역량 분석</h4>
        <canvas id="dashboard-radar-chart" height="200"></canvas>
      </div>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div class="bg-white rounded-xl shadow-sm p-6">
        <h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-history mr-1"></i>테스트 이력</h4>
        ${growth.reverse().map(g => `
          <div class="flex items-center justify-between py-2 border-b last:border-0 cursor-pointer hover:bg-gray-50 rounded px-2" onclick="viewResult(${g.session_id})">
            <div>
              <p class="text-sm font-medium">${g.book_title}</p>
              <p class="text-xs text-gray-400">${new Date(g.date).toLocaleDateString('ko-KR')}</p>
            </div>
            <span class="score-badge ${g.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">${g.total_score}점</span>
          </div>
        `).join('')}
      </div>
      <div class="bg-white rounded-xl shadow-sm p-6">
        <h4 class="font-semibold text-gray-700 mb-3"><i class="fas fa-star mr-1 text-yellow-500"></i>추천 이력</h4>
        ${recs.length === 0 ? '<p class="text-sm text-gray-400">추천 이력이 없습니다.</p>' :
          recs.map(r => `
            <div class="py-2 border-b last:border-0">
              <p class="text-sm font-medium">${r.title}</p>
              <p class="text-xs text-gray-500">${r.author} | 난이도 ${r.difficulty_level}</p>
              <p class="text-xs text-blue-500 italic">${r.reason}</p>
            </div>
          `).join('')}
      </div>
    </div>
  `;

  // 차트 렌더링
  setTimeout(() => {
    const growthReversed = growth.reverse();

    // 성장 차트
    const growthCtx = document.getElementById('dashboard-growth-chart');
    if (growthCtx) {
      new Chart(growthCtx, {
        type: 'line',
        data: {
          labels: growthReversed.map((g,i) => `${i+1}회`),
          datasets: [
            { label: '총점', data: growthReversed.map(g => g.total_score), borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,0.1)', fill: true, tension: 0.3 },
            { label: '사실', data: growthReversed.map(g => g.fact_score), borderColor: '#10b981', tension: 0.3 },
            { label: '추론', data: growthReversed.map(g => g.inference_score), borderColor: '#8b5cf6', tension: 0.3 },
          ]
        },
        options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { position: 'bottom' } } }
      });
    }

    // 레이더 차트
    const radarCtx = document.getElementById('dashboard-radar-chart');
    if (radarCtx) {
      const maxPtsMap = { factual:20, inferential:20, critical:10, vocabulary:20, structural:10, creative:10, informational:10 };
      new Chart(radarCtx, {
        type: 'radar',
        data: {
          labels: Object.values(AREA_LABELS),
          datasets: [{
            label: '득점률 (%)',
            data: Object.keys(AREA_LABELS).map(k => Math.round((latestScores[k]||0) / maxPtsMap[k] * 100)),
            backgroundColor: 'rgba(59,130,246,0.2)',
            borderColor: '#3b82f6',
            pointBackgroundColor: Object.values(AREA_COLORS),
            pointBorderColor: '#fff',
            pointBorderWidth: 2,
            borderWidth: 2,
          }]
        },
        options: { responsive: true, scales: { r: { beginAtZero: true, max: 100, ticks: { stepSize: 20 } } }, plugins: { legend: { display: false } } }
      });
    }
  }, 200);
}

// ============ 모달 ============
function openModal(html) {
  document.getElementById('modal-content').innerHTML = html;
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
}

document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
  if (e.target.id === 'modal-overlay') closeModal();
});
