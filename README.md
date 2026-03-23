# JP Typing AE Script Generator

일본어 문장을 입력하면, 로마자 입력/변환 리듬을 반영한 After Effects용 ExtendScript(`.jsx`)를 생성해주는 웹 앱입니다.
Google GenAI SDK(`@google/genai`)로 시퀀스를 생성하고, 앱 내에서 즉시 미리보기/복사/다운로드할 수 있습니다.

## 주요 기능

- 일본어 입력 텍스트 기반 타이핑 시퀀스 생성
- 숙련도(초보/중급/전문가)별 프레임 간격 조절
- 실시간 타이핑 미리보기(재생/정지)
- 생성 스크립트 클립보드 복사 및 `.jsx` 다운로드
- 한국어/영어/일본어 UI 전환
- 설정 모달에서 Gemini API 키 입력/저장

## 동작 흐름

1. 일본어 문장을 입력합니다.
2. 타이핑 숙련도를 선택합니다.
3. `Generate Script`를 눌러 시퀀스를 생성합니다.
4. 우측 패널에서 미리보기를 확인합니다.
5. 결과 스크립트를 복사하거나 `.jsx`로 다운로드해서 After Effects에서 실행합니다.

## 기술 스택

- React 19 + TypeScript
- Vite
- Tailwind CSS(플러그인 포함)
- Motion (`motion`)
- Lucide React
- Google GenAI SDK (`@google/genai`)

## 시작하기

### 1) 설치

```bash
npm install
```

### 2) 환경 변수 설정

프로젝트 루트에 `.env.local` 파일을 만들고 최소한 아래 값을 설정하세요.

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

`.env.example`에는 아래 변수들이 정의되어 있습니다.

- `GEMINI_API_KEY`: Gemini API 호출에 사용
- `APP_URL`: AI Studio 런타임 URL 용도

### 3) 개발 서버 실행

```bash
npm run dev
```

기본 개발 서버 주소: `http://localhost:3000`

## 스크립트 명령어

- `npm run dev`: 개발 서버 실행
- `npm run build`: 프로덕션 빌드
- `npm run preview`: 빌드 결과 미리보기
- `npm run lint`: TypeScript 타입 체크(`tsc --noEmit`)
- `npm run clean`: `dist` 정리

## API 키 동작 방식

- 우선순위: 설정 모달에 입력한 키(쿠키 저장) -> 환경 변수 `GEMINI_API_KEY`
- 앱 시작 시 키가 없으면 에러 대신 설정 모달(API 키 입력창)을 바로 띄웁니다.
- 생성 버튼 클릭 시에도 키가 없으면 에러를 띄우지 않고 설정 모달을 엽니다.

## 출력물 사용 방법 (After Effects)

1. 앱에서 `.jsx`를 다운로드합니다.
2. After Effects에서 컴포지션을 열고,
3. `File > Scripts > Run Script File`로 다운로드한 파일을 실행합니다.
