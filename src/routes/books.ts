import { Hono } from 'hono';

type Env = { Bindings: { DB: D1Database } };

const books = new Hono<Env>();

// 책 목록
books.get('/', async (c) => {
  const db = c.env.DB;
  const genre = c.req.query('genre');
  const difficulty = c.req.query('difficulty');

  let sql = 'SELECT * FROM books WHERE 1=1';
  const params: any[] = [];

  if (genre) { sql += ' AND genre = ?'; params.push(genre); }
  if (difficulty) { sql += ' AND difficulty_level = ?'; params.push(Number(difficulty)); }

  sql += ' ORDER BY difficulty_level ASC, title ASC';

  const stmt = db.prepare(sql);
  const result = params.length > 0 ? await stmt.bind(...params).all() : await stmt.all();
  return c.json({ books: result.results });
});

// 책 등록
books.post('/', async (c) => {
  const db = c.env.DB;
  const { title, author, genre, difficulty_level, grade_level, description, tags, page_count, publisher, isbn } = await c.req.json();
  if (!title || !author) return c.json({ error: '제목과 저자는 필수입니다.' }, 400);

  const result = await db.prepare(`
    INSERT INTO books (title, author, genre, difficulty_level, grade_level, description, tags, page_count, publisher, isbn)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    title, author, genre || 'general', difficulty_level || 1,
    grade_level || '', description || '',
    JSON.stringify(tags || []), page_count || 0, publisher || '', isbn || ''
  ).run();

  return c.json({ id: result.meta.last_row_id, message: '책이 등록되었습니다.' }, 201);
});

// 책 상세
books.get('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  const book = await db.prepare('SELECT * FROM books WHERE id = ?').bind(id).first();
  if (!book) return c.json({ error: '책을 찾을 수 없습니다.' }, 404);

  // 해당 책의 테스트 통계
  const stats = await db.prepare(`
    SELECT
      COUNT(*) as total_tests,
      AVG(total_score) as avg_score,
      SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END) as pass_count
    FROM test_sessions
    WHERE book_id = ? AND status = 'completed'
  `).bind(id).first();

  return c.json({ book, stats });
});

// 책 삭제
books.delete('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  await db.prepare('DELETE FROM books WHERE id = ?').bind(id).run();
  return c.json({ message: '책이 삭제되었습니다.' });
});

export default books;
