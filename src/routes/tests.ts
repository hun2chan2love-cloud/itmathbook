import { Hono } from 'hono';
import { generateQuestions, gradeSubjectiveAnswer, generateFeedback } from '../lib/ai';
import { READING_AREAS, AREA_KEYS, PASS_SCORE, type AreaKey } from '../lib/constants';

type Env = { Bindings: { DB: D1Database } };

const tests = new Hono<Env>();

// 테스트 시작 (문항 생성 or 캐시 반환)
tests.post('/start', async (c) => {
  const db = c.env.DB;
  const { student_id, book_id, api_key } = await c.req.json();

  if (!student_id || !book_id || !api_key) {
    return c.json({ error: '학생 ID, 책 ID, API 키가 필요합니다.' }, 400);
  }

  // 학생/책 존재 확인
  const student = await db.prepare('SELECT * FROM students WHERE id = ?').bind(student_id).first();
  if (!student) return c.json({ error: '학생을 찾을 수 없습니다.' }, 404);

  const book = await db.prepare('SELECT * FROM books WHERE id = ?').bind(book_id).first();
  if (!book) return c.json({ error: '책을 찾을 수 없습니다.' }, 404);

  // 이전 시도 횟수 확인
  const prevAttempts = await db.prepare(
    'SELECT COUNT(*) as cnt FROM test_sessions WHERE student_id = ? AND book_id = ?'
  ).bind(student_id, book_id).first() as any;
  const attemptNumber = (prevAttempts?.cnt || 0) + 1;

  // 마지막 통과 확인 (이미 통과한 경우)
  const lastPassed = await db.prepare(
    'SELECT * FROM test_sessions WHERE student_id = ? AND book_id = ? AND passed = 1 ORDER BY completed_at DESC LIMIT 1'
  ).bind(student_id, book_id).first();

  // 캐시된 문항 확인
  let questions = await db.prepare(
    'SELECT * FROM questions WHERE book_id = ? ORDER BY question_order ASC'
  ).bind(book_id).all();

  // 문항이 없으면 AI로 생성
  if (!questions.results || questions.results.length === 0) {
    try {
      const generated = await generateQuestions(api_key, book as any);

      // DB에 저장
      for (const q of generated) {
        await db.prepare(`
          INSERT INTO questions (book_id, area, area_label, question_type, question_text, options, correct_answer, points, difficulty, question_order)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          book_id, q.area, q.area_label, q.question_type, q.question_text,
          q.options ? JSON.stringify(q.options) : null,
          q.correct_answer, q.points, q.difficulty, q.question_order
        ).run();
      }

      questions = await db.prepare(
        'SELECT * FROM questions WHERE book_id = ? ORDER BY question_order ASC'
      ).bind(book_id).all();
    } catch (err: any) {
      return c.json({ error: `문항 생성 실패: ${err.message}` }, 500);
    }
  }

  // 테스트 세션 생성
  const session = await db.prepare(`
    INSERT INTO test_sessions (student_id, book_id, attempt_number, status)
    VALUES (?, ?, ?, 'in_progress')
  `).bind(student_id, book_id, attemptNumber).run();

  // 문항에서 정답 제외하고 반환
  const safeQuestions = questions.results.map((q: any) => ({
    id: q.id,
    area: q.area,
    area_label: q.area_label,
    question_type: q.question_type,
    question_text: q.question_text,
    options: q.options ? JSON.parse(q.options) : null,
    points: q.points,
    question_order: q.question_order,
  }));

  return c.json({
    session_id: session.meta.last_row_id,
    attempt_number: attemptNumber,
    already_passed: !!lastPassed,
    questions: safeQuestions,
    book: { id: book.id, title: book.title, author: book.author },
  });
});

// 테스트 제출 (채점)
tests.post('/submit', async (c) => {
  const db = c.env.DB;
  const { session_id, answers, api_key } = await c.req.json();

  if (!session_id || !answers || !api_key) {
    return c.json({ error: '세션 ID, 답변, API 키가 필요합니다.' }, 400);
  }

  // 세션 확인
  const session = await db.prepare(
    'SELECT * FROM test_sessions WHERE id = ? AND status = ?'
  ).bind(session_id, 'in_progress').first() as any;
  if (!session) return c.json({ error: '유효하지 않은 테스트 세션입니다.' }, 404);

  // 상태를 채점 중으로 변경
  await db.prepare("UPDATE test_sessions SET status = 'grading' WHERE id = ?").bind(session_id).run();

  // 문항 가져오기
  const questions = await db.prepare(
    'SELECT * FROM questions WHERE book_id = ? ORDER BY question_order ASC'
  ).bind(session.book_id).all();

  const areaScores: Record<string, number> = {};
  AREA_KEYS.forEach(key => { areaScores[key] = 0; });
  let totalScore = 0;

  // 각 문항 채점
  for (const q of questions.results as any[]) {
    const studentAnswer = answers[String(q.id)] || '';
    let score = 0;
    let isCorrect = 0;
    let aiComment = '';

    if (q.question_type === 'multiple_choice') {
      // 객관식 자동 채점
      if (studentAnswer === q.correct_answer) {
        score = q.points;
        isCorrect = 1;
        aiComment = '정답입니다!';
      } else {
        score = 0;
        isCorrect = 0;
        aiComment = `정답: ${q.correct_answer}`;
      }
    } else {
      // 주관식/서술형 AI 채점
      try {
        const gradeResult = await gradeSubjectiveAnswer(
          api_key, q.question_text, q.correct_answer, studentAnswer, q.question_type, q.points
        );
        score = Math.min(gradeResult.score, q.points);
        isCorrect = score >= q.points * 0.7 ? 1 : 0;
        aiComment = gradeResult.comment;
      } catch (err) {
        // AI 채점 실패 시 0점 처리
        score = 0;
        aiComment = 'AI 채점에 실패했습니다. 교사가 직접 채점해주세요.';
      }
    }

    // 답변 저장
    await db.prepare(`
      INSERT INTO test_answers (session_id, question_id, student_answer, is_correct, score, ai_comment)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(session_id, q.id, studentAnswer, isCorrect, score, aiComment).run();

    totalScore += score;
    const areaKey = q.area as AreaKey;
    if (areaScores[areaKey] !== undefined) {
      areaScores[areaKey] += score;
    }
  }

  // 사실/추론 점수 계산
  let factScore = 0;
  let inferenceScore = 0;
  AREA_KEYS.forEach(key => {
    const category = READING_AREAS[key].category;
    if (category === 'fact') factScore += areaScores[key];
    else inferenceScore += areaScores[key];
  });

  const passed = totalScore >= PASS_SCORE ? 1 : 0;

  // 책 정보 가져오기
  const book = await db.prepare('SELECT title FROM books WHERE id = ?').bind(session.book_id).first() as any;

  // AI 종합 피드백
  let aiFeedback = '';
  try {
    aiFeedback = await generateFeedback(api_key, book?.title || '', totalScore, factScore, inferenceScore, areaScores, !!passed);
  } catch (err) {
    aiFeedback = passed ? '축하합니다! 테스트를 통과했습니다.' : '다음에 더 잘할 수 있을 거예요. 파이팅!';
  }

  // 세션 업데이트
  await db.prepare(`
    UPDATE test_sessions
    SET status = 'completed', total_score = ?, fact_score = ?, inference_score = ?,
        area_scores = ?, passed = ?, ai_feedback = ?, completed_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(
    totalScore, factScore, inferenceScore,
    JSON.stringify(areaScores), passed, aiFeedback, session_id
  ).run();

  return c.json({
    session_id,
    total_score: totalScore,
    fact_score: factScore,
    inference_score: inferenceScore,
    area_scores: areaScores,
    passed: !!passed,
    ai_feedback: aiFeedback,
    message: passed ? '🎉 테스트를 통과했습니다!' : '📚 60점 이하입니다. 재시험이 가능합니다.',
  });
});

// 테스트 결과 상세 조회
tests.get('/result/:sessionId', async (c) => {
  const db = c.env.DB;
  const sessionId = c.req.param('sessionId');

  const session = await db.prepare(`
    SELECT ts.*, b.title as book_title, b.author as book_author, s.name as student_name, s.grade as student_grade
    FROM test_sessions ts
    JOIN books b ON ts.book_id = b.id
    JOIN students s ON ts.student_id = s.id
    WHERE ts.id = ?
  `).bind(sessionId).first();

  if (!session) return c.json({ error: '결과를 찾을 수 없습니다.' }, 404);

  const answers = await db.prepare(`
    SELECT ta.*, q.question_text, q.area, q.area_label, q.question_type, q.options, q.correct_answer, q.points as max_points
    FROM test_answers ta
    JOIN questions q ON ta.question_id = q.id
    WHERE ta.session_id = ?
    ORDER BY q.question_order ASC
  `).bind(sessionId).all();

  return c.json({ session, answers: answers.results });
});

// 학생별 성장 추적
tests.get('/growth/:studentId', async (c) => {
  const db = c.env.DB;
  const studentId = c.req.param('studentId');

  const sessions = await db.prepare(`
    SELECT ts.*, b.title as book_title, b.difficulty_level as book_difficulty
    FROM test_sessions ts
    JOIN books b ON ts.book_id = b.id
    WHERE ts.student_id = ? AND ts.status = 'completed'
    ORDER BY ts.completed_at ASC
  `).bind(studentId).all();

  // 영역별 평균 점수 추이
  const growth = sessions.results.map((s: any) => ({
    session_id: s.id,
    book_title: s.book_title,
    book_difficulty: s.book_difficulty,
    total_score: s.total_score,
    fact_score: s.fact_score,
    inference_score: s.inference_score,
    area_scores: JSON.parse(s.area_scores || '{}'),
    passed: !!s.passed,
    date: s.completed_at,
  }));

  return c.json({ student_id: studentId, growth });
});

export default tests;
