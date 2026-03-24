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

  const prompt = `당신은 15년 경력의 초중등 독서 교육 전문가입니다. 아래 책 정보를 바탕으로 학생의 독서 이해도를 정밀 측정하는 테스트 문항 10개를 생성해주세요.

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
3. 서술형(essay)은 options를 null로, correct_answer에 채점 기준/핵심 포인트를 3가지 이상 포함하세요.
4. question_order는 1부터 10까지 순서대로 지정하세요.
5. 난이도(difficulty)는 책의 난이도(${book.difficulty_level})를 기준으로 1~3 범위로 설정하세요.
6. 문항은 해당 책을 실제로 읽은 학생만 풀 수 있는 구체적인 내용으로 출제하세요.
7. 객관식 오답 선택지는 그럴듯하지만 명확히 틀린 것으로 만드세요.
8. 서술형 문항은 학생이 자기 생각을 충분히 펼칠 수 있는 열린 질문으로 만드세요.`;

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
- 답변이 없으면 0점 처리하세요.
- 핵심 키워드가 포함되었는지, 논리적인지, 자기 생각이 담겨있는지를 평가하세요.

반드시 아래 JSON 형식으로만 응답하세요:
{"score": 숫자, "comment": "채점 코멘트 (구체적으로 무엇이 좋았고 무엇이 부족한지 설명)"}`;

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

// AI 종합 피드백 생성 (v3 강화판)
export async function generateFeedback(
  apiKey: string,
  bookTitle: string,
  bookAuthor: string,
  totalScore: number,
  factScore: number,
  inferenceScore: number,
  areaScores: Record<string, number>,
  passed: boolean,
  studentName: string,
  studentGrade: string
): Promise<string> {
  const areaDetails = AREA_KEYS.map(key => {
    const area = READING_AREAS[key];
    const score = areaScores[key] || 0;
    const maxPts = area.points;
    const pct = Math.round(score / maxPts * 100);
    let level = '';
    if (pct >= 80) level = '우수';
    else if (pct >= 60) level = '양호';
    else if (pct >= 40) level = '보통';
    else level = '미흡';
    return `- ${area.label} (${key}): ${score}/${maxPts}점 (${pct}%, ${level})`;
  }).join('\n');

  // 강점/약점 자동 분석
  const sorted = AREA_KEYS.map(key => ({
    key, label: READING_AREAS[key].label,
    pct: Math.round((areaScores[key] || 0) / READING_AREAS[key].points * 100)
  })).sort((a, b) => b.pct - a.pct);
  const top3 = sorted.slice(0, 3).map(a => `${a.label}(${a.pct}%)`).join(', ');
  const bottom3 = sorted.slice(-3).map(a => `${a.label}(${a.pct}%)`).join(', ');

  const prompt = `당신은 15년 경력의 독서 교육 코칭 전문가입니다. 아래 테스트 결과를 바탕으로 학부모와 교사가 읽고 신뢰할 수 있는 전문적이고 구체적인 진단 리포트를 작성해주세요.

## 학생 정보
- 이름: ${studentName}
- 학년: ${studentGrade}

## 테스트 결과
- 책: 「${bookTitle}」 (${bookAuthor})
- 총점: ${totalScore}/100점 (${passed ? '통과' : '재도전 필요 - 60점 미만'})
- 사실 이해 영역 합산: ${factScore}/50점 (${Math.round(factScore / 50 * 100)}%)
- 추론 이해 영역 합산: ${inferenceScore}/50점 (${Math.round(inferenceScore / 50 * 100)}%)

## 7개 영역별 점수
${areaDetails}

## 분석 요약
- 상위 영역: ${top3}
- 하위 영역: ${bottom3}

## 작성 지침
1. 학생 이름을 반드시 포함하여 개인화된 피드백을 작성하세요.
2. 각 영역의 점수에 맞는 구체적인 코멘트를 작성하세요 (일반적인 말이 아닌 이 책과 연관된 내용으로).
3. 약점 영역에 대해서는 "왜 이 영역이 부족한지"와 "구체적으로 어떻게 개선할 수 있는지"를 설명하세요.
4. 학습 팁은 실행 가능하고 구체적인 행동으로 제시하세요.
5. 격려 메시지는 학생의 학년 수준에 맞는 눈높이로 작성하세요.

## 반드시 아래 JSON 형식으로만 응답하세요:
{
  "overall_comment": "전체 종합 평가 (4~5문장, 학생 이름 포함, 점수와 등급에 맞는 구체적인 평가)",
  "strength_areas": ["강점1: 구체적으로 무엇을 잘했는지", "강점2: 이 능력이 향후 독서에 어떻게 도움이 되는지"],
  "weakness_areas": ["약점1: 어떤 유형의 문제에서 어려움을 겪었고 그 원인은 무엇인지", "약점2: 이 영역이 부족하면 향후 어떤 어려움이 생기는지와 개선 방법"],
  "area_comments": {
    "factual": "사실적 이해 영역에 대한 2~3문장 상세 진단",
    "inferential": "추론적 이해 영역에 대한 2~3문장 상세 진단",
    "critical": "비판적 이해 영역에 대한 2~3문장 상세 진단",
    "vocabulary": "어휘력 영역에 대한 2~3문장 상세 진단",
    "structural": "구조 파악력 영역에 대한 2~3문장 상세 진단",
    "creative": "적용/창의력 영역에 대한 2~3문장 상세 진단",
    "informational": "정보 활용력 영역에 대한 2~3문장 상세 진단"
  },
  "study_tips": [
    "학습 가이드 1: 이 책을 활용한 구체적 학습 방법",
    "학습 가이드 2: 약점 영역 보강을 위한 실천 가능한 학습 활동",
    "학습 가이드 3: 다음 책을 읽을 때 적용할 수 있는 독서 전략"
  ],
  "next_step": "${passed ? '다음 단계로 나아가기 위한 구체적 방향 (2~3문장)' : '재시험을 위한 구체적 준비 방법 (2~3문장)'}",
  "encouragement": "학생에게 보내는 따뜻한 격려 메시지 (2~3문장, 학생 학년 눈높이에 맞게, 이름 포함)"
}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: '당신은 초중등 독서 교육 코칭 전문가입니다. 반드시 유효한 JSON만 응답하세요. 마크다운이나 코드블록 없이 순수 JSON만 출력하세요.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.7,
      max_tokens: 2500,
    }),
  });

  if (!response.ok) {
    throw new Error(`피드백 생성 오류: ${response.status}`);
  }

  const data = await response.json() as any;
  const content = data.choices[0].message.content.trim();
  const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return jsonStr; // JSON string으로 반환 (프론트엔드에서 파싱)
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
