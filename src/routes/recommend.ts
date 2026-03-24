import { Hono } from 'hono';
import { READING_AREAS, AREA_KEYS, type AreaKey } from '../lib/constants';

type Env = { Bindings: { DB: D1Database } };

const recommend = new Hono<Env>();

// 추천 생성
recommend.post('/generate', async (c) => {
  const db = c.env.DB;
  const { student_id, session_id } = await c.req.json();

  if (!student_id || !session_id) {
    return c.json({ error: '학생 ID와 세션 ID가 필요합니다.' }, 400);
  }

  // 세션 결과 가져오기
  const session = await db.prepare(`
    SELECT ts.*, b.genre, b.difficulty_level, b.id as current_book_id
    FROM test_sessions ts
    JOIN books b ON ts.book_id = b.id
    WHERE ts.id = ? AND ts.student_id = ?
  `).bind(session_id, student_id).first() as any;

  if (!session) return c.json({ error: '테스트 결과를 찾을 수 없습니다.' }, 404);

  const areaScores = JSON.parse(session.area_scores || '{}');
  const totalScore = session.total_score;
  const currentDifficulty = session.difficulty_level;
  const currentGenre = session.genre;

  // 약점 영역 분석
  let weakestArea = '';
  let weakestScore = 100;
  let weakCategory = '';

  AREA_KEYS.forEach(key => {
    const maxPts = READING_AREAS[key].points;
    const ratio = (areaScores[key] || 0) / maxPts;
    if (ratio < weakestScore) {
      weakestScore = ratio;
      weakestArea = key;
      weakCategory = READING_AREAS[key].category;
    }
  });

  // 이미 읽은 책 ID 목록
  const readBooks = await db.prepare(
    'SELECT DISTINCT book_id FROM test_sessions WHERE student_id = ?'
  ).bind(student_id).all();
  const readBookIds = readBooks.results.map((r: any) => r.book_id);

  let recommendations: any[] = [];

  if (totalScore >= 80) {
    // 우수: 난이도 상향
    const nextDifficulty = Math.min(currentDifficulty + 1, 5);
    const result = await db.prepare(
      'SELECT * FROM books WHERE difficulty_level >= ? ORDER BY difficulty_level ASC, RANDOM() LIMIT 3'
    ).bind(nextDifficulty).all();

    recommendations = result.results
      .filter((b: any) => !readBookIds.includes(b.id))
      .slice(0, 2)
      .map((b: any) => ({
        book: b,
        reason_type: 'level_up',
        reason: `총점 ${totalScore}점으로 우수합니다! 더 도전적인 책을 읽어보세요.`,
      }));
  } else if (totalScore >= 60) {
    // 통과: 약점 보강 또는 같은 수준
    const result = await db.prepare(
      'SELECT * FROM books WHERE difficulty_level = ? ORDER BY RANDOM() LIMIT 5'
    ).bind(currentDifficulty).all();

    const filtered = result.results.filter((b: any) => !readBookIds.includes(b.id));

    if (weakestScore < 0.5) {
      // 약점 영역이 있으면 보강
      recommendations = filtered.slice(0, 2).map((b: any) => ({
        book: b,
        reason_type: 'weakness_focus',
        reason: `'${READING_AREAS[weakestArea as AreaKey]?.label || weakestArea}' 영역을 더 연습할 수 있는 책입니다.`,
      }));
    } else {
      // 같은 수준 다른 장르
      recommendations = filtered.slice(0, 2).map((b: any) => ({
        book: b,
        reason_type: 'same_level',
        reason: `같은 수준에서 다양한 장르를 경험해보세요.`,
      }));
    }
  } else {
    // 미통과: 같은 수준 쉬운 책
    const result = await db.prepare(
      'SELECT * FROM books WHERE difficulty_level <= ? ORDER BY difficulty_level ASC, RANDOM() LIMIT 5'
    ).bind(currentDifficulty).all();

    recommendations = result.results
      .filter((b: any) => !readBookIds.includes(b.id))
      .slice(0, 2)
      .map((b: any) => ({
        book: b,
        reason_type: 'same_level',
        reason: `기초를 더 탄탄히 다져보세요. 비슷한 수준의 책으로 연습하면 좋겠어요!`,
      }));
  }

  // 관심 장르 기반 추가 추천
  const genreResult = await db.prepare(
    'SELECT * FROM books WHERE genre = ? ORDER BY RANDOM() LIMIT 3'
  ).bind(currentGenre).all();

  const genreRecs = genreResult.results
    .filter((b: any) => !readBookIds.includes(b.id) && !recommendations.some((r: any) => r.book.id === b.id))
    .slice(0, 1)
    .map((b: any) => ({
      book: b,
      reason_type: 'interest_based',
      reason: `좋아하는 장르의 다른 책도 읽어보세요!`,
    }));

  recommendations = [...recommendations, ...genreRecs];

  // DB에 추천 이력 저장
  for (const rec of recommendations) {
    await db.prepare(`
      INSERT INTO book_recommendations (student_id, recommended_book_id, based_on_session_id, reason, reason_type)
      VALUES (?, ?, ?, ?, ?)
    `).bind(student_id, rec.book.id, session_id, rec.reason, rec.reason_type).run();
  }

  return c.json({
    student_id,
    based_on_session: session_id,
    total_score: totalScore,
    weak_area: weakestArea ? READING_AREAS[weakestArea as AreaKey]?.label : null,
    recommendations,
  });
});

// 학생별 추천 이력
recommend.get('/history/:studentId', async (c) => {
  const db = c.env.DB;
  const studentId = c.req.param('studentId');

  const result = await db.prepare(`
    SELECT br.*, b.title, b.author, b.genre, b.difficulty_level
    FROM book_recommendations br
    JOIN books b ON br.recommended_book_id = b.id
    WHERE br.student_id = ?
    ORDER BY br.created_at DESC
  `).bind(studentId).all();

  return c.json({ recommendations: result.results });
});

export default recommend;
