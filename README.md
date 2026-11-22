# 🧠 과몰입 성향 생존기 (MBTI Survival Text Game)

> **"내 MBTI 본능대로 행동할 것인가, 생존을 위해 '사회화 가면'을 쓸 것인가?"**

MZ세대를 위한 초현실주의 MBTI 기반 인터랙티브 텍스트 생존 어드벤처 게임입니다.  
빌드 도구 없이 브라우저에서 바로 실행할 수 있으며, **GitHub + Vercel** 배포 및 **Vercel Web Analytics** 커스텀 이벤트 추적이 기본 내장되어 있습니다.

---

## ✨ 주요 기능

1. **캐릭터 생성 (2가지 방식)**
   - **직접 선택**: 16가지 MBTI 유형 중 선택 (유형별 MZ 한 줄 밈 포함)
   - **초반 4문항 튜토리얼 테스트**: 4가지 극한 질문으로 MBTI 자동 배정
2. **4가지 테마 × 총 48개 넉넉한 딜레마 시나리오**
   - 💼 **직장 생존기** (12종)
   - 💘 **연애와 썸** (12종)
   - 🧟 **좀비 아포칼립스** (12종)
   - 🐉 **판타지 세계 환생** (12종)
   - 매 플레이마다 7턴이 랜덤으로 조합되어 매번 새로운 전개!
3. **핵심 딜레마 메커니즘 (멘탈 HP vs 현실 위기)**
   - **사회화 가면(반대 성향 선택)**: 현실 위기는 넘기지만 `멘탈 HP`가 20~30 감소 ("영혼이 빠져나가는 느낌...")
   - **본능대로 행동(일치 성향 선택)**: `멘탈 HP`가 +10 회복되지만 `현실 위기` 게이지가 상승!
   - 7턴을 버티면 **생존 엔딩**, 멘탈이 0이 되면 **번아웃 엔딩**, 현실 위기가 100%에 도달하면 **대참사 엔딩**!
4. **AI 게임 마스터 모드 (선택 사항)**
   - 기본 **내장 시나리오 모드**로 API 키 없이 즉시 플레이 가능
   - Gemini API 키를 입력하면 실시간 AI GM이 무한 시나리오를 생성하는 모드로도 플레이 가능
5. **멀티 엔딩 & SNS 공유용 결과 카드**
   - `[완벽한 사회화 가면러]`, `[순도 100% 야생의 ENTP]`, `[기 빨려 사망한 INFP]` 등 유머러스한 MZ 칭호 발급 및 원클릭 텍스트 복사
6. **Vercel Web Analytics 완벽 연동**
   - 페이지뷰 및 커스텀 이벤트(`game_start`, `turn_choice`, `game_end`, `result_shared`) 자동 수집
   - 게임 내 우측 상단 `📊 Analytics` 버튼으로 전송 이벤트 실시간 확인 가능

---

## 🚀 실행 및 배포 방법

### 1) 로컬에서 바로 실행하기
- `index.html` 파일을 더블클릭하여 브라우저로 바로 열 수 있습니다.
- 또는 로컬 서버 실행:
  ```bash
  npx serve .
  ```

### 2) GitHub에 올리기
```bash
git init
git add .
git commit -m "feat: 과몰입 성향 생존기 초기 구현"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/mbti-survival-game.git
git push -u origin main
```

### 3) Vercel 배포 및 Analytics 활성화
1. [Vercel Dashboard](https://vercel.com/new)에서 위 GitHub 저장소를 Import 합니다.
2. 별도 빌드 설정 없이 **Deploy**를 클릭합니다.
3. 배포된 프로젝트의 **Analytics** 탭으로 이동하여 **Enable Web Analytics**를 켜면 페이지뷰와 커스텀 이벤트가 자동으로 집계됩니다.
