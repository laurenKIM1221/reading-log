# 우리 가족 독서 기록장 (Netlify + Supabase)

피클 `독서 기록장`과 동일한 간결한 화면으로, 엄마와 라희 핸드폰에서 함께 쓰고 실시간 카메라 바코드 스캔까지 되는 가족 공용 웹앱입니다.

## 포함된 파일
- `index.html`: 실시간 카메라 바코드 스캔, 사진 스캔, 중복 도서 알림(`이미 읽은 책이에요!`), 기기별 기본 사용자(`라희`/`엄마`) 기억, CSV 내보내기
- `netlify/functions/lookup.js`: 도서 정보 조회 API (국립중앙도서관 API 선택 연동 + 알라딘 + 구글 북스)
- `netlify/functions/config.js`: Netlify 환경변수(`SUPABASE_URL`, `SUPABASE_ANON_KEY`) 전달
- `netlify.toml`: `/api/*` 경로 연결 설정
- `supabase/schema.sql`: Supabase 테이블 생성 SQL
- `manifest.json`: 아이폰 사파리 '홈 화면에 추가'용 PWA 설정

---

## 설치 및 배포 방법

### 1단계: Supabase 테이블 만들기
1. Supabase 프로젝트(새 프로젝트 또는 기존 프로젝트)에서 **SQL Editor → New query**로 이동
2. `supabase/schema.sql` 내용을 그대로 붙여넣고 **Run** 클릭
3. **Project Settings → API**에서 아래 2개 값을 복사:
   - `Project URL` (`SUPABASE_URL`)
   - `anon public` key (`SUPABASE_ANON_KEY`)

### 2단계: Netlify에 올리기
1. 이 폴더(`family-reading-log-netlify`)를 GitHub에 올리거나 Netlify에 연결해 배포
2. Netlify **Site configuration → Environment variables**에 아래 변수 추가:
   - `SUPABASE_URL` = (1단계에서 복사한 URL)
   - `SUPABASE_ANON_KEY` = (1단계에서 복사한 anon key)
   - *(선택)* `NLK_API_KEY` = (추후 국립중앙도서관 API 승인 메일이 오면 인증키 추가)
3. **Deploys → Trigger deploy**로 재배포하면 완료!

### 3단계: 엄마 · 라희 아이폰에 앱처럼 추가하기
1. 생성된 `https://...netlify.app` 주소를 두 분 아이폰 **사파리(Safari)**에서 엽니다.
2. 아래 공유 버튼(□↑) → **홈 화면에 추가**를 누르면 아이콘이 생깁니다.
3. 라희 폰에서는 읽은 사람을 한 번만 **라희**로 골라 두면 다음부터 자동으로 라희로 저장됩니다.
