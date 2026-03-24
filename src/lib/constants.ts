// 7개 이해도 영역 정의
export const READING_AREAS = {
  factual: { label: '사실적 이해', category: 'fact', questionCount: 2, points: 20, type: 'multiple_choice' },
  inferential: { label: '추론적 이해', category: 'inference', questionCount: 2, points: 20, type: 'multiple_choice' },
  critical: { label: '비판적 이해', category: 'inference', questionCount: 1, points: 10, type: 'essay' },
  vocabulary: { label: '어휘력', category: 'fact', questionCount: 2, points: 20, type: 'multiple_choice' },
  structural: { label: '구조 파악력', category: 'fact', questionCount: 1, points: 10, type: 'multiple_choice' },
  creative: { label: '적용/창의력', category: 'inference', questionCount: 1, points: 10, type: 'short_answer' },
  informational: { label: '정보 활용력', category: 'inference', questionCount: 1, points: 10, type: 'short_answer' },
} as const;

export type AreaKey = keyof typeof READING_AREAS;

export const AREA_KEYS: AreaKey[] = [
  'factual', 'inferential', 'critical', 'vocabulary',
  'structural', 'creative', 'informational'
];

// 점수 기준
export const PASS_SCORE = 60;
export const TOTAL_QUESTIONS = 10;
export const TOTAL_POINTS = 100;

// 난이도 레이블
export const DIFFICULTY_LABELS: Record<number, string> = {
  1: '매우 쉬움',
  2: '쉬움',
  3: '보통',
  4: '어려움',
  5: '매우 어려움',
};

// 장르 레이블
export const GENRE_LABELS: Record<string, string> = {
  fantasy: '판타지',
  fiction: '소설',
  classic: '고전',
  science: '과학',
  mythology: '신화',
  history: '역사',
  biography: '전기',
  poetry: '시',
  general: '일반',
};

// 추천 사유 타입
export const RECOMMENDATION_TYPES = {
  level_up: '난이도 상향 추천',
  same_level: '같은 수준 다른 책',
  weakness_focus: '약점 영역 보강',
  interest_based: '관심 장르 기반',
  general: '일반 추천',
} as const;
