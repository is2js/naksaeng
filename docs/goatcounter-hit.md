# 놀이터 하단 HIT 카드 켜기

놀이터의 공개 HIT 숫자는 **GoatCounter에서 집계를 시작한 뒤의 누적 방문 수**입니다. 현재 접속자 수, 회원 명단이나 불변의 고유 인원수가 아닙니다. 별도 앱 서버는 없습니다.

1. 운영자가 [GoatCounter에서 전용 사이트를 생성](https://www.goatcounter.com/signup)합니다. 다른 사이트와 계측을 공유하거나 해당 코드의 자동 계측 스크립트를 다른 페이지에 넣지 마세요.
2. GoatCounter에서 대시보드는 **비공개(로그인 필요)**로 두고, **Allow adding visitor counts on your website**도 끕니다. [기본 공개 카운터](https://www.goatcounter.com/help/visitor-counter)는 기간 지정 조회가 가능하므로 이 카드에서는 사용하지 않습니다. 운영자 이외의 대시보드 계정이나 공유 권한도 부여하지 마세요.
3. GoatCounter의 계정 설정에서 **통계 읽기 전용** [API 토큰](https://www.goatcounter.com/help/api)을 만듭니다. 쓰기, 내보내기 또는 사이트 관리 권한은 필요하지 않습니다.
4. GitHub 저장소의 **Settings → Secrets and variables → Actions**에서 다음 두 항목을 등록합니다.

   | 어디에 | 이름 | 값 |
   | --- | --- | --- |
   | [Variables](https://github.com/is2js/naksaeng/settings/variables/actions) | `GOATCOUNTER_SITE` | 사이트 코드만. 주소가 `my-site.goatcounter.com`이면 `my-site` |
   | [Secrets](https://github.com/is2js/naksaeng/settings/secrets/actions) | `GOATCOUNTER_STATS_TOKEN` | 읽기 전용 토큰. 채팅·이슈·소스·`VITE_*` 변수에 입력하지 않습니다. |

5. 이 변경이 기본 브랜치에 포함된 뒤 [Validate and deploy GitHub Pages](https://github.com/is2js/naksaeng/actions/workflows/pages.yml)에서 **Run workflow → main**을 한 번 실행합니다. 완료 후 [놀이터](https://is2js.github.io/naksaeng/bunfirvil/) 하단에 숫자가 나타납니다. 토큰이나 공개 범위를 바꾸고 나서도 같은 방법으로 적용할 수 있습니다.

## 방문자가 보는 숫자와 운영자 통계의 차이

- 일반 방문자는 정적 파일에 게시된 마지막 합계만 읽습니다. 예약 갱신은 하루 한 번이며 배포 때도 갱신합니다. 방문할 때 숫자를 임의로 1 올리지 않습니다. 날짜별 기록을 게시하거나 Git 커밋으로 쌓지 않습니다. 다만 공개 숫자를 직접 기록해 두면 그 사이의 증가량은 비교할 수 있습니다.
- 운영자는 GoatCounter에 로그인해 고정 경로 `/playground`의 일별 통계를 봅니다. 웹사이트는 [계측 픽셀](https://www.goatcounter.com/help/pixel)에 해당하는 요청 하나만 보냅니다. 동·호수, 닉네임, URL 쿼리·해시, 공유 코드, 이전 페이지 주소, 화면 크기, 옵션 선택이나 인증 상태를 전송하지 않습니다. 외부 요청에는 쿠키와 Referer를 붙이지 않습니다. 서비스에는 일반 HTTPS 요청에 필요한 IP와 브라우저 헤더가 전달될 수 있습니다.
- 운영 놀이터 첫 화면(동 선택 3D, 선택 카드 또는 직접 진입한 실내)이 준비되고 화면이 그려진 뒤에만 실행합니다. 새로고침은 새 문서 방문이며, 같은 화면에서 여러 동·세대를 선택해도 추가 기록하지 않습니다. 관리자·계산기·포털·로컬·강의 데모·iframe은 집계하지 않습니다. DNT 또는 GPC가 켜져 있으면 기존 공개 숫자만 표시하고 기록하지 않습니다.
- 로컬 기본값은 계정도 숫자도 없는 상태입니다. 설정이 없거나 안전한 값을 읽지 못하면 카드를 숨깁니다. 광고 차단이나 분석 서비스 장애가 있어도 3D와 세대 선택은 동작합니다. 중단하려면 저장소 변수와 비밀을 삭제하고 Pages를 다시 배포한 뒤 GoatCounter 토큰도 폐기하세요.
