import { Hono } from 'hono';

type Env = { Bindings: { DB: D1Database } };

const students = new Hono<Env>();

// 학생 목록
students.get('/', async (c) => {
  const db = c.env.DB;
  const result = await db.prepare('SELECT * FROM students ORDER BY created_at DESC').all();
  return c.json({ students: result.results });
});

// 학생 등록
students.post('/', async (c) => {
  const db = c.env.DB;
  const { name, grade, school, parent_contact } = await c.req.json();
  if (!name || !grade) return c.json({ error: '이름과 학년은 필수입니다.' }, 400);

  const result = await db.prepare(
    'INSERT INTO students (name, grade, school, parent_contact) VALUES (?, ?, ?, ?)'
  ).bind(name, grade, school || '', parent_contact || '').run();

  return c.json({ id: result.meta.last_row_id, message: '학생이 등록되었습니다.' }, 201);
});

// 학생 상세 (테스트 이력 포함)
students.get('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');

  const student = await db.prepare('SELECT * FROM students WHERE id = ?').bind(id).first();
  if (!student) return c.json({ error: '학생을 찾을 수 없습니다.' }, 404);

  const sessions = await db.prepare(`
    SELECT ts.*, b.title as book_title, b.author as book_author
    FROM test_sessions ts
    JOIN books b ON ts.book_id = b.id
    WHERE ts.student_id = ?
    ORDER BY ts.started_at DESC
  `).bind(id).all();

  return c.json({ student, test_history: sessions.results });
});

// 학생 삭제
students.delete('/:id', async (c) => {
  const db = c.env.DB;
  const id = c.req.param('id');
  await db.prepare('DELETE FROM students WHERE id = ?').bind(id).run();
  return c.json({ message: '학생이 삭제되었습니다.' });
});

export default students;
