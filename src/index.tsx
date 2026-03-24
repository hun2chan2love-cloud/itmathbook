import { Hono } from 'hono';
import { cors } from 'hono/cors';
import students from './routes/students';
import books from './routes/books';
import tests from './routes/tests';
import recommend from './routes/recommend';

type Env = { Bindings: { DB: D1Database } };

const app = new Hono<Env>();

app.use('/api/*', cors());

// API 라우트
app.route('/api/students', students);
app.route('/api/books', books);
app.route('/api/tests', tests);
app.route('/api/recommend', recommend);

// 헬스체크
app.get('/api/health', (c) => {
  return c.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 메인 HTML 페이지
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
  <link href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css" rel="stylesheet">
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600;700&display=swap');
    * { font-family: 'Noto Sans KR', sans-serif; }
    .page { display: none; }
    .page.active { display: block; }
    .fade-in { animation: fadeIn 0.4s ease-in; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
    .card-hover { transition: all 0.2s; }
    .card-hover:hover { transform: translateY(-2px); box-shadow: 0 8px 25px rgba(0,0,0,0.1); }
    .progress-bar { transition: width 0.5s ease; }
    .btn-primary { @apply bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded-lg transition-colors; }
    .btn-secondary { @apply bg-gray-200 hover:bg-gray-300 text-gray-700 font-medium py-2 px-4 rounded-lg transition-colors; }
    .btn-success { @apply bg-green-600 hover:bg-green-700 text-white font-medium py-2 px-4 rounded-lg transition-colors; }
    .btn-danger { @apply bg-red-500 hover:bg-red-600 text-white font-medium py-2 px-4 rounded-lg transition-colors; }
    .loading-spinner { border: 3px solid #f3f3f3; border-top: 3px solid #3b82f6; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; }
    @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
    .option-btn { transition: all 0.2s; }
    .option-btn:hover { border-color: #3b82f6; background-color: #eff6ff; }
    .option-btn.selected { border-color: #3b82f6; background-color: #dbeafe; color: #1d4ed8; }
    .score-badge { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 9999px; font-size: 0.75rem; font-weight: 600; }
  </style>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            primary: { 50:'#eff6ff', 100:'#dbeafe', 200:'#bfdbfe', 500:'#3b82f6', 600:'#2563eb', 700:'#1d4ed8' },
          }
        }
      }
    }
  </script>
</head>
<body class="bg-gray-50 min-h-screen">

  <!-- 헤더 -->
  <header class="bg-white shadow-sm border-b sticky top-0 z-50">
    <div class="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
      <div class="flex items-center gap-3 cursor-pointer" onclick="showPage('home')">
        <span class="text-2xl">📚</span>
        <h1 class="text-lg font-bold text-gray-800">독서 이해도 진단 시스템</h1>
      </div>
      <nav class="flex items-center gap-2" id="nav-bar" style="display:none;">
        <button onclick="showPage('home')" class="nav-btn px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100" data-page="home">
          <i class="fas fa-home mr-1"></i>홈
        </button>
        <button onclick="showPage('students')" class="nav-btn px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100" data-page="students">
          <i class="fas fa-users mr-1"></i>학생
        </button>
        <button onclick="showPage('books')" class="nav-btn px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100" data-page="books">
          <i class="fas fa-book mr-1"></i>책
        </button>
        <button onclick="showPage('dashboard')" class="nav-btn px-3 py-1.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100" data-page="dashboard">
          <i class="fas fa-chart-bar mr-1"></i>대시보드
        </button>
      </nav>
    </div>
  </header>

  <main class="max-w-6xl mx-auto px-4 py-6">

    <!-- 시작 화면: API 키 설정 -->
    <div id="page-setup" class="page active fade-in">
      <div class="max-w-md mx-auto mt-16">
        <div class="text-center mb-8">
          <div class="text-6xl mb-4">📖</div>
          <h2 class="text-2xl font-bold text-gray-800 mb-2">독서 이해도 진단 시스템</h2>
          <p class="text-gray-500">AI 기반 독서 이해도 측정 & 맞춤 추천</p>
        </div>
        <div class="bg-white rounded-2xl shadow-lg p-6">
          <label class="block text-sm font-semibold text-gray-700 mb-2">
            <i class="fas fa-key mr-1 text-blue-500"></i>OpenAI API 키
          </label>
          <input type="password" id="api-key-input" placeholder="sk-..." 
            class="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none mb-4">
          <p class="text-xs text-gray-400 mb-4">
            <i class="fas fa-shield-alt mr-1"></i>
            API 키는 브라우저에만 저장되며 서버에 저장되지 않습니다.
          </p>
          <button onclick="saveApiKey()" class="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition-colors">
            <i class="fas fa-arrow-right mr-2"></i>시작하기
          </button>
        </div>
      </div>
    </div>

    <!-- 홈 -->
    <div id="page-home" class="page fade-in">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <div class="bg-white rounded-xl shadow-sm p-6 card-hover cursor-pointer" onclick="showPage('students')">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <i class="fas fa-users text-blue-600 text-xl"></i>
            </div>
            <div>
              <p class="text-sm text-gray-500">등록 학생</p>
              <p class="text-2xl font-bold text-gray-800" id="stat-students">-</p>
            </div>
          </div>
        </div>
        <div class="bg-white rounded-xl shadow-sm p-6 card-hover cursor-pointer" onclick="showPage('books')">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
              <i class="fas fa-book text-green-600 text-xl"></i>
            </div>
            <div>
              <p class="text-sm text-gray-500">등록 도서</p>
              <p class="text-2xl font-bold text-gray-800" id="stat-books">-</p>
            </div>
          </div>
        </div>
        <div class="bg-white rounded-xl shadow-sm p-6 card-hover cursor-pointer" onclick="showPage('dashboard')">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <i class="fas fa-chart-bar text-purple-600 text-xl"></i>
            </div>
            <div>
              <p class="text-sm text-gray-500">완료된 테스트</p>
              <p class="text-2xl font-bold text-gray-800" id="stat-tests">-</p>
            </div>
          </div>
        </div>
      </div>

      <div class="bg-white rounded-xl shadow-sm p-6 mb-6">
        <h3 class="text-lg font-bold text-gray-800 mb-4"><i class="fas fa-rocket mr-2 text-orange-500"></i>빠른 시작</h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button onclick="showPage('test-select')" class="flex items-center gap-3 p-4 border-2 border-dashed border-blue-300 rounded-xl hover:bg-blue-50 transition-colors">
            <div class="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
              <i class="fas fa-play text-blue-600"></i>
            </div>
            <div class="text-left">
              <p class="font-semibold text-gray-800">테스트 시작</p>
              <p class="text-sm text-gray-500">학생을 선택하고 책 테스트를 진행합니다</p>
            </div>
          </button>
          <button onclick="showPage('books'); setTimeout(()=>document.getElementById('add-book-btn').click(),100)" class="flex items-center gap-3 p-4 border-2 border-dashed border-green-300 rounded-xl hover:bg-green-50 transition-colors">
            <div class="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
              <i class="fas fa-plus text-green-600"></i>
            </div>
            <div class="text-left">
              <p class="font-semibold text-gray-800">책 등록</p>
              <p class="text-sm text-gray-500">새로운 도서를 시스템에 등록합니다</p>
            </div>
          </button>
        </div>
      </div>
    </div>

    <!-- 학생 관리 -->
    <div id="page-students" class="page fade-in">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-bold text-gray-800"><i class="fas fa-users mr-2 text-blue-600"></i>학생 관리</h2>
        <button onclick="showAddStudentModal()" class="btn-primary text-sm"><i class="fas fa-plus mr-1"></i>학생 등록</button>
      </div>
      <div id="students-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div class="text-center text-gray-400 py-8 col-span-full">로딩 중...</div>
      </div>
    </div>

    <!-- 학생 상세 -->
    <div id="page-student-detail" class="page fade-in">
      <div id="student-detail-content"></div>
    </div>

    <!-- 책 관리 -->
    <div id="page-books" class="page fade-in">
      <div class="flex items-center justify-between mb-6">
        <h2 class="text-xl font-bold text-gray-800"><i class="fas fa-book mr-2 text-green-600"></i>도서 관리</h2>
        <button id="add-book-btn" onclick="showAddBookModal()" class="btn-primary text-sm"><i class="fas fa-plus mr-1"></i>책 등록</button>
      </div>
      <div id="books-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div class="text-center text-gray-400 py-8 col-span-full">로딩 중...</div>
      </div>
    </div>

    <!-- 테스트 선택 -->
    <div id="page-test-select" class="page fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-6"><i class="fas fa-play-circle mr-2 text-blue-600"></i>테스트 시작</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="bg-white rounded-xl shadow-sm p-6">
          <h3 class="font-semibold text-gray-700 mb-3"><i class="fas fa-user mr-1"></i>학생 선택</h3>
          <select id="test-student-select" class="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">학생을 선택하세요</option>
          </select>
        </div>
        <div class="bg-white rounded-xl shadow-sm p-6">
          <h3 class="font-semibold text-gray-700 mb-3"><i class="fas fa-book mr-1"></i>책 선택</h3>
          <select id="test-book-select" class="w-full border rounded-lg px-3 py-2 text-sm">
            <option value="">책을 선택하세요</option>
          </select>
        </div>
      </div>
      <div class="text-center mt-6">
        <button onclick="startTest()" class="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-8 rounded-xl text-lg transition-colors">
          <i class="fas fa-play mr-2"></i>테스트 시작
        </button>
      </div>
    </div>

    <!-- 테스트 수행 -->
    <div id="page-test" class="page fade-in">
      <div id="test-content"></div>
    </div>

    <!-- 테스트 결과 -->
    <div id="page-result" class="page fade-in">
      <div id="result-content"></div>
    </div>

    <!-- 대시보드 -->
    <div id="page-dashboard" class="page fade-in">
      <h2 class="text-xl font-bold text-gray-800 mb-6"><i class="fas fa-chart-bar mr-2 text-purple-600"></i>대시보드</h2>
      <div class="bg-white rounded-xl shadow-sm p-6 mb-6">
        <h3 class="font-semibold text-gray-700 mb-3">학생 선택</h3>
        <select id="dashboard-student-select" onchange="loadDashboard()" class="border rounded-lg px-3 py-2 text-sm">
          <option value="">학생을 선택하세요</option>
        </select>
      </div>
      <div id="dashboard-content"></div>
    </div>

  </main>

  <!-- 모달 -->
  <div id="modal-overlay" class="fixed inset-0 bg-black bg-opacity-50 z-50 hidden flex items-center justify-center p-4">
    <div id="modal-content" class="bg-white rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto"></div>
  </div>

  <script src="/static/app.js"></script>
</body>
</html>`;
}

export default app;
