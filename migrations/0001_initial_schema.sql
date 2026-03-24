-- =============================================
-- 독서 교육 진단 시스템 초기 스키마
-- =============================================

-- 학생 테이블
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  grade TEXT NOT NULL,
  school TEXT DEFAULT '',
  parent_contact TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 책 테이블
CREATE TABLE IF NOT EXISTS books (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  author TEXT NOT NULL,
  genre TEXT NOT NULL DEFAULT 'general',
  difficulty_level INTEGER NOT NULL DEFAULT 1 CHECK(difficulty_level BETWEEN 1 AND 5),
  grade_level TEXT NOT NULL DEFAULT '',
  description TEXT DEFAULT '',
  tags TEXT DEFAULT '[]',
  page_count INTEGER DEFAULT 0,
  publisher TEXT DEFAULT '',
  isbn TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- AI 생성 문항 캐시 테이블
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id INTEGER NOT NULL,
  area TEXT NOT NULL CHECK(area IN (
    'factual', 'inferential', 'critical',
    'vocabulary', 'structural', 'creative', 'informational'
  )),
  area_label TEXT NOT NULL DEFAULT '',
  question_type TEXT NOT NULL CHECK(question_type IN ('multiple_choice', 'short_answer', 'essay')),
  question_text TEXT NOT NULL,
  options TEXT DEFAULT NULL,
  correct_answer TEXT NOT NULL,
  points INTEGER NOT NULL DEFAULT 10,
  difficulty INTEGER NOT NULL DEFAULT 1 CHECK(difficulty BETWEEN 1 AND 3),
  question_order INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- 테스트 세션 테이블
CREATE TABLE IF NOT EXISTS test_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  book_id INTEGER NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'in_progress' CHECK(status IN ('in_progress', 'completed', 'grading')),
  total_score REAL DEFAULT 0,
  fact_score REAL DEFAULT 0,
  inference_score REAL DEFAULT 0,
  area_scores TEXT DEFAULT '{}',
  passed INTEGER DEFAULT 0,
  ai_feedback TEXT DEFAULT '',
  started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME DEFAULT NULL,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
);

-- 개별 답변 테이블
CREATE TABLE IF NOT EXISTS test_answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  student_answer TEXT DEFAULT '',
  is_correct INTEGER DEFAULT 0,
  score REAL DEFAULT 0,
  ai_comment TEXT DEFAULT '',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES test_sessions(id) ON DELETE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
);

-- 책 추천 이력 테이블
CREATE TABLE IF NOT EXISTS book_recommendations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL,
  recommended_book_id INTEGER NOT NULL,
  based_on_session_id INTEGER DEFAULT NULL,
  reason TEXT DEFAULT '',
  reason_type TEXT DEFAULT 'general' CHECK(reason_type IN (
    'level_up', 'same_level', 'weakness_focus', 'interest_based', 'general'
  )),
  is_accepted INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (recommended_book_id) REFERENCES books(id) ON DELETE CASCADE,
  FOREIGN KEY (based_on_session_id) REFERENCES test_sessions(id) ON DELETE SET NULL
);

-- 인덱스
CREATE INDEX IF NOT EXISTS idx_questions_book_id ON questions(book_id);
CREATE INDEX IF NOT EXISTS idx_questions_area ON questions(area);
CREATE INDEX IF NOT EXISTS idx_test_sessions_student ON test_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_test_sessions_book ON test_sessions(book_id);
CREATE INDEX IF NOT EXISTS idx_test_sessions_status ON test_sessions(status);
CREATE INDEX IF NOT EXISTS idx_test_answers_session ON test_answers(session_id);
CREATE INDEX IF NOT EXISTS idx_recommendations_student ON book_recommendations(student_id);
CREATE INDEX IF NOT EXISTS idx_books_genre ON books(genre);
CREATE INDEX IF NOT EXISTS idx_books_difficulty ON books(difficulty_level);
