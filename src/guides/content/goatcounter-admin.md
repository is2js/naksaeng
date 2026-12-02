---
id: goatcounter-admin
title: 방문 통계·HIT 관리
shortTitle: 방문 통계
category: 운영자
summary: GoatCounter에서 놀이터 방문 통계를 확인하고 공개 HIT 숫자와 GitHub 배포 상태를 점검하는 방법입니다.
updatedAt: 2026-12-02
order: 96
operatorOnly: true
---

# 방문 통계·HIT 관리

놀이터 방문은 GoatCounter에서 집계합니다. 공개 화면에는 누적 HIT만 표시하고, 일별 통계와 대시보드는 운영자가 로그인해서 확인합니다. 가이드의 운영자 표시 제한은 비밀 저장 기능이 아니므로 비밀번호와 API 토큰을 이 문서나 공개 저장소에 넣지 마세요.

## 일별 방문 확인

1. 놀이터 운영자 모드에서 상단 또는 하단의 **HIT ↗** 카드를 누르면 [분퍼빌 GoatCounter 대시보드](https://bunfirvil-play.goatcounter.com/)가 새 탭에서 열립니다. GoatCounter에 로그인되어 있지 않다면 별도로 로그인하세요. 일반 방문자에게는 숫자만 표시됩니다.
2. 화면 상단의 날짜 범위를 선택하고, `View by: day`를 선택하면 날짜별 추이를 볼 수 있습니다.
3. `Pages`에서 `/playground`를 확인합니다. 놀이터 방문만 이 고정 경로로 집계하며 동·호수, 닉네임, 주소의 검색어는 전송하지 않습니다.
4. 숫자가 바로 보이지 않으면 잠시 기다린 뒤 새로고침하고, 날짜 범위와 광고 차단 설정도 확인합니다. 사생활 보호 설정이나 네트워크 차단 등으로 일부 방문이 집계되지 않을 수 있습니다.

## 공개 HIT 확인과 갱신

- [분퍼빌 놀이터](https://is2js.github.io/naksaeng/bunfirvil/)의 상단 HIT에서 공개 누적 숫자를 확인합니다. 대시보드와 달리 실시간 숫자는 아닙니다.
- [공개 HIT 데이터](https://is2js.github.io/naksaeng/bunfirvil/hit-counter.json)에서 `total`을 확인할 수 있습니다. 이 파일에는 사이트 코드와 누적 숫자만 공개됩니다. `total`이 `null`이면 현재 숫자를 표시할 수 없는 상태입니다.
- 공개 숫자는 매일 한국 시간 **오전 4시 37분 무렵** 변경 여부를 확인해 갱신합니다. GitHub 예약 실행은 지연될 수 있고, 일반 사이트 배포 때도 다시 생성됩니다. 대시보드에서 방금 발생한 방문과 공개 숫자가 다를 수 있습니다.
- 즉시 갱신이 필요하면 GitHub에 로그인해 [Pages 배포 작업](https://github.com/is2js/naksaeng/actions/workflows/pages.yml)에서 `Run workflow` → `main` → `Run workflow`를 선택합니다. 빌드와 검사가 끝나고 배포가 성공한 뒤 놀이터를 새로고침해 확인합니다. 권한이 없는 계정에는 실행 버튼이 보이지 않을 수 있습니다.

## 설정과 장애 확인

1. [GitHub Actions 실행 목록](https://github.com/is2js/naksaeng/actions)에서 `Validate and deploy GitHub Pages`의 최근 실행 결과를 확인합니다. `Prepare public HIT total` 단계의 경고도 확인하세요. 예전의 `Refresh HIT on verified Pages artifact`는 일회성 작업이므로 현재 갱신에 사용하지 않습니다.
2. [GitHub Actions 변수 설정](https://github.com/is2js/naksaeng/settings/variables/actions)의 `GOATCOUNTER_SITE`가 `bunfirvil-play`인지 확인합니다.
3. [GitHub Actions 시크릿 설정](https://github.com/is2js/naksaeng/settings/secrets/actions)에 `GOATCOUNTER_STATS_TOKEN`이 등록되어 있는지 확인합니다. 토큰 값은 공개하지 말고 만료·폐기되었다면 새 읽기 전용 통계 API 키로 교체하세요. API 키는 GoatCounter 상단 사용자 메뉴의 `API`에서 관리합니다. [GoatCounter API 도움말](https://www.goatcounter.com/help/api)
4. GoatCounter 대시보드는 로그인 필요 상태로 두고, GoatCounter 자체의 공개 방문자 카운터는 켜지 마세요. 어느 하나라도 공개되면 일별 통계 보호를 위해 HIT 데이터 생성이 중단됩니다.
5. 설정을 고친 뒤 위의 Pages 배포 작업을 다시 실행하고 성공 여부와 공개 HIT 데이터를 확인합니다. 데이터 생성에 실패하면 HIT는 숨겨지지만 놀이터와 3D 모델은 계속 사용할 수 있습니다.
