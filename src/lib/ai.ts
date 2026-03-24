import { READING_AREAS, AREA_KEYS, type AreaKey } from './constants';

// OpenAI API로 책에 대한 10문항 자동 생성
export async function generateQuestions(
  apiKey: string,
  book: { title: string; author: string; genre: string; description: string; difficulty_level: number; grade_level: string }
): Promise<GeneratedQuestion[]> {
  const areaInstructions = AREA_KEYS.map((key) => {
    const area = READING_AREAS[key];
    return `- ${area.label} (${key}): ${area.questionCount}문항, 유형: ${area.type === 'multiple_choice' ? '객관식(4지선다)' : area.type === 'short_answer' ? '주관식(단답형)' : '서술형'}, 배점: ${area.points / area.questionCount}점`;
  }).join('\n');

  const prompt = `당신은 초중등 독서 교육 전문가입니다. 아래 책 정보를 바탕으로 학생의 독서 이해도를 측정하는 테스트 문항 10개를 생성해주세요.

## 책 정보
- 제목: ${book.title}
- 저자: ${book.author}
- 장르: ${book.genre}
- 난이도: ${book.difficulty_level}/5
- 대상 학년: ${book.grade_level}
- 설명: ${book.description}

## 문항 구성 (반드시 아래 구성을 정확히 지켜주세요)
${areaInstructions}

## 출력 형식
반드시 아래 JSON 배열 형식으로만 응답하세요. 다른 텍스트는 포함하지 마세요.

[
  {
    "area": "factual",
    "area_label": "사실적 이해",
    "question_type": "multiple_choice",
    "question_text": "문제 내용",
    "options": ["선택지1", "선택지2", "선택지3", "선택지4"],
    "correct_answer": "정답 선택지 텍스트",
    "points": 10,
    "difficulty": 1,
    "question_order": 1
  }
]

## 규칙
1. 객관식은 반드시 4개 선택지를 제공하고 correct_answer에 정답 선택지 전체 텍스트를 넣으세요.
2. 주관식(short_answer)은 options를 null로, correct_answer에 모범 답안 키워드를 넣으세요.
3. 서술형(essay)은 options를 null로, correct_answer에 채점 기준/핵심 포인트를 넣으세요.
4. question_order는 1부터 10까지 순서대로 지정하세요.
5. 난이도(difficulty)는 책의 난이도(${book.difficulty_level})를 기준으로 1~3 범위로 설정하세요.
6. 문항은 해당 책을 실제로 읽은 학생만 풀 수 있는 구체적인 내용으로 출제하세요.`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: '당신은 독서 교육 전문가입니다. 반드시 유효한 JSON 배열만 응답하세요.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 4000,
    }),
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`OpenAI API 오류: ${response.status} - ${err}`);
  }

  const data = await response.json() as any;
  const content = data.choices[0].message.content.trim();

  // JSON 파싱 (코드블록 제거)
  const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  const questions: GeneratedQuestion[] = JSON.parse(jsonStr);

  return questions;
}

// 서술형/주관식 AI 채점
export async function gradeSubjectiveAnswer(
  apiKey: string,
  questionText: string,
  correctAnswer: string,
  studentAnswer: string,
  questionType: string,
  maxPoints: number
): Promise<{ score: number; comment: string }> {
  const prompt = `당신은 독서 교육 채점 전문가입니다. 아래 문제에 대한 학생의 답변을 채점해주세요.

## 문제
${questionText}

## 채점 기준 / 모범 답안
${correctAnswer}

## 학생 답변
${studentAnswer || '(답변 없음)'}

## 채점 요구사항
- 문항 유형: ${questionType === 'short_answer' ? '주관식(단답형)' : '서술형'}
- 만점: ${maxPoints}점
- 0점부터 ${maxPoints}점까지 0.5점 단위로 채점하세요.

반드시 아래 JSON 형식으로만 응답하세요:
{"score": 숫자, "comment": "채점 코멘트"}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: '독서 교육 채점 전문가입니다. 반드시 JSON만 응답하세요.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 500,
    }),
  });

  if (!response.ok) {
    throw new Error(`채점 API 오류: ${response.status}`);
  }

  const data = await response.json() as any;
  const content = data.choices[0].message.content.trim();
  const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(jsonStr);
}

// AI 종합 피드백 생성
export async function generateFeedback(
  apiKey: string,
  bookTitle: string,
  totalScore: number,
  factScore: number,
  inferenceScore: number,
  areaScores: Record<string, number>,
  passed: boolean
): Promise<string> {
  const areaDetails = AREA_KEYS.map(key => {
    const area = READING_AREAS[key];
    const score = areaScores[key] || 0;
    const maxPts = area.points;
    return `- ${area.label}: ${score}/${maxPts}점`;
  }).join('\n');

  const prompt = `당신은 독서 교육 코칭 전문가입니다. 아래 테스트 결과를 바탕으로 학생에게 따뜻하고 격려하는 피드백을 작성해주세요.

## 테스트 결과
- 책: ${bookTitle}
- 총점: ${totalScore}/100점 (${passed ? '통과 ✅' : '재도전 필요 🔄'})
- 사실 이해 영역: ${factScore}/50점
- 추론 이해 영역: ${inferenceScore}/50점

## 영역별 점수
${areaDetails}

## 요구사항
1. 잘한 영역을 칭찬하세요.
2. 부족한 영역에 대한 구체적인 학습 조언을 제공하세요.
3. ${passed ? '다음 단계로 나아갈 수 있도록 격려하세요.' : '재시험에서 더 좋은 결과를 얻을 수 있도록 격려하세요.'}
4. 200자 이내로 작성하세요.
5. 학생 눈높이에 맞는 쉬운 말로 작성하세요.`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: '독서 교육 코칭 전문가입니다.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 500,
    }),
  });

  if (!response.ok) {
    throw new Error(`피드백 생성 오류: ${response.status}`);
  }

  const data = await response.json() as any;
  return data.choices[0].message.content.trim();
}

export interface GeneratedQuestion {
  area: string;
  area_label: string;
  question_type: 'multiple_choice' | 'short_answer' | 'essay';
  question_text: string;
  options: string[] | null;
  correct_answer: string;
  points: number;
  difficulty: number;
  question_order: number;
}
