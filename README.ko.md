<div align="center">

# bombadil-verify-kit

<img src="docs/hero.ko.png" alt="bombadil-verify-kit은 4상태 카운터를 세 가지 방법으로 검증합니다: 브라우저 속성, 반드시 실패해야 하는 변이, TLA+ 트레이스 검사" width="820"/>

[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![node](https://img.shields.io/badge/node-20%2B-4c9aff)](smoke.sh)
[![bombadil](https://img.shields.io/badge/bombadil-0.9.0-4c9aff)](run-headless.sh)

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · [日本語](README.ja.md) · **한국어**

</div>

## Bombadil Verify Kit이란?

증거를 남기면서 웹 UI를 검증하는, 작지만 완결된 예제입니다. 주인공은 4상태 카운터입니다. 클릭할 때마다 0 → 1 → 2 → 3으로 올라가고, 그다음 0으로 돌아갑니다. 잘못된 구현에서는 4가 나옵니다. 이 키트는 브라우저가 실제로 보여 주는 내용과, 기록된 이벤트 순서가 전이 규칙을 따르는지를 함께 검사합니다.

템플릿으로 쓸 수 있습니다. 페이지, 속성, 이벤트 스키마를 자신의 것으로 바꾸고, 통과하는 실행 한 번, 일부러 만든 실패 한 번, 다시 재생할 수 있는 트레이스라는 같은 원칙을 유지하세요.

## 빠른 시작(명령 세 개)

저장소 루트에서 실행하세요. 세 명령은 서로 독립적입니다.

| 명령 | 준비물 | 성공의 증거 |
| --- | --- | --- |
| `./smoke.sh` | Node.js 20+ | 작은 DOM 스텁에서 실제 픽스처 스크립트를 실행하고, UI 변이 두 개를 거부하며, JSONL 변환과 부정 트레이스를 검사합니다. |
| `./run-headless.sh` | Node.js, Bash, Bombadil 0.9.0, 로컬 Chrome | 위반 없이 한 바퀴를 완주하고, 4에서 발생하는 오버플로 반례를 디코딩합니다. |
| `./trace-to-tla/run-tlc.sh` | Node.js와 로컬 `tlc` 명령 | TLC가 원본을 받아들이고, 변이에 대해서는 `Conforms` 위반을 보고합니다. |

- 오프라인 스모크 테스트에는 설치 단계가 없습니다. 술어를 직접 실행합니다.
- 나머지 두 명령은 실제 브라우저와 모델 검사기를 사용합니다. 각각 `TMPDIR` 아래에 별도의 증거 디렉터리를 출력합니다(`Evidence in <dir>`). 트레이스와 모델 검사 출력이 저장될 위치를 정하려면 `TMPDIR`을 이미 존재하는 절대 경로로 지정하세요.
- 스모크 테스트가 통과하면 마지막에 `PASS:` 줄이 두 개 나옵니다. 하나는 변이 러너, 다른 하나는 트레이스 검사의 결과입니다.

## 브라우저 속성

[스펙](web/spec.ts)은 이름 붙은 액션 `press("advance")`로 로컬 HTML 파일([`web/counter.html`](web/counter.html))을 조작합니다. [`web/properties.mjs`](web/properties.mjs)에 정의된 선형 시제 논리(LTL) 속성 네 개를 모든 상태에서 검사합니다.

| 속성 | 요구 사항 |
| --- | --- |
| `noUncaughtError` | 처리되지 않은 예외가 없음 |
| `noHttp5xx` | 500부터 599까지의 HTTP 상태가 없음 |
| `bounded` | 표시되는 카운트가 0에서 3 사이의 한 자리 숫자 |
| `advances` | `advance`를 클릭한 뒤 카운트가 `(이전 값 + 1) % 4` |

HTTP 검사는 브라우저의 navigation 및 resource timing 항목이 드러내는 상태를 다룹니다. 파일 기반 픽스처는 HTTP 요청을 보내지 않으므로, 스모크 테스트는 합성한 상태 값을 주입해 구간의 양쪽 끝을 검사합니다. 실제 앱에서는 관측할 수 없거나 불투명한 응답에 대해 별도의 계측이 필요합니다.

[변이 러너](web/mutations.mjs)는 페이지 사본에서 나머지 연산을 제거해 카운터가 4에 도달하게 만듭니다. `run-headless.sh`는 정상 페이지와 변이 모두에 대해 Bombadil을 실행합니다.

```sh
bombadil browser test --headless --chrome-grant-permissions= --no-screenshots \
  --time-limit 10s --exit-on-violation --output-path "$trace" "$url" "$spec"
bombadil trace --json "$trace" | node web/check-trace.mjs "$kind" "$url" "$rc"
```

헤드리스 러너는 기대한 종료 상태(정상 페이지는 0, 변이는 2), 위반 이름 `bounded`, 실제 값 4, 그리고 최소 네 번의 클릭이라는 액션 커버리지를 요구합니다. 크래시가 나거나 트레이스가 없으면 실패입니다.

## 트레이스 적합성

JSONL의 각 줄에는 `seq`(1부터 시작), `event`, `count` 세 가지만 들어갑니다. `open`으로 0에서 시작합니다. `add`는 카운트를 1 올리고, `reset`은 카운트가 3일 때만 허용되며, 마지막 `finish`는 직전 카운트를 그대로 유지합니다. 저장소 루트에서 샘플을 실행해 보세요.

```sh
node trace-to-tla/trace.mjs sample | node trace-to-tla/trace.mjs check -
node trace-to-tla/trace.mjs mutate trace-to-tla/sample.jsonl | node trace-to-tla/trace.mjs check -
```

첫 번째 명령은 `Conforms: 6 states`를 출력합니다. 두 번째 명령은 2번째 행에서 2를 반환해야 합니다(`Conforms violated at row 2`). 0에서 3으로 건너뛰는 것은 범위 안이지만 전이 규칙을 위반합니다.

`trace.mjs`에는 네 가지 동작이 있습니다.

| 동작 | 효과 |
| --- | --- |
| `sample` | 포함된 여섯 행짜리 적합 트레이스를 출력 |
| `mutate <trace.jsonl>` | 첫 번째 `add`의 카운트를 3으로 바꿈. 값은 유효하지만 전이는 유효하지 않음 |
| `check <trace.jsonl>` | 모든 행을 검사. 적합하면 종료 코드 0, 첫 위반에서 2 |
| `tla <trace.jsonl>` | 해당 트레이스의 `Observed` TLA+ 모듈을 출력 |

파일 대신 `-`를 넘기면 표준 입력에서 읽습니다. 형식이 잘못된 행(알 수 없는 이벤트, 불필요한 필드, 정수가 아닌 값)이나 빈 트레이스는 오류이며 종료 상태는 1입니다.

[TLA+ 모델](trace-to-tla/TraceCheck.tla)은 관측된 순서를 한 행씩 따라갑니다. 유한한 종료 상태는 의도한 것입니다. 불변식은 마지막이 finish 이벤트일 것을 요구합니다. 이것은 제공된 트레이스의 적합성만 보여 줍니다.

### 실제 기록 검사하기

1. `TraceCheck.tla`와 `TraceCheck.cfg`를 빈 디렉터리에 복사합니다.
2. 그곳에 `Observed.tla`를 생성합니다.

   ```sh
   node trace-to-tla/trace.mjs tla recording.jsonl > /path/to/check/Observed.tla
   ```

3. 그 디렉터리에서 TLC를 실행합니다.

   ```sh
   tlc -workers 1 -config TraceCheck.cfg TraceCheck.tla
   ```

이벤트 스키마를 바꿀 때는 실행 가능한 검사기와 모델을 함께 고치세요. 포함된 샘플은 브라우저 탐색과 무관하게 생성한 것입니다.

## 내 앱에 적용하기

[검증 스킬 템플릿](skills/verify-app/SKILL.md)을 사용해 자신의 앱에 맞는 반복 가능한 절차를 기록하세요. 템플릿은 사전 점검(동작 하나만 고르기, 버려도 되는 로컬 데이터 사용, 로그인된 프로필이나 운영 URL은 절대 사용하지 않기), 실행과 검사, 그리고 픽스처와 실제 앱을 구분해 적는 보고 순서로 진행됩니다.

## 저장소 구성

| 경로 | 내용 |
| --- | --- |
| `web/counter.html` | 4상태 카운터 픽스처 |
| `web/spec.ts` | Bombadil 스펙: `press` 액션과 LTL 속성 네 개 |
| `web/properties.mjs` | 술어. 스펙과 스모크 테스트가 함께 사용 |
| `web/mutations.mjs` | 오프라인 검사와 헤드리스 실행에 쓰는 변이 러너 |
| `web/check-trace.mjs` | `bombadil trace --json` 출력을 해석하는 디코더 |
| `trace-to-tla/` | `trace.mjs`, `TraceCheck.tla`, `TraceCheck.cfg`, 샘플 트레이스, `run-tlc.sh` |
| `skills/verify-app/SKILL.md` | 내 앱을 검증하기 위한 스킬 템플릿 |

## 라이선스

[MIT](LICENSE) 라이선스로 제공됩니다.
