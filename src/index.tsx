import { Hono } from 'hono';
import { cors } from 'hono/cors';
import students from './routes/students';
import books from './routes/books';
import tests from './routes/tests';
import recommend from './routes/recommend';

type Env = { Bindings: { DB: D1Database } };

const app = new Hono<Env>();

app.use('/api/*', cors());

app.route('/api/students', students);
app.route('/api/books', books);
app.route('/api/tests', tests);
app.route('/api/recommend', recommend);

app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/*', (c) => {
  return c.html(getMainHTML());
});

function getMainHTML(): string {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>📚 독서 이해도 진단 시스템</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
  <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.5.0/css/all.min.css" rel="stylesheet">
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600;700;900&display=swap" rel="stylesheet">
  <style>
    * { font-family: 'Noto Sans KR', sans-serif; }
    html { scroll-behavior: smooth; }
    .page { display: none; }
    .page.active { display: block; }
    .fade-in { animation: fadeIn 0.4s ease-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
    .card-hover { transition: all 0.25s cubic-bezier(.4,0,.2,1); }
    .card-hover:hover { transform: translateY(-4px); box-shadow: 0 16px 40px rgba(0,0,0,0.08); }
    .progress-bar { transition: width 0.8s cubic-bezier(.4,0,.2,1); }
    .btn-primary { background: linear-gradient(135deg, #2563eb, #4f46e5); color: white; font-weight: 700; padding: 0.5rem 1.25rem; border-radius: 0.75rem; transition: all 0.2s; box-shadow: 0 2px 8px rgba(37,99,235,0.25); }
    .btn-primary:hover { background: linear-gradient(135deg, #1d4ed8, #4338ca); box-shadow: 0 4px 16px rgba(37,99,235,0.35); }
    .btn-secondary { background: #f3f4f6; color: #374151; font-weight: 600; padding: 0.5rem 1.25rem; border-radius: 0.75rem; transition: all 0.2s; border: 1px solid #e5e7eb; }
    .btn-secondary:hover { background: #e5e7eb; }
    .btn-danger { background: linear-gradient(135deg, #ef4444, #dc2626); color: white; font-weight: 600; padding: 0.5rem 1rem; border-radius: 0.75rem; transition: all 0.2s; }
    .btn-danger:hover { background: linear-gradient(135deg, #dc2626, #b91c1c); }
    .loading-spinner { border: 3px solid #e5e7eb; border-top: 3px solid #6366f1; border-radius: 50%; width: 44px; height: 44px; animation: spin 0.7s linear infinite; }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    .option-btn { transition: all 0.2s cubic-bezier(.4,0,.2,1); }
    .option-btn:hover { border-color: #93c5fd; background: #eff6ff; transform: translateX(2px); }
    .option-btn.selected { border-color: #3b82f6; background: #dbeafe; box-shadow: 0 0 0 3px rgba(59,130,246,0.15); }
    .tab-content { min-height: 200px; }
    .line-clamp-2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .result-tab { transition: all 0.2s; }
    .result-tab.active { border-bottom-color: #4f46e5; color: #4f46e5; font-weight: 700; background: rgba(79,70,229,0.04); }
    .result-tab:hover:not(.active) { background: rgba(0,0,0,0.02); }
    .rotate-180 { transform: rotate(180deg); }
    .truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

    /* PDF 출력 최적화 */
    @media print {
      .no-print { display: none !important; }
      .page { display: block !important; }
      header { position: relative !important; }
      body { background: white !important; }
    }

    /* 커스텀 스크롤바 */
    ::-webkit-scrollbar { width: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #d1d5db; border-radius: 3px; }
    ::-webkit-scrollbar-thumb:hover { background: #9ca3af; }
  </style>
</head>
<body class="bg-gray-50 min-h-screen">

  <header class="bg-white/95 backdrop-blur-md shadow-sm border-b border-gray-200/60 sticky top-0 z-50">
    <div class="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
      <div class="flex items-center gap-3 cursor-pointer group" onclick="showPage('home')">
        <div class="w-9 h-9 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl flex items-center justify-center text-white text-lg shadow-sm group-hover:shadow-md transition-shadow">📚</div>
        <div><h1 class="text-base font-bold text-gray-800 leading-tight">독서 이해도 진단</h1><p class="text-[10px] text-gray-400 leading-tight tracking-wide">AI Reading Comprehension Diagnosis</p></div>
      </div>
      <nav class="flex items-center gap-1" id="nav-bar" style="display:none;">
        <button onclick="showPage('home')" class="nav-btn px-3 py-1.5 rounded-lg text-sm font-medium text-gray-500 hover:bg-gray-100 transition-all" data-page="home"><i class="fas fa-home mr-1"></i>홈</button>
        <button onclick="showPage('students')" class="nav-btn px-3 py-1.5 rounded-lg text-sm font-medium text-gray-500 hover:bg-gray-100 transition-all" data-page="students"><i class="fas fa-users mr-1"></i>학생</button>
        <button onclick="showPage('books')" class="nav-btn px-3 py-1.5 rounded-lg text-sm font-medium text-gray-500 hover:bg-gray-100 transition-all" data-page="books"><i class="fas fa-book mr-1"></i>책</button>
        <button onclick="showPage('dashboard')" class="nav-btn px-3 py-1.5 rounded-lg text-sm font-medium text-gray-500 hover:bg-gray-100 transition-all" data-page="dashboard"><i class="fas fa-chart-bar mr-1"></i>대시보드</button>
      </nav>
    </div>
  </header>

  <main class="max-w-6xl mx-auto px-4 py-6">

    <!-- 시작 화면 -->
    <div id="page-setup" class="page active fade-in">
      <div class="max-w-md mx-auto mt-12">
        <div class="text-center mb-8">
          <div class="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-indigo-200"><span class="text-4xl">📖</span></div>
          <h2 class="text-2xl font-black text-gray-800 mb-2">독서 이해도 진단 시스템</h2>
          <p class="text-gray-500 text-sm">AI 기반 7대 영역 독서 이해도 측정 & 맞춤 추천 엔진</p>
          <div class="flex items-center justify-center gap-3 mt-4 text-xs text-gray-400">
            <span class="flex items-center gap-1"><i class="fas fa-brain text-indigo-400"></i>AI 자동 문항 생성</span>
            <span>·</span>
            <span class="flex items-center gap-1"><i class="fas fa-chart-radar text-purple-400"></i>7대 역량 분석</span>
            <span>·</span>
            <span class="flex items-center gap-1"><i class="fas fa-file-pdf text-red-400"></i>PDF 리포트</span>
          </div>
        </div>
        <div class="bg-white rounded-2xl shadow-lg border border-gray-100 p-6">
          <label class="block text-sm font-bold text-gray-700 mb-2"><i class="fas fa-key mr-1 text-indigo-500"></i>OpenAI API 키</label>
          <input type="password" id="api-key-input" placeholder="sk-..." class="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none mb-3 transition-all">
          <p class="text-xs text-gray-400 mb-1"><i class="fas fa-shield-alt mr-1"></i>API 키는 브라우저에만 저장되며 서버에 전송되지 않습니다.</p>
          <p class="text-xs text-gray-400 mb-4"><i class="fas fa-external-link-alt mr-1"></i><a href="https://platform.openai.com/api-keys" target="_blank" class="text-indigo-500 hover:underline">OpenAI API 키 발급 페이지</a></p>
          <button onclick="saveApiKey()" class="w-full bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white font-bold py-3 rounded-xl transition-all shadow-md hover:shadow-lg"><i class="fas fa-arrow-right mr-2"></i>시작하기</button>
        </div>
      </div>
    </div>

    <!-- 홈 -->
    <div id="page-home" class="page fade-in">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-5 card-hover cursor-pointer" onclick="showPage('students')">
          <div class="flex items-center gap-4"><div class="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-xl flex items-center justify-center shadow-sm"><i class="fas fa-users text-white text-lg"></i></div>
            <div><p class="text-xs text-gray-500 font-medium">등록 학생</p><p class="text-2xl font-black text-gray-800" id="stat-students">-</p></div></div></div>
        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-5 card-hover cursor-pointer" onclick="showPage('books')">
          <div class="flex items-center gap-4"><div class="w-12 h-12 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-xl flex items-center justify-center shadow-sm"><i class="fas fa-book text-white text-lg"></i></div>
            <div><p class="text-xs text-gray-500 font-medium">등록 도서</p><p class="text-2xl font-black text-gray-800" id="stat-books">-</p></div></div></div>
        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-5 card-hover cursor-pointer" onclick="showPage('dashboard')">
          <div class="flex items-center gap-4"><div class="w-12 h-12 bg-gradient-to-br from-purple-400 to-purple-600 rounded-xl flex items-center justify-center shadow-sm"><i class="fas fa-chart-bar text-white text-lg"></i></div>
            <div><p class="text-xs text-gray-500 font-medium">학습 분석</p><p class="text-2xl font-black text-gray-800">→</p></div></div></div>
      </div>
      <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <h3 class="text-base font-bold text-gray-800 mb-4"><i class="fas fa-rocket mr-2 text-orange-500"></i>빠른 시작</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button onclick="showPage('test-select')" class="flex items-center gap-3 p-4 border-2 border-dashed border-indigo-300 rounded-xl hover:bg-indigo-50 transition-all text-left group">
            <div class="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-200 transition-colors"><i class="fas fa-play text-indigo-600"></i></div>
            <div><p class="font-bold text-gray-800 text-sm">테스트 시작</p><p class="text-xs text-gray-500">학생 선택 → 책 선택 → AI 문항 생성 → 7대 영역 진단</p></div></button>
          <button onclick="showPage('books');setTimeout(()=>document.getElementById('add-book-btn')?.click(),100)" class="flex items-center gap-3 p-4 border-2 border-dashed border-emerald-300 rounded-xl hover:bg-emerald-50 transition-all text-left group">
            <div class="w-10 h-10 bg-emerald-100 rounded-lg flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-200 transition-colors"><i class="fas fa-plus text-emerald-600"></i></div>
            <div><p class="font-bold text-gray-800 text-sm">책 등록</p><p class="text-xs text-gray-500">새로운 도서를 시스템에 등록합니다</p></div></button>
        </div>
      </div>
    </div>

    <!-- 학생 관리 -->
    <div id="page-students" class="page fade-in">
      <div class="flex items-center justify-between mb-6"><h2 class="text-lg font-bold text-gray-800"><i class="fas fa-users mr-2 text-blue-600"></i>학생 관리</h2><button onclick="showAddStudentModal()" class="btn-primary text-sm"><i class="fas fa-plus mr-1"></i>학생 등록</button></div>
      <div id="students-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
    </div>

    <div id="page-student-detail" class="page fade-in"><div id="student-detail-content"></div></div>

    <!-- 책 관리 -->
    <div id="page-books" class="page fade-in">
      <div class="flex items-center justify-between mb-6"><h2 class="text-lg font-bold text-gray-800"><i class="fas fa-book mr-2 text-green-600"></i>도서 관리</h2><button id="add-book-btn" onclick="showAddBookModal()" class="btn-primary text-sm"><i class="fas fa-plus mr-1"></i>책 등록</button></div>
      <div id="books-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
    </div>

    <!-- 테스트 선택 -->
    <div id="page-test-select" class="page fade-in">
      <h2 class="text-lg font-bold text-gray-800 mb-6"><i class="fas fa-play-circle mr-2 text-blue-600"></i>테스트 시작</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6"><h3 class="font-bold text-gray-700 mb-3 text-sm"><i class="fas fa-user mr-1 text-blue-500"></i>학생 선택</h3><select id="test-student-select" class="w-full border-2 border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:border-blue-500 outline-none"><option value="">학생을 선택하세요</option></select></div>
        <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-6"><h3 class="font-bold text-gray-700 mb-3 text-sm"><i class="fas fa-book mr-1 text-green-500"></i>책 선택</h3><select id="test-book-select" class="w-full border-2 border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:border-blue-500 outline-none"><option value="">책을 선택하세요</option></select></div>
      </div>
      <div class="text-center mt-6"><button onclick="startTest()" class="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3 px-8 rounded-xl text-base transition-all shadow-sm"><i class="fas fa-play mr-2"></i>테스트 시작</button></div>
    </div>

    <div id="page-test" class="page fade-in"><div id="test-content"></div></div>
    <div id="page-result" class="page fade-in"><div id="result-content"></div></div>

    <!-- 대시보드 -->
    <div id="page-dashboard" class="page fade-in">
      <h2 class="text-lg font-bold text-gray-800 mb-6"><i class="fas fa-chart-bar mr-2 text-purple-600"></i>학습 분석 대시보드</h2>
      <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-5 mb-6">
        <h3 class="font-bold text-gray-700 mb-2 text-sm">학생 선택</h3>
        <select id="dashboard-student-select" onchange="loadDashboard()" class="border-2 border-gray-200 rounded-xl px-3 py-2 text-sm focus:border-blue-500 outline-none"><option value="">학생을 선택하세요</option></select>
      </div>
      <div id="dashboard-content"></div>
    </div>

  </main>

  <div id="modal-overlay" class="fixed inset-0 bg-black/50 z-50 hidden flex items-center justify-center p-4 backdrop-blur-sm">
    <div id="modal-content" class="bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto"></div>
  </div>

  <script src="/static/app.js"></script>
</body>
</html>`;
}

export default app;
