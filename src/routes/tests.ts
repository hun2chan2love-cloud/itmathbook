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

  const student = await db.prepare('SELECT * FROM students WHERE id = ?').bind(student_id).first();
  if (!student) return c.json({ error: '학생을 찾을 수 없습니다.' }, 404);

  const book = await db.prepare('SELECT * FROM books WHERE id = ?').bind(book_id).first();
  if (!book) return c.json({ error: '책을 찾을 수 없습니다.' }, 404);

  const prevAttempts = await db.prepare(
    'SELECT COUNT(*) as cnt FROM test_sessions WHERE student_id = ? AND book_id = ?'
  ).bind(student_id, book_id).first() as any;
  const attemptNumber = (prevAttempts?.cnt || 0) + 1;

  const lastPassed = await db.prepare(
    'SELECT * FROM test_sessions WHERE student_id = ? AND book_id = ? AND passed = 1 ORDER BY completed_at DESC LIMIT 1'
  ).bind(student_id, book_id).first();

  let questions = await db.prepare(
    'SELECT * FROM questions WHERE book_id = ? ORDER BY question_order ASC'
  ).bind(book_id).all();

  if (!questions.results || questions.results.length === 0) {
    try {
      const generated = await generateQuestions(api_key, book as any);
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

  const session = await db.prepare(`
    INSERT INTO test_sessions (student_id, book_id, attempt_number, status)
    VALUES (?, ?, ?, 'in_progress')
  `).bind(student_id, book_id, attemptNumber).run();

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
    student: { id: student.id, name: student.name, grade: student.grade },
  });
});

