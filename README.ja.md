<div align="center">

# bombadil-verify-kit

<img src="docs/hero.ja.png" alt="bombadil-verify-kit は 4 状態のカウンターを三通りに検証する：ブラウザのプロパティ、必ず失敗すべきミュータント、TLA+ によるトレース検査" width="820"/>

[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![node](https://img.shields.io/badge/node-20%2B-4c9aff)](smoke.sh)
[![bombadil](https://img.shields.io/badge/bombadil-0.9.0-4c9aff)](run-headless.sh)

[English](README.md) · [繁體中文](README.zh-TW.md) · [简体中文](README.zh-CN.md) · **日本語** · [한국어](README.ko.md)

</div>

## Bombadil Verify Kit とは

証拠を残しながら Web UI を検証する、小さくて完結したサンプルです。題材は 4 状態のカウンターです。クリックするたびに 0 → 1 → 2 → 3 と増え、そのあと 0 に戻ります。壊れた実装では 4 になってしまいます。このキットは、ブラウザが実際に表示する内容と、記録したイベント列が遷移ルールに従っているかどうかの両方を検査します。

テンプレートとして使えます。ページ、プロパティ、イベントのスキーマを自分のものに差し替え、「成功する実行」「意図的な失敗」「リプレイできるトレース」という同じ手順を守ってください。

## クイックスタート（3 つのコマンド）

リポジトリのルートで実行します。3 つのコマンドはそれぞれ独立しています。

| コマンド | 前提条件 | 成功の証拠 |
| --- | --- | --- |
| `./smoke.sh` | Node.js 20+ | 小さな DOM スタブの中で実際のフィクスチャのスクリプトを動かし、UI のミュータント 2 つを拒否し、JSONL の変換と否定的なトレースを検査します。 |
| `./run-headless.sh` | Node.js、Bash、Bombadil 0.9.0、ローカルの Chrome | 違反なしで 1 周を完了し、4 へのオーバーフローという反例をデコードします。 |
| `./trace-to-tla/run-tlc.sh` | Node.js とローカルの `tlc` コマンド | TLC が元のトレースを受理し、ミューテーションについて `Conforms` の違反を報告します。 |

- オフラインのスモークテストにインストール手順はありません。述語を直接実行します。
- 残りの 2 つのコマンドは、実際のブラウザとモデル検査器を動かします。それぞれ `TMPDIR` の下に別々の証拠ディレクトリを表示します（`Evidence in <dir>`）。トレースとモデル検査の出力先を選びたい場合は、`TMPDIR` に既存の絶対パスを設定してください。
- スモークテストが成功すると、最後に `PASS:` の行が 2 つ出ます。1 つはミューテーションランナー、もう 1 つはトレース検査のものです。

## ブラウザのプロパティ

[スペック](web/spec.ts)は、名前付きアクション `press("advance")` でローカルの HTML ファイル（[`web/counter.html`](web/counter.html)）を操作します。[`web/properties.mjs`](web/properties.mjs) で定義した 4 つの線形時相論理（LTL）プロパティを、すべての状態で検査します。

| プロパティ | 要求する内容 |
| --- | --- |
| `noUncaughtError` | 未捕捉の例外がない |
| `noHttp5xx` | 500 から 599 の HTTP ステータスがない |
| `bounded` | 表示されるカウントが 0 から 3 の 1 桁である |
| `advances` | `advance` をクリックしたあと、カウントが `(直前の値 + 1) % 4` になる |

HTTP の検査が対象とするのは、ブラウザの navigation と resource timing のエントリから見えるステータスです。ファイルベースのフィクスチャは HTTP リクエストを送らないため、スモークテストでは合成したステータスを注入して区間の両端を検査します。実際のアプリでは、観測できないレスポンスや不透明なレスポンスに対して別の計測が必要です。

[ミューテーションランナー](web/mutations.mjs)は、ページのコピーから剰余演算を取り除き、カウンターが 4 に達するようにします。`run-headless.sh` は、正常なページとミュータントの両方に対して Bombadil を実行します。

```sh
bombadil browser test --headless --chrome-grant-permissions= --no-screenshots \
  --time-limit 10s --exit-on-violation --output-path "$trace" "$url" "$spec"
bombadil trace --json "$trace" | node web/check-trace.mjs "$kind" "$url" "$rc"
```

ヘッドレスランナーは、期待どおりの終了ステータス（正常なページは 0、ミュータントは 2）、違反名 `bounded`、実際の値 4、そして 4 回以上のクリックというアクションカバレッジを要求します。クラッシュした場合やトレースがない場合は失敗です。

## トレースの適合性

JSONL の各行には、`seq`（1 から開始）、`event`、`count` の 3 つだけが入ります。`open` でゼロから始めます。`add` はカウントを 1 増やし、`reset` はカウントが 3 のときだけ有効で、最後の `finish` は直前のカウントを保ちます。リポジトリのルートでサンプルを試してください。

```sh
node trace-to-tla/trace.mjs sample | node trace-to-tla/trace.mjs check -
node trace-to-tla/trace.mjs mutate trace-to-tla/sample.jsonl | node trace-to-tla/trace.mjs check -
```

1 つ目のコマンドは `Conforms: 6 states` と表示します。2 つ目のコマンドは、2 行目で 2 を返さなければなりません（`Conforms violated at row 2`）。0 から 3 への飛び越しは範囲内ですが、遷移ルールに違反します。

`trace.mjs` には 4 つの操作があります。

| 操作 | 効果 |
| --- | --- |
| `sample` | 同梱している 6 行の適合トレースを出力する |
| `mutate <trace.jsonl>` | 最初の `add` のカウントを 3 に書き換える。値としては正しいが、遷移としては不正 |
| `check <trace.jsonl>` | 全行を検査する。適合すれば終了コード 0、最初の違反で 2 |
| `tla <trace.jsonl>` | そのトレースの `Observed` TLA+ モジュールを出力する |

ファイルの代わりに `-` を渡すと標準入力から読みます。不正な行（未知のイベント、余分なフィールド、整数でない値）や空のトレースはエラーとなり、終了ステータスは 1 です。

[TLA+ モデル](trace-to-tla/TraceCheck.tla)は、観測された列を 1 行ずつたどります。有限の終端状態は意図したものです。不変条件は、最後が finish イベントであることを要求します。これが示すのは、与えられたトレースの適合性だけです。

### 実際の記録を検査する

1. `TraceCheck.tla` と `TraceCheck.cfg` を空のディレクトリにコピーします。
2. そこに `Observed.tla` を生成します。

   ```sh
   node trace-to-tla/trace.mjs tla recording.jsonl > /path/to/check/Observed.tla
   ```

3. そのディレクトリで TLC を実行します。

   ```sh
   tlc -workers 1 -config TraceCheck.cfg TraceCheck.tla
   ```

イベントのスキーマを変えるときは、実行可能な検査器とモデルの両方を合わせて変更してください。同梱のサンプルは、ブラウザの探索とは独立に生成したものです。

## 自分のアプリに使う

[検証スキルのテンプレート](skills/verify-app/SKILL.md)を使って、自分のアプリ向けに再現できる手順を記録してください。テンプレートは、事前確認（挙動を 1 つに絞る、使い捨てのローカルデータを使う、サインイン済みのプロファイルや本番 URL は決して使わない）、操作と検査、そしてフィクスチャと実際のアプリを区別した報告という流れで進みます。

## リポジトリの構成

| パス | 内容 |
| --- | --- |
| `web/counter.html` | 4 状態カウンターのフィクスチャ |
| `web/spec.ts` | Bombadil のスペック：`press` アクションと 4 つの LTL プロパティ |
| `web/properties.mjs` | 述語。スペックとスモークテストで共有 |
| `web/mutations.mjs` | オフライン検査とヘッドレス実行で使うミューテーションランナー |
| `web/check-trace.mjs` | `bombadil trace --json` の出力を読み解くデコーダー |
| `trace-to-tla/` | `trace.mjs`、`TraceCheck.tla`、`TraceCheck.cfg`、サンプルのトレース、`run-tlc.sh` |
| `skills/verify-app/SKILL.md` | 自分のアプリを検証するためのスキルテンプレート |

## ライセンス

[MIT](LICENSE) ライセンスで提供しています。