// 테스트 제출 (채점)
tests.post('/submit', async (c) => {
  const db = c.env.DB;
  const { session_id, answers, api_key } = await c.req.json();

  if (!session_id || !answers || !api_key) {
    return c.json({ error: '세션 ID, 답변, API 키가 필요합니다.' }, 400);
  }

  const session = await db.prepare(
    'SELECT * FROM test_sessions WHERE id = ? AND status = ?'
  ).bind(session_id, 'in_progress').first() as any;
  if (!session) return c.json({ error: '유효하지 않은 테스트 세션입니다.' }, 404);

  await db.prepare("UPDATE test_sessions SET status = 'grading' WHERE id = ?").bind(session_id).run();

  const questions = await db.prepare(
    'SELECT * FROM questions WHERE book_id = ? ORDER BY question_order ASC'
  ).bind(session.book_id).all();

  const areaScores: Record<string, number> = {};
  AREA_KEYS.forEach(key => { areaScores[key] = 0; });
  let totalScore = 0;

  for (const q of questions.results as any[]) {
    const studentAnswer = answers[String(q.id)] || '';
    let score = 0;
    let isCorrect = 0;
    let aiComment = '';

    if (q.question_type === 'multiple_choice') {
      if (studentAnswer === q.correct_answer) {
        score = q.points;
        isCorrect = 1;
        aiComment = '정답입니다! 잘 이해하고 있어요.';
      } else {
        score = 0;
        isCorrect = 0;
        aiComment = `오답입니다. 정답은 "${q.correct_answer}"입니다.`;
      }
    } else {
      try {
        const gradeResult = await gradeSubjectiveAnswer(
          api_key, q.question_text, q.correct_answer, studentAnswer, q.question_type, q.points
        );
        score = Math.min(gradeResult.score, q.points);
        isCorrect = score >= q.points * 0.7 ? 1 : 0;
        aiComment = gradeResult.comment;
      } catch (err) {
        score = 0;
        aiComment = 'AI 채점에 실패했습니다. 교사가 직접 채점해주세요.';
      }
    }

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

  let factScore = 0;
  let inferenceScore = 0;
  AREA_KEYS.forEach(key => {
    const category = READING_AREAS[key].category;
    if (category === 'fact') factScore += areaScores[key];
    else inferenceScore += areaScores[key];
  });

  const passed = totalScore >= PASS_SCORE ? 1 : 0;

  // 학생 및 책 정보 가져오기
  const book = await db.prepare('SELECT * FROM books WHERE id = ?').bind(session.book_id).first() as any;
  const student = await db.prepare('SELECT * FROM students WHERE id = ?').bind(session.student_id).first() as any;

  // 강화된 AI 종합 피드백 생성
  let aiFeedback = '';
  try {
    aiFeedback = await generateFeedback(
      api_key,
      book?.title || '',
      book?.author || '',
      totalScore,
      factScore,
      inferenceScore,
      areaScores,
      !!passed,
      student?.name || '',
      student?.grade || ''
    );
  } catch (err) {
    // 실패 시 기본 JSON 피드백
    aiFeedback = JSON.stringify({
      overall_comment: passed
        ? `${student?.name || '학생'}님, 테스트를 통과했습니다! 총점 ${totalScore}점으로 좋은 성과를 보여주셨어요.`
        : `${student?.name || '학생'}님, 이번 테스트는 ${totalScore}점을 받았습니다. 다시 도전하면 더 좋은 결과를 얻을 수 있어요!`,
      strength_areas: [],
      weakness_areas: [],
      area_comments: {},
      study_tips: ['책을 한 번 더 천천히 읽어보세요.', '중요한 장면을 메모하며 읽어보세요.'],
      next_step: passed ? '다음 책으로 도전해보세요!' : '같은 책을 다시 읽고 재시험에 도전해보세요.',
      encouragement: '꾸준히 노력하면 반드시 좋은 결과가 있을 거예요!'
    });
  }

  await db.prepare(`
    UPDATE test_sessions
    SET status = 'completed', total_score = ?, fact_score = ?, inference_score = ?,
        area_scores = ?, passed = ?, ai_feedback = ?, completed_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(
    totalScore, factScore, inferenceScore,
    JSON.stringify(areaScores), passed, aiFeedback, session_id
  ).run();

  // 통과 시 자동 추천 생성
  let recommendations: any[] = [];
  if (passed) {
    try {
      // 약점 영역 분석
      let weakestArea = '';
      let weakestScore = 100;
      AREA_KEYS.forEach(key => {
        const maxPts = READING_AREAS[key].points;
        const ratio = (areaScores[key] || 0) / maxPts;
        if (ratio < weakestScore) {
          weakestScore = ratio;
          weakestArea = key;
        }
      });

      const readBooks = await db.prepare(
        'SELECT DISTINCT book_id FROM test_sessions WHERE student_id = ?'
      ).bind(session.student_id).all();
      const readBookIds = readBooks.results.map((r: any) => r.book_id);

      const currentDifficulty = book?.difficulty_level || 1;

      if (totalScore >= 80) {
        const nextDifficulty = Math.min(currentDifficulty + 1, 5);
        const result = await db.prepare(
          'SELECT * FROM books WHERE difficulty_level >= ? ORDER BY difficulty_level ASC, RANDOM() LIMIT 5'
        ).bind(nextDifficulty).all();
        recommendations = result.results
          .filter((b: any) => !readBookIds.includes(b.id))
          .slice(0, 3)
          .map((b: any) => ({
            book: b,
            reason_type: 'level_up',
            reason: `총점 ${totalScore}점으로 우수합니다! 더 도전적인 책을 읽어보세요.`,
          }));
      } else {
        const result = await db.prepare(
          'SELECT * FROM books WHERE difficulty_level = ? ORDER BY RANDOM() LIMIT 5'
        ).bind(currentDifficulty).all();
        recommendations = result.results
          .filter((b: any) => !readBookIds.includes(b.id))
          .slice(0, 3)
          .map((b: any) => ({
            book: b,
            reason_type: weakestScore < 0.5 ? 'weakness_focus' : 'same_level',
            reason: weakestScore < 0.5
              ? `'${READING_AREAS[weakestArea as AreaKey]?.label}' 영역을 더 연습할 수 있는 책입니다.`
              : `같은 수준에서 다양한 장르를 경험해보세요.`,
          }));
      }

      // DB 저장
      for (const rec of recommendations) {
        await db.prepare(`
          INSERT INTO book_recommendations (student_id, recommended_book_id, based_on_session_id, reason, reason_type)
          VALUES (?, ?, ?, ?, ?)
        `).bind(session.student_id, rec.book.id, session_id, rec.reason, rec.reason_type).run();
      }
    } catch (e) {
      // 추천 실패해도 결과는 반환
    }
  }

  return c.json({
    session_id,
    total_score: totalScore,
    fact_score: factScore,
    inference_score: inferenceScore,
    area_scores: areaScores,
    passed: !!passed,
    ai_feedback: aiFeedback,
    student: { name: student?.name, grade: student?.grade },
    book: { title: book?.title, author: book?.author },
    attempt_number: session.attempt_number,
    recommendations,
  });
});

// 테스트 결과 상세 조회
tests.get('/result/:sessionId', async (c) => {
  const db = c.env.DB;
  const sessionId = c.req.param('sessionId');

  const session = await db.prepare(`
    SELECT ts.*, b.title as book_title, b.author as book_author, b.genre as book_genre, b.difficulty_level as book_difficulty,
           s.name as student_name, s.grade as student_grade
    FROM test_sessions ts
    JOIN books b ON ts.book_id = b.id
    JOIN students s ON ts.student_id = s.id
    WHERE ts.id = ?
  `).bind(sessionId).first();

  if (!session) return c.json({ error: '결과를 찾을 수 없습니다.' }, 404);

  const answers = await db.prepare(`
    SELECT ta.*, q.question_text, q.area, q.area_label, q.question_type, q.options, q.correct_answer, q.points as max_points, q.question_order
    FROM test_answers ta
    JOIN questions q ON ta.question_id = q.id
    WHERE ta.session_id = ?
    ORDER BY q.question_order ASC
  `).bind(sessionId).all();

  // 추천 이력도 포함
  const recs = await db.prepare(`
    SELECT br.*, b.title, b.author, b.genre, b.difficulty_level, b.grade_level
    FROM book_recommendations br
    JOIN books b ON br.recommended_book_id = b.id
    WHERE br.based_on_session_id = ?
  `).bind(sessionId).all();

  return c.json({ session, answers: answers.results, recommendations: recs.results });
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
    attempt_number: s.attempt_number,
  }));

  return c.json({ student_id: studentId, growth });
});

export default tests;
